/** 第一百二十八批冒烟：效果 > 艺术效果 > 粗糙蜡笔 / 海绵 / 彩色铅笔（参数、文案、写回、载入清洗、查找可选）。 */
import { applyEffects, clearEffects, describeEffect, effectCss, isRoughPastelsEffect, isSpongeEffect, isColoredPencilEffect, normalizeEffects, roughPastelsEffectOf, roughPastelsOf, spongeEffectOf, spongeOf, coloredPencilEffectOf, coloredPencilOf, svgFilterMarkup } from "../src/core/effects";
import { defaultRoughPastels, describeRoughPastels, normalizeRoughPastels, roughPastelsPreview } from "../src/core/roughPastels";
import { defaultSponge, describeSponge, normalizeSponge, spongePreview } from "../src/core/sponge";
import { defaultColoredPencil, describeColoredPencil, normalizeColoredPencil, coloredPencilPreview } from "../src/core/coloredPencil";
import { FIND_EFFECTS } from "../src/core/findObjects";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const rp = defaultRoughPastels();
ok("粗糙蜡笔默认 长度 6 / 细节 8 / 纹理 2", rp.strokeLength === 6 && rp.strokeDetail === 8 && rp.texture === 2, JSON.stringify(rp));
ok("笔触长度夹在 1–15", normalizeRoughPastels({ ...rp, strokeLength: 0 }).strokeLength === 1 && normalizeRoughPastels({ ...rp, strokeLength: 40 }).strokeLength === 15);
ok("笔触细节夹在 1–15", normalizeRoughPastels({ ...rp, strokeDetail: -1 }).strokeDetail === 1 && normalizeRoughPastels({ ...rp, strokeDetail: 99 }).strokeDetail === 15);
ok("纹理夹在 1–3", normalizeRoughPastels({ ...rp, texture: 0 }).texture === 1 && normalizeRoughPastels({ ...rp, texture: 7 }).texture === 3);
ok("非数字回退默认值", normalizeRoughPastels({ ...rp, strokeLength: Number.NaN }).strokeLength === 6);
ok("describeRoughPastels 文案", describeRoughPastels({ kind: "roughPastels", strokeLength: 9, strokeDetail: 4, texture: 3 }) === "粗糙蜡笔 长度 9 细节 4 纹理 3");
ok("roughPastelsPreview 文案", roughPastelsPreview({ kind: "roughPastels", strokeLength: 12, strokeDetail: 2, texture: 1 }) === "粗糙蜡笔 12 长度 · 细节 2");
ok("isRoughPastelsEffect 只认 roughPastels", isRoughPastelsEffect(rp) && !isRoughPastelsEffect({ kind: "blur", radius: 2 }));
ok("effectCss 放过粗糙蜡笔", effectCss([rp], 1) === "none");
ok("SVG 不出粗糙蜡笔 filter", svgFilterMarkup("rp", [rp]) === "");

const sp = defaultSponge();
ok("海绵默认 大小 4 / 定义 8 / 平滑 6", sp.brushSize === 4 && sp.definition === 8 && sp.smoothness === 6, JSON.stringify(sp));
ok("画笔大小夹在 0–10", normalizeSponge({ ...sp, brushSize: -3 }).brushSize === 0 && normalizeSponge({ ...sp, brushSize: 44 }).brushSize === 10);
ok("定义夹在 1–15", normalizeSponge({ ...sp, definition: 0 }).definition === 1 && normalizeSponge({ ...sp, definition: 88 }).definition === 15);
ok("平滑夹在 1–15", normalizeSponge({ ...sp, smoothness: -2 }).smoothness === 1 && normalizeSponge({ ...sp, smoothness: 60 }).smoothness === 15);
ok("describeSponge 文案", describeSponge({ kind: "sponge", brushSize: 6, definition: 11, smoothness: 9 }) === "海绵 大小 6 定义 11 平滑 9");
ok("spongePreview 文案", spongePreview({ kind: "sponge", brushSize: 2, definition: 3, smoothness: 4 }) === "海绵 2 大小 · 定义 3");
ok("isSpongeEffect 只认 sponge", isSpongeEffect(sp) && !isSpongeEffect(rp));
ok("SVG 不出海绵 filter", svgFilterMarkup("sp", [sp]) === "");

