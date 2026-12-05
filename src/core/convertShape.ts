/**
 * 效果 > 转换为形状：把任意路径当成矩形 / 圆角矩形 / 椭圆的"框"，
 * 按非破坏效果重画几何——原锚点不动，随时改参数或清掉。
 */
import type { Box } from "./geom";
import type { SubPath } from "./types";

export type ConvertShapeKind = "rect" | "roundrect" | "ellipse";

export const CONVERT_SHAPE_LABELS: [ConvertShapeKind, string][] = [
  ["rect", "矩形"],
  ["roundrect", "圆角矩形"],
  ["ellipse", "椭圆"],
];

export interface ConvertShapeOptions {
  kind: ConvertShapeKind;
  /** true = 按下面输入的宽高重画（绕原包围盒中心）；false = 沿用对象自身包围盒 */
  absolute: boolean;
  width: number;
  height: number;
  /** 圆角半径，按短边一半截断 */
  radius: number;
}

export function defaultConvertShape(kind: ConvertShapeKind = "rect"): ConvertShapeOptions {
  return { kind, absolute: false, width: 100, height: 100, radius: 8 };
}

function clamp(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

export function normalizeConvertShape(o: Partial<ConvertShapeOptions> | null | undefined): ConvertShapeOptions {
  const kind: ConvertShapeKind =
    o?.kind === "roundrect" || o?.kind === "ellipse" ? o.kind : "rect";
  return {
    kind,
    absolute: !!o?.absolute,
    width: clamp(Number(o?.width), 0.01, 100000, 100),
    height: clamp(Number(o?.height), 0.01, 100000, 100),
    radius: clamp(Number(o?.radius), 0, 10000, 8),
  };
}

/** 相对尺寸且对象本身就是空的框时视为原样（矩形包住矩形没有变化）。 */
export function isIdentityConvertShape(o: ConvertShapeOptions): boolean {
  return !o.absolute;
}

/**
 * 按包围盒生成目标形状的锚点（顺时针，闭合）。
 * 绝对尺寸绕原包围盒中心缩放，与 Illustrator 一致。
 */
export function convertShapeSubpaths(box: Box, raw: ConvertShapeOptions): SubPath[] {
  const o = normalizeConvertShape(raw);
  const w = o.absolute ? o.width : Math.abs(box.w);
  const h = o.absolute ? o.height : Math.abs(box.h);
  if (w < 0.01 || h < 0.01) return [];
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const x1 = x0 + w;
  const y1 = y0 + h;

  if (o.kind === "ellipse") {
    const kx = (w / 2) * 0.5522847498;
    const ky = (h / 2) * 0.5522847498;
    return [{
      closed: true,
      anchors: [
        { x: cx, y: y0, hIn: { x: cx - kx, y: y0 }, hOut: { x: cx + kx, y: y0 }, smooth: true },
        { x: x1, y: cy, hIn: { x: x1, y: cy - ky }, hOut: { x: x1, y: cy + ky }, smooth: true },
        { x: cx, y: y1, hIn: { x: cx + kx, y: y1 }, hOut: { x: cx - kx, y: y1 }, smooth: true },
        { x: x0, y: cy, hIn: { x: x0, y: cy + ky }, hOut: { x: x0, y: cy - ky }, smooth: true },
      ],
    }];
  }

  if (o.kind === "roundrect") {
    const r = Math.max(0, Math.min(o.radius, Math.min(w, h) / 2));
    if (r <= 0.01) return rectSub(x0, y0, x1, y1);
    const k = r * 0.5522847498;
    return [{
      closed: true,
      anchors: [
        { x: x0 + r, y: y0, hIn: { x: x0 + r - k, y: y0 }, hOut: null, smooth: false },
        { x: x1 - r, y: y0, hIn: null, hOut: { x: x1 - r + k, y: y0 }, smooth: false },
        { x: x1, y: y0 + r, hIn: { x: x1, y: y0 + r - k }, hOut: null, smooth: false },
        { x: x1, y: y1 - r, hIn: null, hOut: { x: x1, y: y1 - r + k }, smooth: false },
        { x: x1 - r, y: y1, hIn: { x: x1 - r + k, y: y1 }, hOut: null, smooth: false },
        { x: x0 + r, y: y1, hIn: null, hOut: { x: x0 + r - k, y: y1 }, smooth: false },
        { x: x0, y: y1 - r, hIn: { x: x0, y: y1 - r + k }, hOut: null, smooth: false },
        { x: x0, y: y0 + r, hIn: null, hOut: { x: x0, y: y0 + r - k }, smooth: false },
      ],
    }];
  }

  return rectSub(x0, y0, x1, y1);
}

function rectSub(x0: number, y0: number, x1: number, y1: number): SubPath[] {
  return [{
    closed: true,
    anchors: [
      { x: x0, y: y0, hIn: null, hOut: null, smooth: false },
      { x: x1, y: y0, hIn: null, hOut: null, smooth: false },
      { x: x1, y: y1, hIn: null, hOut: null, smooth: false },
      { x: x0, y: y1, hIn: null, hOut: null, smooth: false },
    ],
  }];
}

export function describeConvertShape(o: ConvertShapeOptions): string {
  const name = CONVERT_SHAPE_LABELS.find(([k]) => k === o.kind)?.[1] ?? "矩形";
  if (!o.absolute) return `转换为形状：${name} · 相对原包围盒`;
  const r = o.kind === "roundrect" ? ` 圆角 ${Math.round(o.radius)}` : "";
  return `转换为形状：${name} ${Math.round(o.width)} × ${Math.round(o.height)}${r}`;
}
