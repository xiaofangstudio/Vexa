/**
 * 效果 > 艺术效果 > 海报边缘：先压色阶，再按亮度梯度描一圈深色边，边可以加粗。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface PosterEdgesEffect {
  kind: "posterEdges";
  /** 边缘厚度 0–10 */
  thickness: number;
  /** 边缘强度 0–6 */
  intensity: number;
  /** 色调分离 0–10（映射到 2–8 个色阶） */
  posterize: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function defaultPosterEdges(): PosterEdgesEffect {
  return { kind: "posterEdges", thickness: 3, intensity: 3, posterize: 5 };
}

export function normalizePosterEdges(fx: PosterEdgesEffect): PosterEdgesEffect {
  return {
    kind: "posterEdges",
    thickness: Math.round(clampNum(fx.thickness, 0, 10, 3)),
    intensity: Math.round(clampNum(fx.intensity, 0, 6, 3)),
    posterize: Math.round(clampNum(fx.posterize, 0, 10, 5)),
  };
}

/** 色调分离 0–10 → 实际色阶数 2–8。 */
export function posterLevels(fx: PosterEdgesEffect): number {
  const n = normalizePosterEdges(fx);
  return Math.min(8, Math.max(2, 2 + Math.round(n.posterize * 0.6)));
}

export function describePosterEdges(fx: PosterEdgesEffect): string {
  const n = normalizePosterEdges(fx);
  return `海报边缘 厚度 ${n.thickness} 强度 ${n.intensity} 色调分离 ${n.posterize}`;
}

export function posterEdgesPreview(fx: PosterEdgesEffect): string {
  const n = normalizePosterEdges(fx);
  return `海报边缘 厚 ${n.thickness} · ${posterLevels(n)} 色阶`;
}

export function posterEdgesCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: PosterEdgesEffect, scale: number): boolean {
  const n = normalizePosterEdges(fx);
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
  const lum = new Float32Array(W * H);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) lum[p] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  const mag = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(W - 1, x + 1);
      const y0 = Math.max(0, y - 1);
      const y1 = Math.min(H - 1, y + 1);
      const gx = lum[y * W + x1] - lum[y * W + x0];
      const gy = lum[y1 * W + x] - lum[y0 * W + x];
      mag[y * W + x] = Math.abs(gx) + Math.abs(gy);
    }
  }
  // 加粗：可分离的最大值滤波，窗口 = 2t+1
  const t = Math.max(0, Math.round(n.thickness * scale));
  let mask = mag;
  if (t > 0) {
    const win = t * 2 + 1;
    const tmp = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let m = 0;
        for (let k = -t; k <= t; k++) {
          const xx = Math.min(W - 1, Math.max(0, x + k));
          const v = mask[y * W + xx];
          if (v > m) m = v;
        }
        tmp[y * W + x] = m;
      }
    }
    const grown = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let m = 0;
        for (let k = -t; k <= t; k++) {
          const yy = Math.min(H - 1, Math.max(0, y + k));
          const v = tmp[yy * W + x];
          if (v > m) m = v;
        }
        grown[y * W + x] = m;
      }
    }
    mask = grown;
    void win;
  }
  const levels = posterLevels(n);
  const stepv = 255 / (levels - 1);
  const thr = 16;
  const edgeStrength = 0.35 + n.intensity / 6 * 0.65;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 6) continue;
      let r = Math.round(d[i] / stepv) * stepv;
      let g = Math.round(d[i + 1] / stepv) * stepv;
      let b = Math.round(d[i + 2] / stepv) * stepv;
      const m = mask[y * W + x];
      if (m > thr) {
        const k = Math.min(1, ((m - thr) / 55) * edgeStrength);
        r *= 1 - k;
        g *= 1 - k;
        b *= 1 - k;
      }
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