const cp = defaultColoredPencil();
ok("彩色铅笔默认 宽度 5 / 压力 6 / 亮度 15", cp.width === 5 && cp.pressure === 6 && cp.paperBrightness === 15, JSON.stringify(cp));
ok("铅笔宽度夹在 1–15", normalizeColoredPencil({ ...cp, width: 0 }).width === 1 && normalizeColoredPencil({ ...cp, width: 40 }).width === 15);
ok("描边压力夹在 0–10", normalizeColoredPencil({ ...cp, pressure: -4 }).pressure === 0 && normalizeColoredPencil({ ...cp, pressure: 22 }).pressure === 10);
ok("纸张亮度夹在 0–50", normalizeColoredPencil({ ...cp, paperBrightness: -9 }).paperBrightness === 0 && normalizeColoredPencil({ ...cp, paperBrightness: 99 }).paperBrightness === 50);
ok("describeColoredPencil 文案", describeColoredPencil({ kind: "coloredPencil", width: 8, pressure: 3, paperBrightness: 22 }) === "彩色铅笔 宽度 8 压力 3 亮度 22");
ok("coloredPencilPreview 文案", coloredPencilPreview({ kind: "coloredPencil", width: 11, pressure: 7, paperBrightness: 5 }) === "彩色铅笔 11 宽度 · 压力 7");
ok("isColoredPencilEffect 只认 coloredPencil", isColoredPencilEffect(cp) && !isColoredPencilEffect(sp));
ok("SVG 不出彩色铅笔 filter", svgFilterMarkup("cp", [cp]) === "");

ok("describeEffect 三支都走各自文案", describeEffect(rp) === describeRoughPastels(rp) && describeEffect(sp) === describeSponge(sp) && describeEffect(cp) === describeColoredPencil(cp));

const doc = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
applyEffects(doc, ["a"], [rp]);
ok("写回粗糙蜡笔", (doc.nodes.a.effects ?? []).length === 1 && roughPastelsEffectOf(doc.nodes.a)?.strokeLength === 6);
applyEffects(doc, ["a"], [{ kind: "roughPastels", strokeLength: 15, strokeDetail: 3, texture: 1 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && roughPastelsEffectOf(doc.nodes.a)?.strokeLength === 15);
applyEffects(doc, ["a"], [sp]);
ok("粗糙蜡笔 + 海绵可同栈", (doc.nodes.a.effects ?? []).length === 2 && roughPastelsOf(doc.nodes.a.effects ?? [])?.strokeLength === 15 && !!spongeEffectOf(doc.nodes.a));
applyEffects(doc, ["a"], [cp]);
ok("两条上限：彩色铅笔把最旧的挤出栈", (doc.nodes.a.effects ?? []).length === 2 && !!coloredPencilOf(doc.nodes.a.effects ?? []) && !roughPastelsOf(doc.nodes.a.effects ?? []));
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [
    { kind: "roughPastels", strokeLength: 99, strokeDetail: 0, texture: -4 },
    { kind: "sponge", brushSize: -1, definition: 40, smoothness: 3.4 },
    { kind: "coloredPencil", width: 99, pressure: 0, paperBrightness: 80 },
  ] } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后只剩两条并保留后两条（海绵被夹）", (() => {
  const e = (loaded.nodes.a.effects ?? [])[0] as { kind: string; brushSize: number; definition: number; smoothness: number } | undefined;
  return (loaded.nodes.a.effects ?? []).length === 2 && !!e && e.kind === "sponge" && e.brushSize === 0 && e.definition === 15 && e.smoothness === 3;
})());
ok("彩色铅笔那条被夹到 15/0/50", (() => {
  const e = (loaded.nodes.a.effects ?? [])[1] as { kind: string; width: number; pressure: number; paperBrightness: number } | undefined;
  return !!e && e.kind === "coloredPencil" && e.width === 15 && e.pressure === 0 && e.paperBrightness === 50;
})());
ok("查找面板能选到三种新效果", FIND_EFFECTS.some(([k, l]) => k === "roughPastels" && l === "粗糙蜡笔") && FIND_EFFECTS.some(([k, l]) => k === "sponge" && l === "海绵") && FIND_EFFECTS.some(([k, l]) => k === "coloredPencil" && l === "彩色铅笔"));
ok("取用函数各取自己那条", roughPastelsOf([rp, sp, cp])?.kind === "roughPastels" && spongeOf([sp, cp])?.kind === "sponge" && coloredPencilOf([cp])?.width === 5);
ok("节点类型不变（不改几何）", (doc.nodes.a as { kind: string }).kind === "path" && (loaded.nodes.a as { kind: string }).kind === "path");

console.log(`\n第一百二十八批 粗糙蜡笔 / 海绵 / 彩色铅笔：${pass} 项通过`);
