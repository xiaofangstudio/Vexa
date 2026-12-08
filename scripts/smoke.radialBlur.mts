/** 第一百二十四批冒烟：效果 > 模糊 > 径向模糊（数量、方法、品质、写回、同级替换、载入清洗）。 */
import { applyEffects, clearEffects, describeEffect, effectCss, isRadialBlurEffect, normalizeEffects, radialBlurEffectOf, radialBlurOf, svgFilterMarkup, type NodeEffect } from "../src/core/effects";
import {
  RADIAL_METHODS,
  RADIAL_QUALITIES,
  RADIAL_STEPS,
  defaultRadialBlur,
  describeRadialBlur,
  methodName,
  normalizeRadialBlur,
  qualityName,
  radialAmount,
  radialPreview,
} from "../src/core/radialBlur";
import { FIND_EFFECTS } from "../src/core/findObjects";
import { defaultHalftone } from "../src/core/halftone";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const fx = defaultRadialBlur();
ok("默认数量 30 / 旋转 / 普通", fx.amount === 30 && fx.method === "spin" && fx.quality === "normal");
ok("数量下限 0（负数抬回 0）", normalizeRadialBlur({ ...fx, amount: -30 }).amount === 0);
ok("数量上限 100", normalizeRadialBlur({ ...fx, amount: 999 }).amount === 100);
ok("数量非数字回退 30", normalizeRadialBlur({ ...fx, amount: Number.NaN }).amount === 30);
ok("数量保留一位小数", normalizeRadialBlur({ ...fx, amount: 42.26 }).amount === 42.3, `${normalizeRadialBlur({ ...fx, amount: 42.26 }).amount}`);
ok("坏方法回退旋转", normalizeRadialBlur({ ...fx, method: "spinny" as unknown as typeof fx.method }).method === "spin");
ok("坏品质回退普通", normalizeRadialBlur({ ...fx, quality: "ultra" as unknown as typeof fx.quality }).quality === "normal");
ok("缩放方法保留", normalizeRadialBlur({ ...fx, method: "zoom" }).method === "zoom");
ok("品质四档都在", RADIAL_QUALITIES.length === 4 && qualityName("best") === "最佳");
ok("方法两档都在", RADIAL_METHODS.length === 2 && methodName("zoom") === "缩放");
ok("采样数随品质递增", RADIAL_STEPS.draft < RADIAL_STEPS.normal && RADIAL_STEPS.normal < RADIAL_STEPS.good && RADIAL_STEPS.good < RADIAL_STEPS.best, `${RADIAL_STEPS.draft}/${RADIAL_STEPS.normal}/${RADIAL_STEPS.good}/${RADIAL_STEPS.best}`);
ok("radialAmount 与归一一致", radialAmount({ ...fx, amount: 999 }) === 100);
ok("describeRadialBlur 文案", describeRadialBlur({ kind: "radialBlur", amount: 60, method: "zoom", quality: "good" }) === "径向模糊 缩放 数量 60 品质 好", describeRadialBlur({ kind: "radialBlur", amount: 60, method: "zoom", quality: "good" }));
ok("radialPreview 文案", radialPreview({ kind: "radialBlur", amount: 45, method: "spin", quality: "best" }) === "径向模糊 旋转 45%");
ok("describeEffect 走同一套", describeEffect(fx) === describeRadialBlur(fx));
ok("isRadialBlurEffect 只认 radialBlur", isRadialBlurEffect(fx) && !isRadialBlurEffect({ kind: "blur", radius: 3 }));
ok("effectCss 不把它塞进 CSS 滤镜", effectCss([fx], 1) === "none", effectCss([fx], 1));
ok("与高斯模糊同用时只留高斯模糊", effectCss([fx, { kind: "blur", radius: 4 }], 1).includes("blur(4px)"));
ok("SVG 不还原径向模糊（不出 filter）", svgFilterMarkup("rb", [fx]) === "");

const doc = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
ok("写回径向模糊", applyEffects(doc, ["a"], [fx]).applied === 1 && (doc.nodes.a.effects ?? []).length === 1);
applyEffects(doc, ["a"], [{ kind: "radialBlur", amount: 80, method: "zoom", quality: "best" }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && radialBlurEffectOf(doc.nodes.a)?.amount === 80);
applyEffects(doc, ["a"], [defaultHalftone()]);
ok("可与彩色半调同栈", (doc.nodes.a.effects ?? []).length === 2 && !!radialBlurOf(doc.nodes.a.effects ?? []));
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [{ kind: "radialBlur", amount: 999, method: "zoom", quality: "good" }] } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后数量夹到 100、方法与品质保留", (() => {
  const e = (loaded.nodes.a.effects ?? [])[0] as { amount: number; method: string } | undefined;
  return !!e && e.amount === 100 && e.method === "zoom";
})());
ok("查找面板能选到径向模糊", FIND_EFFECTS.some(([k, l]) => k === "radialBlur" && l === "径向模糊"));
ok("节点类型不变（不改几何）", (doc.nodes.a as { kind: string }).kind === "path");

const list: NodeEffect[] = [fx, defaultHalftone()];
ok("radialBlurOf 只取自己那条", radialBlurOf(list)?.amount === 30);

console.log(`\n第一百二十四批 径向模糊：${pass} 项通过`);
