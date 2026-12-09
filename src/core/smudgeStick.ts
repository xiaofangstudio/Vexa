/**
 * 效果 > 艺术效果 > 涂抹棒：沿斜向反复拖色，亮部按「高光区域」保留，再压一层颗粒。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface SmudgeStickEffect {
  kind: "smudgeStick";
  /** 笔触长度 1–15 */
  strokeLength: number;
  /** 高光区域 0–10 */
  highlight: number;
  /** 强度 0–10 */
  intensity: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

function hash(x: number, y: number, seed: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return v - Math.floor(v);
}

export function defaultSmudgeStick(): SmudgeStickEffect {
  return { kind: "smudgeStick", strokeLength: 6, highlight: 4, intensity: 6 };
}

export function normalizeSmudgeStick(fx: SmudgeStickEffect): SmudgeStickEffect {
  return {
    kind: "smudgeStick",
    strokeLength: Math.round(clampNum(fx.strokeLength, 1, 15, 6)),
    highlight: Math.round(clampNum(fx.highlight, 0, 10, 4)),
    intensity: Math.round(clampNum(fx.intensity, 0, 10, 6)),
  };
}

export function describeSmudgeStick(fx: SmudgeStickEffect): string {
  const n = normalizeSmudgeStick(fx);
  return `涂抹棒 长度 ${n.strokeLength} 高光 ${n.highlight} 强度 ${n.intensity}`;
}

export function smudgeStickPreview(fx: SmudgeStickEffect): string {
  const n = normalizeSmudgeStick(fx);
  return `涂抹棒 ${n.strokeLength} 长度 · 强度 ${n.intensity}`;
}

export function smudgeStickCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: SmudgeStickEffect, scale: number): boolean {
  const n = normalizeSmudgeStick(fx);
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
  const len = n.strokeLength * scale * 1.1;
  const dirx = Math.cos(-0.38);
  const diry = Math.sin(-0.38);
  const amp = n.intensity / 10;
  const protect = n.highlight / 10;
  const passes = 3;
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (src2[i + 3] < 6) continue;
        const l = (src2[i] * 0.299 + src2[i + 1] * 0.587 + src2[i + 2] * 0.114) / 255;
        const gate = 1 - protect * Math.max(0, l - 0.5) / 0.5;
        const off = (hash(x >> 2, y >> 2, 51 + pass) - 0.5) * len;
        const sx = Math.min(W - 1, Math.max(0, Math.round(x - dirx * (len * 0.35 + off))));
        const sy = Math.min(H - 1, Math.max(0, Math.round(y - diry * (len * 0.35 + off))));
        const si = (sy * W + sx) * 4;
        if (src2[si + 3] < 6) continue;
        const mix = 0.34 * amp * Math.max(0, gate);
        const r = d[i] * (1 - mix) + src2[si] * mix;
        const g = d[i + 1] * (1 - mix) + src2[si + 1] * mix;
        const b = d[i + 2] * (1 - mix) + src2[si + 2] * mix;
        // 沿笔触方向拉出条纹，再整体压脏
        const streak = (hash(Math.floor((x * dirx + y * diry) / (2.2 * Math.max(0.5, scale))), 7, 61) - 0.5) * 34 * amp;
        const dirty = 1 - amp * 0.035;
        d[i] = r * dirty + streak;
        d[i + 1] = g * dirty + streak * 0.97;
        d[i + 2] = b * dirty + streak * 0.93;
      }
    }
  }
  octx.putImageData(img, 0, 0);
  return true;
}
