/**
 * 封套扭曲 · 用变形建立（对象 > 封套扭曲 > 用变形建立）。
 * Illustrator 的封套是活动对象；这里按「确定即写入锚点」处理，撤销可回退。
 */
import { nodeBox, type Box } from "./geom";
import type { Anchor, Node, PathNode, Pt, VexaDoc } from "./types";

export type WarpStyle =
  | "arc"
  | "arch"
  | "bulge"
  | "shell"
  | "flag"
  | "wave"
  | "fish"
  | "rise"
  | "fisheye"
  | "inflate"
  | "squeeze"
  | "twist";

export const WARP_LABELS: [WarpStyle, string][] = [
  ["arc", "弧形"],
  ["arch", "拱形"],
  ["bulge", "凸起"],
  ["shell", "贝壳"],
  ["flag", "旗形"],
  ["wave", "波浪"],
  ["fish", "鱼形"],
  ["rise", "上升"],
  ["fisheye", "鱼眼"],
  ["inflate", "膨胀"],
  ["squeeze", "挤压"],
  ["twist", "扭转"],
];

export interface WarpOptions {
  style: WarpStyle;
  /** 弯曲 -100..100（%） */
  bend: number;
  /** 水平扭曲 -100..100 */
  distH: number;
  /** 垂直扭曲 -100..100 */
  distV: number;
}

export function defaultWarp(): WarpOptions {
  return { style: "arc", bend: 50, distH: 0, distV: 0 };
}

