/**
 * 对象 > 查找：按类型 / 名称 / 颜色 / 尺寸在当前文档里筛对象。
 *
 * 只读文档，不写节点；对话框与冒烟共用这一份口径。
 * 组的尺寸取全部子对象的并集（跟画布上的选框一致）。
 */
import { nodeBox, unionBox, type Box } from "./geom";
import type { Node, VexaDoc } from "./types";

export type FindKind = "any" | "path" | "text" | "image" | "group" | "symbol";

export const FIND_KINDS: [FindKind, string][] = [
  ["any", "任意对象"],
  ["path", "路径"],
  ["text", "文字"],
  ["image", "图片"],
  ["group", "组"],
  ["symbol", "符号实例"],
];

export interface FindFilter {
  kind: FindKind;
  /** 名称包含（空 = 不限），大小写不敏感 */
  name: string;
  /** 填充色，大写 #RRGGBB 或空 */
  fill: string;
  /** 描边色 */
  stroke: string;
  /** 尺寸下限 / 上限，0 表示不限，单位 px */
  minW: number;
  minH: number;
  maxW: number;
  maxH: number;
  /** 跳过隐藏对象 */
  skipHidden: boolean;
}

export function defaultFind(): FindFilter {
  return { kind: "any", name: "", fill: "", stroke: "", minW: 0, minH: 0, maxW: 0, maxH: 0, skipHidden: true };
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

/** 把任意来源（输入框、localStorage）的过滤条件收敛到合法值。 */
export function normalizeFind(f: Partial<FindFilter> | null | undefined): FindFilter {
  const d = defaultFind();
  const src = f ?? {};
  const kind: FindKind = FIND_KINDS.some(([k]) => k === src.kind) ? (src.kind as FindKind) : d.kind;
  let minW = clampSize(src.minW ?? 0);
  let maxW = clampSize(src.maxW ?? 0);
  let minH = clampSize(src.minH ?? 0);
  let maxH = clampSize(src.maxH ?? 0);
  // 上下限填反了就交换，别让用户看到"永远 0 条"
  if (minW && maxW && minW > maxW) [minW, maxW] = [maxW, minW];
  if (minH && maxH && minH > maxH) [minH, maxH] = [maxH, minH];
  return {
    kind,
    name: (src.name ?? "").trim().slice(0, 60),
    fill: normHex(src.fill ?? ""),
    stroke: normHex(src.stroke ?? ""),
    minW,
    minH,
    maxW,
    maxH,
    skipHidden: src.skipHidden !== undefined ? !!src.skipHidden : d.skipHidden,
  };
}

/** 是否有任何条件（用来区分"全表"与"真的在找"）。 */
export function isEmptyFilter(f: FindFilter): boolean {
  return (
    f.kind === "any" &&
    !f.name &&
    !f.fill &&
    !f.stroke &&
    !f.minW &&
    !f.minH &&
    !f.maxW &&
    !f.maxH &&
    !f.skipHidden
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

/** 按文档顺序（画布从下到上）收集对象，组也作为一条列出。 */
export function collectFindItems(doc: VexaDoc): FindItem[] {
  const out: FindItem[] = [];
  const walk = (ids: string[], depth: number, seen: Set<string>) => {
    for (const id of ids) {
      const n = doc.nodes[id];
      if (!n || seen.has(id)) continue;
      seen.add(id);
      const box = boxOf(doc, n, new Set());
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
      });
      const kids = childrenOf(n);
      if (kids.length) walk(kids, depth + 1, seen);
    }
  };
  walk(doc.root, 0, new Set());
  return out;
}

/** 单条是否命中；组不参与颜色判断（组本身没有填充）。 */
export function matchItem(it: FindItem, f: FindFilter): boolean {
  if (f.kind !== "any" && it.kind !== f.kind) return false;
  if (f.skipHidden && it.hidden) return false;
  if (f.name && !it.name.toLowerCase().includes(f.name.toLowerCase())) return false;
  if (f.fill && !(it.kind !== "group" && hexEq(it.fill, f.fill))) return false;
  if (f.stroke && !(it.kind !== "group" && hexEq(it.stroke, f.stroke))) return false;
  if (f.minW && it.box.w < f.minW) return false;
  if (f.maxW && it.box.w > f.maxW) return false;
  if (f.minH && it.box.h < f.minH) return false;
  if (f.maxH && it.box.h > f.maxH) return false;
  return true;
}

export function findMatches(items: FindItem[], filter: FindFilter): FindItem[] {
  const f = normalizeFind(filter);
  return items.filter((it) => matchItem(it, f));
}

/** 副标题里的一句话条件摘要。 */
export function findSummary(f: FindFilter): string {
  const parts: string[] = [];
  const kindLabel = FIND_KINDS.find(([k]) => k === f.kind)?.[1] ?? "任意对象";
  if (f.kind !== "any") parts.push(kindLabel);
  if (f.name) parts.push(`名称含「${f.name}」`);
  if (f.fill) parts.push(`填充 ${f.fill}`);
  if (f.stroke) parts.push(`描边 ${f.stroke}`);
  if (f.minW || f.maxW) parts.push(`宽 ${f.minW || 0}–${f.maxW || "∞"}`);
  if (f.minH || f.maxH) parts.push(`高 ${f.minH || 0}–${f.maxH || "∞"}`);
  if (f.skipHidden) parts.push("跳过隐藏");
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
