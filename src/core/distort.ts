/**
 * 效果 > 扭曲和变换（Distort & Transform）。
 * 五项都是非破坏几何变形：参数挂在对象的 effects 栈里，画布 / SVG / PDF / 命中
 * 统一通过 `warpedGeometry` 折出折后几何，原锚点一字不动。
 */
import { nodeBox, type Box } from "./geom";
import type { Anchor, PathNode, Pt, SubPath } from "./types";

export type DistortStyle = "pucker" | "roughen" | "zigzag" | "twirl" | "free";

export const DISTORT_LABELS: [DistortStyle, string][] = [
  ["pucker", "收缩和膨胀"],
  ["roughen", "粗糙化"],
  ["zigzag", "锯齿"],
  ["twirl", "扭转"],
  ["free", "自由扭曲"],
];

export interface DistortOptions {
  style: DistortStyle;
  /** 收缩和膨胀 -200..200（负收缩、正膨胀），% */
  amount: number;
  /** 扭转角度 -360..360（度） */
  angle: number;
  /** 粗糙化 / 锯齿的振幅，文档单位 0..100 */
  size: number;
  /** 粗糙化细节 0..100，越大采样越密 */
  detail: number;
  /** 平滑（圆滑起伏） / 尖锐（折线抖动） */
  smooth: boolean;
  /** 锯齿每段的隆起数 1..100 */
  ridges: number;
  /** 自由扭曲四角偏移（% 包围盒），顺序 左上 / 右上 / 右下 / 左下 */
  corners: [Pt, Pt, Pt, Pt];
}

export function defaultDistort(style: DistortStyle = "pucker"): DistortOptions {
  return {
    style,
    amount: 50,
    angle: 120,
    size: 8,
    detail: 40,
    smooth: true,
    ridges: 5,
    corners: [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ],
  };
}

