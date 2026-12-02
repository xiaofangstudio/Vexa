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

export function viewModeLabel(o: { outline: boolean; pixel: boolean; trim: boolean }): string | null {
  const on: string[] = [];
  if (o.outline) on.push("轮廓");
  if (o.pixel) on.push("像素预览");
  if (o.trim) on.push("修剪视图");
  return on.length ? on.join(" · ") : null;
}
