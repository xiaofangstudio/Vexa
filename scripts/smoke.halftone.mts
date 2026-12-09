/** 第一百二十三批冒烟：效果 > 像素化 > 彩色半调；工程文件记住视口。 */
import { applyEffects, clearEffects, describeEffect, effectCss, halftoneEffectOf, halftoneOf, isHalftoneEffect, normalizeEffects, svgFilterMarkup, type NodeEffect } from "../src/core/effects";
import {
  HALFTONE_ANGLES,
  HALFTONE_MAX,
  HALFTONE_MIN,
  defaultHalftone,
  describeHalftone,
  halftonePreview,
  halftoneRadius,
  normalizeHalftone,
} from "../src/core/halftone";
import { FIND_EFFECTS } from "../src/core/findObjects";
import { VIEW_ZOOM_MAX, normalizeVexView, parseVex, parseVexFile, serializeVex, vexViewShowsBoard } from "../src/core/vex";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const fx = defaultHalftone();
ok("默认半径 12、默认四角 15/75/0/45", fx.radius === 12 && String(fx.angles) === String(HALFTONE_ANGLES), String(fx.angles));
ok("半径下限 4（0 与负数都抬到 4）", normalizeHalftone({ ...fx, radius: 0 }).radius === HALFTONE_MIN && normalizeHalftone({ ...fx, radius: -20 }).radius === HALFTONE_MIN);
ok("半径上限 200", normalizeHalftone({ ...fx, radius: 9999 }).radius === HALFTONE_MAX);
ok("半径非数字回退 12", normalizeHalftone({ ...fx, radius: Number.NaN }).radius === 12);
ok("半径保留一位小数", normalizeHalftone({ ...fx, radius: 7.26 }).radius === 7.3, `${normalizeHalftone({ ...fx, radius: 7.26 }).radius}`);
ok("角度跨 360 回绕（370 → 10，-10 → 350）", normalizeHalftone({ ...fx, angles: [370, -10, 0, 45] }).angles[0] === 10 && normalizeHalftone({ ...fx, angles: [370, -10, 0, 45] }).angles[1] === 350);
ok("角度非数字回退默认角", String(normalizeHalftone({ ...fx, angles: [Number.NaN, 75, 0, 45] as [number, number, number, number] }).angles) === String(HALFTONE_ANGLES));
ok("角度缺失整组回退", String(normalizeHalftone({ ...fx, angles: undefined as unknown as [number, number, number, number] }).angles) === String(HALFTONE_ANGLES));
ok("halftoneRadius 与归一一致", halftoneRadius({ ...fx, radius: 9999 }) === HALFTONE_MAX);
ok("describeHalftone 带半径与四角", describeHalftone({ ...fx, radius: 20, angles: [15, 75, 0, 45] }) === "彩色半调 半径 20 圆点 角度 15/75/0/45", describeHalftone({ ...fx, radius: 20, angles: [15, 75, 0, 45] }));
ok("halftonePreview 带 px", halftonePreview(fx) === "彩色半调 12px · 圆点");
ok("describeEffect 走同一套", describeEffect(fx) === describeHalftone(fx));
ok("isHalftoneEffect 只认 halftone", isHalftoneEffect(fx) && !isHalftoneEffect({ kind: "mosaic", cell: 8 }));
ok("effectCss 不把彩色半调塞进滤镜", effectCss([fx], 1) === "none", effectCss([fx], 1));
ok("与羽化、投影同用时只留投影", (() => {
  const s = effectCss([fx, { kind: "blur", radius: 3 }, { kind: "dropShadow", dx: 2, dy: 2, blur: 3, color: "#000000", opacity: 0.5 }], 1);
  return s.includes("drop-shadow") && !s.includes("halftone");
})());
ok("SVG 不还原网点（不出 filter）", svgFilterMarkup("ht", [fx]) === "");

const doc = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
ok("写回彩色半调", applyEffects(doc, ["a"], [fx]).applied === 1 && (doc.nodes.a.effects ?? []).length === 1);
applyEffects(doc, ["a"], [{ kind: "halftone", radius: 40, angles: [15, 75, 0, 45] }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && halftoneEffectOf(doc.nodes.a)?.radius === 40);
applyEffects(doc, ["a"], [{ kind: "mosaic", cell: 12 }]);
ok("可与马赛克同栈", (doc.nodes.a.effects ?? []).length === 2 && !!halftoneOf(doc.nodes.a.effects ?? []));
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [{ kind: "halftone", radius: 9999, angles: [400, 75, 0, 45] }] } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入后半径夹到 200、角度回绕到 40", (() => {
  const e = (loaded.nodes.a.effects ?? [])[0] as { radius: number; angles: number[] } | undefined;
  return !!e && e.radius === HALFTONE_MAX && e.angles[0] === 40;
})());

ok("查找面板能选到彩色半调", FIND_EFFECTS.some(([k, l]) => k === "halftone" && l === "彩色半调"));

/* ---------- 工程文件记住视口 ---------- */
const view = { zoom: 2.5, panX: -320.5, panY: 210.25 };
ok("视口坏数据当没有", normalizeVexView(null) === null && normalizeVexView({ zoom: 0, panX: 0, panY: 0 }) === null && normalizeVexView({ zoom: Number.NaN, panX: 1, panY: 2 }) === null);
ok("视口缩放上限 64", normalizeVexView({ zoom: 999, panX: 0, panY: 0 }) === null);
ok("视口保留三位 / 两位小数", (() => {
  const v = normalizeVexView({ zoom: 2.5137, panX: 12.345, panY: -7.891 });
  return !!v && v.zoom === 2.514 && v.panX === 12.35 && v.panY === -7.89;
})());

const d1 = { name: "视口", nodes: {}, root: [], artboards: [{ id: "a1", name: "画板 1", x: 0, y: 0, w: 800, h: 600, bg: "#fff" }], seq: 1 } as unknown as VexaDoc;
const text = serializeVex(d1, view);
ok("保存时写入视口", text.includes('"view"') && parseVexFile(text).view?.zoom === 2.5);
ok("不带视口保存就没有该字段", !serializeVex(d1).includes('"view"'));
ok("坏视口不写进文件", !serializeVex(d1, { zoom: 0, panX: 0, panY: 0 }).includes('"view"'));
ok("老文件没有视口读到 null", parseVexFile(serializeVex(d1)).view === null);
ok("parseVex 仍然只给文档", parseVex(text).name === "视口");
ok("文档往返内容不变", JSON.stringify(parseVex(text).artboards) === JSON.stringify(d1.artboards));
ok("视口能看见画板", vexViewShowsBoard({ zoom: 1, panX: 40, panY: 30 }, { x: 0, y: 0, w: 800, h: 600 }, { w: 1000, h: 700 }));
ok("画板被拖出屏幕就不还原", !vexViewShowsBoard({ zoom: 1, panX: 5000, panY: 5000 }, { x: 0, y: 0, w: 800, h: 600 }, { w: 1000, h: 700 }));
ok("缩放上限常量可用", VIEW_ZOOM_MAX === 64);

console.log(`\n第一百二十三批 彩色半调 / 视口记忆：${pass} 项通过`);
