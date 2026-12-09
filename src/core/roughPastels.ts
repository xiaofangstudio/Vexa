/**
 * 效果 > 艺术效果 > 粗糙蜡笔：沿一个方向拖出短笔触，再用纸纹咬出蜡笔的干涩边。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface RoughPastelsEffect {
  kind: "roughPastels";
  /** 笔触长度 1–15 */
  strokeLength: number;
  /** 笔触细节 1–15 */
  strokeDetail: number;
  /** 纹理 1–3 */
  texture: number;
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

export function defaultRoughPastels(): RoughPastelsEffect {
  return { kind: "roughPastels", strokeLength: 6, strokeDetail: 8, texture: 2 };
}

export function normalizeRoughPastels(fx: RoughPastelsEffect): RoughPastelsEffect {
  return {
    kind: "roughPastels",
    strokeLength: Math.round(clampNum(fx.strokeLength, 1, 15, 6)),
    strokeDetail: Math.round(clampNum(fx.strokeDetail, 1, 15, 8)),
    texture: Math.round(clampNum(fx.texture, 1, 3, 2)),
  };
}

export function describeRoughPastels(fx: RoughPastelsEffect): string {
  const n = normalizeRoughPastels(fx);
  return `粗糙蜡笔 长度 ${n.strokeLength} 细节 ${n.strokeDetail} 纹理 ${n.texture}`;
}

export function roughPastelsPreview(fx: RoughPastelsEffect): string {
  const n = normalizeRoughPastels(fx);
  return `粗糙蜡笔 ${n.strokeLength} 长度 · 细节 ${n.strokeDetail}`;
}

export function roughPastelsCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: RoughPastelsEffect, scale: number): boolean {
  const n = normalizeRoughPastels(fx);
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
  const src2 = new Uint8ClampedArray(d);
  const len = n.strokeLength * scale * 0.9;
  const dirx = Math.cos(-0.52);
  const diry = Math.sin(-0.52);
  const jitter = n.strokeDetail * scale * 0.55;
  const toothFreq = (n.texture === 1 ? 2.2 : n.texture === 2 ? 3.4 : 5.2) / Math.max(0.35, scale);
  const toothAmt = 0.1 + n.texture * 0.05;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      const off = (hash(x >> 1, y >> 1, 11) - 0.5) * jitter;
      const sx = Math.min(W - 1, Math.max(0, Math.round(x - dirx * (len * 0.5 + off))));
      const sy = Math.min(H - 1, Math.max(0, Math.round(y - diry * (len * 0.5 + off))));
      const si = (sy * W + sx) * 4;
      const ok = src2[si + 3] >= 6;
      const r = ok ? d[i] * 0.42 + src2[si] * 0.58 : d[i];
      const g = ok ? d[i + 1] * 0.42 + src2[si + 1] * 0.58 : d[i + 1];
      const b = ok ? d[i + 2] * 0.42 + src2[si + 2] * 0.58 : d[i + 2];
      // 纸纹凸起处蜡笔盖不住，往纸白提一点
      const tooth = smoothNoise(x * toothFreq, y * toothFreq, 23);
      const lift = Math.max(0, tooth - 0.56) * toothAmt * 255;
      d[i] = r + lift * 0.94;
      d[i + 1] = g + lift * 0.96;
      d[i + 2] = b + lift * 1.02;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
