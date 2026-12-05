/**
 * 信息面板核心：把选择集与光标整理成 Illustrator 信息面板那几行读数。
 * 只做纯计算，UI 负责排版；单位跟随文档设置（px/pt/mm/cm/in）。
 */

import { nodeBox, unionBox, type Box } from "./geom";
import type { Artboard, Node, Paint, Stroke, VexaDoc } from "./types";
import { rulerPx } from "./rulers";
import type { VexaSettings } from "../stores/settings";

export type InfoUnit = VexaSettings["unit"];

/** 1 单位多少 px 的倒数：px → 显示值。 */
export function toUnit(px: number, unit: InfoUnit): number {
  return px / rulerPx(unit);
}

/** 读数保留两位小数，整数不带小数点。 */
export function fmtNum(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r);
}

export function fmtIn(px: number, unit: InfoUnit): string {
  return fmtNum(toUnit(px, unit));
}

export interface PaintInfo {
  /** 色块颜色；渐变取首色标，图案取定义主色。 */
  swatch: string;
  /** 面板正文：十六进制、渐变类型或“无”。 */
  label: string;
  /** 填充自带透明度，0–1。 */
  alpha: number;
}

const KIND_LABEL: Record<Paint["kind"], string> = {
  none: "无",
  solid: "实色",
  linear: "线性渐变",
  radial: "径向渐变",
  pattern: "图案",
};

export function paintInfo(p: Paint | null | undefined): PaintInfo | null {
  if (!p) return null;
  if (p.kind === "none") return { swatch: "transparent", label: "无", alpha: 1 };
  const stops = p.grad?.stops ?? [];
  const swatch = p.kind === "solid" ? p.color : stops[0]?.color ?? p.color;
  const label =
    p.kind === "solid" ? p.color.toUpperCase() : `${KIND_LABEL[p.kind]}${stops.length > 1 ? ` ${stops.length} 色` : ""}`;
  return { swatch, label, alpha: p.opacity };
}

export interface StrokeInfo extends PaintInfo {
  width: number;
}

export function strokeInfo(s: Stroke | null | undefined): StrokeInfo | null {
  if (!s) return null;
  const base = paintInfo(s);
  if (!base) return null;
  return { ...base, width: s.width };
}

export interface SelectionInfo {
  count: number;
  /** 叶子与组的联合包围盒，文档坐标。 */
  box: Box | null;
  /** 相对当前画板左上角的偏移；画板为空时退回文档坐标。 */
  rel: { x: number; y: number } | null;
  fill: PaintInfo | null;
  /** 多个对象的填充不一致。 */
  fillMixed: boolean;
  stroke: StrokeInfo | null;
  strokeMixed: boolean;
  /** 共同不透明度；不一致为 null。 */
  opacity: number | null;
  /** 单个对象的名称，多选为空。 */
  name: string | null;
}

const SAME_EPS = 0.001;

function boxOfNode(doc: VexaDoc, n: Node): Box | null {
  if (n.kind === "group") {
    let b: Box | null = null;
    for (const id of n.children) {
      const c = doc.nodes[id];
      if (!c) continue;
      const cb = boxOfNode(doc, c);
      if (cb) b = unionBox(b, cb);
    }
    return b;
  }
  return nodeBox(n);
}

/** 多选时取共同填充/描边；任意一项不同就标记 mixed。 */
export function selectionInfo(doc: VexaDoc, ids: string[], board?: Artboard | null): SelectionInfo {
  const nodes = [...new Set(ids)]
    .map((id) => doc.nodes[id])
    .filter((n): n is Node => !!n);
  let box: Box | null = null;
  for (const n of nodes) {
    const b = boxOfNode(doc, n);
    if (b) box = unionBox(box, b);
  }
  const first = nodes[0] ?? null;
  const fill0 = first && "fill" in first ? paintInfo(first.fill) : null;
  const stroke0 = first && "stroke" in first ? strokeInfo(first.stroke) : null;
  let fillMixed = false;
  let strokeMixed = false;
  let opacity: number | null = first ? first.opacity : null;
  for (const n of nodes.slice(1)) {
    const f = "fill" in n ? paintInfo(n.fill) : null;
    if ((f?.label ?? "") !== (fill0?.label ?? "")) fillMixed = true;
    const s = "stroke" in n ? strokeInfo(n.stroke) : null;
    if ((s?.label ?? "") !== (stroke0?.label ?? "") || Math.abs((s?.width ?? -1) - (stroke0?.width ?? -1)) > SAME_EPS)
      strokeMixed = true;
    if (opacity !== null && Math.abs(n.opacity - opacity) > SAME_EPS) opacity = null;
  }
  return {
    count: nodes.length,
    box,
    rel: box && board ? { x: box.x - board.x, y: box.y - board.y } : box ? { x: box.x, y: box.y } : null,
    fill: fill0,
    fillMixed,
    stroke: stroke0,
    strokeMixed,
    opacity,
    name: nodes.length === 1 ? first?.name ?? null : null,
  };
}

/** 光标相对画板的坐标；不在画板区域也照实给负值/超出值，跟 Illustrator 一致。 */
export function cursorOnBoard(p: { x: number; y: number } | null, board?: Artboard | null): { x: number; y: number } | null {
  if (!p) return null;
  if (!board) return p;
  return { x: p.x - board.x, y: p.y - board.y };
}
