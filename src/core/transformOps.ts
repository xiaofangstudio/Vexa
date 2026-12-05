/** 对象 > 变换：移动… / 旋转… / 镜像… 的核心（参考点九宫格、极坐标、副本链）。 */
import type { Pt, VexaDoc } from "./types";
import { duplicateLayers } from "./layers";
import { mapNodePoints, rotateNodesAround, selectionBox, translateNode } from "./vectorOps";
import type { ScaleRef } from "./scaleSelection";
import { scaleOrigin } from "./scaleSelection";

const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

export interface OpResult {
  affected: number;
  copies: number;
  lastIds: string[];
}

function liveIds(doc: VexaDoc, ids: string[]): string[] {
  return ids.filter((id) => doc.nodes[id] && !doc.nodes[id].locked);
}

function originOf(doc: VexaDoc, ids: string[], ref: ScaleRef): Pt | null {
  const box = selectionBox(doc, ids);
  return box ? scaleOrigin(box, ref) : null;
}

/* ---------------- 移动 ---------------- */

export interface MoveOptions {
  /** offset：按水平 / 垂直位移；polar：按距离 + 角度 */
  mode: "offset" | "polar";
  dx: number;
  dy: number;
  distance: number;
  angle: number;
  copies: number;
}

export const MOVE_DEFAULTS: MoveOptions = { mode: "offset", dx: 0, dy: 0, distance: 0, angle: 0, copies: 0 };

export function normalizeMove(raw: Partial<MoveOptions> | null | undefined): MoveOptions {
  const o = raw ?? {};
  return {
    mode: o.mode === "polar" ? "polar" : "offset",
    dx: clamp(num(o.dx, 0), -10000, 10000),
    dy: clamp(num(o.dy, 0), -10000, 10000),
    distance: clamp(num(o.distance, 0), -10000, 10000),
    angle: clamp(num(o.angle, 0), -360, 360),
    copies: Math.round(clamp(num(o.copies, 0), 0, 50)),
  };
}

/** 实际位移向量：极坐标按「角度顺时针、0° 向右」换算。 */
export function moveVector(o: MoveOptions): Pt {
  if (o.mode === "polar") {
    const r = (o.angle * Math.PI) / 180;
    return { x: Math.cos(r) * o.distance, y: Math.sin(r) * o.distance };
  }
  return { x: o.dx, y: o.dy };
}

export function moveSelection(doc: VexaDoc, ids: string[], raw: Partial<MoveOptions>): OpResult {
  const o = normalizeMove(raw);
  const v = moveVector(o);
  const target = liveIds(doc, ids);
  if (!target.length || (!v.x && !v.y)) return { affected: 0, copies: 0, lastIds: target };
  const shift = (list: string[]) => {
    for (const id of list) {
      const n = doc.nodes[id];
      if (n) translateNode(doc, n, v.x, v.y);
    }
  };
  shift(target);
  let prev = target;
  const lastIds = [...target];
  let copiesMade = 0;
  for (let i = 0; i < o.copies; i++) {
    const dup = duplicateLayers(doc, prev);
    const keep = liveIds(doc, dup.ids);
    if (!keep.length) break;
    shift(keep);
    copiesMade += keep.length;
    prev = keep;
    lastIds.push(...keep);
  }
  return { affected: target.length, copies: copiesMade, lastIds };
}

export function describeMove(raw: Partial<MoveOptions>): string {
  const o = normalizeMove(raw);
  const v = moveVector(o);
  const parts = [`移动 ${round1(v.x)}, ${round1(v.y)}`];
  if (o.mode === "polar") parts.push(`距离 ${round1(o.distance)} / ${round1(o.angle)}°`);
  if (o.copies) parts.push(`${o.copies} 个副本`);
  return parts.join(" / ");
}

/* ---------------- 旋转 ---------------- */

export interface RotateOptions {
  angle: number;
  ref: ScaleRef;
  copies: number;
}

export const ROTATE_DEFAULTS: RotateOptions = { angle: 0, ref: "center", copies: 0 };

export function normalizeRotate(raw: Partial<RotateOptions> | null | undefined): RotateOptions {
  const o = raw ?? {};
  return {
    angle: clamp(num(o.angle, 0), -3600, 3600),
    ref: o.ref ?? "center",
    copies: Math.round(clamp(num(o.copies, 0), 0, 50)),
  };
}

export function rotateSelection(doc: VexaDoc, ids: string[], raw: Partial<RotateOptions>): OpResult {
  const o = normalizeRotate(raw);
  const target = liveIds(doc, ids);
  const origin = originOf(doc, target, o.ref);
  if (!origin || !target.length || !o.angle) return { affected: 0, copies: 0, lastIds: target };
  const turn = (list: string[]) => rotateNodesAround(doc, list, origin.x, origin.y, o.angle);
  turn(target);
  let prev = target;
  const lastIds = [...target];
  let copiesMade = 0;
  for (let i = 0; i < o.copies; i++) {
    const dup = duplicateLayers(doc, prev);
    const keep = liveIds(doc, dup.ids);
    if (!keep.length) break;
    turn(keep);
    copiesMade += keep.length;
    prev = keep;
    lastIds.push(...keep);
  }
  return { affected: target.length, copies: copiesMade, lastIds };
}

export function describeRotate(raw: Partial<RotateOptions>): string {
  const o = normalizeRotate(raw);
  const parts = [`旋转 ${round1(o.angle)}°`];
  if (o.copies) parts.push(`${o.copies} 个副本`);
  return parts.join(" / ");
}

/* ---------------- 镜像 ---------------- */

export interface ReflectOptions {
  /** v：左右翻（竖轴）；h：上下翻（横轴） */
  axis: "v" | "h";
  /** 镜像轴再转多少度 */
  angle: number;
  ref: ScaleRef;
}

export const REFLECT_DEFAULTS: ReflectOptions = { axis: "v", angle: 0, ref: "center" };

export function normalizeReflect(raw: Partial<ReflectOptions> | null | undefined): ReflectOptions {
  const o = raw ?? {};
  return {
    axis: o.axis === "h" ? "h" : "v",
    angle: clamp(num(o.angle, 0), -180, 180),
    ref: o.ref ?? "center",
  };
}

/** 绕 origin、轴方向 theta 的镜像。theta=0 是竖轴（左右翻）。 */
export function reflectSelection(doc: VexaDoc, ids: string[], raw: Partial<ReflectOptions>): OpResult {
  const o = normalizeReflect(raw);
  const target = liveIds(doc, ids);
  const origin = originOf(doc, target, o.ref);
  if (!origin) return { affected: 0, copies: 0, lastIds: target };
  const theta = (((o.axis === "v" ? 90 : 0) + o.angle) * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const map = (p: Pt): Pt => {
    const x = p.x - origin.x;
    const y = p.y - origin.y;
    // 转到轴坐标系（u 沿轴、w 垂直）→ 垂直分量取反 → 转回
    const u = x * cos + y * sin;
    const w = -x * sin + y * cos;
    const nw = -w;
    return { x: origin.x + u * cos - nw * sin, y: origin.y + u * sin + nw * cos };
  };
  for (const id of target) {
    const n = doc.nodes[id];
    if (n) mapNodePoints(doc, n, map);
  }
  return { affected: target.length, copies: 0, lastIds: target };
}

export function describeReflect(raw: Partial<ReflectOptions>): string {
  const o = normalizeReflect(raw);
  const base = o.axis === "v" ? "左右翻转" : "上下翻转";
  return o.angle ? `${base}（轴再转 ${round1(o.angle)}°）` : base;
}
