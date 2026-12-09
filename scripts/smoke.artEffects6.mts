/** 第一百三十批冒烟：调色刀、彩色半调网点形状、查找按图层 / 符号 / 链接源。 */
import { applyEffects, clearEffects, describeEffect, effectCss, isPaletteKnifeEffect, normalizeEffects, paletteKnifeEffectOf, paletteKnifeOf, svgFilterMarkup } from "../src/core/effects";
import { defaultPaletteKnife, describePaletteKnife, normalizePaletteKnife, paletteKnifePreview } from "../src/core/paletteKnife";
import { HALFTONE_SHAPES, defaultHalftone, describeHalftone, halftonePreview, halftoneShapeLabel, normalizeHalftone } from "../src/core/halftone";
import { FIND_EFFECTS, collectFindItems, defaultFind, findMatches, findSummary, normalizeFind } from "../src/core/findObjects";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

// —— 调色刀 ——
const pk = defaultPaletteKnife();
ok("调色刀默认 大小 8 / 细节 2 / 软化 5", pk.strokeSize === 8 && pk.strokeDetail === 2 && pk.softness === 5, JSON.stringify(pk));
ok("描边大小夹在 1–50", normalizePaletteKnife({ ...pk, strokeSize: 0 }).strokeSize === 1 && normalizePaletteKnife({ ...pk, strokeSize: 99 }).strokeSize === 50);
ok("描边细节夹在 1–3", normalizePaletteKnife({ ...pk, strokeDetail: 0 }).strokeDetail === 1 && normalizePaletteKnife({ ...pk, strokeDetail: 8 }).strokeDetail === 3);
ok("软化度夹在 0–15", normalizePaletteKnife({ ...pk, softness: -4 }).softness === 0 && normalizePaletteKnife({ ...pk, softness: 40 }).softness === 15);
ok("非数字回退默认值", normalizePaletteKnife({ ...pk, strokeSize: Number.NaN }).strokeSize === 8);
ok("describePaletteKnife 文案", describePaletteKnife({ kind: "paletteKnife", strokeSize: 22, strokeDetail: 3, softness: 9 }) === "调色刀 描边大小 22 细节 3 软化 9");
ok("paletteKnifePreview 文案", paletteKnifePreview({ kind: "paletteKnife", strokeSize: 30, strokeDetail: 1, softness: 2 }) === "调色刀 30 大小 · 软化 2");
ok("isPaletteKnifeEffect 只认 paletteKnife", isPaletteKnifeEffect(pk) && !isPaletteKnifeEffect({ kind: "blur", radius: 2 }));
ok("effectCss 放过调色刀", effectCss([pk], 1) === "none");
ok("SVG 不出调色刀 filter", svgFilterMarkup("pk", [pk]) === "");
ok("describeEffect 走调色刀文案", describeEffect(pk) === describePaletteKnife(pk));
ok("查找面板能选到调色刀", FIND_EFFECTS.some(([k, l]) => k === "paletteKnife" && l === "调色刀"));

// —— 彩色半调网点形状 ——
ok("半调默认圆点", defaultHalftone().shape === "round");
ok("四种网点形状可选", HALFTONE_SHAPES.length === 4 && HALFTONE_SHAPES.map(([k]) => k).join(",") === "round,square,line,diamond");
ok("非法形状回退圆点", normalizeHalftone({ ...defaultHalftone(), shape: "star" as never }).shape === "round");
ok("形状中文名", halftoneShapeLabel("square") === "方块" && halftoneShapeLabel("line") === "线条" && halftoneShapeLabel("diamond") === "菱形");
ok("describeHalftone 带形状", describeHalftone({ ...defaultHalftone(), shape: "diamond", radius: 20 }) === "彩色半调 半径 20 菱形 角度 15/75/0/45");
ok("halftonePreview 带形状", halftonePreview({ ...defaultHalftone(), shape: "line", radius: 9 }) === "彩色半调 9px · 线条");
ok("调色刀 + 半调可同栈并保留形状", (() => {
  const d = { nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } }, root: ["a"], artboards: [], swatches: [], guides: [] } as unknown as VexaDoc;
  applyEffects(d, ["a"], [{ ...defaultHalftone(), shape: "square" }, pk]);
  return (d.nodes.a.effects ?? []).length === 2 && (d.nodes.a.effects ?? [])[0].kind === "halftone" && (d.nodes.a.effects ?? [])[1].kind === "paletteKnife";
})());

