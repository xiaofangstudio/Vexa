/** 第一百二十六批冒烟：效果 > 艺术效果 > 水彩 / 干画笔 / 海报边缘（参数、文案、写回、载入清洗、查找可选）。 */
import { applyEffects, clearEffects, describeEffect, effectCss, isWatercolorEffect, isDryBrushEffect, isPosterEdgesEffect, normalizeEffects, watercolorEffectOf, watercolorOf, dryBrushEffectOf, dryBrushOf, posterEdgesEffectOf, posterEdgesOf, svgFilterMarkup } from "../src/core/effects";
import { defaultWatercolor, describeWatercolor, normalizeWatercolor, watercolorBlur, watercolorPreview } from "../src/core/watercolor";
import { defaultDryBrush, describeDryBrush, dryBrushLength, dryBrushPreview, normalizeDryBrush } from "../src/core/dryBrush";
import { defaultPosterEdges, describePosterEdges, normalizePosterEdges, posterEdgesPreview, posterLevels } from "../src/core/posterEdges";
import { FIND_EFFECTS } from "../src/core/findObjects";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const wc = defaultWatercolor();
ok("水彩默认 细节 5 / 阴影 4 / 纹理 2", wc.detail === 5 && wc.shadow === 4 && wc.texture === 2, JSON.stringify(wc));
ok("细节夹在 1–15 并取整", normalizeWatercolor({ ...wc, detail: 0 }).detail === 1 && normalizeWatercolor({ ...wc, detail: 40 }).detail === 15 && normalizeWatercolor({ ...wc, detail: 6.7 }).detail === 7);
ok("阴影夹在 0–10", normalizeWatercolor({ ...wc, shadow: -4 }).shadow === 0 && normalizeWatercolor({ ...wc, shadow: 24 }).shadow === 10);
ok("纹理夹在 1–3", normalizeWatercolor({ ...wc, texture: 0 }).texture === 1 && normalizeWatercolor({ ...wc, texture: 9 }).texture === 3);
ok("非数字回退默认值", normalizeWatercolor({ ...wc, detail: Number.NaN, shadow: Number.NaN, texture: Number.NaN }).detail === 5);
ok("关键字段永远是 watercolor", normalizeWatercolor({ ...wc, kind: "blur" as unknown as "watercolor" }).kind === "watercolor");
ok("watercolorBlur：细 15 → 0、细 1 → 6", watercolorBlur({ ...wc, detail: 15 }) === 0 && Math.abs(watercolorBlur({ ...wc, detail: 1 }) - 6) < 1e-9);
ok("describeWatercolor 文案", describeWatercolor({ kind: "watercolor", detail: 7, shadow: 3, texture: 1 }) === "水彩 细节 7 阴影 3 纹理 1", describeWatercolor({ kind: "watercolor", detail: 7, shadow: 3, texture: 1 }));
ok("watercolorPreview 文案", watercolorPreview({ kind: "watercolor", detail: 9, shadow: 2, texture: 3 }) === "水彩 细节 9 · 阴影 2", watercolorPreview({ kind: "watercolor", detail: 9, shadow: 2, texture: 3 }));
ok("isWatercolorEffect 只认 watercolor", isWatercolorEffect(wc) && !isWatercolorEffect({ kind: "blur", radius: 2 }));
ok("effectCss 放过水彩", effectCss([wc], 1) === "none", effectCss([wc], 1));
ok("SVG 不出水彩 filter", svgFilterMarkup("wc", [wc]) === "");

const db = defaultDryBrush();
ok("干画笔默认 细节 8 / 长度 4 / 纹理 2", db.detail === 8 && db.length === 4 && db.texture === 2, JSON.stringify(db));
ok("干画笔细节夹在 1–15", normalizeDryBrush({ ...db, detail: -2 }).detail === 1 && normalizeDryBrush({ ...db, detail: 30 }).detail === 15);
ok("干画笔长度夹在 0–10", normalizeDryBrush({ ...db, length: -3 }).length === 0 && normalizeDryBrush({ ...db, length: 99 }).length === 10);
ok("干画笔纹理夹在 1–3 并取整", normalizeDryBrush({ ...db, texture: 2.6 }).texture === 3 && normalizeDryBrush({ ...db, texture: 0 }).texture === 1);
ok("dryBrushLength：0 → 1、10 → 11", dryBrushLength({ ...db, length: 0 }) === 1 && dryBrushLength({ ...db, length: 10 }) === 11);
ok("describeDryBrush 文案", describeDryBrush({ kind: "dryBrush", detail: 6, length: 7, texture: 3 }) === "干画笔 细节 6 长度 7 纹理 3", describeDryBrush({ kind: "dryBrush", detail: 6, length: 7, texture: 3 }));
ok("dryBrushPreview 文案", dryBrushPreview({ kind: "dryBrush", detail: 2, length: 9, texture: 1 }) === "干画笔 长度 9 · 纹理 1", dryBrushPreview({ kind: "dryBrush", detail: 2, length: 9, texture: 1 }));
ok("isDryBrushEffect 只认 dryBrush", isDryBrushEffect(db) && !isDryBrushEffect(wc));
ok("SVG 不出干画笔 filter", svgFilterMarkup("db", [db]) === "");

