/**
 * 效果 > 艺术效果 > 彩色铅笔：斜向排线 + 纸纹颗粒，颜色往纸白提，压线处加深。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface ColoredPencilEffect {
  kind: "coloredPencil";
  /** 铅笔宽度 1–15 */
  width: number;
  /** 描边压力 0–10 */
  pressure: number;
  /** 纸张亮度 0–50 */
  paperBrightness: number;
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
  const e = hash(xi + 1, yi + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (e - c) * u) * v;
}

export function defaultColoredPencil(): ColoredPencilEffect {
  return { kind: "coloredPencil", width: 5, pressure: 6, paperBrightness: 15 };
}

export function normalizeColoredPencil(fx: ColoredPencilEffect): ColoredPencilEffect {
  return {
    kind: "coloredPencil",
    width: Math.round(clampNum(fx.width, 1, 15, 5)),
    pressure: Math.round(clampNum(fx.pressure, 0, 10, 6)),
    paperBrightness: Math.round(clampNum(fx.paperBrightness, 0, 50, 15)),
  };
}

export function describeColoredPencil(fx: ColoredPencilEffect): string {
  const n = normalizeColoredPencil(fx);
  return `彩色铅笔 宽度 ${n.width} 压力 ${n.pressure} 亮度 ${n.paperBrightness}`;
}

export function coloredPencilPreview(fx: ColoredPencilEffect): string {
  const n = normalizeColoredPencil(fx);
  return `彩色铅笔 ${n.width} 宽度 · 压力 ${n.pressure}`;
}

export function coloredPencilCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: ColoredPencilEffect, scale: number): boolean {
  const n = normalizeColoredPencil(fx);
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
  const pitch = Math.max(2, n.width * scale * 0.9);
  const slope = 0.62;
  const press = 0.35 + n.pressure / 10 * 0.65;
  const paper = n.paperBrightness / 50;
  const grain = 0.045 + n.width / 15 * 0.03;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      // 斜向排线：沿线方向的值决定这一笔压得多实；再叠一道更疏的反向线，免得像瓦楞
      const u = (x + y * slope) / pitch;
      const line = Math.abs(u - Math.floor(u) - 0.5) * 2;
      const u2 = (x - y * slope) / (pitch * 1.75);
      const line2 = Math.abs(u2 - Math.floor(u2) - 0.5) * 2;
      const ink = Math.min(1, Math.pow(1 - line, 1.4) * press + Math.pow(1 - line2, 1.4) * press * 0.45);
      const tooth = smoothNoise(x * 0.6, y * 0.6, 41);
      const speck = (hash(x, y, 43) - 0.5) * grain * 255;
      const lift = (1 - ink) * paper * 0.55;
      d[i] = d[i] * (1 - lift) + 255 * lift + speck;
      d[i + 1] = d[i + 1] * (1 - lift) + 252 * lift + speck * 0.98;
      d[i + 2] = d[i + 2] * (1 - lift) + 246 * lift + speck * 0.94;
      // 纸纹凹处再漏一点白
      if (tooth > 0.62) {
        const w = (tooth - 0.62) * 0.5 * (0.4 + paper);
        d[i] = d[i] + (255 - d[i]) * w;
        d[i + 1] = d[i + 1] + (255 - d[i + 1]) * w;
        d[i + 2] = d[i + 2] + (255 - d[i + 2]) * w;
      }
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
