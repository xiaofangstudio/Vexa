/**
 * 效果 > 像素化 > 彩色半调：把画面拆成 CMYK 四个网点屏，按各自角度排网点，
 * 墨色用乘算叠在白纸上，最后用对象轮廓裁形 —— 近看是一圈一圈的印刷网点。
 * 栅格效果，SVG / PDF 保留原图。
 */
export type HalftoneShape = "round" | "square" | "line" | "diamond";

export interface HalftoneEffect {
  kind: "halftone";
  /** 最大网点半径，文档单位 4–200 */
  radius: number;
  /** 青 / 洋红 / 黄 / 黑四块印版的网点角度，0–360 度 */
  angles: [number, number, number, number];
  /** 网点形状：圆 / 方 / 线 / 菱 */
  shape: HalftoneShape;
}

export const HALFTONE_SHAPES: Array<[HalftoneShape, string]> = [
  ["round", "圆点"],
  ["square", "方块"],
  ["line", "线条"],
  ["diamond", "菱形"],
];

/** 形状的中文名，非法值回退到「圆点」。 */
export function halftoneShapeLabel(shape: HalftoneShape): string {
  return HALFTONE_SHAPES.find(([k]) => k === shape)?.[1] ?? "圆点";
}

export const HALFTONE_MIN = 4;
export const HALFTONE_MAX = 200;

/** 印版的默认角度：青 15°、洋红 75°、黄 0°、黑 45°。 */
export const HALFTONE_ANGLES: [number, number, number, number] = [15, 75, 0, 45];

export const HALFTONE_PLATES: Array<[string, string]> = [
  ["青", "C"],
  ["洋红", "M"],
  ["黄", "Y"],
  ["黑", "K"],
];

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

function wrapAngle(n: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  const w = ((v % 360) + 360) % 360;
  return Math.round(w * 10) / 10;
}

export function defaultHalftone(): HalftoneEffect {
  return { kind: "halftone", radius: 12, angles: [...HALFTONE_ANGLES], shape: "round" };
}

export function normalizeHalftone(fx: HalftoneEffect): HalftoneEffect {
  const angles = Array.isArray(fx.angles) && fx.angles.length === 4 ? fx.angles : HALFTONE_ANGLES;
  const shape: HalftoneShape = HALFTONE_SHAPES.some(([k]) => k === fx.shape) ? fx.shape : "round";
  return {
    kind: "halftone",
    radius: Math.round(clampNum(fx.radius, HALFTONE_MIN, HALFTONE_MAX, 12) * 10) / 10,
    angles: [
      wrapAngle(angles[0], 15),
      wrapAngle(angles[1], 75),
      wrapAngle(angles[2], 0),
      wrapAngle(angles[3], 45),
    ],
    shape,
  };
}

export function halftoneRadius(fx: HalftoneEffect): number {
  return normalizeHalftone(fx).radius;
}

export function describeHalftone(fx: HalftoneEffect): string {
  const n = normalizeHalftone(fx);
  const shape = halftoneShapeLabel(n.shape);
  return `彩色半调 半径 ${n.radius} ${shape} 角度 ${n.angles[0]}/${n.angles[1]}/${n.angles[2]}/${n.angles[3]}`;
}

export function halftonePreview(fx: HalftoneEffect): string {
  const n = normalizeHalftone(fx);
  return `彩色半调 ${n.radius}px · ${halftoneShapeLabel(n.shape)}`;
}

/** 四块印版的网点颜色（乘算叠在白纸上）。 */
export const HALFTONE_INK: Array<[number, number, number]> = [
  [0, 255, 255],
  [255, 0, 255],
  [255, 255, 0],
  [0, 0, 0],
];