function clamp(n: number, min: number, max: number, fallback = 0): number {
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeWarp(opt: WarpOptions): WarpOptions {
  return {
    style: WARP_LABELS.some(([id]) => id === opt.style) ? opt.style : "arc",
    bend: clamp(opt.bend, -100, 100),
    distH: clamp(opt.distH, -100, 100),
    distV: clamp(opt.distV, -100, 100),
  };
}

/**
 * 归一化坐标 (u,v) ∈ [0,1] → 位移 (dx,dy)，单位是包围盒宽/高的比例。
 * 所有项都乘了 bend / dist，所以 bend=0 且两个扭曲为 0 时是恒等变换。
 */
export function warpOffset(u: number, v: number, opt: WarpOptions): Pt {
  const o = normalizeWarp(opt);
  const b = o.bend / 100;
  const dh = o.distH / 100;
  const dv = o.distV / 100;
  const cx = u - 0.5;
  const cy = v - 0.5;
  const r = Math.min(1, Math.hypot(cx, cy) * 2);
  let dx = 0;
  let dy = 0;
  switch (o.style) {
    case "arc":
      dy = -b * 0.5 * (1 - (2 * u - 1) ** 2);
      break;
    case "arch":
      dy = -b * 0.55 * Math.sin(Math.PI * u) * (0.35 + 0.65 * (1 - v));
      break;
    case "bulge": {
      const k = 1 + b * 0.7 * (1 - r * r);
      dx = cx * (k - 1) * 2;
      dy = cy * (k - 1) * 2;
      break;
    }
    case "inflate": {
      const k = 1 + b * 0.55 * (1 - r);
      dx = cx * (k - 1) * 2;
      dy = cy * (k - 1) * 2;
      break;
    }
    case "shell":
      dy = -b * 0.5 * (1 - (2 * u - 1) ** 2);
      dx = b * 0.25 * cx * (1 - (2 * v - 1) ** 2);
      break;
    case "flag":
      dy = -b * 0.35 * Math.sin(Math.PI * 2 * u) * (0.4 + 0.6 * v);
      break;
    case "wave":
      dy = -b * 0.32 * Math.sin(Math.PI * 2 * u + Math.PI * v);
      break;
    case "fish":
      dx = -b * 0.5 * cx * (1 - (2 * v - 1) ** 2);
      dy = b * 0.18 * cy * (1 - (2 * u - 1) ** 2);
      break;
    case "rise":
      dy = -b * 0.45 * u;
      break;
    case "fisheye": {
      const k = 1 - b * 0.55 * (1 - r * r);
      dx = cx * (k - 1) * 2;
      dy = cy * (k - 1) * 2;
      break;
    }
    case "squeeze":
      dx = cx * b * 0.6 * (1 - (2 * v - 1) ** 2);
      break;
    case "twist": {
      const a = b * Math.PI * 0.9 * (0.5 - r * 0.5);
      dx = cx * Math.cos(a) - cy * Math.sin(a) - cx;
      dy = cx * Math.sin(a) + cy * Math.cos(a) - cy;
      break;
    }
    default:
      break;
  }
  if (dh) dx += dh * 0.5 * Math.sin(Math.PI * v);
  if (dv) dy += dv * 0.5 * Math.sin(Math.PI * u);
  return { x: dx, y: dy };
}

/** 文档坐标点经封套变形后的位置。包围盒退化时保持不变。 */
export function warpPoint(p: Pt, box: Box, opt: WarpOptions): Pt {
  if (!(box.w > 0) || !(box.h > 0)) return { x: p.x, y: p.y };
  const u = (p.x - box.x) / box.w;
  const v = (p.y - box.y) / box.h;
  const d = warpOffset(u, v, opt);
  return { x: p.x + d.x * box.w, y: p.y + d.y * box.h };
}

export function isIdentityWarp(opt: WarpOptions): boolean {
  const o = normalizeWarp(opt);
  return o.bend === 0 && o.distH === 0 && o.distV === 0;
}

export interface WarpResult {
  /** 被改写的路径数 */
  paths: number;
  /** 被改写的锚点数 */
  anchors: number;
  /** 不支持变形的对象数（文字 / 位图 / 符号 / 无法解析） */
  skipped: number;
}

function collectPaths(doc: VexaDoc, ids: string[], out: PathNode[], miss: { n: number }): void {
  for (const id of ids) {
    const n: Node | undefined = doc.nodes[id];
    if (!n) {
      miss.n++;
      continue;
    }
    if (n.kind === "group") collectPaths(doc, n.children, out, miss);
    else if (n.kind === "path") out.push(n);
    else miss.n++;
  }
}

function unionOf(nodes: PathNode[]): Box | null {
  let box: Box | null = null;
  for (const n of nodes) {
    const b = nodeBox(n);
    if (!box) box = { ...b };
    else {
      const x = Math.min(box.x, b.x);
      const y = Math.min(box.y, b.y);
      const r = Math.max(box.x + box.w, b.x + b.w);
      const bt = Math.max(box.y + box.h, b.y + b.h);
      box = { x, y, w: r - x, h: bt - y };
    }
  }
  return box;
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** 三次贝塞尔在 t 处的点。 */
function cubicAt(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p1.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p1.y,
  };
}

/** de Casteljau 在 t 处一分为二，返回左右两段控制点。 */
function splitCubic(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): { left: [Pt, Pt, Pt, Pt]; right: [Pt, Pt, Pt, Pt] } {
  const p01 = lerp(p0, c1, t);
  const p12 = lerp(c1, c2, t);
  const p23 = lerp(c2, p1, t);
  const p012 = lerp(p01, p12, t);
  const p123 = lerp(p12, p23, t);
  const mid = lerp(p012, p123, t);
  return {
    left: [p0, p01, p012, mid],
    right: [mid, p123, p23, p1],
  };
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * 把一段三次曲线按变形的弯曲程度细分：弦中点与真实变形后中点的偏差超过 toler 就再切一刀。
 * 这样四角矩形也能被拱成弧，而原本的平滑曲线不会被拍成折线。
 */
function refineSegment(
  p0: Pt,
  c1: Pt,
  c2: Pt,
  p1: Pt,
  box: Box,
  opt: WarpOptions,
  depth: number,
  toler: number,
): { mids: { p: Pt; hIn: Pt; hOut: Pt }[] } {
  const w0 = warpPoint(p0, box, opt);
  const w1 = warpPoint(p1, box, opt);
  const mid = cubicAt(p0, c1, c2, p1, 0.5);
  const wm = warpPoint(mid, box, opt);
  const err = dist(wm, lerp(w0, w1, 0.5));
  const maxDepth = 5;
  if (depth >= maxDepth || err <= toler) return { mids: [] };
  const { left, right } = splitCubic(p0, c1, c2, p1, 0.5);
  const a = refineSegment(left[0], left[1], left[2], left[3], box, opt, depth + 1, toler);
  const b = refineSegment(right[0], right[1], right[2], right[3], box, opt, depth + 1, toler);
  const node = { p: left[3], hIn: left[2], hOut: right[1] };
  return { mids: [...a.mids, node, ...b.mids] };
}

function warpSubpath(sp: PathNode["subpaths"][number], box: Box, opt: WarpOptions): PathNode["subpaths"][number] {
  const n = sp.anchors.length;
  if (n < 2) {
    return {
      ...sp,
      anchors: sp.anchors.map((a) => warpAnchor(a, box, opt)),
    };
  }
  const out: Anchor[] = [];
  const segs = sp.closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = sp.anchors[i];
    const b = sp.anchors[(i + 1) % n];
    const p0 = { x: a.x, y: a.y };
    const p1 = { x: b.x, y: b.y };
    const c1 = a.hOut ?? p0;
    const c2 = b.hIn ?? p1;
    const wa = warpAnchor(a, box, opt);
    out.push(wa);
    const { mids } = refineSegment(p0, c1, c2, p1, box, opt, 0, 0.5);
    for (const m of mids) {
      const p = warpPoint(m.p, box, opt);
      // 细分点一律做成角点：变形后的手柄会把密集锚点抖出毛刺，采样密度已经足够平滑
      out.push({ x: p.x, y: p.y, hIn: null, hOut: null, smooth: false });
    }
  }
  if (!sp.closed && n > 0) out.push(warpAnchor(sp.anchors[n - 1], box, opt));
  return { ...sp, anchors: out };
}

function warpAnchor(a: Anchor, box: Box, opt: WarpOptions): Anchor {
  const p = warpPoint({ x: a.x, y: a.y }, box, opt);
  return {
    ...a,
    x: p.x,
    y: p.y,
    hIn: a.hIn ? warpPoint(a.hIn, box, opt) : null,
    hOut: a.hOut ? warpPoint(a.hOut, box, opt) : null,
  };
}

/** 非破坏变形：按节点自身包围盒把子路径折成变形后的样子，原节点不动（效果 > 变形用）。 */
export function warpNodeGeometry(node: PathNode, opt: WarpOptions): PathNode {
  const box = nodeBox(node);
  if (!box || isIdentityWarp(opt)) return node;
  return { ...node, subpaths: node.subpaths.map((sp) => warpSubpath(sp, box, opt)) };
}

/** 用选区整体的包围盒做一次变形，写入选中路径的锚点与手柄。 */
export function warpSelection(doc: VexaDoc, ids: string[], opt: WarpOptions): WarpResult {
  const paths: PathNode[] = [];
  const miss = { n: 0 };
  collectPaths(doc, ids, paths, miss);
  const box = unionOf(paths);
  if (!box || isIdentityWarp(opt)) {
    return { paths: 0, anchors: 0, skipped: miss.n };
  }
  let anchors = 0;
  for (const node of paths) {
    node.subpaths = node.subpaths.map((sp) => {
      const next = warpSubpath(sp, box, opt);
      anchors += next.anchors.length;
      return next;
    });
  }
  return { paths: paths.length, anchors, skipped: miss.n };
}
