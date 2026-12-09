/**
 * 对象 > 查找：按类型 / 名称 / 颜色 / 尺寸在当前文档里筛对象。
 *
 * 只读文档，不写节点；对话框与冒烟共用这一份口径。
 * 组的尺寸取全部子对象的并集（跟画布上的选框一致）。
 */
import { nodeBox, unionBox, type Box } from "./geom";
import { LAYER_TAGS, type LayerTag, type Node, type VexaDoc } from "./types";

export type FindKind = "any" | "path" | "text" | "image" | "group" | "symbol";

export const FIND_KINDS: [FindKind, string][] = [
  ["any", "任意对象"],
  ["path", "路径"],
  ["text", "文字"],
  ["image", "图片"],
  ["group", "组"],
  ["symbol", "符号实例"],
];

/** 效果筛选：任意 / 无效果 / 指定一种效果。 */
export type FindEffect = "any" | "none" | string;

export const FIND_EFFECTS: [FindEffect, string][] = [
  ["any", "任意效果"],
  ["none", "无效果"],
  ["dropShadow", "投影"],
  ["blur", "高斯模糊"],
  ["outerGlow", "外发光"],
  ["innerGlow", "内发光"],
  ["feather", "羽化"],
  ["mosaic", "马赛克"],
  ["crystallize", "晶格化"],
  ["pointillize", "点状化"],
  ["halftone", "彩色半调"],
  ["radialBlur", "径向模糊"],
  ["scribble", "涂抹"],
  ["cutout", "木刻"],
  ["watercolor", "水彩"],
  ["dryBrush", "干画笔"],
  ["posterEdges", "海报边缘"],
  ["plasticWrap", "塑料包装"],
  ["filmGrain", "胶片颗粒"],
  ["fresco", "壁画"],
  ["roughPastels", "粗糙蜡笔"],
  ["sponge", "海绵"],
  ["coloredPencil", "彩色铅笔"],
  ["texturizer", "底纹化"],
  ["smudgeStick", "涂抹棒"],
  ["neonGlow", "霓虹灯光"],
  ["paletteKnife", "调色刀"],
  ["warp", "变形"],
  ["distort", "扭曲和变换"],
  ["shape", "转换为形状"],
  ["transform", "变换副本"],
];

export const EFFECT_NAMES: Record<string, string> = Object.fromEntries(FIND_EFFECTS.filter(([k]) => k !== "any" && k !== "none"));

/** 图层标记筛选：任意 / 未标记 / 指定一种标记色。 */
export type FindTag = "any" | "none" | LayerTag;

export const FIND_TAGS: [FindTag, string][] = [
  ["any", "任意标记"],
  ["none", "未标记"],
  ...LAYER_TAGS.map((t) => [t.id, t.label] as [FindTag, string]),
];

/** 锁定筛选：任意 / 只看锁定 / 只看未锁定。 */
export type FindLock = "any" | "locked" | "unlocked";

export const FIND_LOCKS: [FindLock, string][] = [
  ["any", "任意锁定状态"],
  ["locked", "只看锁定"],
  ["unlocked", "只看未锁定"],
];

/** 结果排序：文档顺序 / 名称 / 面积从大到小 / 层级从深到浅 / 按所属图层。 */
export type FindSort = "doc" | "name" | "area" | "depth" | "layer";

export const FIND_SORTS: [FindSort, string][] = [
  ["doc", "文档顺序"],
  ["name", "名称 A→Z"],
  ["area", "面积从大到小"],
  ["depth", "层级从深到浅"],
  ["layer", "按所属图层"],
];

export interface FindFilter {
  kind: FindKind;
  /** 名称包含（空 = 不限），大小写不敏感 */
  name: string;
  /** 所属图层（最近一层组）名包含 */
  layer: string;
  /** 符号定义的名称包含（只对符号实例生效） */
  symbol: string;
  /** 链接源名称包含（图像地址 / 嵌入标记） */
  link: string;
  /** 图层颜色标记筛选 */
  tag: FindTag;
  /** 锁定状态筛选 */
  lock: FindLock;
  /** 填充色，大写 #RRGGBB 或空 */
  fill: string;
  /** 描边色 */
  stroke: string;
  /** 尺寸下限 / 上限，0 表示不限，单位 px */
  minW: number;
  minH: number;
  maxW: number;
  maxH: number;
  /** 字体名包含（只对文字生效） */
  font: string;
  /** 字号下限 / 上限，0 表示不限 */
  minSize: number;
  maxSize: number;
  /** 效果筛选 */
  effect: FindEffect;
  /** 描边宽度下限 / 上限，0 表示不限 */
  minStroke: number;
  maxStroke: number;
  /** 不透明度百分比下限 / 上限，0 表示不限 */
  minOpacity: number;
  maxOpacity: number;
  /** 跳过隐藏对象 */
  skipHidden: boolean;
  /** 只看隐藏对象（开启时跳过隐藏失效） */
  hiddenOnly: boolean;
  sort: FindSort;
}

