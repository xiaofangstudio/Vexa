/**
 * 效果 > 风格化 > 羽化：轮廓边缘做柔化过渡，内部保持原样（不像高斯模糊那样整片糊）。
 * 参数挂在对象上，画布与 SVG 用同一份半径。
 */
export interface FeatherEffect {
  kind: "feather";
  /** 羽化半径，文档单位 */
  radius: number;
}

export const FEATHER_MAX = 250;

export function defaultFeather(): FeatherEffect {
  return { kind: "feather", radius: 6 };
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function normalizeFeather(fx: FeatherEffect): FeatherEffect {
  return { kind: "feather", radius: clampNum(fx.radius, 0, FEATHER_MAX, 6) };
}

export function featherRadius(fx: FeatherEffect): number {
  return clampNum(fx.radius, 0, FEATHER_MAX, 6);
}

export function describeFeather(fx: FeatherEffect): string {
  return `羽化 半径 ${Math.round(featherRadius(fx) * 10) / 10}`;
}

export function featherPreview(fx: FeatherEffect): string {
  return `羽化 ${featherRadius(fx)}px`;
}

/** SVG：把 SourceAlpha 模糊后与原图求交，只有边缘的 alpha 被削软。 */
export function featherSvgMarkup(fx: FeatherEffect, idx: number): string {
  const sd = Math.round((featherRadius(fx) / 2) * 100) / 100;
  return (
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${sd}" result="fb${idx}"/>` +
    `<feComposite in="SourceGraphic" in2="fb${idx}" operator="in" result="fo${idx}"/>` +
    `<feMerge><feMergeNode in="fo${idx}"/></feMerge>`
  );
}
