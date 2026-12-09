/**
 * 效果 > 艺术效果 > 调色刀：把画面切成一条条斜向刀带，每段刀带整体拖色、压平，
 * 刀口边缘留一道浅脊光，软化度越高过渡越糊。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface PaletteKnifeEffect {
  kind: "paletteKnife";
  /** 描边大小 1–50 */
  strokeSize: number;
  /** 描边细节 1–3 */
  strokeDetail: number;
  /** 软化度 0–15 */
  softness: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

function hash(x: number, y: number, seed: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return v - Math.floor(v);
}

export function defaultPaletteKnife(): PaletteKnifeEffect {
  return { kind: "paletteKnife", strokeSize: 8, strokeDetail: 2, softness: 5 };
}

export function normalizePaletteKnife(fx: PaletteKnifeEffect): PaletteKnifeEffect {
  return {
    kind: "paletteKnife",
    strokeSize: Math.round(clampNum(fx.strokeSize, 1, 50, 8)),
    strokeDetail: Math.round(clampNum(fx.strokeDetail, 1, 3, 2)),
    softness: Math.round(clampNum(fx.softness, 0, 15, 5)),
  };
}

export function describePaletteKnife(fx: PaletteKnifeEffect): string {
  const n = normalizePaletteKnife(fx);
  return `调色刀 描边大小 ${n.strokeSize} 细节 ${n.strokeDetail} 软化 ${n.softness}`;
}

export function paletteKnifePreview(fx: PaletteKnifeEffect): string {
  const n = normalizePaletteKnife(fx);
  return `调色刀 ${n.strokeSize} 大小 · 软化 ${n.softness}`;
}

/** 调色刀的刀口方向（-0.62 rad，跟 Illustrator 的默认斜向一致）。 */
const KNIFE_ANGLE = -0.62;

export function paletteKnifeCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: PaletteKnifeEffect, scale: number): boolean {
  const n = normalizePaletteKnife(fx);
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

  const size = Math.max(2, n.strokeSize * scale * 0.85);
  const band = size * 0.5;
  const taps = 2 + n.strokeDetail * 2;
  const soft = n.softness / 15;
  const dirx = Math.cos(KNIFE_ANGLE);
  const diry = Math.sin(KNIFE_ANGLE);
  // 刀带坐标：u 沿刀走、v 横跨刀带
  const nx = -diry;
  const ny = dirx;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (src2[i + 3] < 6) continue;
      const u = x * dirx + y * diry;
      const v = x * nx + y * ny;
      const bandId = Math.floor(v / band);
      const along = u / size + hash(bandId, 0, 17) * 0.9;
      const segId = Math.floor(along);
      const segSeed = hash(bandId, segId, 29);
      const shift = (segSeed - 0.5) * size * 0.55;
      let r = 0;
      let g = 0;
      let b = 0;
      let cnt = 0;
      for (let t = 0; t < taps; t++) {
        const off = shift + (t / Math.max(1, taps - 1) - 0.5) * size * 0.9;
        const sx = Math.min(W - 1, Math.max(0, Math.round(x - dirx * off)));
        const sy = Math.min(H - 1, Math.max(0, Math.round(y - diry * off)));
        const si = (sy * W + sx) * 4;
        if (src2[si + 3] < 6) continue;
        r += src2[si];
        g += src2[si + 1];
        b += src2[si + 2];
        cnt++;
      }
      if (!cnt) continue;
      r /= cnt;
      g /= cnt;
      b /= cnt;
      // 刀带相位：0 在刀心，1 在刀口
      const phase = Math.abs(((v / band) % 1 + 1) % 1 - 0.5) * 2;
      const ridge = (phase - 0.35) * 1.45;
      const light = 1 + ridge * 0.12 * (1 - soft * 0.7);
      const mix = 0.62 * (1 - soft * 0.45) * (0.85 + hash(bandId, segId, 41) * 0.3);
      // 刀口压平的色阶 + 细颗粒，避免整片死平
      const grain = (hash(x, y, 67) - 0.5) * (6 * (1 - soft * 0.5) + 2);
      d[i] = (src2[i] * (1 - mix) + r * mix * light) + grain;
      d[i + 1] = (src2[i + 1] * (1 - mix) + g * mix * light) + grain * 0.98;
      d[i + 2] = (src2[i + 2] * (1 - mix) + b * mix * light) + grain * 0.95;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
