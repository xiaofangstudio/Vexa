/** 文档单位换算：内部一律按 px 存储，只在显示/输入时换算。 */
export type Unit = "px" | "pt" | "mm" | "cm" | "in";

export const UNITS: { id: Unit; label: string; note: string }[] = [
  { id: "px", label: "像素", note: "px · 屏幕与导出默认" },
  { id: "pt", label: "点", note: "pt · 印刷字号习惯" },
  { id: "mm", label: "毫米", note: "mm · 印刷尺寸" },
  { id: "cm", label: "厘米", note: "cm · 版面尺寸" },
  { id: "in", label: "英寸", note: "in · 96 dpi" },
];

/** 1 px 等于多少目标单位（96 dpi）。 */
export function pxToUnit(unit: Unit): number {
  switch (unit) {
    case "pt":
      return 0.75;
    case "mm":
      return 25.4 / 96;
    case "cm":
      return 2.54 / 96;
    case "in":
      return 1 / 96;
    default:
      return 1;
  }
}

export function unitToPx(unit: Unit): number {
  const k = pxToUnit(unit);
  return k === 0 ? 1 : 1 / k;
}

export function toUnit(px: number, unit: Unit, digits?: number): number {
  const v = px * pxToUnit(unit);
  const d = digits ?? (unit === "px" ? 0 : unit === "pt" ? 1 : 2);
  const m = Math.pow(10, d);
  return Math.round(v * m) / m;
}

export function fromUnit(value: number, unit: Unit): number {
  return value * unitToPx(unit);
}

export const unitSuffix = (unit: Unit): string => unit;

/** 状态栏一类的地方用短格式，避免太长。digits 缺省时按单位给精度。 */
export function fmtUnit(px: number, unit: Unit, digits?: number): string {
  if (unit === "px" && digits === undefined) return String(Math.round(px));
  const d = digits ?? (unit === "pt" ? 1 : unit === "px" ? 0 : 2);
  return toUnit(px, unit, d).toFixed(d);
}
