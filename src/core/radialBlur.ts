/**
 * 效果 > 模糊 > 径向模糊：绕对象中心把像素沿圆弧（旋转）或沿射线（缩放）拉出运动模糊。
 * 栅格效果，SVG / PDF 保留原图。
 */
export type RadialMethod = "spin" | "zoom";
export type RadialQuality = "draft" | "normal" | "good" | "best";

export interface RadialBlurEffect {
  kind: "radialBlur";
  /** 数量 0–100 */
  amount: number;
  method: RadialMethod;
  quality: RadialQuality;
}

export const RADIAL_METHODS: [RadialMethod, string][] = [
  ["spin", "旋转"],
  ["zoom", "缩放"],
];

export const RADIAL_QUALITIES: [RadialQuality, string][] = [
  ["draft", "草图"],
  ["normal", "普通"],
  ["good", "好"],
  ["best", "最佳"],
];

/** 品质 → 采样数：越高质量越好、越慢。 */
export const RADIAL_STEPS: Record<RadialQuality, number> = {
  draft: 8,
  normal: 12,
  good: 18,
  best: 26,
};

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function defaultRadialBlur(): RadialBlurEffect {
  return { kind: "radialBlur", amount: 30, method: "spin", quality: "normal" };
}

export function normalizeRadialBlur(fx: RadialBlurEffect): RadialBlurEffect {
  const method = RADIAL_METHODS.some(([m]) => m === fx.method) ? fx.method : "spin";
  const quality = RADIAL_QUALITIES.some(([q]) => q === fx.quality) ? fx.quality : "normal";
  return {
    kind: "radialBlur",
    amount: Math.round(clampNum(fx.amount, 0, 100, 30) * 10) / 10,
    method,
    quality,
  };
}

export function radialAmount(fx: RadialBlurEffect): number {
  return normalizeRadialBlur(fx).amount;
}

export function methodName(m: RadialMethod): string {
  return RADIAL_METHODS.find(([k]) => k === m)?.[1] ?? "旋转";
}

export function qualityName(q: RadialQuality): string {
  return RADIAL_QUALITIES.find(([k]) => k === q)?.[1] ?? "普通";
}

export function describeRadialBlur(fx: RadialBlurEffect): string {
  const n = normalizeRadialBlur(fx);
  return `径向模糊 ${methodName(n.method)} 数量 ${n.amount} 品质 ${qualityName(n.quality)}`;
}

export function radialPreview(fx: RadialBlurEffect): string {
  const n = normalizeRadialBlur(fx);
  return `径向模糊 ${methodName(n.method)} ${n.amount}%`;
}

/**
 * 把 src 做一次径向模糊写进 out（同为整张画布尺寸）。
 * 内部先缩到 1/4 采样，再放大回去 —— 模糊本身软，省下的计算量很值。
 * center 用设备像素坐标（对象包围盒中心）。
 */
