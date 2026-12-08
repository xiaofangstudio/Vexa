/** 第一百二十五批冒烟：效果 > 风格化 > 涂抹、效果 > 艺术效果 > 木刻（参数、文案、写回、载入清洗）。 */
import { applyEffects, clearEffects, describeEffect, effectCss, isCutoutEffect, isScribbleEffect, normalizeEffects, cutoutEffectOf, cutoutOf, scribbleEffectOf, scribbleOf, svgFilterMarkup, type NodeEffect } from "../src/core/effects";
import {
  SCRIBBLE_DIRECTIONS,
  defaultScribble,
  describeScribble,
  directionName,
  normalizeScribble,
  scribblePreview,
  scribbleWidth,
} from "../src/core/scribble";
import { CUTOUT_MAX_LEVELS, CUTOUT_MIN_LEVELS, cutoutLevels, cutoutPreview, defaultCutout, describeCutout, normalizeCutout } from "../src/core/cutout";
import { FIND_EFFECTS } from "../src/core/findObjects";
import { defaultRadialBlur } from "../src/core/radialBlur";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const sc = defaultScribble();
ok("涂抹默认 角度 45 / 重叠 0 / 变化 5 / 宽度 2 / 向外", sc.angle === 45 && sc.overlap === 0 && sc.variation === 5 && sc.width === 2 && sc.direction === "outward");
ok("角度夹在 0–180", normalizeScribble({ ...sc, angle: 240 }).angle === 180 && normalizeScribble({ ...sc, angle: -8 }).angle === 0);
ok("角度非数字回退 45", normalizeScribble({ ...sc, angle: Number.NaN }).angle === 45);
ok("角度一位小数", normalizeScribble({ ...sc, angle: 44.36 }).angle === 44.4, `${normalizeScribble({ ...sc, angle: 44.36 }).angle}`);
ok("路径重叠夹在 ±50", normalizeScribble({ ...sc, overlap: -90 }).overlap === -50 && normalizeScribble({ ...sc, overlap: 90 }).overlap === 50);
ok("变化夹在 1–15", normalizeScribble({ ...sc, variation: 0 }).variation === 1 && normalizeScribble({ ...sc, variation: 40 }).variation === 15);
ok("宽度夹在 0.5–10", normalizeScribble({ ...sc, width: 0 }).width === 0.5 && normalizeScribble({ ...sc, width: 24 }).width === 10);
ok("坏方向回退向外", normalizeScribble({ ...sc, direction: "sideways" as unknown as typeof sc.direction }).direction === "outward");
ok("两种方向都在", SCRIBBLE_DIRECTIONS.length === 2 && directionName("inward") === "向内");
ok("scribbleWidth 与归一一致", scribbleWidth({ ...sc, width: 99 }) === 10);
ok("describeScribble 文案", describeScribble({ kind: "scribble", angle: 90, overlap: -20, variation: 8, width: 3.5, direction: "inward" }) === "涂抹 角度 90 变化 8 宽度 3.5", describeScribble({ kind: "scribble", angle: 90, overlap: -20, variation: 8, width: 3.5, direction: "inward" }));
ok("scribblePreview 文案", scribblePreview({ kind: "scribble", angle: 60, overlap: 0, variation: 5, width: 2, direction: "outward" }) === "涂抹 60° 宽 2");
ok("describeEffect 走同一套", describeEffect(sc) === describeScribble(sc));
ok("isScribbleEffect 只认 scribble", isScribbleEffect(sc) && !isScribbleEffect({ kind: "blur", radius: 2 }));
ok("effectCss 不收涂抹", effectCss([sc], 1) === "none", effectCss([sc], 1));
ok("SVG 不出涂抹 filter", svgFilterMarkup("sc", [sc]) === "");

