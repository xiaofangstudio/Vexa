/** 重新着色图稿（Recolor Artwork）：取色清单、HSB 调整、和谐规则与批量改写。 */
import { normalizeGradStops } from "./paint";
import type { GradStop, LinearGrad, Node, Paint, Stroke, VexaDoc } from "./types";

/* ---------------- 颜色换算 ---------------- */

export interface Hsv {
  /** 色相 0–360 */
  h: number;
  /** 饱和度 0–100 */
  s: number;
  /** 明度 0–100 */
  v: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function parseHex(color: string): [number, number, number] | null {
  const t = color.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(t)) {
    return [parseInt(t[1] + t[1], 16), parseInt(t[2] + t[2], 16), parseInt(t[3] + t[3], 16)];
  }
  if (/^#[0-9a-f]{6}$/.test(t)) {
    return [parseInt(t.slice(1, 3), 16), parseInt(t.slice(3, 5), 16), parseInt(t.slice(5, 7), 16)];
  }
  return null;
}

/** 统一成 #rrggbb 小写；不认识的颜色返回 null（图案/渐变串不参与重着色）。 */
export function normalizeHex(color: string): string | null {
  const rgb = parseHex(color);
  if (!rgb) return null;
  return `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function hexToHsv(color: string): Hsv | null {
  const rgb = parseHex(color);
  if (!rgb) return null;
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 1e-9) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max <= 1e-9 ? 0 : (d / max) * 100, v: max * 100 };
}

export function hsvToHex(hsv: Hsv): string {
  const h = ((hsv.h % 360) + 360) % 360;
  const s = clamp(hsv.s, 0, 100) / 100;
  const v = clamp(hsv.v, 0, 100) / 100;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const seg = Math.floor(h / 60) % 6;
  const table: Array<[number, number, number]> = [
    [c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x],
  ];
  const [r, g, b] = table[seg];
  const to = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** 色相距离（环上最短路径），用于和谐规则里找最近的槽位。 */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

/* ---------------- 取色 ---------------- */

export interface ColorUse {
  /** 规范化 #rrggbb */
  color: string;
  /** 出现的次数：实色每个 paint 记 1，渐变每个色标记 1 */
  count: number;
}

export function colorLabel(hex: string): string {
  return hex.toUpperCase();
}

function eachNode(doc: VexaDoc, ids: string[], fn: (n: Node) => void): void {
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const n = doc.nodes[id];
    if (!n) return;
    fn(n);
    if (n.kind === "group") for (const cid of n.children) walk(cid);
  };
  for (const id of ids) walk(id);
}

function paintColors(p: Paint | Stroke | undefined, out: string[]): void {
  if (!p || p.kind === "none") return;
  if (p.kind === "pattern") return;
  if (p.kind === "solid") {
    const hex = normalizeHex(p.color);
    if (hex) out.push(hex);
    return;
  }
  for (const s of p.grad?.stops ?? []) {
    const hex = normalizeHex(s.color);
    if (hex) out.push(hex);
  }
}

/** 选区内用到的颜色（按次数降序，同次数按出现先后）。 */
export function collectColorUsage(doc: VexaDoc, ids: string[]): ColorUse[] {
  const order: string[] = [];
  const counts = new Map<string, number>();
  eachNode(doc, ids, (n) => {
    const colors: string[] = [];
    if (n.kind === "path") {
      paintColors(n.fill, colors);
      paintColors(n.stroke ?? undefined, colors);
    } else if (n.kind === "text") {
      paintColors(n.fill, colors);
      paintColors(n.stroke ?? undefined, colors);
    }
    for (const item of ("appearance" in n ? n.appearance ?? [] : [])) {
      paintColors(item.fill, colors);
      paintColors(item.stroke, colors);
    }
    for (const c of colors) {
      if (!counts.has(c)) {
        counts.set(c, 0);
        order.push(c);
      }
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  });
  return order
    .map((color) => ({ color, count: counts.get(color) ?? 0 }))
    .sort((a, b) => b.count - a.count);
}

/* ---------------- 和谐规则 ---------------- */

export type Harmony = "none" | "complement" | "split" | "triad" | "tetrad" | "analogous" | "monochrome";

export const HARMONY_LABELS: Array<[Harmony, string]> = [
  ["none", "不对齐"],
  ["complement", "互补"],
  ["split", "分割互补"],
  ["triad", "三角"],
  ["tetrad", "四角"],
  ["analogous", "邻近"],
  ["monochrome", "单色"],
];

/** 每组和谐的色相偏移（相对基色，0–360）。 */
export const HARMONY_OFFSETS: Record<Harmony, number[]> = {
  none: [],
  complement: [0, 180],
  split: [0, 150, 210],
  triad: [0, 120, 240],
  tetrad: [0, 90, 180, 270],
  analogous: [0, 30, 60],
  monochrome: [0],
};

/** 把色相吸附到最近的和諧槽位（基色 + 偏移，允许整圈平移）。 */
export function snapHue(hue: number, base: number, offsets: number[]): number {
  if (!offsets.length) return hue;
  let best = hue;
  let bestD = Infinity;
  for (let turn = -360; turn <= 720; turn += 360) {
    for (const off of offsets) {
      const cand = ((base + off + turn) % 360 + 360) % 360;
      const d = hueDistance(hue, cand);
      if (d < bestD - 1e-9) {
        bestD = d;
        best = cand;
      }
    }
  }
  return best;
}

/* ---------------- 映射 ---------------- */

export interface HsvOverride {
  h?: number;
  s?: number;
  v?: number;
}

export interface RecolorAdjust {
  /** 全局色相旋转 -180–180 */
  hue: number;
  /** 全局饱和度增减 -100–100 */
  sat: number;
  /** 全局明度增减 -100–100 */
  bright: number;
  harmony: Harmony;
  /** 和谐基色（通常是选中的那一色）；缺省用清单第一色 */
  base?: string;
}

/** 单个颜色的最终色：先套单色覆盖，再吸和諧槽位，最后加全局增减。 */
export function recolorOne(color: string, adjust: RecolorAdjust, override?: HsvOverride, baseHue?: number): string {
  const hsv = hexToHsv(color);
  if (!hsv) return color;
  const start: Hsv = {
    h: override?.h ?? hsv.h,
    s: override?.s ?? hsv.s,
    v: override?.v ?? hsv.v,
  };
  const offsets = HARMONY_OFFSETS[adjust.harmony];
  const anchorHue = baseHue ?? (adjust.base ? hexToHsv(adjust.base)?.h : undefined);
  const anchored = offsets.length && anchorHue !== undefined ? { ...start, h: snapHue(start.h, anchorHue, offsets) } : start;
  return hsvToHex({
    h: anchored.h + adjust.hue,
    s: anchored.s + adjust.sat,
    v: anchored.v + adjust.bright,
  });
}

export function buildRecolorMap(
  colors: string[],
  adjust: RecolorAdjust,
  overrides: Record<string, HsvOverride> = {},
): Record<string, string> {
  const baseHex = adjust.base ?? colors[0];
  const baseHue = baseHex ? hexToHsv(baseHex)?.h : undefined;
  const map: Record<string, string> = {};
  for (const c of colors) map[c] = recolorOne(c, adjust, overrides[c], baseHue);
  return map;
}

/* ---------------- 写入文档 ---------------- */

export interface RecolorResult {
  /** 被改写的实色 paint 数 */
  paints: number;
  /** 被改写的渐变色标数 */
  stops: number;
}

function applyPaint(p: Paint | undefined, map: Record<string, string>, stats: RecolorResult): void {
  if (!p || p.kind === "none" || p.kind === "pattern") return;
  if (p.kind === "solid") {
    const hex = normalizeHex(p.color);
    const next = hex ? map[hex] : undefined;
    if (next && next !== hex) {
      p.color = next;
      delete p.swatch; // 重新着色后不再跟随原色板
      stats.paints++;
    }
    return;
  }
  applyGrad(p, map, stats);
}

/** 渐变（填充或描边共用）：逐色标换色，保留 offset / alpha / midpoint。 */
function applyGrad(holder: { grad?: LinearGrad; color: string }, map: Record<string, string>, stats: RecolorResult): void {
  const stops = holder.grad?.stops;
  if (!stops?.length) return;
  let touched = false;
  const nextStops: GradStop[] = stops.map((s) => {
    const hex = normalizeHex(s.color);
    const next = hex ? map[hex] : undefined;
    if (next && next !== hex) {
      touched = true;
      stats.stops++;
      return { ...s, color: next };
    }
    return s;
  });
  if (touched) {
    holder.grad!.stops = normalizeGradStops(nextStops, holder.color ?? "#000000");
    holder.color = holder.grad!.stops[0].color;
  }
}

function applyStroke(s: Stroke | undefined, map: Record<string, string>, stats: RecolorResult): void {
  if (!s) return;
  if (s.kind === "solid") {
    const hex = normalizeHex(s.color);
    const next = hex ? map[hex] : undefined;
    if (next && next !== hex) {
      s.color = next;
      delete s.swatch;
      stats.paints++;
    }
    return;
  }
  applyGrad(s, map, stats);
}

/** 按映射改写选区内所有填充 / 描边 / 外观栈 / 渐变色标。 */
export function applyRecolor(doc: VexaDoc, ids: string[], map: Record<string, string>): RecolorResult {
  const stats: RecolorResult = { paints: 0, stops: 0 };
  eachNode(doc, ids, (n) => {
    if (n.kind === "path") {
      applyPaint(n.fill, map, stats);
      applyStroke(n.stroke ?? undefined, map, stats);
    } else if (n.kind === "text") {
      applyPaint(n.fill, map, stats);
      applyStroke(n.stroke ?? undefined, map, stats);
    }
    for (const item of ("appearance" in n ? n.appearance ?? [] : [])) {
      applyPaint(item.fill, map, stats);
      applyStroke(item.stroke, map, stats);
    }
  });
  return stats;
}

/* ---------------- 色轮几何 ---------------- */

/** 色轮上色相 → 角度（0° 在正上方，顺时针走），饱和度 → 半径比例 0–1。 */
export function hsvToWheel(hsv: Hsv, radius: number): { x: number; y: number } {
  const rad = ((hsv.h - 90) * Math.PI) / 180;
  const r = (clamp(hsv.s, 0, 100) / 100) * radius;
  return { x: Math.cos(rad) * r, y: Math.sin(rad) * r };
}

/** 色轮点击点 → 色相 / 饱和度（明度由调用方给）。 */
export function wheelToHsv(dx: number, dy: number, radius: number, v = 100): Hsv {
  const len = Math.hypot(dx, dy);
  const rad = Math.atan2(dy, dx);
  const h = ((rad * 180) / Math.PI + 90 + 360) % 360;
  const s = radius > 0 ? clamp((len / radius) * 100, 0, 100) : 0;
  return { h, s, v };
}
