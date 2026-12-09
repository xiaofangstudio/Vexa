/**
 * 效果 > 艺术效果 > 海绵：用值噪声在整层上咬出海绵孔，孔边再压深一圈。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface SpongeEffect {
  kind: "sponge";
  /** 画笔大小 0–10 */
  brushSize: number;
  /** 定义（孔密度）1–15 */
  definition: number;
  /** 平滑 1–15 */
  smoothness: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

function hash(x: number, y: number, seed: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return v - Math.floor(v);
}

function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

export function defaultSponge(): SpongeEffect {
  return { kind: "sponge", brushSize: 4, definition: 8, smoothness: 6 };
}

export function normalizeSponge(fx: SpongeEffect): SpongeEffect {
  return {
    kind: "sponge",
    brushSize: Math.round(clampNum(fx.brushSize, 0, 10, 4)),
    definition: Math.round(clampNum(fx.definition, 1, 15, 8)),
    smoothness: Math.round(clampNum(fx.smoothness, 1, 15, 6)),
  };
}

export function describeSponge(fx: SpongeEffect): string {
  const n = normalizeSponge(fx);
  return `海绵 大小 ${n.brushSize} 定义 ${n.definition} 平滑 ${n.smoothness}`;
}

export function spongePreview(fx: SpongeEffect): string {
  const n = normalizeSponge(fx);
  return `海绵 ${n.brushSize} 大小 · 定义 ${n.definition}`;
}

export function spongeCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: SpongeEffect, scale: number): boolean {
  const n = normalizeSponge(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, W, H);
  octx.drawImage(src, 0, 0);
  const img = octx.getImageData(0, 0, W, H);
  const d = img.data;
  const cell = Math.max(2, (1.5 + n.brushSize * 0.62) * scale);
  // 平滑越大越接近一团团，越小孔越碎
  const octave = n.smoothness >= 10 ? 1 : n.smoothness <= 3 ? 3 : 2;
  const cut = 0.24 + n.definition / 15 * 0.18;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      let v = 0;
      let amp = 1;
      let freq = 1;
      let sum = 0;
      for (let o = 0; o < octave; o++) {
        v += smoothNoise(x / cell * freq, y / cell * freq, 31 + o) * amp;
        sum += amp;
        amp *= 0.5;
        freq *= 2.07;
      }
      v /= sum;
      if (v < cut) {
        // 海绵孔：透出纸白
        d[i + 3] = 0;
        continue;
      }
      // 孔边一圈压深，做出海绵的毛边
      const rim = 1 - Math.min(1, (v - cut) / 0.1);
      const dark = rim * 0.42;
      d[i] = d[i] * (1 - dark);
      d[i + 1] = d[i + 1] * (1 - dark * 0.92);
      d[i + 2] = d[i + 2] * (1 - dark * 0.82);
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
