/** 第一百二十九批冒烟：效果 > 艺术效果 > 底纹化 / 涂抹棒 / 霓虹灯光（参数、文案、写回、载入清洗、查找可选）。 */
import { applyEffects, clearEffects, describeEffect, effectCss, isTexturizerEffect, isSmudgeStickEffect, isNeonGlowEffect, normalizeEffects, texturizerEffectOf, texturizerOf, smudgeStickEffectOf, smudgeStickOf, neonGlowEffectOf, neonGlowOf, svgFilterMarkup } from "../src/core/effects";
import { defaultTexturizer, describeTexturizer, normalizeTexturizer, texturizerPreview } from "../src/core/texturizer";
import { defaultSmudgeStick, describeSmudgeStick, normalizeSmudgeStick, smudgeStickPreview } from "../src/core/smudgeStick";
import { defaultNeonGlow, describeNeonGlow, neonGlowPreview, normalizeNeonGlow } from "../src/core/neonGlow";
import { FIND_EFFECTS } from "../src/core/findObjects";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const tx = defaultTexturizer();
ok("底纹化默认 纹理 2 / 缩放 4 / 浮雕 5", tx.texture === 2 && tx.scaling === 4 && tx.relief === 5, JSON.stringify(tx));
ok("纹理夹在 1–4", normalizeTexturizer({ ...tx, texture: 0 }).texture === 1 && normalizeTexturizer({ ...tx, texture: 9 }).texture === 4);
ok("缩放夹在 1–10", normalizeTexturizer({ ...tx, scaling: 0 }).scaling === 1 && normalizeTexturizer({ ...tx, scaling: 40 }).scaling === 10);
ok("浮雕夹在 0–10", normalizeTexturizer({ ...tx, relief: -3 }).relief === 0 && normalizeTexturizer({ ...tx, relief: 30 }).relief === 10);
ok("非数字回退默认值", normalizeTexturizer({ ...tx, relief: Number.NaN }).relief === 5);
ok("describeTexturizer 文案", describeTexturizer({ kind: "texturizer", texture: 4, scaling: 7, relief: 9 }) === "底纹化 纹理 砂岩 缩放 7 浮雕 9");
ok("texturizerPreview 文案", texturizerPreview({ kind: "texturizer", texture: 1, scaling: 3, relief: 0 }) === "底纹化 砖 · 缩放 3");
ok("isTexturizerEffect 只认 texturizer", isTexturizerEffect(tx) && !isTexturizerEffect({ kind: "blur", radius: 2 }));
ok("effectCss 放过底纹化", effectCss([tx], 1) === "none");
ok("SVG 不出底纹化 filter", svgFilterMarkup("tx", [tx]) === "");

const ss = defaultSmudgeStick();
ok("涂抹棒默认 长度 6 / 高光 4 / 强度 6", ss.strokeLength === 6 && ss.highlight === 4 && ss.intensity === 6, JSON.stringify(ss));
ok("长度夹在 1–15", normalizeSmudgeStick({ ...ss, strokeLength: 0 }).strokeLength === 1 && normalizeSmudgeStick({ ...ss, strokeLength: 40 }).strokeLength === 15);
ok("高光区域夹在 0–10", normalizeSmudgeStick({ ...ss, highlight: -2 }).highlight === 0 && normalizeSmudgeStick({ ...ss, highlight: 22 }).highlight === 10);
ok("强度夹在 0–10", normalizeSmudgeStick({ ...ss, intensity: -2 }).intensity === 0 && normalizeSmudgeStick({ ...ss, intensity: 30 }).intensity === 10);
ok("describeSmudgeStick 文案", describeSmudgeStick({ kind: "smudgeStick", strokeLength: 9, highlight: 2, intensity: 7 }) === "涂抹棒 长度 9 高光 2 强度 7");
ok("smudgeStickPreview 文案", smudgeStickPreview({ kind: "smudgeStick", strokeLength: 12, highlight: 5, intensity: 3 }) === "涂抹棒 12 长度 · 强度 3");
ok("isSmudgeStickEffect 只认 smudgeStick", isSmudgeStickEffect(ss) && !isSmudgeStickEffect(tx));
ok("SVG 不出涂抹棒 filter", svgFilterMarkup("ss", [ss]) === "");