export function defaultFind(): FindFilter {
  return {
    kind: "any",
    name: "",
    layer: "",
    symbol: "",
    link: "",
    tag: "any",
    lock: "any",
    fill: "",
    stroke: "",
    minW: 0,
    minH: 0,
    maxW: 0,
    maxH: 0,
    font: "",
    minSize: 0,
    maxSize: 0,
    effect: "any",
    minStroke: 0,
    maxStroke: 0,
    minOpacity: 0,
    maxOpacity: 0,
    skipHidden: true,
    hiddenOnly: false,
    sort: "doc",
  };
}

const HEX6 = /^#?([0-9a-f]{6})$/i;
const HEX3 = /^#?([0-9a-f]{3})$/i;

/** 颜色归一：支持 #abc / abc / #AABBCC，非法返回空串。 */
export function normHex(v: string): string {
  const s = v.trim();
  const m6 = HEX6.exec(s);
  if (m6) return `#${m6[1].toUpperCase()}`;
  const m3 = HEX3.exec(s);
  if (m3) return `#${m3[1].toUpperCase().split("").map((c) => c + c).join("")}`;
  return "";
}

export function hexEq(a: string | null, b: string): boolean {
  const n = normHex(b);
  if (!n) return true;
  return a !== null && a.toUpperCase() === n;
}

const clampSize = (v: number) => (Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0);
const clampPct = (v: number) => (Number.isFinite(v) && v > 0 ? Math.min(100, Math.round(v)) : 0);

/** 把任意来源（输入框、localStorage）的过滤条件收敛到合法值。 */
export function normalizeFind(f: Partial<FindFilter> | null | undefined): FindFilter {
  const d = defaultFind();
  const src = f ?? {};
  const kind: FindKind = FIND_KINDS.some(([k]) => k === src.kind) ? (src.kind as FindKind) : d.kind;
  let minW = clampSize(src.minW ?? 0);
  let maxW = clampSize(src.maxW ?? 0);
  let minH = clampSize(src.minH ?? 0);
  let maxH = clampSize(src.maxH ?? 0);
  let minSize = clampSize(src.minSize ?? 0);
  let maxSize = clampSize(src.maxSize ?? 0);
  let minStroke = clampSize(src.minStroke ?? 0);
  let maxStroke = clampSize(src.maxStroke ?? 0);
  let minOpacity = clampPct(src.minOpacity ?? 0);
  let maxOpacity = clampPct(src.maxOpacity ?? 0);
  // 上下限填反了就交换，别让用户看到"永远 0 条"
  if (minW && maxW && minW > maxW) [minW, maxW] = [maxW, minW];
  if (minH && maxH && minH > maxH) [minH, maxH] = [maxH, minH];
  if (minSize && maxSize && minSize > maxSize) [minSize, maxSize] = [maxSize, minSize];
  if (minStroke && maxStroke && minStroke > maxStroke) [minStroke, maxStroke] = [maxStroke, minStroke];
  if (minOpacity && maxOpacity && minOpacity > maxOpacity) [minOpacity, maxOpacity] = [maxOpacity, minOpacity];
  const effect: FindEffect = FIND_EFFECTS.some(([k]) => k === src.effect) ? (src.effect as FindEffect) : d.effect;
  const sort: FindSort = FIND_SORTS.some(([k]) => k === src.sort) ? (src.sort as FindSort) : d.sort;
  return {
    kind,
    name: (src.name ?? "").trim().slice(0, 60),
    layer: (src.layer ?? "").trim().slice(0, 60),
    symbol: (src.symbol ?? "").trim().slice(0, 60),
    link: (src.link ?? "").trim().slice(0, 60),
    tag: FIND_TAGS.some(([k]) => k === src.tag) ? (src.tag as FindTag) : d.tag,
    lock: FIND_LOCKS.some(([k]) => k === src.lock) ? (src.lock as FindLock) : d.lock,
    fill: normHex(src.fill ?? ""),
    stroke: normHex(src.stroke ?? ""),
    minW,
    minH,
    maxW,
    maxH,
    font: (src.font ?? "").trim().slice(0, 40),
    minSize,
    maxSize,
    effect,
    minStroke,
    maxStroke,
    minOpacity,
    maxOpacity,
    skipHidden: src.skipHidden !== undefined ? !!src.skipHidden : d.skipHidden,
    hiddenOnly: !!src.hiddenOnly,
    sort,
  };
}