function clamp(n: number, min: number, max: number, fallback = 0): number {
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeDistort(opt: DistortOptions): DistortOptions {
  const style = DISTORT_LABELS.some(([id]) => id === opt.style) ? opt.style : "pucker";
  const corners = (opt.corners ?? []).slice(0, 4) as Pt[];
  while (corners.length < 4) corners.push({ x: 0, y: 0 });
  return {
    style,
    amount: clamp(opt.amount, -200, 200),
    angle: clamp(opt.angle, -360, 360),
    size: clamp(opt.size, 0, 100),
    detail: clamp(opt.detail, 0, 100, 40),
    smooth: opt.smooth !== false,
    ridges: Math.round(clamp(opt.ridges, 1, 100, 5)),
    corners: corners.map((c) => ({
      x: clamp(c?.x, -200, 200),
      y: clamp(c?.y, -200, 200),
    })) as [Pt, Pt, Pt, Pt],
  };
}

/** 参数全是中性值时是恒等变换，不必折几何。 */
export function isIdentityDistort(opt: DistortOptions): boolean {
  const o = normalizeDistort(opt);
  switch (o.style) {
    case "pucker":
      return o.amount === 0;
    case "twirl":
      return o.angle === 0;
    case "roughen":
    case "zigzag":
      return o.size === 0;
    case "free":
      return o.corners.every((c) => c.x === 0 && c.y === 0);
    default:
      return true;
  }
}

function centerOf(box: Box): Pt {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

/** 点到包围盒中心的归一化半径：0 在中心，1 在盒角（半对角线），超出夹到 1。 */
function radiusOf(p: Pt, box: Box): number {
  const c = centerOf(box);
  const half = Math.hypot(box.w / 2, box.h / 2);
  if (!(half > 0)) return 0;
  return Math.min(1, Math.hypot(p.x - c.x, p.y - c.y) / half);
}

/** 点式变形的单点映射（收缩和膨胀 / 扭转 / 自由扭曲）。 */
export function distortPoint(p: Pt, box: Box, opt: DistortOptions): Pt {
  const o = normalizeDistort(opt);
  if (!(box.w > 0) || !(box.h > 0)) return { x: p.x, y: p.y };
  const c = centerOf(box);
  if (o.style === "pucker") {
    const r = radiusOf(p, box);
    const f = 1 + (o.amount / 200) * 1.2 * (1 - r * r);
    return { x: c.x + (p.x - c.x) * f, y: c.y + (p.y - c.y) * f };
  }
  if (o.style === "twirl") {
    const r = radiusOf(p, box);
    const a = (o.angle * Math.PI) / 180 * Math.exp(-2.2 * r * r);
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    return { x: c.x + dx * Math.cos(a) - dy * Math.sin(a), y: c.y + dx * Math.sin(a) + dy * Math.cos(a) };
  }
  if (o.style === "free") {
    const u = (p.x - box.x) / box.w;
    const v = (p.y - box.y) / box.h;
    const k = o.corners;
    const tl = { x: box.x + k[0].x * 0.01 * box.w, y: box.y + k[0].y * 0.01 * box.h };
    const tr = { x: box.x + box.w + k[1].x * 0.01 * box.w, y: box.y + k[1].y * 0.01 * box.h };
    const br = { x: box.x + box.w + k[2].x * 0.01 * box.w, y: box.y + box.h + k[2].y * 0.01 * box.h };
    const bl = { x: box.x + k[3].x * 0.01 * box.w, y: box.y + box.h + k[3].y * 0.01 * box.h };
    const w00 = (1 - u) * (1 - v);
    const w10 = u * (1 - v);
    const w11 = u * v;
    const w01 = (1 - u) * v;
    return {
      x: w00 * tl.x + w10 * tr.x + w11 * br.x + w01 * bl.x,
      y: w00 * tl.y + w10 * tr.y + w11 * br.y + w01 * bl.y,
    };
  }
  return { x: p.x, y: p.y };
}

/** 三次贝塞尔在 t 处的切线（未归一化）。 */
function cubicDeriv(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: 3 * u * u * (c1.x - p0.x) + 6 * u * t * (c2.x - c1.x) + 3 * t * t * (p1.x - c2.x),
    y: 3 * u * u * (c1.y - p0.y) + 6 * u * t * (c2.y - c1.y) + 3 * t * t * (p1.y - c2.y),
  };
}

function cubicAt(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * c1.x + c * c2.x + d * p1.x, y: a * p0.y + b * c1.y + c * c2.y + d * p1.y };
}

function normalAt(t: Pt): Pt {
  const len = Math.hypot(t.x, t.y);
  if (!len) return { x: 0, y: 0 };
  return { x: -t.y / len, y: t.x / len };
}

function segLen(a: Anchor, b: Anchor): number {
  const p0 = { x: a.x, y: a.y };
  const p1 = { x: b.x, y: b.y };
  const c1 = a.hOut ?? p0;
  const c2 = b.hIn ?? p1;
  let sum = 0;
  let prev = p0;
  for (let i = 1; i <= 8; i++) {
    const q = cubicAt(p0, c1, c2, p1, i / 8);
    sum += Math.hypot(q.x - prev.x, q.y - prev.y);
    prev = q;
  }
  return sum;
}

