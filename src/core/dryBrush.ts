/**
 * 效果 > 艺术效果 > 干画笔：沿同一个方向把像素拉成短笔触，再压色阶、加干颗粒。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface DryBrushEffect {
  kind: "dryBrush";
  /** 画笔细节 1–15 */
  detail: number;
  /** 画笔长度 0–10 */
  length: number;
  /** 纹理 1–3 */
  texture: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function defaultDryBrush(): DryBrushEffect {
  return { kind: "dryBrush", detail: 8, length: 4, texture: 2 };
}

export function normalizeDryBrush(fx: DryBrushEffect): DryBrushEffect {
  return {
    kind: "dryBrush",
    detail: Math.round(clampNum(fx.detail, 1, 15, 8)),
    length: Math.round(clampNum(fx.length, 0, 10, 4)),
    texture: Math.round(clampNum(fx.texture, 1, 3, 2)),
  };
}

export function dryBrushLength(fx: DryBrushEffect): number {
  const n = normalizeDryBrush(fx);
  return (n.length / 10) * 10 + 1;
}

export function describeDryBrush(fx: DryBrushEffect): string {
  const n = normalizeDryBrush(fx);
  return `干画笔 细节 ${n.detail} 长度 ${n.length} 纹理 ${n.texture}`;
}

export function dryBrushPreview(fx: DryBrushEffect): string {
  const n = normalizeDryBrush(fx);
  return `干画笔 长度 ${n.length} · 纹理 ${n.texture}`;
}

function hash(x: number, y: number, seed: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return v - Math.floor(v);
}

/** 双线性值噪声，用来做柔和、有机的飞白，而不是方块。 */
function softNoise(x: number, y: number, seed: number): number {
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

export function dryBrushCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: DryBrushEffect, scale: number): boolean {
  const n = normalizeDryBrush(fx);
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
  // 细节越高笔触越短、边缘越利
  const reach = Math.max(1, Math.round(dryBrushLength(n) * scale));
  const amp = n.texture * 6;
  const taps = 7;
  const levels = 8;
  const stepv = 255 / (levels - 1);
  // 干缝阈值：纹理越粗、细节越低，缺口越多
  const cut = 0.14 + n.texture * 0.06 + n.detail * 0.006;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (src2[i + 3] < 6) continue;
      // 每行按 hash 定一个轻微倾斜角，笔触像一刷刷过去
      const tilt = (hash(0, y, 5) - 0.5) * (16 - n.detail) * 0.12;
      let ar = 0, ag = 0, ab = 0, aa = 0, cnt = 0;
      for (let k = 0; k < taps; k++) {
        const f = k / (taps - 1) - 0.5;
        const sx = Math.min(W - 1, Math.max(0, Math.round(x + f * reach * 2)));
        const sy = Math.min(H - 1, Math.max(0, Math.round(y + f * reach * 2 * tilt)));
        const si = (sy * W + sx) * 4;
        ar += src2[si];
        ag += src2[si + 1];
        ab += src2[si + 2];
        aa += src2[si + 3];
        cnt++;
      }
      let nr = ar / cnt;
      let ng = ag / cnt;
      let nb = ab / cnt;
      const g = (hash(x, y, 23) - 0.5) * amp;
      nr = Math.round((nr + g) / stepv) * stepv;
      ng = Math.round((ng + g * 0.92) / stepv) * stepv;
      nb = Math.round((nb + g * 0.8) / stepv) * stepv;
      let a = aa / cnt;
      // 沿笔画方向拉长的软噪声咬掉 alpha：飞白跟着刷痕走，不是格子
      const nx = x * 0.14;
      const ny = y * 0.5;
      const dnoise = softNoise(nx + (hash(0, y, 5) - 0.5) * 0.8, ny, 31);
      const bite = dnoise < cut ? Math.min(1, (cut - dnoise) / (cut * 0.45)) : 0;
      if (bite > 0) a *= 1 - bite;
      d[i] = nr;
      d[i + 1] = ng;
      d[i + 2] = nb;
      d[i + 3] = a;
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