const ng = defaultNeonGlow();
ok("霓虹灯光默认 大小 8 / 亮度 6 / 色相 190", ng.glowSize === 8 && ng.glowBright === 6 && ng.hue === 190, JSON.stringify(ng));
ok("发光大小夹在 1–20", normalizeNeonGlow({ ...ng, glowSize: 0 }).glowSize === 1 && normalizeNeonGlow({ ...ng, glowSize: 60 }).glowSize === 20);
ok("发光亮度夹在 0–10", normalizeNeonGlow({ ...ng, glowBright: -2 }).glowBright === 0 && normalizeNeonGlow({ ...ng, glowBright: 30 }).glowBright === 10);
ok("色相回绕到 0–359", normalizeNeonGlow({ ...ng, hue: 360 }).hue === 0 && normalizeNeonGlow({ ...ng, hue: 725 }).hue === 0);
ok("describeNeonGlow 文案", describeNeonGlow({ kind: "neonGlow", glowSize: 12, glowBright: 8, hue: 300 }) === "霓虹灯光 大小 12 亮度 8 品红 300°");
ok("neonGlowPreview 文案", neonGlowPreview({ kind: "neonGlow", glowSize: 5, glowBright: 2, hue: 120 }) === "霓虹灯光 5 大小 · 绿 120°");
ok("isNeonGlowEffect 只认 neonGlow", isNeonGlowEffect(ng) && !isNeonGlowEffect(ss));
ok("SVG 不出霓虹灯光 filter", svgFilterMarkup("ng", [ng]) === "");

ok("describeEffect 三支都走各自文案", describeEffect(tx) === describeTexturizer(tx) && describeEffect(ss) === describeSmudgeStick(ss) && describeEffect(ng) === describeNeonGlow(ng));

const doc = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
applyEffects(doc, ["a"], [tx]);
ok("写回底纹化", (doc.nodes.a.effects ?? []).length === 1 && texturizerEffectOf(doc.nodes.a)?.texture === 2);
applyEffects(doc, ["a"], [{ kind: "texturizer", texture: 4, scaling: 10, relief: 10 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && texturizerEffectOf(doc.nodes.a)?.texture === 4);
applyEffects(doc, ["a"], [ss]);
ok("底纹化 + 涂抹棒可同栈", (doc.nodes.a.effects ?? []).length === 2 && texturizerOf(doc.nodes.a.effects ?? [])?.texture === 4 && !!smudgeStickEffectOf(doc.nodes.a));
applyEffects(doc, ["a"], [ng]);
ok("两条上限：霓虹灯光把最旧的挤出栈", (doc.nodes.a.effects ?? []).length === 2 && !!neonGlowOf(doc.nodes.a.effects ?? []) && !texturizerOf(doc.nodes.a.effects ?? []));
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [
    { kind: "texturizer", texture: 99, scaling: 0, relief: -4 },
    { kind: "smudgeStick", strokeLength: -1, highlight: 40, intensity: 3.4 },
    { kind: "neonGlow", glowSize: 99, glowBright: -1, hue: 725 },
  ] } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后只剩两条并保留后两条（涂抹棒被夹）", (() => {
  const e = (loaded.nodes.a.effects ?? [])[0] as { kind: string; strokeLength: number; highlight: number; intensity: number } | undefined;
  return (loaded.nodes.a.effects ?? []).length === 2 && !!e && e.kind === "smudgeStick" && e.strokeLength === 1 && e.highlight === 10 && e.intensity === 3;
})());
ok("霓虹灯光那条被夹到 20/0/0", (() => {
  const e = (loaded.nodes.a.effects ?? [])[1] as { kind: string; glowSize: number; glowBright: number; hue: number } | undefined;
  return !!e && e.kind === "neonGlow" && e.glowSize === 20 && e.glowBright === 0 && e.hue === 0;
})());
ok("查找面板能选到三种新效果", FIND_EFFECTS.some(([k, l]) => k === "texturizer" && l === "底纹化") && FIND_EFFECTS.some(([k, l]) => k === "smudgeStick" && l === "涂抹棒") && FIND_EFFECTS.some(([k, l]) => k === "neonGlow" && l === "霓虹灯光"));
ok("取用函数各取自己那条", texturizerOf([tx, ss, ng])?.kind === "texturizer" && smudgeStickOf([ss, ng])?.kind === "smudgeStick" && neonGlowOf([ng])?.glowSize === 8);
ok("节点类型不变（不改几何）", (doc.nodes.a as { kind: string }).kind === "path" && (loaded.nodes.a as { kind: string }).kind === "path");

console.log(`\n第一百二十九批 底纹化 / 涂抹棒 / 霓虹灯光：${pass} 项通过`);
