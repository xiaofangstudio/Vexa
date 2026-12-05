/**
 * 效果 > 扭曲和变换 > 变换：给对象按「缩放 / 移动 / 旋转」逐步复制若干份，
 * 全部当成同一个外观的几何（非破坏，原锚点不动）。
 */
import type { Box } from "./geom";
import type { Anchor, PathNode, SubPath } from "./types";

export interface TransformEffectOptions {
  /** 每份缩放百分比，100 = 不变 */
  scale: number;
  /** 每份位移 */
  dx: number;
  dy: number;
  /** 每份旋转角度 */
  rotate: number;
  /** 副本数 0–50 */
  copies: number;
}

export const DEFAULT_TRANSFORM_EFFECT: TransformEffectOptions = {
  scale: 100,
  dx: 40,
  dy: 0,
  rotate: 0,
  copies: 2,
};

/** 2×3 仿射矩阵 [a c e; b d f] */
type Mat = [number, number, number, number, number, number];

function mul(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function apply(m: Mat, x: number, y: number): { x: number; y: number } {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

/** 一步变换：绕 box 中心缩放与旋转，再整体位移。 */
export function stepMatrix(box: Box, o: TransformEffectOptions): Mat {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const s = o.scale / 100;
  const a = (o.rotate * Math.PI) / 180;
  const cos = Math.cos(a) * s;
  const sin = Math.sin(a) * s;
  // 平移 -c → 缩放旋转 → 平移 +c → 位移
  const toOrigin: Mat = [1, 0, 0, 1, -cx, -cy];
  const linear: Mat = [cos, sin, -sin, cos, 0, 0];
  const back: Mat = [1, 0, 0, 1, cx + o.dx, cy + o.dy];
  return mul(back, mul(linear, toOrigin));
}

function xformSub(sub: SubPath, m: Mat): SubPath {
  const anchors: Anchor[] = sub.anchors.map((an) => {
    const p = apply(m, an.x, an.y);
    const hIn = an.hIn ? apply(m, an.hIn.x, an.hIn.y) : null;
    const hOut = an.hOut ? apply(m, an.hOut.x, an.hOut.y) : null;
    return { ...an, x: p.x, y: p.y, hIn, hOut };
  });
  return { ...sub, anchors };
}

export function normalizeTransformEffect(o: Partial<TransformEffectOptions> | null | undefined): TransformEffectOptions {
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {
    scale: num(o?.scale, 100, -1000, 1000),
    dx: num(o?.dx, 40, -100000, 100000),
    dy: num(o?.dy, 0, -100000, 100000),
    rotate: num(o?.rotate, 0, -1080, 1080),
    copies: Math.round(num(o?.copies, 2, 0, 50)),
  };
}

export function isIdentityTransformEffect(o: TransformEffectOptions): boolean {
  return o.copies <= 0 || (o.scale === 100 && o.dx === 0 && o.dy === 0 && o.rotate === 0);
}

/**
 * 把副本几何追加到同一对象上：第 k 份是「走 k 步」的结果，
 * 所以位移会成串排开、缩放会层层内收、旋转会成扇面。
 */
export function transformEffectGeometry(node: PathNode, box: Box, raw: TransformEffectOptions): PathNode {
  const o = normalizeTransformEffect(raw);
  if (o.copies <= 0) return node;
  const step = stepMatrix(box, o);
  let m: Mat = [1, 0, 0, 1, 0, 0];
  const extra: SubPath[] = [];
  for (let k = 0; k < o.copies; k++) {
    m = mul(step, m);
    for (const sub of node.subpaths) extra.push(xformSub(sub, m));
  }
  if (!extra.length) return node;
  return { ...node, subpaths: [...node.subpaths, ...extra] };
}

export function describeTransformEffect(o: TransformEffectOptions): string {
  const bits: string[] = [];
  if (o.scale !== 100) bits.push(`缩放 ${Math.round(o.scale)}%`);
  if (o.dx || o.dy) bits.push(`移动 ${Math.round(o.dx)}, ${Math.round(o.dy)}`);
  if (o.rotate) bits.push(`旋转 ${Math.round(o.rotate)}°`);
  if (!bits.length) bits.push("无变换");
  return `变换：${bits.join(" / ")} / ${o.copies} 个副本`;
}