const pe = defaultPosterEdges();
ok("海报边缘默认 厚 3 / 强 3 / 分离 5", pe.thickness === 3 && pe.intensity === 3 && pe.posterize === 5, JSON.stringify(pe));
ok("厚度夹在 0–10", normalizePosterEdges({ ...pe, thickness: -1 }).thickness === 0 && normalizePosterEdges({ ...pe, thickness: 40 }).thickness === 10);
ok("强度夹在 0–6", normalizePosterEdges({ ...pe, intensity: -2 }).intensity === 0 && normalizePosterEdges({ ...pe, intensity: 20 }).intensity === 6);
ok("色调分离夹在 0–10", normalizePosterEdges({ ...pe, posterize: -5 }).posterize === 0 && normalizePosterEdges({ ...pe, posterize: 50 }).posterize === 10);
ok("posterLevels 落在 2–8", posterLevels({ ...pe, posterize: 0 }) === 2 && posterLevels({ ...pe, posterize: 10 }) === 8 && posterLevels({ ...pe, posterize: 5 }) === 5, `${posterLevels({ ...pe, posterize: 5 })}`);
ok("describePosterEdges 文案", describePosterEdges({ kind: "posterEdges", thickness: 2, intensity: 4, posterize: 6 }) === "海报边缘 厚度 2 强度 4 色调分离 6", describePosterEdges({ kind: "posterEdges", thickness: 2, intensity: 4, posterize: 6 }));
ok("posterEdgesPreview 文案", posterEdgesPreview({ kind: "posterEdges", thickness: 1, intensity: 5, posterize: 7 }) === "海报边缘 厚 1 · 6 色阶", posterEdgesPreview({ kind: "posterEdges", thickness: 1, intensity: 5, posterize: 7 }));
ok("isPosterEdgesEffect 只认 posterEdges", isPosterEdgesEffect(pe) && !isPosterEdgesEffect(db));
ok("SVG 不出海报边缘 filter", svgFilterMarkup("pe", [pe]) === "");

ok("describeEffect 三支都走各自文案", describeEffect(wc) === describeWatercolor(wc) && describeEffect(db) === describeDryBrush(db) && describeEffect(pe) === describePosterEdges(pe));

const doc = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
applyEffects(doc, ["a"], [wc]);
ok("写回水彩", (doc.nodes.a.effects ?? []).length === 1 && watercolorEffectOf(doc.nodes.a)?.detail === 5);
applyEffects(doc, ["a"], [{ kind: "watercolor", detail: 12, shadow: 8, texture: 3 }]);
ok("水彩同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && watercolorEffectOf(doc.nodes.a)?.detail === 12);
applyEffects(doc, ["a"], [db]);
ok("水彩 + 干画笔可同栈", (doc.nodes.a.effects ?? []).length === 2 && watercolorOf(doc.nodes.a.effects ?? [])?.detail === 12 && !!dryBrushEffectOf(doc.nodes.a));
applyEffects(doc, ["a"], [pe]);
ok("两条上限：再加水彩把最旧的挤出栈", (doc.nodes.a.effects ?? []).length === 2 && !!posterEdgesOf(doc.nodes.a.effects ?? []) && !watercolorOf(doc.nodes.a.effects ?? []), `${(doc.nodes.a.effects ?? []).length}`);
applyEffects(doc, ["a"], [{ kind: "posterEdges", thickness: 9, intensity: 6, posterize: 9 }]);
ok("海报边缘同类替换 + 栈仍 2 条", (doc.nodes.a.effects ?? []).filter(isPosterEdgesEffect).length === 1 && (doc.nodes.a.effects ?? []).length === 2);
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [
    { kind: "watercolor", detail: 99, shadow: -9, texture: 0 },
    { kind: "dryBrush", detail: 0, length: 40, texture: 9 },
    { kind: "posterEdges", thickness: -3, intensity: 3.4, posterize: 77 },
  ] } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后只剩两条并保留后两条（干画笔被夹）", (() => {
  const e = (loaded.nodes.a.effects ?? [])[0] as { kind: string; detail: number; length: number; texture: number } | undefined;
  return (loaded.nodes.a.effects ?? []).length === 2 && !!e && e.kind === "dryBrush" && e.detail === 1 && e.length === 10 && e.texture === 3;
})());
ok("水彩那条被挤出、海报边缘被夹", (() => {
  const e = (loaded.nodes.a.effects ?? [])[1] as { kind: string; thickness: number; intensity: number; posterize: number } | undefined;
  return !!e && e.kind === "posterEdges" && e.thickness === 0 && e.posterize === 10 && e.intensity === 3;
})());
ok("查找面板能选到三种新效果", FIND_EFFECTS.some(([k, l]) => k === "watercolor" && l === "水彩") && FIND_EFFECTS.some(([k, l]) => k === "dryBrush" && l === "干画笔") && FIND_EFFECTS.some(([k, l]) => k === "posterEdges" && l === "海报边缘"));
ok("取用函数各取自己那条", watercolorOf([wc, db, pe])?.kind === "watercolor" && dryBrushOf([db, pe])?.kind === "dryBrush" && posterEdgesOf([weird(wc), pe])?.posterize === 5);

function weird<T>(v: T): T { return v; }

console.log(`\n第一百二十六批 水彩 / 干画笔 / 海报边缘：${pass} 项通过`);
