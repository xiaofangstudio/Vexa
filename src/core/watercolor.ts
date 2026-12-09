/**
 * 效果 > 艺术效果 > 水彩：先糊一遍，再提饱和、压色阶、加纸纹、按亮度梯度压暗边缘。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface WatercolorEffect {
  kind: "watercolor";
  /** 画笔细节 1–15：越大糊得越少 */
  detail: number;
  /** 阴影强度 0–10 */
  shadow: number;
  /** 纹理 1–3 */
  texture: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function defaultWatercolor(): WatercolorEffect {
  return { kind: "watercolor", detail: 5, shadow: 4, texture: 2 };
}

export function normalizeWatercolor(fx: WatercolorEffect): WatercolorEffect {
  return {
    kind: "watercolor",
    detail: Math.round(clampNum(fx.detail, 1, 15, 5)),
    shadow: Math.round(clampNum(fx.shadow, 0, 10, 4)),
    texture: Math.round(clampNum(fx.texture, 1, 3, 2)),
  };
}

export function watercolorBlur(fx: WatercolorEffect): number {
  const n = normalizeWatercolor(fx);
  return ((15 - n.detail) / 14) * 6;
}

export function describeWatercolor(fx: WatercolorEffect): string {
  const n = normalizeWatercolor(fx);
  return `水彩 细节 ${n.detail} 阴影 ${n.shadow} 纹理 ${n.texture}`;
}

export function watercolorPreview(fx: WatercolorEffect): string {
  const n = normalizeWatercolor(fx);
  return `水彩 细节 ${n.detail} · 阴影 ${n.shadow}`;
}

function grain(x: number, y: number, seed: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return v - Math.floor(v);
}

/** 双线性插值的值噪声：块与块之间过渡平滑，不会出现小方格。 */
function smoothNoise(x: number, y: number, cell: number, seed: number): number {
  const fx = x / cell;
  const fy = y / cell;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = grain(x0, y0, seed);
  const b = grain(x0 + 1, y0, seed);
  const c = grain(x0, y0 + 1, seed);
  const e = grain(x0 + 1, y0 + 1, seed);
  const top = a + (b - a) * sx;
  const bot = c + (e - c) * sx;
  return top + (bot - top) * sy;
}

export function watercolorCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: WatercolorEffect, scale: number): boolean {
  const n = normalizeWatercolor(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, W, H);
  const blurPx = watercolorBlur(n) * scale;
  octx.filter = blurPx > 0.2 ? `blur(${blurPx}px)` : "none";
  octx.drawImage(src, 0, 0);
  octx.filter = "none";
  const img = octx.getImageData(0, 0, W, H);
  const d = img.data;
  // 先算亮度，给边缘压暗用
  const lum = new Float32Array(W * H);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) lum[p] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
  const sh = n.shadow / 10;
  const amp = n.texture * 4;
  const levels = 20;
  const stepv = 255 / (levels - 1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const l = lum[y * W + x];
      // 提饱和：按亮度往两边拉
      const sat = 1.22;
      let nr = l + (r - l) * sat;
      let ng = l + (g - l) * sat;
      let nb = l + (b - l) * sat;
      // 边缘压暗：左右 + 上下亮度差
      const lx = lum[y * W + Math.min(W - 1, x + 1)] - lum[y * W + Math.max(0, x - 1)];
      const ly = lum[Math.min(H - 1, y + 1) * W + x] - lum[Math.max(0, y - 1) * W + x];
      const edge = (Math.abs(lx) + Math.abs(ly)) / 90;
      const darken = 1 - sh * 0.85 * Math.min(1, edge);
      nr *= darken;
      ng *= darken;
      nb *= darken;
      // 纸纹：偏暖的颗粒
      const gr = (grain(x, y, 11) - 0.5) * amp;
      // 水痕：两档平滑噪声叠出斑驳，像颜料在水里没化匀
      const blotCell = Math.max(6, Math.round(18 * scale));
      const blot = (smoothNoise(x, y, blotCell, 47) - 0.5) * 0.12 + (smoothNoise(x, y, blotCell * 3, 59) - 0.5) * 0.08;
      // 湿边：轮廓被糊开的那一圈 alpha 不足，压深一点
      const wet = n.shadow > 0 ? 1 - sh * 0.55 * Math.min(1, (255 - d[i + 3]) / 110) : 1;
      nr = (nr + gr * 1.05) * (1 + blot) * wet;
      ng = (ng + gr * 0.95) * (1 + blot) * wet;
      nb = (nb + gr * 0.78) * (1 + blot * 0.85) * wet;
      // 压色阶，做出水彩块的边界
      d[i] = Math.round(Math.round(nr / stepv) * stepv);
      d[i + 1] = Math.round(Math.round(ng / stepv) * stepv);
      d[i + 2] = Math.round(Math.round(nb / stepv) * stepv);
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
