/** 手势数学：Alt 从中心创建 / 缩放、连按合并等纯函数，画布与冒烟共用。 */
import type { Pt } from "./types";

export interface Box4 {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Shift 时把宽高压成正方形，保留拖拽方向。 */
function squareSize(w: number, h: number): { w: number; h: number } {
  const s = Math.max(Math.abs(w), Math.abs(h));
  return { w: Math.sign(w || 1) * s, h: Math.sign(h || 1) * s };
}

/** 矩形：普通拖拽是两角；fromCenter 时以按下点为圆心，向两侧各展开一半。 */
export function rectFromDrag(start: Pt, p: Pt, fromCenter = false, square = false): Box4 {
  let w = p.x - start.x;
  let h = p.y - start.y;
  if (fromCenter) {
    w *= 2;
    h *= 2;
  }
  if (square) {
    const s = squareSize(w, h);
    w = s.w;
    h = s.h;
  }
  const x = fromCenter ? start.x - Math.abs(w) / 2 : Math.min(start.x, start.x + w);
  const y = fromCenter ? start.y - Math.abs(h) / 2 : Math.min(start.y, start.y + h);
  return { x, y, w: Math.abs(w), h: Math.abs(h) };
}

/** 椭圆：普通拖拽两角定外框；fromCenter 时半径是拖拽距离本身。 */
export function ellipseFromDrag(start: Pt, p: Pt, fromCenter = false, square = false): { cx: number; cy: number; rx: number; ry: number } {
  let rx = Math.abs(p.x - start.x);
  let ry = Math.abs(p.y - start.y);
  if (!fromCenter) {
    rx /= 2;
    ry /= 2;
  }
  if (square) rx = ry = Math.max(rx, ry);
  return {
    cx: fromCenter ? start.x : (start.x + p.x) / 2,
    cy: fromCenter ? start.y : (start.y + p.y) / 2,
    rx,
    ry,
  };
}

/** 圆角矩形 / 多边形 / 星形：换算成 shapeFromDrag 需要的两个角。 */
export function cornersFromDrag(start: Pt, p: Pt, fromCenter = false, square = false): { x1: number; y1: number; x2: number; y2: number } {
  let dx = p.x - start.x;
  let dy = p.y - start.y;
  if (fromCenter) {
    dx *= 2;
    dy *= 2;
  }
  if (square) {
    const s = Math.max(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * s;
    dy = Math.sign(dy || 1) * s;
  }
  const x2 = start.x + dx;
  const y2 = start.y + dy;
  return fromCenter
    ? { x1: start.x - dx / 2, y1: start.y - dy / 2, x2: start.x + dx / 2, y2: start.y + dy / 2 }
    : { x1: start.x, y1: start.y, x2, y2 };
}

/** 手柄缩放：Alt 时以起始框中心为锚，向两侧对称展开。返回目标宽高。 */
export function resizeFromCenter(box: Box4, p: Pt, handle: string, keepRatio = false): { w: number; h: number } {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const usesX = handle.includes("e") || handle.includes("w");
  const usesY = handle.includes("n") || handle.includes("s");
  let w = usesX ? Math.max(1, Math.abs(p.x - cx) * 2) : box.w;
  let h = usesY ? Math.max(1, Math.abs(p.y - cy) * 2) : box.h;
  const ratio = box.w / (box.h || 1);
  if (keepRatio) {
    if (usesX && !usesY) h = w / ratio;
    else if (usesY && !usesX) w = h * ratio;
    else h = w / ratio;
  }
  return { w, h };
}

/** 方向键连按是否并入上一步撤销（同方向且间隔 ≤ windowMs）。 */
export function isNudgeBurst(lastAt: number, now: number, lastDir: string, dir: string, windowMs = 700): boolean {
  if (!lastAt) return false;
  return now - lastAt <= windowMs && lastDir === dir;
}
