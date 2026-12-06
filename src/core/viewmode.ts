/**
 * 视图显示模式（只在屏幕上生效，不进文档、不进导出）：
 * - 轮廓：Ctrl+Y 全文档轮廓
 * - 单层轮廓：Ctrl 点图层面板的眼睛，只让该层按轮廓画
 * - 像素预览：按 1 文档像素 = 1 图像像素出图，放大后能看到真实方块
 * - 修剪视图：只留画板内的成品，粘贴板点阵、画板名与板外内容都不画
 */
import { unionBox, type Box } from "./geom";
import type { VexaDoc } from "./types";

/** 单层轮廓集合：去重、稳定顺序，空 id 忽略。 */
export function outlineLayers(ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    if (!id || out.includes(id)) continue;
    out.push(id);
  }
  return out;
}

/** Ctrl 点眼睛：该层在轮廓 / 正常之间切换。 */
export function toggleOutlineLayer(ids: readonly string[], id: string): string[] {
  const cur = outlineLayers(ids);
  if (!id) return cur;
  return cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
}

export function isOutlinedLayer(ids: readonly string[], id: string): boolean {
  return !!id && ids.includes(id);
}

/** 像素预览的离屏缓冲：覆盖所有画板的并集，1 单位 = 1 像素。 */
export function pixelBufferRect(doc: VexaDoc): Box | null {
  let box: Box | null = null;
  for (const a of doc.artboards) box = unionBox(box, { x: a.x, y: a.y, w: a.w, h: a.h });
  if (!box || box.w <= 0 || box.h <= 0) return null;
  return box;
}

/** 缓冲像素总量上限，超了就退回普通渲染，避免占满显存。 */
export const PIXEL_BUDGET = 24 * 1024 * 1024;

export function pixelBufferSize(rect: Box | null): { w: number; h: number } | null {
  if (!rect) return null;
  if (!(rect.w > 0) || !(rect.h > 0)) return null;
  const w = Math.max(1, Math.ceil(rect.w));
  const h = Math.max(1, Math.ceil(rect.h));
  if (w * h > PIXEL_BUDGET) return null;
  return { w, h };
}

/** 修剪视图下要不要画某些「非成品」元素。 */
export function trimPolicy(): { pasteboardDots: boolean; boardLabels: boolean; clipArtwork: boolean; hideGuides: boolean } {
  return { pasteboardDots: false, boardLabels: false, clipArtwork: true, hideGuides: false };
}

/** 像素网格最小缩放：一像素小于 5 屏幕像素时网格会糊成一片，不画。 */
export const PIXEL_GRID_MIN_ZOOM = 5;

/** 像素网格是否可见：手动打开或像素预览时，且放大到 500% 以上。 */
export function pixelGridOn(zoom: number, enabled: boolean, pixelPreview: boolean): boolean {
  return (enabled || pixelPreview) && zoom >= PIXEL_GRID_MIN_ZOOM;
}

export function viewModeLabel(o: { outline: boolean; pixel: boolean; trim: boolean; grid?: boolean }): string | null {
  const on: string[] = [];
  if (o.outline) on.push("轮廓");
  if (o.pixel) on.push("像素预览");
  if (o.trim) on.push("修剪视图");
  if (o.grid) on.push("像素网格");
  return on.length ? on.join(" · ") : null;
}

/* ---------------- 叠印预览 ---------------- */

/** 叠印预览只改屏幕合成：两色按正片叠底算，重叠处变暗。 */
export function overprintComposite(on: boolean): GlobalCompositeOperation {
  return on ? "multiply" : "source-over";
}

/** 单通道正片叠底：a、b 取 0–255。 */
export function multiplyChannel(a: number, b: number): number {
  const x = Math.max(0, Math.min(255, Math.round(a)));
  const y = Math.max(0, Math.min(255, Math.round(b)));
  return Math.round((x * y) / 255);
}

/** 两个颜色按正片叠底合成（不含 alpha）。 */
export function multiplyColors(a: readonly number[], b: readonly number[]): [number, number, number] {
  return [multiplyChannel(a[0] ?? 0, b[0] ?? 0), multiplyChannel(a[1] ?? 0, b[1] ?? 0), multiplyChannel(a[2] ?? 0, b[2] ?? 0)];
}

/** 相对亮度（0–255）：用来判断重叠处有没有真的变暗。 */
export function relativeLum(rgb: readonly number[]): number {
  return Math.round((rgb[0] ?? 0) * 0.299 + (rgb[1] ?? 0) * 0.587 + (rgb[2] ?? 0) * 0.114);
}

/** 重叠处应比两层里较暗的那层再暗多少（叠印有意义的最小差值）。 */
export function overprintDrop(under: readonly number[], over: readonly number[]): number {
  const mixed = multiplyColors(under, over);
  return relativeLum(under) - relativeLum(mixed);
}

export function overprintLabel(on: boolean): string {
  return on ? "叠印预览：重叠压暗" : "正常显示";
}

export function overprintHint(on: boolean): string {
  return on ? "叠印预览已开，重叠处按正片叠底压暗 · 只改屏幕，不影响导出" : "已回到正常显示";
}