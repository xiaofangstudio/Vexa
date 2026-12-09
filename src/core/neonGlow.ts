/**
 * 效果 > 艺术效果 > 霓虹灯光：按对象 alpha 拉一圈彩色辉光，再把原图层压在上面。
 * 栅格效果，SVG / PDF 保留原图。
 */
export interface NeonGlowEffect {
  kind: "neonGlow";
  /** 发光大小 1–20 */
  glowSize: number;
  /** 发光亮度 0–10 */
  glowBright: number;
  /** 发光颜色色相 0–360 */
  hue: number;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function defaultNeonGlow(): NeonGlowEffect {
  return { kind: "neonGlow", glowSize: 8, glowBright: 6, hue: 190 };
}

export function normalizeNeonGlow(fx: NeonGlowEffect): NeonGlowEffect {
  return {
    kind: "neonGlow",
    glowSize: Math.round(clampNum(fx.glowSize, 1, 20, 8)),
    glowBright: Math.round(clampNum(fx.glowBright, 0, 10, 6)),
    hue: Math.round(clampNum(fx.hue, 0, 360, 190)) % 360,
  };
}

const HUE_NAMES: Array<[number, string]> = [
  [15, "红"], [45, "橙"], [70, "黄"], [150, "绿"], [200, "青"], [250, "蓝"], [290, "紫"], [330, "品红"], [360, "红"],
];

function hueName(h: number): string {
  for (const [end, name] of HUE_NAMES) if (h <= end) return name;
  return "红";
}

export function describeNeonGlow(fx: NeonGlowEffect): string {
  const n = normalizeNeonGlow(fx);
  return `霓虹灯光 大小 ${n.glowSize} 亮度 ${n.glowBright} ${hueName(n.hue)} ${n.hue}°`;
}

export function neonGlowPreview(fx: NeonGlowEffect): string {
  const n = normalizeNeonGlow(fx);
  return `霓虹灯光 ${n.glowSize} 大小 · ${hueName(n.hue)} ${n.hue}°`;
}

export function neonGlowCanvas(src: HTMLCanvasElement, out: HTMLCanvasElement, fx: NeonGlowEffect, scale: number): boolean {
  const n = normalizeNeonGlow(fx);
  const octx = out.getContext("2d");
  if (!octx) return false;
  const W = out.width;
  const H = out.height;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, W, H);
  const radius = Math.max(1, n.glowSize * scale * 2.2);
  octx.save();
  octx.shadowColor = `hsl(${n.hue} 100% 62%)`;
  octx.shadowBlur = radius;
  octx.globalAlpha = (n.glowBright / 10) * 0.9;
  octx.drawImage(src, 0, 0);
  octx.restore();
  // 再叠一次窄辉光，让边缘更亮
  octx.save();
  octx.shadowColor = `hsl(${n.hue} 100% 72%)`;
  octx.shadowBlur = Math.max(1, radius * 0.35);
  octx.globalAlpha = (n.glowBright / 10) * 0.45;
  octx.drawImage(src, 0, 0);
  octx.restore();
  octx.drawImage(src, 0, 0);
  return true;
}