export function radialBlurCanvas(
  src: HTMLCanvasElement,
  out: HTMLCanvasElement,
  center: { x: number; y: number },
  fx: RadialBlurEffect,
): boolean {
  const n = normalizeRadialBlur(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  if (n.amount <= 0) {
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.globalCompositeOperation = "source-over";
    octx.clearRect(0, 0, out.width, out.height);
    octx.drawImage(src, 0, 0);
    return true;
  }
  const div = 4;
  const gw = Math.max(2, Math.round(src.width / div));
  const gh = Math.max(2, Math.round(src.height / div));
  const low = document.createElement("canvas");
  low.width = gw;
  low.height = gh;
  const lctx = low.getContext("2d");
  if (!lctx) return false;
  lctx.imageSmoothingEnabled = true;
  lctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, gw, gh);
  const data = lctx.getImageData(0, 0, gw, gh).data;
  const small = lctx.createImageData(gw, gh);
  const pix = small.data;
  const cx = (center.x * gw) / src.width;
  const cy = (center.y * gh) / src.height;
  const steps = RADIAL_STEPS[n.quality];
  const t = n.amount / 100;
  const sweep = t * Math.PI * 2;

  /** 逐像素的采样相位抖动：所有像素同步采样会在拖影里留下同心台阶，错开相位后变成连续的丝。 */
  const phase = (x: number, y: number): number => {
    const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  /** 双线性读低分辨率图：颜色按覆盖率预乘，否则透明处的黑会被平均进拖影，边缘发灰。 */
  const sample = (sx: number, sy: number): [number, number, number, number] => {
    const px = sx - 0.5;
    const py = sy - 0.5;
    const x0 = Math.min(gw - 2, Math.max(0, Math.floor(px)));
    const y0 = Math.min(gh - 2, Math.max(0, Math.floor(py)));
    const fx = Math.min(1, Math.max(0, px - x0));
    const fy = Math.min(1, Math.max(0, py - y0));
    const i00 = (y0 * gw + x0) * 4;
    const i10 = i00 + 4;
    const i01 = i00 + gw * 4;
    const i11 = i01 + 4;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    const a00 = (data[i00 + 3] / 255) * w00;
    const a10 = (data[i10 + 3] / 255) * w10;
    const a01 = (data[i01 + 3] / 255) * w01;
    const a11 = (data[i11 + 3] / 255) * w11;
    return [
      data[i00] * a00 + data[i10] * a10 + data[i01] * a01 + data[i11] * a11,
      data[i00 + 1] * a00 + data[i10 + 1] * a10 + data[i01 + 1] * a01 + data[i11 + 1] * a11,
      data[i00 + 2] * a00 + data[i10 + 2] * a10 + data[i01 + 2] * a01 + data[i11 + 2] * a11,
      a00 * 255 + a10 * 255 + a01 * 255 + a11 * 255,
    ];
  };

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let ar = 0;
      let ag = 0;
      let ab = 0;
      let aa = 0;
      const j = phase(x, y);
      for (let i = 0; i < steps; i++) {
        const f = (steps === 1 ? 0.5 : (i + j) / steps) - 0.5;
        let sx: number;
        let sy: number;
        if (n.method === "spin") {
          const ang = f * sweep;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          sx = cx + (x + 0.5 - cx) * cos - (y + 0.5 - cy) * sin;
          sy = cy + (x + 0.5 - cx) * sin + (y + 0.5 - cy) * cos;
        } else {
          const k = 1 + f * t * 1.6;
          sx = cx + (x + 0.5 - cx) * k;
          sy = cy + (y + 0.5 - cy) * k;
        }
        const [sr, sg, sb, sa] = sample(sx, sy);
        ar += sr;
        ag += sg;
        ab += sb;
        aa += sa;
      }
      const di = (y * gw + x) * 4;
      pix[di] = ar / steps;
      pix[di + 1] = ag / steps;
      pix[di + 2] = ab / steps;
      pix[di + 3] = aa / steps;
    }
  }
  // 相位抖动会把拖影打散成细颗粒，低分辨率上走一遍 3×3 高斯，放大后是干净的丝而不是噪点
  if (steps > 1) {
    const src2 = new Uint8ClampedArray(pix);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        let wr = 0, wg = 0, wb = 0, wa = 0, tot = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= gh) continue;
          const wy = dy === 0 ? 2 : 1;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= gw) continue;
            const wgt = wy * (dx === 0 ? 2 : 1);
            const si = (yy * gw + xx) * 4;
            wr += src2[si] * wgt;
            wg += src2[si + 1] * wgt;
            wb += src2[si + 2] * wgt;
            wa += src2[si + 3] * wgt;
            tot += wgt;
          }
        }
        const di = (y * gw + x) * 4;
        pix[di] = wr / tot;
        pix[di + 1] = wg / tot;
        pix[di + 2] = wb / tot;
        pix[di + 3] = wa / tot;
      }
    }
  }
  // 预乘还原成普通 alpha，putImageData 只认直通色
  for (let i = 0; i < pix.length; i += 4) {
    const a = pix[i + 3];
    if (a > 0) {
      const inv = 255 / a;
      pix[i] = Math.min(255, pix[i] * inv);
      pix[i + 1] = Math.min(255, pix[i + 1] * inv);
      pix[i + 2] = Math.min(255, pix[i + 2] * inv);
    } else {
      pix[i] = 0;
      pix[i + 1] = 0;
      pix[i + 2] = 0;
    }
  }
  lctx.putImageData(small, 0, 0);
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalCompositeOperation = "source-over";
  octx.globalAlpha = 1;
  octx.clearRect(0, 0, out.width, out.height);
  octx.imageSmoothingEnabled = true;
  octx.drawImage(low, 0, 0, gw, gh, 0, 0, out.width, out.height);
  return true;
}
