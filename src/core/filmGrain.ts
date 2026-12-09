/**
 * 效果 > 艺术效果 > 胶片颗粒：给整层加单色颗粒，亮部可选是否也吃颗粒。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface FilmGrainEffect {
  kind: "filmGrain";
  /** 颗粒 0–20 */
  grain: number;
  /** 高光区域 0–10：越大越只作用在暗部 */
  highlight: number;
  /** 强度 0–10 */
  intensity: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

function hash(x: number, y: number, seed: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return v - Math.floor(v);
}

export function defaultFilmGrain(): FilmGrainEffect {
  return { kind: "filmGrain", grain: 8, highlight: 4, intensity: 6 };
}

export function normalizeFilmGrain(fx: FilmGrainEffect): FilmGrainEffect {
  return {
    kind: "filmGrain",
    grain: Math.round(clampNum(fx.grain, 0, 20, 8)),
    highlight: Math.round(clampNum(fx.highlight, 0, 10, 4)),
    intensity: Math.round(clampNum(fx.intensity, 0, 10, 6)),
  };
}

export function describeFilmGrain(fx: FilmGrainEffect): string {
  const n = normalizeFilmGrain(fx);
  return `胶片颗粒 颗粒 ${n.grain} 高光 ${n.highlight} 强度 ${n.intensity}`;
}

export function filmGrainPreview(fx: FilmGrainEffect): string {
  const n = normalizeFilmGrain(fx);
  return `胶片颗粒 ${n.grain} 颗粒 · 强度 ${n.intensity}`;
}

export function filmGrainCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: FilmGrainEffect, _scale: number): boolean {
  const n = normalizeFilmGrain(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, W, H);
  octx.drawImage(src, 0, 0);
  if (n.grain === 0 || n.intensity === 0) return true;
  const img = octx.getImageData(0, 0, W, H);
  const d = img.data;
  const amp = n.grain * 1.5 * (n.intensity / 10);
  // 高光区域越大，越亮的像素被颗粒影响得越少
  const protect = n.highlight / 10;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      const l = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      const gate = 1 - protect * Math.max(0, l - 0.55) / 0.45;
      const g = (hash(x, y, 71) - 0.5) * amp * Math.max(0, gate);
      d[i] = d[i] + g;
      d[i + 1] = d[i + 1] + g * 0.98;
      d[i + 2] = d[i + 2] + g * 0.94;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
