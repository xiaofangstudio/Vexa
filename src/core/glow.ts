/**
 * 效果 > 风格化：外发光 / 内发光。
 * 参数挂在对象上，不碰路径与填充；画布、SVG 用同一份数值，PDF 暂不软遮罩。
 */
export type GlowKind = "outerGlow" | "innerGlow";

export interface GlowEffect {
  kind: GlowKind;
  /** 模糊半径，文档单位 */
  blur: number;
  /** 发光颜色 #rrggbb */
  color: string;
  /** 不透明度 0..1 */
  opacity: number;
}

export const GLOW_LABELS: [GlowKind, string][] = [
  ["outerGlow", "外发光"],
  ["innerGlow", "内发光"],
];

export const GLOW_BLUR_MAX = 250;

export function isGlow(kind: string): kind is GlowKind {
  return kind === "outerGlow" || kind === "innerGlow";
}

export function defaultGlow(kind: GlowKind): GlowEffect {
  return kind === "innerGlow"
    ? { kind, blur: 8, color: "#ffffff", opacity: 0.7 }
    : { kind, blur: 10, color: "#ffd400", opacity: 0.75 };
}

export function glowLabel(kind: GlowKind): string {
  return kind === "innerGlow" ? "内发光" : "外发光";
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

function normHex(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
  return `#${(m ? m[1] : "000000").toLowerCase()}`;
}

export function normalizeGlow(fx: GlowEffect): GlowEffect {
  return {
    kind: fx.kind === "innerGlow" ? "innerGlow" : "outerGlow",
    blur: clampNum(fx.blur, 0, GLOW_BLUR_MAX, 10),
    color: normHex(fx.color),
    opacity: clampNum(fx.opacity, 0, 1, 0.7),
  };
}

export function glowBlur(fx: GlowEffect): number {
  return clampNum(fx.blur, 0, GLOW_BLUR_MAX, 10);
}

/** 发光颜色 + 不透明度 → rgba()，画布与滤镜共用。 */
export function glowColor(fx: GlowEffect, alphaScale = 1): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(fx.color.trim());
  const h = m ? m[1] : "000000";
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = Math.min(1, Math.max(0, clampNum(fx.opacity, 0, 1, 0.7) * alphaScale));
  return `rgba(${r},${g},${b},${Math.round(a * 1000) / 1000})`;
}

/**
 * 外发光：0 偏移的高斯投影就是轮廓外的光圈，两层叠加让近边更实。
 * 内发光要贴住轮廓内侧，靠渲染层离屏遮罩，不走 CSS 滤镜。
 */
export function glowCss(fx: GlowEffect, scale = 1): string {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const blur = glowBlur(fx) * s;
  if (blur <= 0) return "";
  const near = Math.round(blur * 0.55 * 1000) / 1000;
  const far = Math.round(blur * 1.6 * 1000) / 1000;
  return `drop-shadow(0 0 ${near}px ${glowColor(fx, 0.9)}) drop-shadow(0 0 ${far}px ${glowColor(fx, 0.55)})`;
}

/** SVG 里外发光仍是 0 偏移的 feDropShadow；内发光 = 轮廓减模糊轮廓，只留内侧一圈。 */
export function glowSvgMarkup(fx: GlowEffect, idx: number): string {
  const blur = glowBlur(fx) / 2;
  const color = normHex(fx.color);
  const opacity = Math.round(clampNum(fx.opacity, 0, 1, 0.7) * 1000) / 1000;
  if (fx.kind === "outerGlow") {
    return `<feDropShadow dx="0" dy="0" stdDeviation="${Math.round(blur * 100) / 100}" flood-color="${color}" flood-opacity="${opacity}" result="g${idx}"/>`;
  }
  const sd = Math.round(blur * 100) / 100;
  return (
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${sd}" result="ib${idx}"/>` +
    `<feComposite in="SourceAlpha" in2="ib${idx}" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="ir${idx}"/>` +
    `<feFlood flood-color="${color}" flood-opacity="${opacity}" result="if${idx}"/>` +
    `<feComposite in="if${idx}" in2="ir${idx}" operator="in" result="ig${idx}"/>` +
    `<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="ig${idx}"/></feMerge>`
  );
}

export function describeGlow(fx: GlowEffect): string {
  return `${glowLabel(fx.kind)} 模糊 ${Math.round(glowBlur(fx) * 10) / 10} ${normHex(fx.color).toUpperCase()} ${Math.round(clampNum(fx.opacity, 0, 1, 0.7) * 100)}%`;
}

/** 面板底部那句实时预览。 */
export function glowPreview(fx: GlowEffect): string {
  return `${glowLabel(fx.kind)} ${glowBlur(fx)}px · ${normHex(fx.color).toUpperCase()} · ${Math.round(clampNum(fx.opacity, 0, 1, 0.7) * 100)}%`;
}