/** 是否有任何条件（用来区分"全表"与"真的在找"）。 */
export function isEmptyFilter(f: FindFilter): boolean {
  return (
    f.kind === "any" &&
    !f.name &&
    !f.layer &&
    !f.symbol &&
    !f.link &&
    f.tag === "any" &&
    f.lock === "any" &&
    !f.fill &&
    !f.stroke &&
    !f.minW &&
    !f.minH &&
    !f.maxW &&
    !f.maxH &&
    !f.font &&
    !f.minSize &&
    !f.maxSize &&
    f.effect === "any" &&
    !f.minStroke &&
    !f.maxStroke &&
    !f.minOpacity &&
    !f.maxOpacity &&
    !f.skipHidden &&
    !f.hiddenOnly
  );
}

export interface FindItem {
  id: string;
  name: string;
  kind: Exclude<FindKind, "any">;
  box: Box;
  /** 实色填充的大写十六进制；渐变/图案/无填充为 null */
  fill: string | null;
  stroke: string | null;
  hidden: boolean;
  locked: boolean;
  /** 嵌套层级，0 是顶层 */
  depth: number;
  /** 文字节点字体名，非文字为 null */
  font: string | null;
  /** 文字字号，非文字为 null */
  size: number | null;
  /** 描边宽度，无描边为 0 */
  strokeW: number;
  /** 不透明度百分比 0–100 */
  opacityPct: number;
  /** 效果栈里的效果种类，按顺序 */
  effects: string[];
  /** 最近一层组的名称，顶层为 "" */
  layer: string;
  /** 符号实例引用的符号定义名，非符号为 "" */
  symbol: string;
  /** 图像链接源名：嵌入位图 / 文件名 / URL 末段，缺失为 "缺失" */
  link: string;
  /** 图层颜色标记，未标记为 null */
  tag: LayerTag | null;
}

function paintHex(p: { kind?: string; color?: string } | null | undefined): string | null {
  if (!p || p.kind === "none") return null;
  if (p.kind === "solid") return normHex(p.color ?? "") || null;
  return null;
}

function childrenOf(n: Node): string[] {
  return n.kind === "group" ? n.children : [];
}

/** 组盒：所有子对象的并集，递归下去（跟画布选框同一口径）。 */
function boxOf(doc: VexaDoc, n: Node, seen = new Set<string>()): Box | null {
  if (n.kind !== "group") return nodeBox(n);
  if (seen.has(n.id)) return null;
  seen.add(n.id);
  let b: Box | null = null;
  for (const id of n.children) {
    const c = doc.nodes[id];
    if (!c) continue;
    const cb = boxOf(doc, c, seen);
    if (cb) b = b ? unionBox(b, cb) : cb;
  }
  return b;
}

/** 图像 src 的短名：嵌入数据 URL、远程 URL、本地路径都收敛成一句可搜的字。 */
function linkNameOf(src: string | undefined): string {
  if (!src) return "缺失";
  if (src.startsWith("data:")) return "嵌入位图";
  const clean = src.split("?")[0].split("#")[0];
  const seg = clean.split("/").filter(Boolean).pop() ?? "";
  let name = seg;
  try {
    name = decodeURIComponent(seg);
  } catch {
    name = seg;
  }
  return name || clean.slice(0, 40);
}

