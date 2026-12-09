/** 第一百二十七批冒烟：效果 > 艺术效果 > 塑料包装 / 胶片颗粒 / 壁画（参数、文案、写回、载入清洗、查找可选）。 */
import { applyEffects, clearEffects, describeEffect, effectCss, isPlasticWrapEffect, isFilmGrainEffect, isFrescoEffect, normalizeEffects, plasticWrapEffectOf, plasticWrapOf, filmGrainEffectOf, filmGrainOf, frescoEffectOf, frescoOf, svgFilterMarkup } from "../src/core/effects";
import { defaultPlasticWrap, describePlasticWrap, normalizePlasticWrap, plasticWrapBlur, plasticWrapPreview } from "../src/core/plasticWrap";
import { defaultFilmGrain, describeFilmGrain, filmGrainPreview, normalizeFilmGrain } from "../src/core/filmGrain";
import { defaultFresco, describeFresco, frescoCell, frescoPreview, normalizeFresco } from "../src/core/fresco";
import { FIND_EFFECTS } from "../src/core/findObjects";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const pw = defaultPlasticWrap();
ok("塑料包装默认 高光 12 / 细节 8 / 平滑 8", pw.highlight === 12 && pw.detail === 8 && pw.smoothness === 8, JSON.stringify(pw));
ok("高光夹在 0–20", normalizePlasticWrap({ ...pw, highlight: -4 }).highlight === 0 && normalizePlasticWrap({ ...pw, highlight: 40 }).highlight === 20);
ok("细节夹在 1–15", normalizePlasticWrap({ ...pw, detail: 0 }).detail === 1 && normalizePlasticWrap({ ...pw, detail: 99 }).detail === 15);
ok("平滑夹在 1–15", normalizePlasticWrap({ ...pw, smoothness: -2 }).smoothness === 1 && normalizePlasticWrap({ ...pw, smoothness: 80 }).smoothness === 15);
ok("非数字回退默认值", normalizePlasticWrap({ ...pw, highlight: Number.NaN }).highlight === 12);
ok("plasticWrapBlur：细 15 → 0", plasticWrapBlur({ ...pw, detail: 15 }) === 0 && Math.abs(plasticWrapBlur({ ...pw, detail: 1 }) - 3) < 1e-9);
ok("describePlasticWrap 文案", describePlasticWrap({ kind: "plasticWrap", highlight: 9, detail: 6, smoothness: 4 }) === "塑料包装 高光 9 细节 6 平滑 4", describePlasticWrap({ kind: "plasticWrap", highlight: 9, detail: 6, smoothness: 4 }));
ok("plasticWrapPreview 文案", plasticWrapPreview({ kind: "plasticWrap", highlight: 15, detail: 5, smoothness: 6 }) === "塑料包装 高光 15 · 平滑 6");
ok("isPlasticWrapEffect 只认 plasticWrap", isPlasticWrapEffect(pw) && !isPlasticWrapEffect({ kind: "blur", radius: 2 }));
ok("effectCss 放过塑料包装", effectCss([pw], 1) === "none");
ok("SVG 不出塑料包装 filter", svgFilterMarkup("pw", [pw]) === "");

const fg = defaultFilmGrain();
ok("胶片颗粒默认 8 / 4 / 6", fg.grain === 8 && fg.highlight === 4 && fg.intensity === 6, JSON.stringify(fg));
ok("颗粒夹在 0–20", normalizeFilmGrain({ ...fg, grain: -3 }).grain === 0 && normalizeFilmGrain({ ...fg, grain: 60 }).grain === 20);
ok("高光区域夹在 0–10", normalizeFilmGrain({ ...fg, highlight: -2 }).highlight === 0 && normalizeFilmGrain({ ...fg, highlight: 22 }).highlight === 10);
ok("强度夹在 0–10", normalizeFilmGrain({ ...fg, intensity: -2 }).intensity === 0 && normalizeFilmGrain({ ...fg, intensity: 30 }).intensity === 10);
ok("describeFilmGrain 文案", describeFilmGrain({ kind: "filmGrain", grain: 12, highlight: 3, intensity: 8 }) === "胶片颗粒 颗粒 12 高光 3 强度 8");
ok("filmGrainPreview 文案", filmGrainPreview({ kind: "filmGrain", grain: 5, highlight: 7, intensity: 2 }) === "胶片颗粒 5 颗粒 · 强度 2");
ok("isFilmGrainEffect 只认 filmGrain", isFilmGrainEffect(fg) && !isFilmGrainEffect(pw));
ok("SVG 不出胶片颗粒 filter", svgFilterMarkup("fg", [fg]) === "");

