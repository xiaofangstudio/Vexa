/** 第一百二十二批冒烟：效果 > 像素化 > 晶格化 / 点状化（夹取、文案、写回、滤镜串、SVG 不还原、载入清洗）。 */
import { applyEffects, clearEffects, crystallizeEffectOf, crystallizeOf, describeEffect, effectCss, isCrystallizeEffect, isPointillizeEffect, normalizeEffects, pointillizeEffectOf, pointillizeOf, svgFilterMarkup, type NodeEffect } from "../src/core/effects";
import {
  PIXEL_CELL_MAX,
  PIXEL_CELL_MIN,
  defaultCrystallize,
  defaultPixelate,
  defaultPointillize,
  describeCrystallize,
  describePointillize,
  normalizeCrystallize,
  normalizePixelCell,
  normalizePointillize,
  pixelateHint,
  pixelateName,
  pixelatePreview,
} from "../src/core/pixelate";
import { defaultFeather } from "../src/core/feather";
import { defaultMosaic } from "../src/core/mosaic";
import { FIND_EFFECTS } from "../src/core/findObjects";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const c = defaultCrystallize();
const p = defaultPointillize();
ok("晶格化默认单元格 10", c.kind === "crystallize" && c.cell === 10);
ok("点状化默认单元格 10", p.kind === "pointillize" && p.cell === 10);
ok("defaultPixelate 按 kind 给默认值", defaultPixelate("pointillize").kind === "pointillize" && defaultPixelate("crystallize").kind === "crystallize");
ok("下限 2（0 与负数都抬到 2）", normalizePixelCell(0) === PIXEL_CELL_MIN && normalizePixelCell(-9) === PIXEL_CELL_MIN);
ok("上限 200", normalizePixelCell(9999) === PIXEL_CELL_MAX);
ok("非数字回退 10", normalizePixelCell(Number.NaN) === 10);
ok("保留一位小数", normalizePixelCell(7.26) === 7.3, `${normalizePixelCell(7.26)}`);
ok("归一不改 kind", normalizeCrystallize({ kind: "crystallize", cell: 9999 }).kind === "crystallize" && normalizePointillize({ kind: "pointillize", cell: 0 }).kind === "pointillize");
ok("describeCrystallize 文案", describeCrystallize({ kind: "crystallize", cell: 12 }) === "晶格化 单元格 12", describeCrystallize({ kind: "crystallize", cell: 12 }));
ok("describePointillize 文案", describePointillize({ kind: "pointillize", cell: 8 }) === "点状化 单元格 8");
ok("pixelatePreview 带单位 px", pixelatePreview(c) === "晶格化 10px" && pixelatePreview(p) === "点状化 10px");
ok("pixelateName", pixelateName("crystallize") === "晶格化" && pixelateName("pointillize") === "点状化");
ok("两种说明不一样", pixelateHint("crystallize") !== pixelateHint("pointillize") && pixelateHint("crystallize").includes("晶体"));
ok("describeEffect 走同一套", describeEffect(c) === describeCrystallize(c) && describeEffect(p) === describePointillize(p));

const list: NodeEffect[] = [c, p];
ok("crystallizeOf / pointillizeOf 各取各的", crystallizeOf(list)?.cell === 10 && pointillizeOf(list)?.cell === 10);
ok("类型守卫互斥", isCrystallizeEffect(c) && !isCrystallizeEffect(p) && isPointillizeEffect(p) && !isPointillizeEffect(c));
ok("effectCss 不把晶格化塞进滤镜", effectCss([c], 1) === "none", effectCss([c], 1));
ok("effectCss 不把点状化塞进滤镜", effectCss([p], 1) === "none");
ok("与羽化同用时也不进 CSS", effectCss([defaultFeather(), c, p], 1) === "none");
ok("SVG 不还原晶格化（不出 filter）", svgFilterMarkup("g1", [c]) === "");
ok("SVG 与投影同用时只留投影", (() => {
  const s = svgFilterMarkup("g2", [c, p, { kind: "dropShadow", dx: 2, dy: 2, blur: 3, color: "#000000", opacity: 0.4 }]);
  return s.includes("feDropShadow") && !s.includes("crystallize") && !s.includes("pointillize");
})());

const doc = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
ok("写回晶格化", applyEffects(doc, ["a"], [c]).applied === 1 && (doc.nodes.a.effects ?? []).length === 1);
applyEffects(doc, ["a"], [{ kind: "crystallize", cell: 40 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && crystallizeEffectOf(doc.nodes.a)?.cell === 40);
applyEffects(doc, ["a"], [p]);
ok("晶格化与点状化可共存", (doc.nodes.a.effects ?? []).length === 2 && !!crystallizeEffectOf(doc.nodes.a) && !!pointillizeEffectOf(doc.nodes.a));
applyEffects(doc, ["a"], [defaultMosaic()]);
ok("上限 2 条，先来的被挤掉", (doc.nodes.a.effects ?? []).length === 2 && !crystallizeEffectOf(doc.nodes.a) && !!pointillizeEffectOf(doc.nodes.a));
ok("不改几何（节点仍是 path）", (doc.nodes.a as Node).kind === "path");
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

// 载入 .vex 时的清洗：马赛克在上一批漏了 normEffect 分支，这里连晶格化 / 点状化一起回归
const loaded = {
  nodes: {
    a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [{ kind: "mosaic", cell: 999 }] },
    b: { id: "b", kind: "path", name: "b", opacity: 1, visible: true, locked: false, effects: [{ kind: "crystallize", cell: 9999 }, { kind: "pointillize", cell: 1 }] },
    d: { id: "d", kind: "path", name: "d", opacity: 1, visible: true, locked: false, effects: [{ kind: "nope" }, { kind: "crystallize", cell: Number.NaN }] },
  },
  root: ["a", "b", "d"],
  artboards: [],
  swatches: [],
  guides: [],
} as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后马赛克还在（上一批回归）", (loaded.nodes.a.effects ?? []).length === 1 && (loaded.nodes.a.effects ?? [])[0].kind === "mosaic");
ok("载入后晶格化夹到 200", (loaded.nodes.b.effects ?? []).some((fx) => fx.kind === "crystallize" && (fx as { cell: number }).cell === 200));
ok("载入后点状化抬到 2", (loaded.nodes.b.effects ?? []).some((fx) => fx.kind === "pointillize" && (fx as { cell: number }).cell === 2));
ok("载入丢掉未知类型，保留晶格化并回退 10", (loaded.nodes.d.effects ?? []).length === 1 && (loaded.nodes.d.effects ?? [])[0].kind === "crystallize" && (loaded.nodes.d.effects ?? [])[0].cell === 10);

ok("查找面板能选到晶格化 / 点状化", FIND_EFFECTS.some(([k, l]) => k === "crystallize" && l === "晶格化") && FIND_EFFECTS.some(([k, l]) => k === "pointillize" && l === "点状化"));

console.log(`\n第一百二十二批 像素化晶格化 / 点状化：${pass} 项通过`);
