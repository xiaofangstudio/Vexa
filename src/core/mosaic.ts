/**
 * 效果 > 像素化 > 马赛克：把对象按单元格网格降采样再放大，得到硬边色块。
 * 只影响屏幕与位图预览；SVG/PDF 是矢量格式，暂不还原这一层（与 Illustrator 的栅格效果一致）。
 */
export interface MosaicEffect {
  kind: "mosaic";
  /** 单元格边长，文档单位 */
  cell: number;
}

export const MOSAIC_MAX = 200;

export function defaultMosaic(): MosaicEffect {
  return { kind: "mosaic", cell: 8 };
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function normalizeMosaic(fx: MosaicEffect): MosaicEffect {
  return { kind: "mosaic", cell: Math.round(clampNum(fx.cell, 1, MOSAIC_MAX, 8) * 10) / 10 };
}

export function mosaicCell(fx: MosaicEffect): number {
  return clampNum(fx.cell, 1, MOSAIC_MAX, 8);
}

export function describeMosaic(fx: MosaicEffect): string {
  return `马赛克 单元格 ${mosaicCell(fx)}`;
}

export function mosaicPreview(fx: MosaicEffect): string {
  return `马赛克 ${mosaicCell(fx)}px`;
}
