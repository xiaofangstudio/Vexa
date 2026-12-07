/** 第一百一十八批冒烟：效果 > 风格化（外发光 / 内发光 参数、滤镜串、SVG 定义、写回与去重）。 */
import { applyEffects, effectCss, glowEffectOf, innerGlows, svgFilterMarkup, describeEffect, type NodeEffect } from "../src/core/effects";
import { defaultGlow, describeGlow, glowBlur, glowColor, glowCss, glowLabel, glowPreview, glowSvgMarkup, isGlow, normalizeGlow } from "../src/core/glow";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const outer = defaultGlow("outerGlow");
const inner = defaultGlow("innerGlow");
ok("外发光默认 10px 黄", outer.blur === 10 && outer.color === "#ffd400");
ok("内发光默认 8px 白", inner.blur === 8 && inner.color === "#ffffff");
ok("取节点上的发光效果", (() => {
  const n = { effects: [inner] } as { effects: NodeEffect[] };
  return glowEffectOf(n)?.kind === "innerGlow" && glowEffectOf(n, "outerGlow") === null;
})());
ok("isGlow 只认两种", isGlow("outerGlow") && isGlow("innerGlow") && !isGlow("blur"));

const clamped = normalizeGlow({ kind: "outerGlow", blur: 9999, color: "FF8800", opacity: 3 });
ok("模糊夹到 250", clamped.blur === 250, `${clamped.blur}`);
ok("颜色归一成小写 #rrggbb", clamped.color === "#ff8800", clamped.color);
ok("不透明度夹到 1", clamped.opacity === 1);
ok("负数模糊夹到 0", normalizeGlow({ kind: "innerGlow", blur: -5, color: "#fff", opacity: 0.5 }).blur === 0);
ok("非法颜色退回黑", normalizeGlow({ kind: "innerGlow", blur: 4, color: "zzz", opacity: 0.5 }).color === "#000000");

ok("glowColor 有 alpha", glowColor({ kind: "outerGlow", blur: 4, color: "#ff0000", opacity: 0.5 }) === "rgba(255,0,0,0.5)", glowColor({ kind: "outerGlow", blur: 4, color: "#ff0000", opacity: 0.5 }));
ok("glowColor 可按比例再乘", glowColor({ kind: "outerGlow", blur: 4, color: "#ff0000", opacity: 0.5 }, 0.5) === "rgba(255,0,0,0.25)");
ok("glowBlur 夹范围", glowBlur({ kind: "outerGlow", blur: 999, color: "#000000", opacity: 1 }) === 250);

const css = glowCss(outer, 1);
ok("外发光是两层 0 偏移投影", (css.match(/drop-shadow\(0 0 /g) ?? []).length === 2, css);
ok("外发光带缩放", glowCss({ ...outer, blur: 10 }, 2).includes("drop-shadow(0 0 11px"), glowCss({ ...outer, blur: 10 }, 2));
ok("模糊 0 不出滤镜", glowCss({ ...outer, blur: 0 }) === "");

const svgOuter = glowSvgMarkup(outer, 0);
ok("SVG 外发光用 feDropShadow 且零偏移", svgOuter.includes('dx="0" dy="0"') && svgOuter.includes('flood-color="#ffd400"'), svgOuter);
const svgInner = glowSvgMarkup(inner, 1);
ok("SVG 内发光走 轮廓减模糊轮廓 + Flood + Merge", svgInner.includes("feGaussianBlur") && svgInner.includes("k3=\"-1\"") && svgInner.includes("feFlood") && svgInner.includes("feMerge") && svgInner.includes("SourceGraphic"));
ok("SVG 内发光编号不冲突", svgInner.includes("ib1") && svgInner.includes("ir1") && svgInner.includes("ig1"));

ok("describeGlow 写清三项", describeGlow(outer) === "外发光 模糊 10 #FFD400 75%", describeGlow(outer));
ok("describeEffect 走同一套文案", describeEffect(outer) === describeGlow(outer));
ok("glowLabel / glowPreview", glowLabel("innerGlow") === "内发光" && glowPreview(inner) === "内发光 8px · #FFFFFF · 70%", glowPreview(inner));

ok("effectCss 外发光进滤镜串", effectCss([outer], 1).includes("drop-shadow"), effectCss([outer], 1));
ok("effectCss 内发光不进 CSS 滤镜", effectCss([inner], 1) === "none", effectCss([inner], 1));
ok("innerGlows 只挑内发光且归一", (() => {
  const list = innerGlows([outer, inner]);
  return list.length === 1 && list[0].kind === "innerGlow" && list[0].blur === 8;
})());
ok("svgFilterMarkup 外发光出 filter", svgFilterMarkup("f1", [outer]).includes("<filter id=\"f1\""));
ok("svgFilterMarkup 内发光出 feMerge", svgFilterMarkup("f2", [inner]).includes("feMerge"));

const doc = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
const r1 = applyEffects(doc, ["a"], [outer]);
ok("写回外发光", r1.applied === 1 && (doc.nodes.a.effects ?? []).length === 1);
applyEffects(doc, ["a"], [{ ...outer, blur: 22 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && (doc.nodes.a.effects?.[0] as { blur: number }).blur === 22);
applyEffects(doc, ["a"], [inner]);
ok("内外可同时存在", (doc.nodes.a.effects ?? []).length === 2 && !!glowEffectOf(doc.nodes.a, "innerGlow"));
applyEffects(doc, ["a"], [{ kind: "dropShadow", dx: 2, dy: 2, blur: 3, color: "#000000", opacity: 0.4 }]);
ok("上限 2 条，最早的一条被挤掉", (doc.nodes.a.effects ?? []).length === 2 && !glowEffectOf(doc.nodes.a, "outerGlow"));
ok("节点类型仍是 path（效果不改几何）", (doc.nodes.a as Node).kind === "path");

console.log(`\n第一百一十八批 风格化发光：${pass} 项通过`);