// —— 写回 / 栈上限 / 载入清洗 ——
const doc = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
applyEffects(doc, ["a"], [pk]);
ok("写回调色刀", (doc.nodes.a.effects ?? []).length === 1 && paletteKnifeEffectOf(doc.nodes.a)?.strokeSize === 8);
applyEffects(doc, ["a"], [{ kind: "paletteKnife", strokeSize: 40, strokeDetail: 3, softness: 12 }]);
ok("同类替换不叠加", (doc.nodes.a.effects ?? []).length === 1 && paletteKnifeEffectOf(doc.nodes.a)?.strokeSize === 40);
ok("取用函数取到调色刀", paletteKnifeOf(doc.nodes.a.effects ?? [])?.softness === 12);
ok("清空效果", clearEffects(doc, ["a"]) === 1 && !doc.nodes.a.effects);

const loaded = {
  nodes: { a: { id: "a", kind: "path", name: "a", opacity: 1, visible: true, locked: false, effects: [
    { kind: "halftone", radius: 9, angles: [15, 75, 0, 45], shape: "line" },
    { kind: "paletteKnife", strokeSize: 99, strokeDetail: -1, softness: 40 },
  ] } },
  root: ["a"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;
normalizeEffects(loaded);
ok("载入清洗保留半调形状与夹过的调色刀", (() => {
  const list = loaded.nodes.a.effects ?? [];
  const h = list[0] as { kind: string; shape: string; radius: number } | undefined;
  const k = list[1] as { kind: string; strokeSize: number; strokeDetail: number; softness: number } | undefined;
  return list.length === 2 && !!h && h.kind === "halftone" && h.shape === "line" && h.radius === 9 && !!k && k.kind === "paletteKnife" && k.strokeSize === 50 && k.strokeDetail === 1 && k.softness === 15;
})());

// —— 查找：图层 / 符号 / 链接源 ——
const findDoc = {
  nodes: {
    g1: { id: "g1", kind: "group", name: "封面组", children: ["sym", "p"], visible: true, locked: false, opacity: 1 },
    sym: { id: "sym", kind: "symbol", name: "星星副本", symbolId: "s1", x: 10, y: 10, w: 100, h: 100, visible: true, locked: false, opacity: 1 },
    p: { id: "p", kind: "path", name: "圆", visible: true, locked: false, opacity: 1, subpaths: [{
      anchors: [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 40 }, { x: 0, y: 40 }],
      closed: true,
    }] },
    img: { id: "img", kind: "image", name: "照片", src: "https://cdn.example.com/assets/logo%20mark.png?v=2", x: 0, y: 0, w: 50, h: 50, visible: true, locked: false, opacity: 1 },
    emb: { id: "emb", kind: "image", name: "嵌入", src: "data:image/png;base64,AAA", x: 0, y: 0, w: 50, h: 50, visible: true, locked: false, opacity: 1 },
  },
  root: ["g1", "img", "emb"], artboards: [], swatches: [], guides: [],
  symbols: [{ id: "s1", name: "星星符号", w: 100, h: 100, nodes: {}, root: [] }],
} as unknown as VexaDoc;
const items = collectFindItems(findDoc);
ok("五项对象全都收到", items.length === 5, String(items.length));
ok("组名与子对象都带所属图层", items.find((i) => i.id === "p")?.layer === "封面组" && items.find((i) => i.id === "g1")?.layer === "");
ok("符号实例带定义名", items.find((i) => i.id === "sym")?.symbol === "星星符号" && items.find((i) => i.id === "p")?.symbol === "");
ok("链接源取 URL 末段并解码", items.find((i) => i.id === "img")?.link === "logo mark.png");
ok("嵌入位图标成嵌入位图", items.find((i) => i.id === "emb")?.link === "嵌入位图");
const fLayer = { ...defaultFind(), layer: "封面" };
ok("按图层名筛到子对象（组自身在顶层不算）", findMatches(items, fLayer).map((i) => i.id).sort().join(",") === "p,sym");
const fSym = { ...defaultFind(), symbol: "星星" };
ok("按符号名筛到实例", findMatches(items, fSym).map((i) => i.id).join(",") === "sym");
const fLink = { ...defaultFind(), link: "logo" };
ok("按链接源筛到图像", findMatches(items, fLink).map((i) => i.id).join(",") === "img");
const fEmb = { ...defaultFind(), link: "嵌入" };
ok("嵌入式图像也能按链接源筛", findMatches(items, fEmb).map((i) => i.id).join(",") === "emb");
ok("三个新条件不影响空表", findMatches(items, { ...defaultFind() }).length === 5);
ok("新条件进摘要文案", (() => {
  const s = findSummary(normalizeFind({ layer: "封面", symbol: "星星", link: "logo" }));
  return s.includes("图层含「封面」") && s.includes("符号含「星星」") && s.includes("链接源含「logo」");
})());
ok("条件归一裁掉前后空格", normalizeFind({ layer: "  封面 " }).layer === "封面");
ok("全空条件仍算空表", findMatches(items, normalizeFind({ layer: "", symbol: "", link: "" })).length === 5);

console.log(`\n第一百三十批 调色刀 / 网点形状 / 查找扩展：${pass} 项通过`);