const fr = defaultFresco();
ok("壁画默认 画笔 3 / 细节 8 / 纹理 2", fr.brushSize === 3 && fr.detail === 8 && fr.texture === 2, JSON.stringify(fr));
ok("画笔大小夹在 1–10", normalizeFresco({ ...fr, brushSize: 0 }).brushSize === 1 && normalizeFresco({ ...fr, brushSize: 40 }).brushSize === 10);
ok("细节夹在 1–15", normalizeFresco({ ...fr, detail: 0 }).detail === 1 && normalizeFresco({ ...fr, detail: 50 }).detail === 15);
ok("纹理夹在 1–3", normalizeFresco({ ...fr, texture: 0 }).texture === 1 && normalizeFresco({ ...fr, texture: 9 }).texture === 3);
ok("frescoCell = 画笔 × 2", frescoCell({ ...fr, brushSize: 1 }) === 2 && frescoCell({ ...fr, brushSize: 10 }) === 20);
ok("describeFresco 文案", describeFresco({ kind: "fresco", brushSize: 5, detail: 9, texture: 3 }) === "壁画 画笔 5 细节 9 纹理 3");
ok("frescoPreview 文案", frescoPreview({ kind: "fresco", brushSize: 7, detail: 4, texture: 1 }) === "壁画 画笔 7 · 纹理 1");
ok("isFrescoEffect 只认 fresco", isFrescoEffect(fr) && !isFrescoEffect(fg));
ok("SVG 不出壁画 filter", svgFilterMarkup("fr", [fr]) === "");

ok("describeEffect 三支都走各自文案", describeEffect(pw) === describePlasticWrap(pw) && describeEffect(fg) === describeFilmGrain(fg) && describeEffect(fr) === describeFresco(fr));

const doc = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
applyEffects(doc, ["a"], [pw]);
ok("写回塑料包装", (doc.nodes.a.effects ?? []).length === 1 && plasticWrapEffectOf(doc.nodes.a)?.highlight === 12);
applyEffects(doc, ["a"], [{ kind: "plasticWrap", highlight: 20, detail: 3, smoothness: 15 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && plasticWrapEffectOf(doc.nodes.a)?.highlight === 20);
applyEffects(doc, ["a"], [fg]);
ok("塑料包装 + 胶片颗粒可同栈", (doc.nodes.a.effects ?? []).length === 2 && plasticWrapOf(doc.nodes.a.effects ?? [])?.highlight === 20 && !!filmGrainEffectOf(doc.nodes.a));
applyEffects(doc, ["a"], [fr]);
ok("两条上限：壁画把最旧的挤出栈", (doc.nodes.a.effects ?? []).length === 2 && !!frescoOf(doc.nodes.a.effects ?? []) && !plasticWrapOf(doc.nodes.a.effects ?? []));
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [
    { kind: "plasticWrap", highlight: 99, detail: 0, smoothness: -4 },
    { kind: "filmGrain", grain: -1, highlight: 40, intensity: 3.4 },
    { kind: "fresco", brushSize: 99, detail: 0, texture: 9 },
  ] } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后只剩两条并保留后两条（胶片颗粒被夹）", (() => {
  const e = (loaded.nodes.a.effects ?? [])[0] as { kind: string; grain: number; highlight: number; intensity: number } | undefined;
  return (loaded.nodes.a.effects ?? []).length === 2 && !!e && e.kind === "filmGrain" && e.grain === 0 && e.highlight === 10 && e.intensity === 3;
})());
ok("壁画那条被夹到 10/1/3", (() => {
  const e = (loaded.nodes.a.effects ?? [])[1] as { kind: string; brushSize: number; detail: number; texture: number } | undefined;
  return !!e && e.kind === "fresco" && e.brushSize === 10 && e.detail === 1 && e.texture === 3;
})());
ok("查找面板能选到三种新效果", FIND_EFFECTS.some(([k, l]) => k === "plasticWrap" && l === "塑料包装") && FIND_EFFECTS.some(([k, l]) => k === "filmGrain" && l === "胶片颗粒") && FIND_EFFECTS.some(([k, l]) => k === "fresco" && l === "壁画"));
ok("取用函数各取自己那条", plasticWrapOf([pw, fg, fr])?.kind === "plasticWrap" && filmGrainOf([fg, fr])?.kind === "filmGrain" && frescoOf([fr])?.brushSize === 3);
ok("节点类型不变（不改几何）", (doc.nodes.a as { kind: string }).kind === "path" && (loaded.nodes.a as { kind: string }).kind === "path");

console.log(`\n第一百二十七批 塑料包装 / 胶片颗粒 / 壁画：${pass} 项通过`);
