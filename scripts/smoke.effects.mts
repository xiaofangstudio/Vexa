/** 第八十九批冒烟：效果（投影 / 高斯模糊）的数据、滤镜串、SVG 导出与序列化。 */
import assert from "node:assert/strict";
import { createDoc, rectPath, addNode } from "../src/core/docOps";
import {
  applyEffects,
  clearEffects,
  collectEffects,
  defaultBlur,
  defaultDropShadow,
  describeEffect,
  describeEffects,
  effectColor,
  effectCss,
  effectsOf,
  hasEffects,
  svgFilterMarkup,
  MAX_EFFECTS,
  type NodeEffect,
} from "../src/core/effects";
import { docToSVG } from "../src/core/svg";
import { parseVex, serializeVex } from "../src/core/vex";
import { noPaint, noStroke, solid, type VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

const shadow = defaultDropShadow();
ok("投影默认值", shadow.kind === "dropShadow" && shadow.dx === 6 && shadow.dy === 6 && shadow.blur === 4, JSON.stringify(shadow));
ok("投影默认黑色 45%", shadow.color === "#000000" && shadow.opacity === 0.45);
ok("高斯模糊默认 4", defaultBlur().radius === 4);

ok("effectColor 半透明黑", effectColor("#000000", 0.5) === "rgba(0,0,0,0.5)");
ok("effectColor 带井号与大小写", effectColor("#3D7BD9", 1) === "rgba(61,123,217,1)");
ok("effectColor 非法色回退黑", effectColor("nope", 0.2) === "rgba(0,0,0,0.2)");
ok("effectColor 透明度夹到 0..1", effectColor("#ffffff", 3) === "rgba(255,255,255,1)");

ok("无效果时滤镜为 none", effectCss([], 2) === "none");
const blurCss = effectCss([{ kind: "blur", radius: 4 }], 2);
ok("模糊按设备比例放大", blurCss === "blur(8px)", blurCss);
const shadowCss = effectCss([{ kind: "dropShadow", dx: 6, dy: -6, blur: 2, color: "#ff0000", opacity: 0.5 }], 1.5);
ok("投影滤镜含位移/模糊/颜色", shadowCss === "drop-shadow(9px -9px 3px rgba(255,0,0,0.5))", shadowCss);
const twice = effectCss([{ kind: "blur", radius: 2 }, { kind: "dropShadow", dx: 1, dy: 1, blur: 1, color: "#000000", opacity: 1 }], 1);
ok("两条效果按顺序串联", twice === "blur(2px) drop-shadow(1px 1px 1px rgba(0,0,0,1))", twice);
ok("半径 0 不产生滤镜", effectCss([{ kind: "blur", radius: 0 }], 1) === "none");

const shadowFilter = svgFilterMarkup("fx1", [{ kind: "dropShadow", dx: 6, dy: 6, blur: 4, color: "#112233", opacity: 0.4 }]);
ok("SVG filter id", shadowFilter.startsWith('<filter id="fx1"'));
ok("SVG 投影用 feDropShadow", shadowFilter.includes("<feDropShadow") && shadowFilter.includes('dx="6"') && shadowFilter.includes('dy="6"'));
ok("SVG 投影 stdDeviation 为半径一半", shadowFilter.includes('stdDeviation="2"'));
ok("SVG 投影颜色与透明度", shadowFilter.includes('flood-color="#112233"') && shadowFilter.includes('flood-opacity="0.4"'));
const blurFilter = svgFilterMarkup("fx2", [{ kind: "blur", radius: 8 }]);
ok("SVG 高斯模糊 stdDeviation", blurFilter.includes("<feGaussianBlur") && blurFilter.includes('stdDeviation="4"'));
ok("SVG filter 扩边避免裁切", shadowFilter.includes('x="-100%"') && shadowFilter.includes('width="200%"'));
ok("半径 0 不产出 filter", svgFilterMarkup("fx3", [{ kind: "blur", radius: 0 }]) === "");

const doc: VexaDoc = createDoc("效果", 800, 600);
const a = rectPath("红块", "#ff0000", 100, 100, 120, 80);
const b = rectPath("蓝块", "#0000ff", 300, 100, 120, 80);
addNode(doc, a);
addNode(doc, b);
ok("新对象没有效果", !hasEffects(doc.nodes[a.id]) && effectsOf(doc.nodes[a.id]).length === 0);

const first = applyEffects(doc, [a.id], [shadow]);
ok("应用效果计数", first.applied === 1 && first.replaced === 0, JSON.stringify(first));
ok("效果写进节点", doc.nodes[a.id].effects?.[0].kind === "dropShadow");
ok("效果是副本不是同一引用", doc.nodes[a.id].effects?.[0] !== shadow);

const addBlur = applyEffects(doc, [a.id], [{ kind: "blur", radius: 3 }]);
ok("不同类效果叠加", (doc.nodes[a.id].effects ?? []).length === 2 && addBlur.replaced === 0);
const replaceShadow = applyEffects(doc, [a.id], [{ kind: "dropShadow", dx: 2, dy: 2, blur: 1, color: "#00ff00", opacity: 0.8 }]);
const list = doc.nodes[a.id].effects ?? [];
ok("同类效果替换不叠加", list.length === 2 && replaceShadow.replaced === 1);
ok("替换后位移为新值", list.filter((f) => f.kind === "dropShadow")[0].kind === "dropShadow" && (list.find((f) => f.kind === "dropShadow") as { dx: number }).dx === 2);
ok("上限 MAX_EFFECTS=2", MAX_EFFECTS === 2);
applyEffects(doc, [a.id], [{ kind: "blur", radius: 5 }, { kind: "blur", radius: 6 }]);
ok("超过上限只留两条", (doc.nodes[a.id].effects ?? []).length === 2);
ok("同一类只保留最后一条", (doc.nodes[a.id].effects ?? []).filter((f) => f.kind === "blur").length === 1);

const multi = applyEffects(doc, [a.id, b.id, "不存在的 id"], [shadow]);
ok("批量应用跳过不存在 id", multi.applied === 2, JSON.stringify(multi));
ok("两个对象都拿到效果", hasEffects(doc.nodes[a.id]) && hasEffects(doc.nodes[b.id]));

const collected = collectEffects(doc, [a.id, b.id]);
ok("collectEffects 统计节点数", collected.nodes === 2, JSON.stringify(collected.nodes));
ok("collectEffects 取第一条", collected.first?.kind === "blur" || collected.first?.kind === "dropShadow");
ok("空选区收集为空", collectEffects(doc, []).nodes === 0 && collectEffects(doc, []).first === null);

ok("效果说明含参数", describeEffect({ kind: "blur", radius: 5 }).includes("高斯模糊") && describeEffect(shadow).includes("6/6"));
ok("多效果说明用加号连接", describeEffects([{ kind: "blur", radius: 1 }, shadow]).includes(" + "));

const removed = clearEffects(doc, [a.id, b.id, "缺失"]);
ok("清除效果计数", removed === 2, String(removed));
ok("清除后节点无 effects 字段", doc.nodes[a.id].effects === undefined && doc.nodes[b.id].effects === undefined);
ok("清除空对象返回 0", clearEffects(doc, [a.id]) === 0);

// SVG：效果不写进路径数据，只包一层 filter
applyEffects(doc, [a.id], [{ kind: "dropShadow", dx: 4, dy: 4, blur: 6, color: "#000000", opacity: 0.5 }]);
const svg = docToSVG(doc);
ok("SVG 含 filter 定义", svg.includes("<filter id=") && svg.includes("<feDropShadow"));
ok("SVG 对象引用 filter", /<g filter="url\(#fx\d+\)">/.test(svg));
ok("SVG 路径数据未因效果改写", svg.includes('d="M 100 100'));
const cleanDoc: VexaDoc = { ...doc, nodes: { ...doc.nodes }, root: doc.root.slice() };
const cleanA = { ...cleanDoc.nodes[a.id] };
delete (cleanA as { effects?: NodeEffect[] }).effects;
cleanDoc.nodes[a.id] = cleanA;
const svgClean = docToSVG(cleanDoc);
ok("无效果时不产出 filter", !svgClean.includes("<filter id="));

// .vex 往返
applyEffects(doc, [b.id], [{ kind: "blur", radius: 7 }]);
const round = parseVex(serializeVex(doc));
ok("序列化保留投影", round.nodes[a.id].effects?.[0].kind === "dropShadow");
ok("序列化保留模糊半径", round.nodes[b.id].effects?.[0].kind === "blur" && (round.nodes[b.id].effects?.[0] as { radius: number }).radius === 7);

console.log(`\n${pass} 项全部通过`);
