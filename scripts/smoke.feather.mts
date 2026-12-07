/** 第一百一十九批冒烟：效果 > 风格化 > 羽化（半径夹取、滤镜串、SVG、写回与去重）。 */
import { applyEffects, effectCss, featherEffectOf, svgFilterMarkup, describeEffect, type NodeEffect } from "../src/core/effects";
import { FEATHER_MAX, defaultFeather, describeFeather, featherPreview, featherRadius, featherSvgMarkup, normalizeFeather } from "../src/core/feather";
import { defaultGlow } from "../src/core/glow";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const d = defaultFeather();
ok("默认羽化 6", d.kind === "feather" && d.radius === 6);

const hi = normalizeFeather({ kind: "feather", radius: 9999 });
const lo = normalizeFeather({ kind: "feather", radius: -8 });
const bad = normalizeFeather({ kind: "feather", radius: Number.NaN });
ok("半径上限 250", hi.radius === FEATHER_MAX, `${hi.radius}`);
ok("负半径夹到 0", lo.radius === 0);
ok("非数字回到 6", bad.radius === 6);

ok("featherRadius 与归一一致", featherRadius(hi) === FEATHER_MAX);
ok("describeFeather 写半径", describeFeather(normalizeFeather({ kind: "feather", radius: 12.34 })) === "羽化 半径 12.3", describeFeather(normalizeFeather({ kind: "feather", radius: 12.34 })));
ok("featherPreview 带 px", featherPreview(d) === "羽化 6px", featherPreview(d));
ok("describeEffect 走同一套文案", describeEffect(d) === describeFeather(d));

const svg = featherSvgMarkup(d, 0);
ok("SVG 先模糊 SourceAlpha", svg.startsWith('<feGaussianBlur in="SourceAlpha"'), svg);
ok("SVG 用 feComposite in 求交", svg.includes('operator="in"') && svg.includes('in="SourceGraphic"'));
ok("SVG 最后 feMerge 输出", svg.includes("<feMerge>") && svg.includes('in="fo0"'));
ok("SVG 编号可避让", featherSvgMarkup(d, 3).includes('result="fb3"') && featherSvgMarkup(d, 3).includes('result="fo3"'));
ok("半径 6 → stdDeviation 3", featherSvgMarkup(d, 0).includes('stdDeviation="3"'));

ok("effectCss 不把羽化塞进 CSS 滤镜", effectCss([d], 1) === "none", effectCss([d], 1));
ok("滤镜串里羽化不影响投影", effectCss([{ kind: "dropShadow", dx: 1, dy: 2, blur: 3, color: "#000000", opacity: 0.4 }, d], 1).startsWith("drop-shadow"), effectCss([{ kind: "dropShadow", dx: 1, dy: 2, blur: 3, color: "#000000", opacity: 0.4 }, d], 1));

ok("svgFilterMarkup 羽化出 filter", svgFilterMarkup("f1", [d]).includes('<filter id="f1"'));
ok("羽化与发光同用时编号不撞", (() => {
  const s = svgFilterMarkup("f2", [defaultGlow("outerGlow"), d]);
  return s.includes('result="fb1"') && !s.includes('result="fb0"') && s.includes("feDropShadow");
})());
ok("空效果不出 filter", svgFilterMarkup("f3", []) === "");

ok("featherEffectOf 只认羽化", (() => {
  const n = { effects: [d] } as { effects: NodeEffect[] };
  return featherEffectOf(n)?.radius === 6 && featherEffectOf({ effects: [defaultGlow("outerGlow")] }) === null;
})());

const doc = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
const r1 = applyEffects(doc, ["a"], [d]);
ok("写回羽化", r1.applied === 1 && (doc.nodes.a.effects ?? []).length === 1);
applyEffects(doc, ["a"], [{ kind: "feather", radius: 40 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && featherEffectOf(doc.nodes.a)?.radius === 40);
applyEffects(doc, ["a"], [defaultGlow("innerGlow")]);
ok("羽化可与内发光共存", (doc.nodes.a.effects ?? []).length === 2 && !!featherEffectOf(doc.nodes.a));
applyEffects(doc, ["a"], [{ kind: "blur", radius: 3 }]);
ok("上限 2 条，最早的羽化被挤掉", (doc.nodes.a.effects ?? []).length === 2 && !featherEffectOf(doc.nodes.a));
ok("节点类型仍是 path", (doc.nodes.a as Node).kind === "path");

console.log(`\n第一百一十九批 风格化羽化：${pass} 项通过`);