/** 按文档顺序（画布从下到上）收集对象，组也作为一条列出。 */
export function collectFindItems(doc: VexaDoc): FindItem[] {
  const out: FindItem[] = [];
  const defs = new Map<string, string>();
  for (const def of doc.symbols ?? []) defs.set(def.id, def.name);
  const walk = (ids: string[], depth: number, seen: Set<string>, layer: string) => {
    for (const id of ids) {
      const n = doc.nodes[id];
      if (!n || seen.has(id)) continue;
      seen.add(id);
      const box = boxOf(doc, n, new Set());
      const anyN = n as unknown as {
        stroke?: { width?: number };
        font?: string;
        size?: number;
        opacity?: number;
        effects?: { kind: string }[];
      };
      out.push({
        id,
        name: n.name || "未命名对象",
        kind: n.kind,
        box: box ?? { x: 0, y: 0, w: 0, h: 0 },
        fill: n.kind === "group" ? null : paintHex((n as any).fill),
        stroke: n.kind === "group" ? null : paintHex((n as any).stroke?.paint),
        hidden: !n.visible,
        locked: !!n.locked,
        depth,
        font: n.kind === "text" ? anyN.font ?? "" : null,
        size: n.kind === "text" ? Number(anyN.size) || 0 : null,
        strokeW: n.kind === "group" ? 0 : Math.max(0, Number(anyN.stroke?.width) || 0),
        opacityPct: Math.round(Math.max(0, Math.min(1, Number(anyN.opacity ?? 1))) * 100),
        effects: Array.isArray(anyN.effects) ? anyN.effects.map((e) => String(e?.kind ?? "")) : [],
        layer,
        symbol: n.kind === "symbol" ? defs.get(n.symbolId) ?? "" : "",
        link: n.kind === "image" ? linkNameOf(n.src) : "",
        tag: (n as { tag?: LayerTag }).tag ?? null,
      });
      const kids = childrenOf(n);
      if (kids.length) walk(kids, depth + 1, seen, n.kind === "group" ? n.name || "未命名组" : layer);
    }
  };
  walk(doc.root, 0, new Set(), "");
  return out;
}

/** 单条是否命中；组不参与颜色判断（组本身没有填充）。 */
export function matchItem(it: FindItem, f: FindFilter): boolean {
  if (f.kind !== "any" && it.kind !== f.kind) return false;
  if (f.hiddenOnly) {
    if (!it.hidden) return false;
  } else if (f.skipHidden && it.hidden) return false;
  if (f.name && !it.name.toLowerCase().includes(f.name.toLowerCase())) return false;
  if (f.layer) {
    if (!it.layer || !it.layer.toLowerCase().includes(f.layer.toLowerCase())) return false;
  }
  if (f.symbol) {
    if (!it.symbol || !it.symbol.toLowerCase().includes(f.symbol.toLowerCase())) return false;
  }
  if (f.link) {
    if (!it.link || !it.link.toLowerCase().includes(f.link.toLowerCase())) return false;
  }
  if (f.tag !== "any") {
    if (f.tag === "none" ? !!it.tag : it.tag !== f.tag) return false;
  }
  if (f.lock !== "any" && (f.lock === "locked") !== it.locked) return false;
  if (f.fill && !(it.kind !== "group" && hexEq(it.fill, f.fill))) return false;
  if (f.stroke && !(it.kind !== "group" && hexEq(it.stroke, f.stroke))) return false;
  if (f.minW && it.box.w < f.minW) return false;
  if (f.maxW && it.box.w > f.maxW) return false;
  if (f.minH && it.box.h < f.minH) return false;
  if (f.maxH && it.box.h > f.maxH) return false;
  // 字体 / 字号只对文字有意义：设了条件就不是文字的一律不命中
  if (f.font) {
    if (it.kind !== "text" || !(it.font ?? "").toLowerCase().includes(f.font.toLowerCase())) return false;
  }
  if (f.minSize || f.maxSize) {
    if (it.kind !== "text") return false;
    const s = it.size ?? 0;
    if (f.minSize && s < f.minSize) return false;
    if (f.maxSize && s > f.maxSize) return false;
  }
  if (f.effect !== "any") {
    if (f.effect === "none") {
      if (it.effects.length) return false;
    } else if (!it.effects.includes(f.effect)) return false;
  }
  if (f.minStroke && it.strokeW < f.minStroke) return false;
  if (f.maxStroke && it.strokeW > f.maxStroke) return false;
  if (f.minOpacity && it.opacityPct < f.minOpacity) return false;
  if (f.maxOpacity && it.opacityPct > f.maxOpacity) return false;
  return true;
}

export function findMatches(items: FindItem[], filter: FindFilter): FindItem[] {
  const f = normalizeFind(filter);
  const hit = items.filter((it) => matchItem(it, f));
  return sortItems(hit, f.sort);
}

/** 结果排序；同值时退回文档顺序（稳定）。 */
export function sortItems(items: FindItem[], sort: FindSort): FindItem[] {
  const out = items.slice();
  if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name, "zh-Hans-CN", { numeric: true }));
  else if (sort === "area") out.sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
  else if (sort === "depth") out.sort((a, b) => b.depth - a.depth);
  else if (sort === "layer") { out.sort((a, b) => a.layer.localeCompare(b.layer, "zh-Hans-CN", { numeric: true })); }
  return out;
}

