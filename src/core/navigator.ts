/**
 * 导航器核心：缩略图取景、视口框换算、点按居中与滑杆缩放。
 * 全部纯函数，面板只负责画和转发指针。
 */

import type { Artboard } from "./types";
import type { Box } from "./geom";
import { MAX_ZOOM, MIN_ZOOM, clampZoom, fitBoard, screenToDoc, type View } from "../engine/view";

export interface ThumbSize {
  w: number;
  h: number;
}

/** 缩略图里画板的位置：用 fitBoard 铺满，留 8px 边。 */
export function thumbView(board: Artboard, size: ThumbSize): View {
  return fitBoard(board, size.w, size.h, 8);
}

/** 文档坐标 → 缩略图坐标（未截断，面板自己裁）。 */
export function docToThumb(p: { x: number; y: number }, view: View): { x: number; y: number } {
  return { x: p.x * view.zoom + view.panX, y: p.y * view.zoom + view.panY };
}

/** 缩略图坐标 → 文档坐标。 */
export function thumbToDoc(p: { x: number; y: number }, view: View): { x: number; y: number } {
  return { x: (p.x - view.panX) / view.zoom, y: (p.y - view.panY) / view.zoom };
}

/** 主视口当前覆盖的文档矩形（左上角 + 宽高，单位文档像素）。 */
export function viewportRect(view: View, vp: ThumbSize): Box {
  const tl = screenToDoc(view, 0, 0);
  return { x: tl.x, y: tl.y, w: vp.w / view.zoom, h: vp.h / view.zoom };
}

/** 视口框在缩略图上的矩形；返回 null 表示完全在画板外。 */
export function viewportBoxOnThumb(view: View, vp: ThumbSize, board: Artboard, size: ThumbSize): Box | null {
  const tv = thumbView(board, size);
  const r = viewportRect(view, vp);
  const tl = docToThumb({ x: r.x, y: r.y }, tv);
  const w = r.w * tv.zoom;
  const h = r.h * tv.zoom;
  const inter: Box = {
    x: Math.max(tl.x, 0),
    y: Math.max(tl.y, 0),
    w: Math.min(tl.x + w, size.w) - Math.max(tl.x, 0),
    h: Math.min(tl.y + h, size.h) - Math.max(tl.y, 0),
  };
  if (inter.w <= 0 || inter.h <= 0) return null;
  return inter;
}

/** 把文档某点放到主视口中心，缩放不变。 */
export function centerView(view: View, vp: ThumbSize, docPt: { x: number; y: number }): View {
  return { zoom: view.zoom, panX: vp.w / 2 - docPt.x * view.zoom, panY: vp.h / 2 - docPt.y * view.zoom };
}

/** 改缩放但让视口中心那个文档点保持不动。 */
export function zoomTo(view: View, vp: ThumbSize, next: number): View {
  const z = clampZoom(next);
  const c = screenToDoc(view, vp.w / 2, vp.h / 2);
  return { zoom: z, panX: vp.w / 2 - c.x * z, panY: vp.h / 2 - c.y * z };
}

/** 滑杆 0–1000 对数映射到 MIN_ZOOM–MAX_ZOOM。 */
export function sliderToZoom(t: number): number {
  const k = Math.min(1, Math.max(0, t / 1000));
  return Math.exp(Math.log(MIN_ZOOM) + (Math.log(MAX_ZOOM) - Math.log(MIN_ZOOM)) * k);
}

export function zoomToSlider(z: number): number {
  const v = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
  return Math.round(((Math.log(v) - Math.log(MIN_ZOOM)) / (Math.log(MAX_ZOOM) - Math.log(MIN_ZOOM))) * 1000);
}

/** ＋ / － 按 Illustrator 的档位走：先 1.25 倍，越大步长越粗。 */
export function stepZoom(z: number, dir: 1 | -1): number {
  const f = z < 1 ? 1.25 : z < 4 ? 1.5 : z < 16 ? 2 : 4;
  return clampZoom(dir > 0 ? z * f : z / f);
}

/** 常用百分比档位里离当前最近的一档。 */
export function nearestPreset(z: number): number {
  const presets = [0.05, 0.0625, 0.125, 0.25, 0.5, 0.6667, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64];
  let best = presets[0];
  for (const p of presets) if (Math.abs(Math.log(p / z)) < Math.abs(Math.log(best / z))) best = p;
  return best;
}