/** 确定性噪声：同一份参数每次折出的形状一致，撤销/重做不会跳。 */
function hashNoise(i: number, seed: number): number {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function isPointStyle(style: DistortStyle): boolean {
  return style === "pucker" || style === "twirl" || style === "free";
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** de Casteljau：把一段三次曲线在 t 处切开。 */
function splitCubic(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): { left: [Pt, Pt, Pt, Pt]; right: [Pt, Pt, Pt, Pt] } {
  const p01 = lerpPt(p0, c1, t);
  const p12 = lerpPt(c1, c2, t);
  const p23 = lerpPt(c2, p1, t);
  const p012 = lerpPt(p01, p12, t);
  const p123 = lerpPt(p12, p23, t);
  const mid = lerpPt(p012, p123, t);
  return { left: [p0, p01, p012, mid], right: [mid, p123, p23, p1] };
}

/** 把一段曲线均匀切成 count 段。 */
function splitInto(p0: Pt, c1: Pt, c2: Pt, p1: Pt, count: number): [Pt, Pt, Pt, Pt][] {
  const out: [Pt, Pt, Pt, Pt][] = [];
  let cur: [Pt, Pt, Pt, Pt] = [p0, c1, c2, p1];
  for (let i = 0; i < count; i++) {
    if (i === count - 1) {
      out.push(cur);
      break;
    }
    const { left, right } = splitCubic(cur[0], cur[1], cur[2], cur[3], 1 / (count - i));
    out.push(left);
    cur = right;
  }
  return out;
}

/**
 * 点式变形前先加密：四角矩形只有 4 个锚点，直接映射等于什么也没发生。
 * 按约 24px 一段切开，映射后边线才会跟着弯。
 */
function subdivideSubpath(sp: SubPath, maxLen = 24): SubPath {
  const n = sp.anchors.length;
  if (n < 2) return sp;
  const segs = sp.closed ? n : n - 1;
  const out: Anchor[] = [];
  for (let si = 0; si < segs; si++) {
    const a = sp.anchors[si];
    const b = sp.anchors[(si + 1) % n];
    const p0 = { x: a.x, y: a.y };
    const p1 = { x: b.x, y: b.y };
    const c1 = a.hOut ?? p0;
    const c2 = b.hIn ?? p1;
    const count = Math.min(24, Math.max(1, Math.ceil(segLen(a, b) / maxLen)));
    const pieces = splitInto(p0, c1, c2, p1, count);
    if (si === 0) {
      out.push({ ...a, hOut: count > 1 ? pieces[0][1] : a.hOut });
    } else {
      out[out.length - 1].hOut = count > 1 ? pieces[0][1] : a.hOut;
    }
    for (let j = 0; j < count; j++) {
      const last = j === count - 1;
      out.push({
        x: pieces[j][3].x,
        y: pieces[j][3].y,
        hIn: pieces[j][2],
        hOut: last ? b.hOut : pieces[j + 1][1],
        smooth: last ? b.smooth : true,
      });
    }
  }
  return { ...sp, anchors: out };
}

function mapAnchor(a: Anchor, box: Box, opt: DistortOptions): Anchor {
  const p = distortPoint({ x: a.x, y: a.y }, box, opt);
  return {
    ...a,
    x: p.x,
    y: p.y,
    hIn: a.hIn ? distortPoint(a.hIn, box, opt) : null,
    hOut: a.hOut ? distortPoint(a.hOut, box, opt) : null,
  };
}

/** 粗糙化：按细节把子路径重采样成折线，再沿法线加确定性抖动。 */
function roughenSubpath(sp: SubPath, opt: DistortOptions): SubPath {
  const gap = Math.min(50, Math.max(2, 50 - opt.detail * 0.45));
  const pts: { p: Pt; n: Pt }[] = [];
  const n = sp.anchors.length;
  if (n < 2) return sp;
  const segs = sp.closed ? n : n - 1;
  for (let si = 0; si < segs; si++) {
    const a = sp.anchors[si];
    const b = sp.anchors[(si + 1) % n];
    const p0 = { x: a.x, y: a.y };
    const p1 = { x: b.x, y: b.y };
    const c1 = a.hOut ?? p0;
    const c2 = b.hIn ?? p1;
    const count = Math.max(1, Math.round(segLen(a, b) / gap));
    for (let i = 0; i < count; i++) {
      const t = i / count;
      pts.push({ p: cubicAt(p0, c1, c2, p1, t), n: normalAt(cubicDeriv(p0, c1, c2, p1, t)) });
    }
  }
  if (!sp.closed) {
    const last = sp.anchors[n - 1];
    pts.push({ p: { x: last.x, y: last.y }, n: { x: 0, y: 0 } });
  }
  const amp = opt.size;
  const out: Anchor[] = [];
  for (let i = 0; i < pts.length; i++) {
    const isEnd = !sp.closed && (i === 0 || i === pts.length - 1);
    let k = hashNoise(i, 7);
    if (opt.smooth && !isEnd) {
      k = (hashNoise(i - 1, 7) + 2 * hashNoise(i, 7) + hashNoise(i + 1, 7)) / 4;
    }
    const d = isEnd ? 0 : amp * k;
    out.push({
      x: pts[i].p.x + pts[i].n.x * d,
      y: pts[i].p.y + pts[i].n.y * d,
      hIn: null,
      hOut: null,
      smooth: false,
    });
  }
  return { ...sp, anchors: out };
}

/** 锯齿：每段按隆起数做正弦（平滑）或三角（尖锐）波。 */
function zigzagSubpath(sp: SubPath, opt: DistortOptions): SubPath {
  const n = sp.anchors.length;
  if (n < 2) return sp;
  const segs = sp.closed ? n : n - 1;
  const out: Anchor[] = [];
  const count = Math.max(2, Math.round(opt.ridges) * 2);
  for (let si = 0; si < segs; si++) {
    const a = sp.anchors[si];
    const b = sp.anchors[(si + 1) % n];
    const p0 = { x: a.x, y: a.y };
    const p1 = { x: b.x, y: b.y };
    const c1 = a.hOut ?? p0;
    const c2 = b.hIn ?? p1;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const p = cubicAt(p0, c1, c2, p1, t);
      const nrm = normalAt(cubicDeriv(p0, c1, c2, p1, t));
      const phase = t * Math.PI * 2;
      const wave = opt.smooth ? Math.sin(phase) : 1 - 4 * Math.abs(((t + 0.25) % 1) - 0.5);
      out.push({
        x: p.x + nrm.x * opt.size * wave,
        y: p.y + nrm.y * opt.size * wave,
        hIn: null,
        hOut: null,
        smooth: false,
      });
    }
  }
  if (!sp.closed) {
    const last = sp.anchors[n - 1];
    out.push({ x: last.x, y: last.y, hIn: null, hOut: null, smooth: false });
  }
  return { ...sp, anchors: out };
}

/** 非破坏变形：返回折后副本，原节点不动。box 传入时以它为归一化基准（与前面的效果共用）。 */
export function distortNodeGeometry(node: PathNode, opt: DistortOptions, box?: Box): PathNode {
  const o = normalizeDistort(opt);
  if (isIdentityDistort(o)) return node;
  const base = box ?? nodeBox(node);
  if (!base || !(base.w > 0) || !(base.h > 0)) return node;
  const subpaths = node.subpaths.map((sp) => {
    if (isPointStyle(o.style)) {
      const dense = subdivideSubpath(sp);
      return { ...dense, anchors: dense.anchors.map((a) => mapAnchor(a, base, o)) };
    }
    if (o.style === "roughen") return roughenSubpath(sp, o);
    return zigzagSubpath(sp, o);
  });
  return { ...node, subpaths };
}

/** 一项效果的短说明。 */
export function describeDistort(opt: DistortOptions): string {
  const o = normalizeDistort(opt);
  const name = DISTORT_LABELS.find(([id]) => id === o.style)?.[1] ?? o.style;
  if (o.style === "pucker") return `${name} ${o.amount > 0 ? "+" : ""}${Math.round(o.amount)}%`;
  if (o.style === "twirl") return `${name} ${Math.round(o.angle)}°`;
  if (o.style === "roughen") return `${name} 大小 ${Math.round(o.size)} 细节 ${Math.round(o.detail)} ${o.smooth ? "平滑" : "尖锐"}`;
  if (o.style === "zigzag") return `${name} 大小 ${Math.round(o.size)} 隆起 ${o.ridges} ${o.smooth ? "平滑" : "尖锐"}`;
  const moved = o.corners.filter((c) => c.x || c.y).length;
  return `${name} ${moved} 个角偏移`;
}