const co = defaultCutout();
ok("木刻默认 4 色阶 / 简化 3", co.levels === 4 && co.simplify === 3);
ok("色阶夹在 2–8", normalizeCutout({ ...co, levels: 1 }).levels === 2 && normalizeCutout({ ...co, levels: 99 }).levels === 8);
ok("色阶非数字回退 4", normalizeCutout({ ...co, levels: Number.NaN }).levels === 4);
ok("简化夹在 0–10 且一位小数", normalizeCutout({ ...co, simplify: -3 }).simplify === 0 && normalizeCutout({ ...co, simplify: 12 }).simplify === 10 && normalizeCutout({ ...co, simplify: 4.26 }).simplify === 4.3);
ok("cutoutLevels 与归一一致", cutoutLevels({ levels: 99, simplify: 0 } as unknown as ReturnType<typeof defaultCutout>) === 8 && CUTOUT_MIN_LEVELS === 2 && CUTOUT_MAX_LEVELS === 8);
ok("describeCutout 文案", describeCutout({ kind: "cutout", levels: 3, simplify: 6 }) === "木刻 色阶 3 简化 6", describeCutout({ kind: "cutout", levels: 3, simplify: 6 }));
ok("cutoutPreview 文案", cutoutPreview({ kind: "cutout", levels: 2, simplify: 0 }) === "木刻 2 色阶 · 简化 0");
ok("isCutoutEffect 只认 cutout", isCutoutEffect(co) && !isCutoutEffect(sc));
ok("effectCss 不收木刻", effectCss([co], 1) === "none");
ok("SVG 不出木刻 filter", svgFilterMarkup("co", [co]) === "");

const doc = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
applyEffects(doc, ["a"], [sc]);
ok("写回涂抹", (doc.nodes.a.effects ?? []).length === 1 && scribbleEffectOf(doc.nodes.a)?.angle === 45);
applyEffects(doc, ["a"], [{ kind: "scribble", angle: 120, overlap: -30, variation: 12, width: 6, direction: "inward" }]);
ok("涂抹同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && scribbleEffectOf(doc.nodes.a)?.angle === 120);
applyEffects(doc, ["a"], [co]);
ok("涂抹 + 木刻可同栈", (doc.nodes.a.effects ?? []).length === 2 && !!cutoutEffectOf(doc.nodes.a) && !!scribbleOf(doc.nodes.a.effects ?? []));
applyEffects(doc, ["a"], [defaultRadialBlur()]);
ok("三条上限（再加第四条被裁）", (doc.nodes.a.effects ?? []).length <= 2, `${(doc.nodes.a.effects ?? []).length}`);
applyEffects(doc, ["a"], [{ kind: "cutout", levels: 2, simplify: 10 }]);
ok("木刻同类替换", (doc.nodes.a.effects ?? []).filter(isCutoutEffect).length === 1 && cutoutOf(doc.nodes.a.effects ?? [])?.levels === 2);
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [
    { kind: "scribble", angle: 240, overlap: -90, variation: 0, width: 24, direction: "weird" },
    { kind: "cutout", levels: 99, simplify: 12.34 },
  ] } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后涂抹被夹到合法值", (() => {
  const e = (loaded.nodes.a.effects ?? [])[0] as { angle: number; overlap: number; variation: number; width: number; direction: string } | undefined;
  return !!e && e.angle === 180 && e.overlap === -50 && e.variation === 1 && e.width === 10 && e.direction === "outward";
})());
ok("载入后木刻被夹到合法值", (() => {
  const e = (loaded.nodes.a.effects ?? [])[1] as { levels: number; simplify: number } | undefined;
  return !!e && e.levels === 8 && e.simplify === 10;
})());
ok("查找面板能选到涂抹与木刻", FIND_EFFECTS.some(([k, l]) => k === "scribble" && l === "涂抹") && FIND_EFFECTS.some(([k, l]) => k === "cutout" && l === "木刻"));
ok("节点类型不变（不改几何）", (doc.nodes.a as { kind: string }).kind === "path" && (loaded.nodes.a as { kind: string }).kind === "path");

const list: NodeEffect[] = [sc, co];
ok("scribbleOf / cutoutOf 各取自己那条", scribbleOf(list)?.angle === 45 && cutoutOf(list)?.levels === 4);

console.log(`\n第一百二十五批 涂抹 / 木刻：${pass} 项通过`);
