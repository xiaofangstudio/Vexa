/** 对象 > 变换 > 缩放…：整选区绕指定参考点等比 / 非等比缩放，可带副本与描边缩放。 */
import type { Box } from "./geom";
import type { Pt, VexaDoc } from "./types";
import { scaleNodes, selectionBox } from "./vectorOps";
import { duplicateLayers } from "./layers";

/** 九宫格参考点：nw/n/ne/w/center/e/sw/s/se */
export type ScaleRef = "nw" | "n" | "ne" | "w" | "center" | "e" | "sw" | "s" | "se";

export interface ScaleOptions {
  /** 水平缩放百分比，100 为不变 */
  percentX: number;
  /** 垂直缩放百分比，等比时跟随水平值 */
  percentY: number;
  uniform: boolean;
  ref: ScaleRef;
  /** 缩放描边与效果线宽 */
  strokeScale: boolean;
  /** 额外副本数量（0–50） */
  copies: number;
}

export const SCALE_DEFAULTS: ScaleOptions = {
  percentX: 100,
  percentY: 100,
  uniform: true,
  ref: "center",
  strokeScale: true,
  copies: 0,
};

const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const REFS: ScaleRef[] = ["nw", "n", "ne", "w", "center", "e", "sw", "s", "se"];

/** 非法值回落：缩放 1–1000%（允许负值翻面时保留符号）、副本 0–50 取整。 */
export function normalizeScale(raw: Partial<ScaleOptions> | null | undefined): ScaleOptions {
  const o = raw ?? {};
  const px = clamp(num(o.percentX, 100), -1000, 1000);
  const uniform = o.uniform !== false;
  const py = uniform ? px : clamp(num(o.percentY, 100), -1000, 1000);
  const keep = (v: number) => (Math.abs(v) < 1 ? (v < 0 ? -1 : 1) : v);
  return {
    percentX: keep(px),
    percentY: keep(py),
    uniform,
    ref: REFS.includes(o.ref as ScaleRef) ? (o.ref as ScaleRef) : "center",
    strokeScale: o.strokeScale !== false,
    copies: Math.round(clamp(num(o.copies, 0), 0, 50)),
  };
}

/** 参考点在包围盒上的坐标。 */
export function scaleOrigin(box: Box, ref: ScaleRef): Pt {
  const x =
    ref === "nw" || ref === "w" || ref === "sw" ? box.x : ref === "ne" || ref === "e" || ref === "se" ? box.x + box.w : box.x + box.w / 2;
  const y =
    ref === "nw" || ref === "n" || ref === "ne" ? box.y : ref === "sw" || ref === "s" || ref === "se" ? box.y + box.h : box.y + box.h / 2;
  return { x, y };
}

export function scaleIsIdentity(o: ScaleOptions): boolean {
  return o.percentX === 100 && (o.uniform || o.percentY === 100);
}

export interface ScaleResult {
  /** 被缩放的原始对象数 */
  scaled: number;
  copies: number;
  lastIds: string[];
}

/** 整选区绕参考点缩放；副本从上一份再缩一次，所以会按同一参考点层层外扩 / 内收。 */
export function scaleSelection(doc: VexaDoc, ids: string[], raw: Partial<ScaleOptions>): ScaleResult {
  const o = normalizeScale(raw);
  const target = ids.filter((id) => doc.nodes[id] && !doc.nodes[id].locked);
  const box = target.length ? selectionBox(doc, target) : null;
  if (!box) return { scaled: 0, copies: 0, lastIds: [] };
  const origin = scaleOrigin(box, o.ref);
  const sx = o.percentX / 100;
  const sy = (o.uniform ? o.percentX : o.percentY) / 100;
  const opts = { scaleStrokes: o.strokeScale };

  for (const id of target) scaleNodes(doc, [id], box, sx, sy, origin, opts);
  let prev = target;
  const lastIds = [...target];
  let copiesMade = 0;
  for (let i = 0; i < o.copies; i++) {
    const dup = duplicateLayers(doc, prev);
    if (!dup.ids.length) break;
    const keep = dup.ids.filter((id) => doc.nodes[id]);
    for (const id of keep) scaleNodes(doc, [id], box, sx, sy, origin, opts);
    copiesMade += keep.length;
    prev = keep;
    lastIds.push(...keep);
  }
  return { scaled: target.length, copies: copiesMade, lastIds };
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** 中文摘要：`等比 150% / 参考点 左上 / 2 个副本`。 */
export function describeScale(raw: Partial<ScaleOptions>): string {
  const o = normalizeScale(raw);
  const refLabel: Record<ScaleRef, string> = {
    nw: "左上", n: "上中", ne: "右上", w: "左中", center: "中心", e: "右中", sw: "左下", s: "下中", se: "右下",
  };
  const parts: string[] = [];
  parts.push(o.uniform ? `等比 ${round1(o.percentX)}%` : `缩放 ${round1(o.percentX)}% × ${round1(o.percentY)}%`);
  parts.push(`参考点 ${refLabel[o.ref]}`);
  if (!o.strokeScale) parts.push("描边不跟着缩");
  if (o.copies) parts.push(`${o.copies} 个副本`);
  return parts.join(" / ");
}