/** 文档里出现过的字体（去重、排序），给字体下拉用。 */
export function findFonts(items: FindItem[]): string[] {
  const set = new Set<string>();
  for (const it of items) if (it.kind === "text" && it.font) set.add(it.font);
  return [...set].sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
}

/** 一条结果的效果摘要：「投影 + 羽化」/「—」。 */
export function effectsLabel(it: FindItem): string {
  if (!it.effects.length) return "—";
  return it.effects.map((k) => EFFECT_NAMES[k] ?? k).join(" + ");
}

/** 副标题里的一句话条件摘要。 */
export function findSummary(f: FindFilter): string {
  const parts: string[] = [];
  const kindLabel = FIND_KINDS.find(([k]) => k === f.kind)?.[1] ?? "任意对象";
  if (f.kind !== "any") parts.push(kindLabel);
  if (f.name) parts.push(`名称含「${f.name}」`);
  if (f.layer) parts.push(`图层含「${f.layer}」`);
  if (f.symbol) parts.push(`符号含「${f.symbol}」`);
  if (f.link) parts.push(`链接源含「${f.link}」`);
  if (f.tag !== "any") parts.push(f.tag === "none" ? "未标记" : `标记 ${FIND_TAGS.find(([k]) => k === f.tag)?.[1] ?? f.tag}`);
  if (f.lock !== "any") parts.push(f.lock === "locked" ? "只看锁定" : "只看未锁定");
  if (f.fill) parts.push(`填充 ${f.fill}`);
  if (f.stroke) parts.push(`描边 ${f.stroke}`);
  if (f.font) parts.push(`字体含「${f.font}」`);
  if (f.minSize || f.maxSize) parts.push(`字号 ${f.minSize || 0}–${f.maxSize || "∞"}`);
  if (f.effect !== "any") parts.push(f.effect === "none" ? "无效果" : `效果 ${EFFECT_NAMES[f.effect] ?? f.effect}`);
  if (f.minStroke || f.maxStroke) parts.push(`描边宽 ${f.minStroke || 0}–${f.maxStroke || "∞"}`);
  if (f.minOpacity || f.maxOpacity) parts.push(`不透明度 ${f.minOpacity || 0}–${f.maxOpacity || 100}%`);
  if (f.minW || f.maxW) parts.push(`宽 ${f.minW || 0}–${f.maxW || "∞"}`);
  if (f.minH || f.maxH) parts.push(`高 ${f.minH || 0}–${f.maxH || "∞"}`);
  if (f.hiddenOnly) parts.push("只看隐藏");
  else if (f.skipHidden) parts.push("跳过隐藏");
  if (f.sort !== "doc") parts.push(FIND_SORTS.find(([k]) => k === f.sort)?.[1] ?? "");
  return parts.length ? parts.join(" · ") : "未设条件（列出全部对象）";
}

/** 结果行为的一行文字：名称 + 尺寸。 */
export function itemLine(it: FindItem): string {
  const w = Math.round(it.box.w);
  const h = Math.round(it.box.h);
  return `${it.name} · ${w} × ${h}`;
}

/** 结果统计文案。 */
export function findResultLabel(total: number, shown: number): string {
  if (shown > 0) return `${shown} 个匹配`;
  return total > 0 ? `0 / ${total} 个匹配` : "文档里还没有对象";
}

/** 导出成纯文本清单（复制到剪贴板用）：一行一个对象，带类型 / 尺寸 / 字体 / 效果。 */
export function findListText(items: FindItem[], filter: FindFilter): string {
  const kindOf = (k: string) => FIND_KINDS.find(([id]) => id === k)?.[1] ?? k;
  const head = `Vexa 查找清单 · ${items.length} 个对象 · ${findSummary(normalizeFind(filter))}`;
  const rows = items.map((it, i) => {
    const bits = [`${i + 1}. ${it.name}`, kindOf(it.kind), `${Math.round(it.box.w)} × ${Math.round(it.box.h)}`];
    if (it.kind === "text") bits.push(`${it.font || "默认字体"} ${it.size ?? 0}px`);
    if (it.strokeW) bits.push(`描边 ${Math.round(it.strokeW * 10) / 10}px`);
    bits.push(`不透明度 ${it.opacityPct}%`);
    if (it.tag) bits.push(`标记 ${LAYER_TAGS.find((t) => t.id === it.tag)?.label ?? it.tag}`);
    if (it.locked) bits.push("已锁定");
    if (it.effects.length) bits.push(`效果 ${effectsLabel(it)}`);
    return bits.join(" · ");
  });
  return [head, ...rows].join("\n");
}
