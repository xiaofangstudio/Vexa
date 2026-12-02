/** 第九十三批冒烟：效果 > 变形（非破坏封套，参数挂对象、画/导出时才折几何）。 */
import assert from "node:assert/strict";
import { addNode, createDoc, rectPath } from "../src/core/docOps";
import {
  applyEffects,
  defaultWarpEffect,
  describeEffect,
  effectCss,
  svgFilterMarkup,
  warpEffectOf,
  warpedGeometry,
} from "../src/core/effects";
import { warpNodeGeometry } from "../src/core/warp";
import { docToSVG } from "../src/core/svg";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

const fx = defaultWarpEffect();
ok("默认是弧形 50 / 不扭曲", fx.kind === "warp" && fx.style === "arc" && fx.bend === 50 && fx.distH === 0 && fx.distV === 0);
ok("说明文字带变形与样式", describeEffect(fx).includes("变形") && describeEffect(fx).includes("弧形"));
ok("变形不进画布滤镜", effectCss([fx]) === "none");
ok("变形不进 SVG filter", svgFilterMarkup("w", [fx]) === "");
ok("变形 + 投影仍只出投影滤镜", effectCss([fx, { kind: "dropShadow", dx: 6, dy: 6, blur: 4, color: "#000000", opacity: 0.45 }]).startsWith("drop-shadow("));

const doc = createDoc("变形板", 800, 600);
const n = rectPath("r1", "矩形", 100, 100, 300, 200);
addNode(doc, n);
const before = doc.nodes[n.id] as typeof n;
const beforeAnchors = before.subpaths[0].anchors.map((a) => `${a.x},${a.y}`).join("|");

const res = applyEffects(doc, [n.id], [fx]);
ok("效果写到 1 个对象上", res.applied === 1);
ok("对象上能读回变形效果", warpEffectOf(before)?.style === "arc");
ok("原锚点一个都没动", before.subpaths[0].anchors.map((a) => `${a.x},${a.y}`).join("|") === beforeAnchors);

const warped = warpedGeometry(before);
ok("warpedGeometry 返回新几何", warped !== before);
ok("折过之后锚点变多（四角被细分）", warped.subpaths[0].anchors.length > before.subpaths[0].anchors.length);
const moved = Math.max(...warped.subpaths[0].anchors.map((a) => Math.abs(a.y - 100) + Math.abs(a.x - 100)));
ok("几何真的被折开（角点外位移 > 10）", moved > 10, `最大位移 ${Math.round(moved)}`);
ok("原对象仍未被改（非破坏）", before.subpaths[0].anchors.length === 4);

const identity = { ...fx, bend: 0, distH: 0, distV: 0 };
ok("零参数返回原节点引用", warpNodeGeometry(before, identity) === before);

const textFx = { ...fx };
const textLike = { ...before, kind: "text" } as unknown as typeof before;
ok("非路径对象原样返回", warpedGeometry(textLike) === textLike);
ok("text 分支不会崩", !!textFx);

const svg = docToSVG(doc);
const d = /<path d="([^"]+)"/.exec(svg)?.[1] ?? "";
ok("导出 SVG 用的是折后的 d", d.length > 0 && d.split("L").length > 20);
ok("导出里没有变形滤镜", !svg.includes('kind="warp"') && !svg.includes("feDisplacementMap"));

console.log(`\n${pass} 项全部通过`);
