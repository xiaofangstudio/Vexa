/**
 * 效果 > 像素化 > 晶格化 / 点状化。
 * 两者都是栅格效果：只在屏幕（与位图预览）上生效，SVG / PDF 保留原图。
 * 晶格化把画面切成一格一格的多边形晶体面，点状化把画面撒成一粒一粒的圆点。
 */
export interface CrystallizeEffect {
  kind: "crystallize";
  /** 单元格边长，文档单位 */
  cell: number;
}

export interface PointillizeEffect {
  kind: "pointillize";
  cell: number;
}

export type PixelateEffect = CrystallizeEffect | PointillizeEffect;
export type PixelateKind = "crystallize" | "pointillize";

export const PIXEL_CELL_MIN = 2;
export const PIXEL_CELL_MAX = 200;

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

/** 单元格：2–200，保留一位小数；非数字回退 10。 */
export function normalizePixelCell(n: number): number {
  return Math.round(clampNum(n, PIXEL_CELL_MIN, PIXEL_CELL_MAX, 10) * 10) / 10;
}

export function pixelCell(step: number): number {
  return normalizePixelCell(step);
}

export function defaultCrystallize(): CrystallizeEffect {
  return { kind: "crystallize", cell: 10 };
}

export function defaultPointillize(): PointillizeEffect {
  return { kind: "pointillize", cell: 10 };
}

export function defaultPixelate(kind: PixelateKind): PixelateEffect {
  return kind === "pointillize" ? defaultPointillize() : defaultCrystallize();
}

export function normalizeCrystallize(fx: CrystallizeEffect): CrystallizeEffect {
  return { kind: "crystallize", cell: normalizePixelCell(fx.cell) };
}

export function normalizePointillize(fx: PointillizeEffect): PointillizeEffect {
  return { kind: "pointillize", cell: normalizePixelCell(fx.cell) };
}

export function pixelateName(kind: PixelateKind): string {
  return kind === "pointillize" ? "点状化" : "晶格化";
}

export function pixelateHint(kind: PixelateKind): string {
  return kind === "pointillize"
    ? "按单元格大小撒彩色圆点，单元格越大点越少越粗；圆点之间的空隙露出底下的画布。"
    : "按单元格大小切成多边形晶体面，每面填一块平均色；单元格越大面越粗，边缘越硬。";
}

export function describeCrystallize(fx: CrystallizeEffect): string {
  return `晶格化 单元格 ${normalizePixelCell(fx.cell)}`;
}

export function describePointillize(fx: PointillizeEffect): string {
  return `点状化 单元格 ${normalizePixelCell(fx.cell)}`;
}

export function pixelatePreview(fx: PixelateEffect): string {
  return `${pixelateName(fx.kind)} ${normalizePixelCell(fx.cell)}px`;
}
