/** 吸附：指针/选框吸附到锚点、网格与整像素。全部按文档坐标计算。 */
import { nodeBox } from "./geom";
import type { VexaDoc } from "./types";

export interface SnapSettings {
  snapPoint: boolean;
  snapGrid: boolean;
  snapPixel: boolean;
}

/** 画板辅助网格步长，与画布网格绘制保持一致。 */
export const GRID_STEP = 16;

export interface SnapHit {
  dx: number;
  dy: number;
  /** 命中的吸附线（文档坐标），用来画提示线。 */
  lineX?: number;
  lineY?: number;
  /** 吸附来源，方便状态栏/测试判断。 */
  source: "point" | "grid" | "pixel" | "none";
}

const NONE: SnapHit = { dx: 0, dy: 0, source: "none" };

function collectTargets(doc: VexaDoc, exclude: Set<string>): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const n of Object.values(doc.nodes)) {
    if (!n.visible) continue;
    if (exclude.has(n.id)) continue;
    if (n.kind === "group") continue;
    const b = nodeBox(n);
    if (!b) continue;
    xs.push(b.x, b.x + b.w / 2, b.x + b.w);
    ys.push(b.y, b.y + b.h / 2, b.y + b.h);
  }
  return { xs, ys };
}

function nearest(values: number[], probe: number[], tol: number): { shift: number; target: number } | null {
  let best: { shift: number; target: number; d: number } | null = null;
  for (const p of probe) {
    for (const t of values) {
      const d = Math.abs(t - p);
      if (d <= tol && (!best || d < best.d)) best = { shift: t - p, target: t, d };
    }
  }
  return best ? { shift: best.shift, target: best.target } : null;
}

/**
 * 把一个选框吸附到最近的锚点/边（点吸附）或网格/像素。
 * tol 为容差，调用方一般传 6 / zoom，让屏幕上的手感一致。
 */
export function snapBox(doc: VexaDoc, box: { x: number; y: number; w: number; h: number }, excludeIds: string[], settings: SnapSettings, tol: number): SnapHit {
  const exclude = new Set(excludeIds);
  let dx = 0;
  let dy = 0;
  let lineX: number | undefined;
  let lineY: number | undefined;
  let source: SnapHit["source"] = "none";

  if (settings.snapPoint) {
    const { xs, ys } = collectTargets(doc, exclude);
    const hitX = nearest(xs, [box.x, box.x + box.w / 2, box.x + box.w], tol);
    const hitY = nearest(ys, [box.y, box.y + box.h / 2, box.y + box.h], tol);
    if (hitX) {
      dx = hitX.shift;
      lineX = hitX.target;
      source = "point";
    }
    if (hitY) {
      dy = hitY.shift;
      lineY = hitY.target;
      source = "point";
    }
  }
  if (source === "none" && settings.snapGrid) {
    const gx = Math.round(box.x / GRID_STEP) * GRID_STEP;
    const gy = Math.round(box.y / GRID_STEP) * GRID_STEP;
    if (Math.abs(gx - box.x) <= tol) dx = gx - box.x;
    if (Math.abs(gy - box.y) <= tol) dy = gy - box.y;
    if (dx || dy) {
      lineX = gx;
      lineY = gy;
      source = "grid";
    }
  }
  if (source === "none" && settings.snapPixel) {
    const px = Math.round(box.x);
    const py = Math.round(box.y);
    if (px !== box.x) dx = px - box.x;
    if (py !== box.y) dy = py - box.y;
    if (dx || dy) source = "pixel";
  }
  if (source === "none") return NONE;
  return { dx, dy, lineX, lineY, source };
}

/** 单个点的吸附：画形状与拖锚点时用，点优先、其次网格、最后像素。 */
export function snapPointTo(doc: VexaDoc, p: { x: number; y: number }, excludeIds: string[], settings: SnapSettings, tol: number): { x: number; y: number; hitX: number | null; hitY: number | null; source: SnapHit["source"] } {
  const exclude = new Set(excludeIds);
  if (settings.snapPoint) {
    const { xs, ys } = collectTargets(doc, exclude);
    const hx = nearest(xs, [p.x], tol);
    const hy = nearest(ys, [p.y], tol);
    if (hx || hy) {
      return {
        x: hx ? hx.target : p.x,
        y: hy ? hy.target : p.y,
        hitX: hx ? hx.target : null,
        hitY: hy ? hy.target : null,
        source: "point",
      };
    }
  }
  if (settings.snapGrid) {
    const gx = Math.round(p.x / GRID_STEP) * GRID_STEP;
    const gy = Math.round(p.y / GRID_STEP) * GRID_STEP;
    const useX = Math.abs(gx - p.x) <= tol;
    const useY = Math.abs(gy - p.y) <= tol;
    if (useX || useY) {
      return { x: useX ? gx : p.x, y: useY ? gy : p.y, hitX: useX ? gx : null, hitY: useY ? gy : null, source: "grid" };
    }
  }
  if (settings.snapPixel) {
    return { x: Math.round(p.x), y: Math.round(p.y), hitX: null, hitY: null, source: "pixel" };
  }
  return { x: p.x, y: p.y, hitX: null, hitY: null, source: "none" };
}

/** 缩放描边与效果时用的系数：取两个方向的几何平均，避免宽窄失真。 */
export function strokeScale(sx: number, sy: number): number {
  const a = Math.abs(sx) || 1;
  const b = Math.abs(sy) || 1;
  return Math.sqrt(a * b);
}
