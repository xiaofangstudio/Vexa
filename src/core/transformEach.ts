/** 分别变换（对象 > 变换 > 分别变换…）与再次变换：每个对象各自绕自己的中心缩放 / 旋转，再整体位移。 */
import type { VexaDoc } from "./types";
import { rotateNodesAround, scaleNodes, selectionBox, translateNode } from "./vectorOps";
import { duplicateLayers } from "./layers";

export interface TransformEachOptions {
  /** 缩放百分比，100 为不变 */
  scaleX: number;
  scaleY: number;
  /** 位移，单位 px */
  moveX: number;
  moveY: number;
  /** 旋转角度，顺时针为正 */
  rotate: number;
  /** 额外副本数量（0–50），副本按同一步长累加 */
  copies: number;
}

export const TRANSFORM_EACH_DEFAULTS: TransformEachOptions = {
  scaleX: 100,
  scaleY: 100,
  moveX: 0,
  moveY: 0,
  rotate: 0,
  copies: 0,
};

const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 非法值回落默认；缩放 1–1000%、旋转夹到 ±1080°、副本夹到 0–50。 */
export function normalizeTransformEach(raw: Partial<TransformEachOptions> | null | undefined): TransformEachOptions {
  const o = raw ?? {};
  return {
    scaleX: clamp(num(o.scaleX, 100), 1, 1000),
    scaleY: clamp(num(o.scaleY, 100), 1, 1000),
    moveX: clamp(num(o.moveX, 0), -10000, 10000),
    moveY: clamp(num(o.moveY, 0), -10000, 10000),
    rotate: clamp(num(o.rotate, 0), -1080, 1080),
    copies: Math.round(clamp(num(o.copies, 0), 0, 50)),
  };
}

/** 这一组参数是否会改动几何（副本单独算）。 */
export function transformEachIsIdentity(o: TransformEachOptions): boolean {
  return o.scaleX === 100 && o.scaleY === 100 && o.moveX === 0 && o.moveY === 0 && o.rotate === 0;
}

/** 对单个对象做一次变换：先绕自身包围盒中心缩放、旋转，再位移。 */
function applyOne(doc: VexaDoc, id: string, o: TransformEachOptions): boolean {
  const node = doc.nodes[id];
  if (!node || node.locked) return false;
  const box = selectionBox(doc, [id]);
  if (box) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    if (o.scaleX !== 100 || o.scaleY !== 100) {
      scaleNodes(doc, [id], box, o.scaleX / 100, o.scaleY / 100, { x: cx, y: cy });
    }
    if (o.rotate) rotateNodesAround(doc, [id], cx, cy, o.rotate);
  }
  if (o.moveX || o.moveY) translateNode(doc, node, o.moveX, o.moveY);
  return true;
}

export interface TransformEachResult {
  changed: number;
  copies: number;
  lastIds: string[];
}

/**
 * 分别变换：每个选中对象各自按自己的中心处理；副本从上一份复制再叠加一次同样的变换，
 * 所以 3 份副本会排成等距的一串（与 Illustrator 一致）。
 */
export function transformEach(doc: VexaDoc, ids: string[], raw: Partial<TransformEachOptions>): TransformEachResult {
  const o = normalizeTransformEach(raw);
  let changed = 0;
  let copiesMade = 0;
  const lastIds: string[] = [];
  for (const id of ids) {
    if (!doc.nodes[id] || doc.nodes[id].locked) continue;
    if (!applyOne(doc, id, o)) continue;
    changed++;
    let prev = id;
    lastIds.push(id);
    for (let i = 0; i < o.copies; i++) {
      const dup = duplicateLayers(doc, [prev]);
      const nextId = dup.ids[0];
      if (!nextId) break;
      applyOne(doc, nextId, o);
      copiesMade++;
      prev = nextId;
      lastIds.push(nextId);
    }
  }
  return { changed, copies: copiesMade, lastIds };
}

/** 中文摘要，用于 toast / 菜单提示：`缩放 150% / 移动 20,0 / 旋转 30° / 2 个副本`。 */
export function describeTransformEach(raw: Partial<TransformEachOptions>): string {
  const o = normalizeTransformEach(raw);
  const parts: string[] = [];
  if (o.scaleX !== 100 || o.scaleY !== 100) {
    parts.push(o.scaleX === o.scaleY ? `缩放 ${round1(o.scaleX)}%` : `缩放 ${round1(o.scaleX)}% × ${round1(o.scaleY)}%`);
  }
  if (o.moveX || o.moveY) parts.push(`移动 ${round1(o.moveX)}, ${round1(o.moveY)}`);
  if (o.rotate) parts.push(`旋转 ${round1(o.rotate)}°`);
  if (o.copies) parts.push(`${o.copies} 个副本`);
  return parts.length ? parts.join(" / ") : "无变化";
}

const round1 = (v: number) => Math.round(v * 10) / 10;
