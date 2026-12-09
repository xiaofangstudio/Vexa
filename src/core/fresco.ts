/**
 * 效果 > 艺术效果 > 壁画：把颜色拍成略错位的短笔触块，再撒一层灰泥颗粒，像墙上的湿壁画。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface FrescoEffect {
  kind: "fresco";
  /** 画笔大小 1–10 */
  brushSize: number;
  /** 细节 1–15 */
  detail: number;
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

export function defaultFresco(): FrescoEffect {
  return { kind: "fresco", brushSize: 3, detail: 8, texture: 2 };
}

export function normalizeFresco(fx: FrescoEffect): FrescoEffect {
  return {
    kind: "fresco",
    brushSize: Math.round(clampNum(fx.brushSize, 1, 10, 3)),
    detail: Math.round(clampNum(fx.detail, 1, 15, 8)),
    texture: Math.round(clampNum(fx.texture, 1, 3, 2)),
  };
}

export function frescoCell(fx: FrescoEffect): number {
  const n = normalizeFresco(fx);
  return Math.max(2, n.brushSize * 2);
}

export function describeFresco(fx: FrescoEffect): string {
  const n = normalizeFresco(fx);
  return `壁画 画笔 ${n.brushSize} 细节 ${n.detail} 纹理 ${n.texture}`;
}

export function frescoPreview(fx: FrescoEffect): string {
  const n = normalizeFresco(fx);
  return `壁画 画笔 ${n.brushSize} · 纹理 ${n.texture}`;
}

export function frescoCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: FrescoEffect, scale: number): boolean {
  const n = normalizeFresco(fx);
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
  const cell = Math.max(2, Math.round(frescoCell(n) * scale));
  const fine = 1 + (15 - n.detail) / 14;
  const stepv = 255 / 9;
  for (let cy = 0; cy < H; cy += cell) {
    for (let cx = 0; cx < W; cx += cell) {
      // 每格取（略错位的）平均色，块与块像手抹的
      const sx0 = Math.min(W - 1, Math.max(0, cx + Math.round((hash(cx, cy, 91) - 0.5) * cell * 0.4 * fine)));
      const sy0 = Math.min(H - 1, Math.max(0, cy + Math.round((hash(cx, cy, 93) - 0.5) * cell * 0.4 * fine)));
      let ar = 0, ag = 0, ab = 0, aa = 0, cnt = 0;
      for (let y = sy0; y < Math.min(H, sy0 + cell); y++) {
        for (let x = sx0; x < Math.min(W, sx0 + cell); x++) {
          const i = (y * W + x) * 4;
          if (src2[i + 3] < 6) continue;
          ar += src2[i];
          ag += src2[i + 1];
          ab += src2[i + 2];
          aa += src2[i + 3];
          cnt++;
        }
      }
      if (cnt === 0) continue;
      const tint = (hash(cx, cy, 95) - 0.5) * n.texture * 4;
      const nr = Math.round((ar / cnt + tint) / stepv) * stepv;
      const ng = Math.round((ag / cnt + tint * 0.85) / stepv) * stepv;
      const nb = Math.round((ab / cnt + tint * 0.6) / stepv) * stepv;
      const a = aa / cnt;
      for (let y = cy; y < Math.min(H, cy + cell); y++) {
        for (let x = cx; x < Math.min(W, cx + cell); x++) {
          const i = (y * W + x) * 4;
          if (src2[i + 3] < 6) continue;
          const grain = (hash(x, y, 97) - 0.5) * n.texture * 7;
          d[i] = Math.round((nr + grain) / stepv) * stepv;
          d[i + 1] = Math.round((ng + grain) / stepv) * stepv;
          d[i + 2] = Math.round((nb + grain) / stepv) * stepv;
          d[i + 3] = a;
        }
      }
    }
  }
  // 3×3 柔化块边，再撒灰泥颗粒并压回 9 档，避免看起来像马赛克
  const soft = new Uint8ClampedArray(d);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (soft[i + 3] < 6) continue;
      let sr = 0, sg = 0, sb = 0, sw = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const yy = Math.min(H - 1, Math.max(0, y + ky));
          const xx = Math.min(W - 1, Math.max(0, x + kx));
          const w = kx === 0 && ky === 0 ? 2 : 1;
          const si = (yy * W + xx) * 4;
          if (soft[si + 3] < 6) continue;
          sr += soft[si] * w;
          sg += soft[si + 1] * w;
          sb += soft[si + 2] * w;
          sw += w;
        }
      }
      const grain = (hash(x, y, 97) - 0.5) * n.texture * 5;
      d[i] = Math.round((sr / sw + grain) / stepv) * stepv;
      d[i + 1] = Math.round((sg / sw + grain) / stepv) * stepv;
      d[i + 2] = Math.round((sb / sw + grain) / stepv) * stepv;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
