/**
 * 钢笔画到一半时的「长度手柄」：在首 / 尾锚点外侧沿本段方向伸出一小段，
 * 拖它可以拉长或缩短这一笔（VectorCraft 的 Quick Pen 长度手柄）。
 */
import type { Anchor, Pt } from "./types";

export type PenLengthSide = "start" | "end";

export interface PenLengthHandle {
  side: PenLengthSide;
  /** 被拖动的那个端点（首锚点或尾锚点） */
  anchor: Pt;
  /** 手柄尖端（画在锚点外侧） */
  tip: Pt;
  /** 从端点朝外的单位方向 */
  dir: Pt;
}

export const PEN_HANDLE_LEN = 30;

/** 手柄的文档单位长度：屏幕 30px 折算到当前缩放。 */
export function penHandleLength(zoom: number): number {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return PEN_HANDLE_LEN / z;
}

function unit(dx: number, dy: number): Pt | null {
  const d = Math.hypot(dx, dy);
  if (!Number.isFinite(d) || d < 0.001) return null;
  return { x: dx / d, y: dy / d };
}

/** 首尾各一个手柄；少于两个锚点或已闭合时没有手柄。 */
export function penLengthHandles(anchors: readonly Anchor[], zoom: number, closed = false): PenLengthHandle[] {
  if (closed || anchors.length < 2) return [];
  const len = penHandleLength(zoom);
  const out: PenLengthHandle[] = [];
  const first = anchors[0];
  const second = anchors[1];
  const ds = unit(first.x - second.x, first.y - second.y);
  if (ds) {
    out.push({ side: "start", anchor: { x: first.x, y: first.y }, tip: { x: first.x + ds.x * len, y: first.y + ds.y * len }, dir: ds });
  }
  const last = anchors[anchors.length - 1];
  const prev = anchors[anchors.length - 2];
  const de = unit(last.x - prev.x, last.y - prev.y);
  if (de) {
    out.push({ side: "end", anchor: { x: last.x, y: last.y }, tip: { x: last.x + de.x * len, y: last.y + de.y * len }, dir: de });
  }
  return out;
}

/** 命中哪个手柄；tol 为文档单位。 */
export function hitPenHandle(anchors: readonly Anchor[], zoom: number, p: Pt, closed = false, tol?: number): PenLengthHandle | null {
  const t = Number.isFinite(tol) ? (tol as number) : 8 / (zoom > 0 ? zoom : 1);
  let best: PenLengthHandle | null = null;
  let bestD = Infinity;
  for (const h of penLengthHandles(anchors, zoom, closed)) {
    const d = Math.hypot(p.x - h.tip.x, p.y - h.tip.y);
    if (d <= t && d < bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

/** 拖动后端点的新位置：沿手柄方向投影；snap>0 时按该步长取整。 */
export function penDragPoint(handle: PenLengthHandle, start: Pt, p: Pt, snap = 0): Pt {
  const proj = (p.x - start.x) * handle.dir.x + (p.y - start.y) * handle.dir.y;
  const len = snap > 0 ? Math.round(proj / snap) * snap : proj;
  return { x: start.x + handle.dir.x * len, y: start.y + handle.dir.y * len };
}
