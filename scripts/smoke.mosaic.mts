/** 第一百二十一批冒烟：效果 > 像素化 > 马赛克（单元格夹取、写回、滤镜串、SVG 不还原、与羽化共存）。 */
import { applyEffects, describeEffect, effectCss, isMosaicEffect, mosaicEffectOf, mosaicOf, svgFilterMarkup, type NodeEffect } from "../src/core/effects";
import { MOSAIC_MAX, defaultMosaic, describeMosaic, mosaicCell, mosaicPreview, normalizeMosaic } from "../src/core/mosaic";
import { defaultFeather } from "../src/core/feather";
import { defaultGlow } from "../src/core/glow";
import { FIND_EFFECTS } from "../src/core/findObjects";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const d = defaultMosaic();
ok("默认单元格 8", d.kind === "mosaic" && d.cell === 8);
ok("下限 1（0 和负数都抬到 1）", normalizeMosaic({ kind: "mosaic", cell: 0 }).cell === 1 && normalizeMosaic({ kind: "mosaic", cell: -9 }).cell === 1);
ok("上限 200", normalizeMosaic({ kind: "mosaic", cell: 9999 }).cell === MOSAIC_MAX);
ok("非数字回退 8", normalizeMosaic({ kind: "mosaic", cell: Number.NaN }).cell === 8);
ok("保留一位小数", normalizeMosaic({ kind: "mosaic", cell: 7.26 }).cell === 7.3, `${normalizeMosaic({ kind: "mosaic", cell: 7.26 }).cell}`);
ok("mosaicCell 与归一一致", mosaicCell({ kind: "mosaic", cell: 9999 }) === MOSAIC_MAX);
ok("describeMosaic 文案", describeMosaic({ kind: "mosaic", cell: 12 }) === "马赛克 单元格 12", describeMosaic({ kind: "mosaic", cell: 12 }));
ok("mosaicPreview 文案", mosaicPreview(d) === "马赛克 8px", mosaicPreview(d));
ok("describeEffect 走同一套", describeEffect(d) === describeMosaic(d));

const list: NodeEffect[] = [d];
ok("mosaicOf 取到并归一", mosaicOf(list)?.cell === 8);
ok("isMosaicEffect 只认 mosaic", isMosaicEffect(d) && !isMosaicEffect(defaultFeather()) && !isMosaicEffect(defaultGlow("outerGlow")));
ok("effectCss 不把马赛克塞进滤镜", effectCss([d], 1) === "none", effectCss([d], 1));
ok("与羽化共存时也不进 CSS", effectCss([defaultFeather(), d], 1) === "none");
ok("SVG 不还原像素块（不出 filter）", svgFilterMarkup("f1", [d]) === "");
ok("SVG 与投影同用时只留投影", (() => {
  const s = svgFilterMarkup("f2", [d, { kind: "dropShadow", dx: 2, dy: 2, blur: 3, color: "#000000", opacity: 0.4 }]);
  return s.includes("feDropShadow") && !s.includes("mosaic");
})());

const doc = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
const r1 = applyEffects(doc, ["a"], [d]);
ok("写回马赛克", r1.applied === 1 && (doc.nodes.a.effects ?? []).length === 1);
applyEffects(doc, ["a"], [{ kind: "mosaic", cell: 30 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && mosaicEffectOf(doc.nodes.a)?.cell === 30);
applyEffects(doc, ["a"], [defaultFeather()]);
ok("可与羽化共存", (doc.nodes.a.effects ?? []).length === 2 && !!mosaicEffectOf(doc.nodes.a));
applyEffects(doc, ["a"], [{ kind: "blur", radius: 5 }]);
ok("上限 2 条，最早的马赛克被挤掉", (doc.nodes.a.effects ?? []).length === 2 && !mosaicEffectOf(doc.nodes.a));
ok("节点类型仍是 path（不改几何）", (doc.nodes.a as Node).kind === "path");

ok("查找面板效果下拉能选到马赛克", FIND_EFFECTS.some(([k, label]) => k === "mosaic" && label === "马赛克"));

console.log(`\n第一百二十一批 像素化马赛克：${pass} 项通过`);
