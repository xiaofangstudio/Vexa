/**
 * 效果 > 艺术效果 > 木刻：先把色块边缘糊平一点，再把每个通道压到指定色阶，得到套色的硬边色块。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface CutoutEffect {
  kind: "cutout";
  /** 色阶数 2–8 */
  levels: number;
  /** 边缘简化 0–10：先糊一下再压色阶，块面更大、碎边更少 */
  simplify: number;
}

export const CUTOUT_MIN_LEVELS = 2;
export const CUTOUT_MAX_LEVELS = 8;

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function defaultCutout(): CutoutEffect {
  return { kind: "cutout", levels: 4, simplify: 3 };
}

export function normalizeCutout(fx: CutoutEffect): CutoutEffect {
  return {
    kind: "cutout",
    levels: Math.round(clampNum(fx.levels, CUTOUT_MIN_LEVELS, CUTOUT_MAX_LEVELS, 4)),
    simplify: Math.round(clampNum(fx.simplify, 0, 10, 3) * 10) / 10,
  };
}

export function cutoutLevels(fx: CutoutEffect): number {
  return normalizeCutout(fx).levels;
}

export function describeCutout(fx: CutoutEffect): string {
  const n = normalizeCutout(fx);
  return `木刻 色阶 ${n.levels} 简化 ${n.simplify}`;
}

export function cutoutPreview(fx: CutoutEffect): string {
  const n = normalizeCutout(fx);
  return `木刻 ${n.levels} 色阶 · 简化 ${n.simplify}`;
}

export function cutoutCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: CutoutEffect, scale: number): boolean {
  const n = normalizeCutout(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, W, H);
  const blurPx = n.simplify * scale * 0.6;
  octx.filter = blurPx > 0.2 ? `blur(${blurPx}px)` : "none";
  octx.drawImage(src, 0, 0);
  octx.filter = "none";

  const img = octx.getImageData(0, 0, W, H);
  const data = img.data;
  const steps = Math.max(1, n.levels - 1);
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = Math.round((Math.round((v / 255) * steps) / steps) * 255);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 6) continue;
    data[i] = lut[data[i]];
    data[i + 1] = lut[data[i + 1]];
    data[i + 2] = lut[data[i + 2]];
  }
  octx.putImageData(img, 0, 0);
  return true;
}
