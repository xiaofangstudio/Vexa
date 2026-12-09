/**
 * 效果 > 艺术效果 > 底纹化：程序化砖 / 粗麻 / 帆布 / 砂岩四种纹理，按浮雕量压明暗。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface TexturizerEffect {
  kind: "texturizer";
  /** 纹理 1–4（砖 / 粗麻 / 帆布 / 砂岩） */
  texture: number;
  /** 缩放 1–10 */
  scaling: number;
  /** 浮雕 0–10 */
  relief: number;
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

export function defaultTexturizer(): TexturizerEffect {
  return { kind: "texturizer", texture: 2, scaling: 4, relief: 5 };
}

export function normalizeTexturizer(fx: TexturizerEffect): TexturizerEffect {
  return {
    kind: "texturizer",
    texture: Math.round(clampNum(fx.texture, 1, 4, 2)),
    scaling: Math.round(clampNum(fx.scaling, 1, 10, 4)),
    relief: Math.round(clampNum(fx.relief, 0, 10, 5)),
  };
}

const NAMES = ["", "砖", "粗麻", "帆布", "砂岩"];

export function describeTexturizer(fx: TexturizerEffect): string {
  const n = normalizeTexturizer(fx);
  return `底纹化 纹理 ${NAMES[n.texture]} 缩放 ${n.scaling} 浮雕 ${n.relief}`;
}

export function texturizerPreview(fx: TexturizerEffect): string {
  const n = normalizeTexturizer(fx);
  return `底纹化 ${NAMES[n.texture]} · 缩放 ${n.scaling}`;
}

/** 返回 -0.5..0.5 的高度图，正数凸起、负数凹下。 */
function heightAt(u: number, v: number, tex: number): number {
  if (tex === 1) {
    // 砖：错缝砖块 + 灰缝
    const row = Math.floor(v);
    const offset = row % 2 === 0 ? 0 : 0.5;
    const bx = u + offset;
    const mortarX = Math.abs(bx - Math.floor(bx) - 0.5) > 0.46 ? -0.5 : 0;
    const mortarY = Math.abs(v - Math.floor(v) - 0.5) > 0.44 ? -0.5 : 0;
    return mortarX + mortarY + (hash(Math.floor(bx), row, 7) - 0.5) * 0.12;
  }
  if (tex === 2) {
    // 粗麻：粗细两组正交线交织
    const a = Math.sin(u * Math.PI * 2) * 0.5;
    const b = Math.sin(v * Math.PI * 2) * 0.5;
    return a * 0.55 + b * 0.55 + (hash(Math.floor(u * 2), Math.floor(v * 2), 11) - 0.5) * 0.15;
  }
  if (tex === 3) {
    // 帆布：更细的经纬 + 轻微抖动
    const a = Math.sin(u * Math.PI * 2 * 2.2) * 0.4;
    const b = Math.sin(v * Math.PI * 2 * 2.2) * 0.4;
    return a + b + (smoothNoise(u * 3, v * 3, 13) - 0.5) * 0.25;
  }
  // 砂岩：多倍频噪声
  let n = 0, amp = 1, f = 1;
  for (let o = 0; o < 3; o++) {
    n += smoothNoise(u * f, v * f, 17 + o) * amp;
    amp *= 0.55;
    f *= 2.1;
  }
  return n - 0.35;
}

export function texturizerCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: TexturizerEffect, scale: number): boolean {
  const n = normalizeTexturizer(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, W, H);
  octx.drawImage(src, 0, 0);
  if (n.relief === 0) return true;
  const img = octx.getImageData(0, 0, W, H);
  const d = img.data;
  const cell = Math.max(2, (2 + n.scaling * 1.15) * scale);
  const relief = n.relief / 10;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      const h = heightAt(x / cell, y / cell, n.texture);
      const lift = h * relief * 0.5;
      // 凸处提亮、凹处压暗；砂岩再偏暖一点
      const warm = n.texture === 4 ? 1 : 0.6;
      d[i] = d[i] + (255 - d[i]) * Math.max(0, lift) - d[i] * Math.max(0, -lift) * 0.55;
      d[i + 1] = d[i + 1] + (255 - d[i + 1]) * Math.max(0, lift) * 0.97 - d[i + 1] * Math.max(0, -lift) * 0.5;
      d[i + 2] = d[i + 2] + (255 - d[i + 2]) * Math.max(0, lift) * (0.9 - warm * 0.04) - d[i + 2] * Math.max(0, -lift) * 0.45;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
