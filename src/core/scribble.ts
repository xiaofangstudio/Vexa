/**
 * 效果 > 风格化 > 涂抹：把对象的填充换成一层层手绘乱线，线只落在轮廓里（负路径重叠时允许向外冒一点）。
 * 栅格效果，SVG / PDF 保留原图。
 */
export type ScribbleDirection = "outward" | "inward";

export interface ScribbleEffect {
  kind: "scribble";
  /** 线条方向 0–180 度 */
  angle: number;
  /** 路径重叠 -50–50：负值让线往外冒，0 与正值严格裁在轮廓里 */
  overlap: number;
  /** 抖动幅度 1–15 */
  variation: number;
  /** 描边宽度 0.5–10 */
  width: number;
  /** 曲线方向：向外允许越出轮廓，向内只走轮廓内 */
  direction: ScribbleDirection;
}

export const SCRIBBLE_DIRECTIONS: [ScribbleDirection, string][] = [
  ["outward", "向外"],
  ["inward", "向内"],
];

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function defaultScribble(): ScribbleEffect {
  return { kind: "scribble", angle: 45, overlap: 0, variation: 5, width: 2, direction: "outward" };
}

export function normalizeScribble(fx: ScribbleEffect): ScribbleEffect {
  const direction = SCRIBBLE_DIRECTIONS.some(([d]) => d === fx.direction) ? fx.direction : "outward";
  return {
    kind: "scribble",
    angle: Math.round(clampNum(fx.angle, 0, 180, 45) * 10) / 10,
    overlap: Math.round(clampNum(fx.overlap, -50, 50, 0)),
    variation: Math.round(clampNum(fx.variation, 1, 15, 5)),
    width: Math.round(clampNum(fx.width, 0.5, 10, 2) * 10) / 10,
    direction,
  };
}

export function scribbleWidth(fx: ScribbleEffect): number {
  return normalizeScribble(fx).width;
}

export function directionName(d: ScribbleDirection): string {
  return SCRIBBLE_DIRECTIONS.find(([k]) => k === d)?.[1] ?? "向外";
}

export function describeScribble(fx: ScribbleEffect): string {
  const n = normalizeScribble(fx);
  return `涂抹 角度 ${n.angle} 变化 ${n.variation} 宽度 ${n.width}`;
}

export function scribblePreview(fx: ScribbleEffect): string {
  const n = normalizeScribble(fx);
  return `涂抹 ${n.angle}° 宽 ${n.width}`;
}

/** 一维线性同余随机，固定种子，重绘不闪。 */
function rngFactory(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 把 src 的填充涂成乱线：逐行锯齿线覆盖整块区域，最后用对象 alpha 裁形。
 * scale 是画布缩放（文档单位 → 设备像素）。
 */
export function scribbleCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: ScribbleEffect, scale: number): boolean {
  const n = normalizeScribble(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.filter = "none";
  octx.clearRect(0, 0, W, H);

  // 取整层的平均色（按 alpha 加权），乱线就在这个色上做深浅变化
  const low = document.createElement("canvas");
  low.width = Math.max(2, Math.round(W / 8));
  low.height = Math.max(2, Math.round(H / 8));
  const lctx = low.getContext("2d");
  if (!lctx) return false;
  lctx.drawImage(src, 0, 0, W, H, 0, 0, low.width, low.height);
  const d = lctx.getImageData(0, 0, low.width, low.height).data;
  let sr = 0, sg = 0, sb = 0, sa = 0;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 6) continue;
    sr += d[i] * a;
    sg += d[i + 1] * a;
    sb += d[i + 2] * a;
    sa += a;
  }
  const base = sa > 0 ? [sr / sa, sg / sa, sb / sa] : [40, 40, 40];

  const widthPx = Math.max(0.6, n.width * scale);
  const gap = Math.max(2.5, widthPx * 2.2);
  const step = Math.max(5, widthPx * 3.4);
  const amp = Math.max(0.4, n.variation * widthPx * 0.5);
  const span = Math.hypot(W, H) / 2 + gap * 2;
  const rnd = rngFactory(20261208 + Math.round(n.angle * 7) + Math.round(n.variation * 13));

  octx.save();
  octx.translate(W / 2, H / 2);
  octx.rotate((n.angle * Math.PI) / 180);
  octx.lineJoin = "round";
  octx.lineCap = "round";
  for (let v = -span; v <= span; v += gap) {
    octx.beginPath();
    let flip = rnd() > 0.5;
    octx.moveTo(-span, v + (flip ? amp : -amp));
    for (let u = -span + step; u <= span; u += step) {
      flip = !flip;
      const jitter = 0.5 + rnd() * 0.5;
      octx.lineTo(u, v + (flip ? amp : -amp) * jitter);
    }
    const shift = (rnd() - 0.5) * 22;
    octx.lineWidth = widthPx * (0.78 + rnd() * 0.44);
    const comp = (i: number) => Math.min(255, Math.max(0, Math.round(base[i] + shift)));
    octx.strokeStyle = `rgb(${comp(0)},${comp(1)},${comp(2)})`;
    octx.stroke();
  }
  octx.restore();

  // 裁形：负的路径重叠把 mask 糊开一点，线就能冒出轮廓
  const blurPx = n.overlap < 0 && n.direction === "outward" ? (-n.overlap / 50) * widthPx * 4 : 0;
  octx.globalCompositeOperation = "destination-in";
  if (blurPx > 0.2) octx.filter = `blur(${blurPx}px)`;
  octx.drawImage(src, 0, 0);
  octx.filter = "none";
  octx.globalCompositeOperation = "source-over";
  return true;
}
