/**
 * 效果 > 艺术效果 > 塑料包装：柔和的斜向高光带 + 轮廓处的高光脊，像裹了一层保鲜膜。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface PlasticWrapEffect {
  kind: "plasticWrap";
  /** 高光强度 0–20 */
  highlight: number;
  /** 细节 1–15：越大高光带越碎 */
  detail: number;
  /** 平滑度 1–15：越大过渡越软 */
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
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = x - x0;
  const ty = y - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const e = hash(x0 + 1, y0 + 1, seed);
  const top = a + (b - a) * sx;
  const bot = c + (e - c) * sx;
  return top + (bot - top) * sy;
}

export function defaultPlasticWrap(): PlasticWrapEffect {
  return { kind: "plasticWrap", highlight: 12, detail: 8, smoothness: 8 };
}

export function normalizePlasticWrap(fx: PlasticWrapEffect): PlasticWrapEffect {
  return {
    kind: "plasticWrap",
    highlight: Math.round(clampNum(fx.highlight, 0, 20, 12)),
    detail: Math.round(clampNum(fx.detail, 1, 15, 8)),
    smoothness: Math.round(clampNum(fx.smoothness, 1, 15, 8)),
  };
}

export function plasticWrapBlur(fx: PlasticWrapEffect): number {
  const n = normalizePlasticWrap(fx);
  return ((15 - n.detail) / 14) * 3;
}

export function describePlasticWrap(fx: PlasticWrapEffect): string {
  const n = normalizePlasticWrap(fx);
  return `塑料包装 高光 ${n.highlight} 细节 ${n.detail} 平滑 ${n.smoothness}`;
}

export function plasticWrapPreview(fx: PlasticWrapEffect): string {
  const n = normalizePlasticWrap(fx);
  return `塑料包装 高光 ${n.highlight} · 平滑 ${n.smoothness}`;
}

export function plasticWrapCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: PlasticWrapEffect, scale: number): boolean {
  const n = normalizePlasticWrap(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, W, H);
  const blurPx = plasticWrapBlur(n) * scale;
  octx.filter = blurPx > 0.2 ? `blur(${blurPx}px)` : "none";
  octx.drawImage(src, 0, 0);
  octx.filter = "none";
  const img = octx.getImageData(0, 0, W, H);
  const d = img.data;
  const lum = new Float32Array(W * H);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) lum[p] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  const h = n.highlight / 20;
  const cell = Math.max(10, Math.round((10 + n.smoothness * 2.2) * scale));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(W - 1, x + 1);
      const y0 = Math.max(0, y - 1);
      const y1 = Math.min(H - 1, y + 1);
      const gx = lum[y * W + x1] - lum[y * W + x0];
      const gy = lum[y1 * W + x] - lum[y0 * W + x];
      const edge = Math.min(1, (Math.abs(gx) + Math.abs(gy)) / 42);
      // 大块斜向高光：噪声等值线附近提亮，像膜被撑起的一道道脊
      const nx = x / cell;
      const ny = y / cell;
      const n0 = smoothNoise(nx + 0.35, ny + 0.3, 13);
      const band = Math.max(0, 1 - Math.abs(n0 - 0.5) * 14) * h * 0.5;
      const spec = Math.min(0.85, band + edge * h * 0.55);
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      d[i] = r + (255 - r) * spec;
      d[i + 1] = g + (255 - g) * spec;
      d[i + 2] = b + (255 - b) * spec;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
