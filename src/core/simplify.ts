/**
 * 对象 > 路径 > 简化…：按「曲线精度」和「角度阈值」两把尺子丢锚点。
 *
 * 精度走经典的 Douglas–Peucker（点到弦的距离），只管"这条路径能不能用更少的点画出来"；
 * 角度只管"这个锚点是不是几乎在直线上"，按前后两段方向的偏转角判断。
 * 两个条件任意一个满足就丢，跟 Illustrator 的简化一致：精度越高、角度阈值越大，丢得越多。
 *
 * 纯函数：不改传入的锚点数组，返回新数组；写回文档交给调用方 commit。
 */
import type { Anchor, PathNode, Pt, SubPath } from "./types";

export interface SimplifyOptions {
  /** 曲线精度：允许的最大偏差，单位 px（0–20） */
  tolerance: number;
  /** 角度阈值：前后两段的偏转角小于它就算"直"，单位度（0–180，0 = 不看角度） */
  angle: number;
}

export const MAX_TOLERANCE = 20;
export const MAX_ANGLE = 180;

export function defaultSimplify(): SimplifyOptions {
  return { tolerance: 1.5, angle: 0 };
}

export function normalizeSimplify(o: Partial<SimplifyOptions> | null | undefined): SimplifyOptions {
  const d = defaultSimplify();
  const tol = Number(o?.tolerance);
  const ang = Number(o?.angle);
  return {
    tolerance: Number.isFinite(tol) ? Math.min(MAX_TOLERANCE, Math.max(0, Math.round(tol * 100) / 100)) : d.tolerance,
    angle: Number.isFinite(ang) ? Math.min(MAX_ANGLE, Math.max(0, Math.round(ang))) : d.angle,
  };
}

/** 面板上的「曲线精度 0–100%」到 px 容差的映射（0% ↔ 0.2px，100% ↔ 20px）。 */
export function precisionToTolerance(pct: number): number {
  const p = Math.min(100, Math.max(0, pct));
  return Math.round((0.2 + (p / 100) * (MAX_TOLERANCE - 0.2)) * 100) / 100;
}

export function toleranceToPrecision(tolerance: number): number {
  const t = Math.min(MAX_TOLERANCE, Math.max(0, tolerance));
  return Math.round(((t - 0.2) / (MAX_TOLERANCE - 0.2)) * 100);
}

const P = (a: { x: number; y: number }): Pt => ({ x: a.x, y: a.y });

function distToLine(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len;
}

/** Douglas–Peucker：返回要保留的下标集合。 */
function keepByTolerance(points: Pt[], tol: number): boolean[] {
  const keep = new Array(points.length).fill(false);
  if (points.length <= 2) return keep.fill(true);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop()!;
    let best = -1;
    let bestD = tol;
    for (let i = i0 + 1; i < i1; i++) {
      const d = distToLine(points[i], points[i0], points[i1]);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = true;
      stack.push([i0, best], [best, i1]);
    }
  }
  return keep;
}

/** 某点前后两段方向的偏转角（度，0–180）；端点或退化段返回 180（不丢）。 */
export function deflectionDeg(prev: Pt, cur: Pt, next: Pt): number {
  const ax = cur.x - prev.x;
  const ay = cur.y - prev.y;
  const bx = next.x - cur.x;
  const by = next.y - cur.y;
  const la = Math.hypot(ax, ay);
  const lb = Math.hypot(bx, by);
  if (la < 1e-9 || lb < 1e-9) return 180;
  const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** 角度筛选：偏转角小于阈值且没有手柄的点丢掉；首尾与手柄点保留。 */
export function keepByAngle(anchors: Anchor[], closed: boolean, angle: number): boolean[] {
  const n = anchors.length;
  const keep = new Array(n).fill(true);
  if (!angle || n < 3) return keep;
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) continue;
    const a = anchors[i];
    if (a.hIn || a.hOut) continue;
    const prev = P(anchors[(i - 1 + n) % n]);
    const cur = P(a);
    const next = P(anchors[(i + 1) % n]);
    if (deflectionDeg(prev, cur, next) < angle) keep[i] = false;
  }
  return keep;
}

export interface SubpathCounts {
  before: number;
  after: number;
}

/** 算出这条子路径在两把尺子下会剩多少个锚点（不修改入参）。 */
export function simplifySubpath(anchors: Anchor[], closed: boolean, opt: SimplifyOptions): Anchor[] {
  const o = normalizeSimplify(opt);
  if (anchors.length < 3) return anchors.slice();
  const pts = anchors.map(P);
  const seq = closed ? [...pts, pts[0]] : pts;
  const kTol = o.tolerance > 0 ? keepByTolerance(seq, o.tolerance) : new Array(seq.length).fill(true);
  const kAng = keepByAngle(anchors, closed, o.angle);
  // 两把尺子是"并集"关系：容差说这个点可以省、角度也说可以省，才丢掉。
  // 容差认为不能省的（形状会走形）一定保留，所以矩形角点不会被角度阈值削掉。
  const useAngle = o.angle > 0;
  const keepMain = anchors.map((_, i) => kTol[i] || (useAngle && kAng[i]));
  const minKeep = closed ? 3 : Math.min(2, anchors.length);
  const kept = keepMain.filter(Boolean).length;
  if (kept < minKeep) return anchors.slice();
  return anchors.filter((_, i) => keepMain[i]);
}

export function countsOf(sub: SubPath, opt: SimplifyOptions): SubpathCounts {
  return { before: sub.anchors.length, after: simplifySubpath(sub.anchors, sub.closed, opt).length };
}

export interface NodeCounts {
  before: number;
  after: number;
  subs: SubpathCounts[];
}

/** 一条路径的全部子路径合计。 */
export function simplifyCounts(node: PathNode, opt: SimplifyOptions): NodeCounts {
  const subs = node.subpaths.map((s) => countsOf(s, opt));
  return {
    before: subs.reduce((n, s) => n + s.before, 0),
    after: subs.reduce((n, s) => n + s.after, 0),
    subs,
  };
}

/** 把简化结果写回节点，返回删掉的锚点数（调用方负责在 commit 的草稿上执行）。 */
export function applySimplify(node: PathNode, opt: SimplifyOptions): number {
  const o = normalizeSimplify(opt);
  let removed = 0;
  for (const sub of node.subpaths) {
    const next = simplifySubpath(sub.anchors, sub.closed, o);
    removed += sub.anchors.length - next.length;
    sub.anchors = next;
  }
  return removed;
}

export function describeSimplify(opt: SimplifyOptions): string {
  const o = normalizeSimplify(opt);
  const parts = [`精度 ${toleranceToPrecision(o.tolerance)}%`];
  if (o.angle > 0) parts.push(`角度 ${o.angle}°`);
  return parts.join(" · ");
}

/** 多选时的合计文案：「锚点 48 → 19」。 */
export function countsLabel(c: { before: number; after: number }): string {
  return `锚点 ${c.before} → ${c.after}`;
}
