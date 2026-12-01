import { flatten } from "./geom";
import type { PathNode, Stroke, SubPath } from "./types";

/** 箭头在 SVG marker 里的长度（viewBox 0–10 单位），用于"尖端伸出端点"的位移。 */
export const ARROW_MARKER_SPAN = 8;

/** 虚线数组归一化：丢除非正数；奇数项按 SVG 规则复制一份补齐成偶数项。 */
export function dashPattern(stroke: Stroke): number[] {
  const raw = (stroke.dash ?? []).filter((v) => Number.isFinite(v) && v > 0);
  if (!raw.length) return [];
  return raw.length % 2 === 1 ? [...raw, ...raw] : raw;
}

/** 单条子路径的真实长度（曲线按 16 段折线近似）。 */
export function subpathLength(sub: SubPath): number {
  const pts = flatten(sub, 16);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return len;
}

/** 整条路径（含全部子路径）的长度。 */
export function nodeLength(node: PathNode): number {
  let len = 0;
  for (const sub of node.subpaths) len += subpathLength(sub);
  return len;
}

/**
 * 按目标长度微调虚线图案，使整段长度刚好落在整数个周期上：
 * 取最接近的整数周期数 n，把整组划/隙等比缩放到 len / n。
 * 缩放超过 4 倍或小于 1/4 时不再硬调（避免图案被拉得看不出原样）。
 */
export function fitDashToLength(len: number, dash: number[], phase = 0): { dash: number[]; phase: number; factor: number } {
  const pattern = dash.filter((v) => Number.isFinite(v) && v > 0);
  const period = pattern.reduce((a, b) => a + b, 0);
  if (!pattern.length || period <= 0 || !Number.isFinite(len) || len <= 0) {
    return { dash: [...dash], phase, factor: 1 };
  }
  const n = Math.max(1, Math.round(len / period));
  const raw = len / (n * period);
  const factor = Math.min(4, Math.max(0.25, raw));
  if (Math.abs(factor - 1) < 0.005) return { dash: [...dash], phase, factor: 1 };
  return {
    dash: pattern.map((v) => Math.max(0.05, v * factor)),
    phase: Math.max(0, phase * factor),
    factor,
  };
}

/** 打开"虚线按拐角与端点对齐"时返回调整后的描边副本，否则原样返回。 */
export function fitStrokeDash(node: PathNode): Stroke {
  const stroke = node.stroke;
  if (!stroke.alignDashes) return stroke;
  const pattern = dashPattern(stroke);
  if (!pattern.length) return stroke;
  const fitted = fitDashToLength(nodeLength(node), pattern, stroke.dashPhase ?? 0);
  const next: Stroke = { ...stroke, dash: fitted.dash };
  if (fitted.phase > 0) next.dashPhase = fitted.phase;
  else delete next.dashPhase;
  return next;
}

/** 箭头"尖端伸出端点"时沿路径方向前移的距离；默认尖端正好在端点，返回 0。 */
export function arrowTipShift(stroke: Stroke, size: number): number {
  return stroke.arrowAlign === "extend" ? Math.max(0, size) : 0;
}
