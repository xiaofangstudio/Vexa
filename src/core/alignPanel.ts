/**
 * 对齐面板（窗口 > 对齐 / Shift+F7）。
 * 在已有 alignNodes 之上补三件事：对齐到画板、对齐到关键对象、按指定间距分布。
 */
import type { Box } from "./geom";
import type { Node, VexaDoc } from "./types";
import { alignNodes, selectionBox, translateNode, type AlignMode } from "./vectorOps";

export type AlignTargetMode = "selection" | "artboard" | "key";
export type SpreadAxis = "h" | "v";

export const ALIGN_LABELS: Record<AlignMode, string> = {
  left: "左对齐",
  hcenter: "水平居中",
  right: "右对齐",
  top: "顶对齐",
  vcenter: "垂直居中",
  bottom: "底对齐",
};

export function boxOf(doc: VexaDoc, id: string): Box | null {
  return selectionBox(doc, [id]);
}

/** 画板包围盒（当前画板）。 */
export function artboardBox(doc: VexaDoc, boardId: string): Box | null {
  const b = doc.artboards.find((a) => a.id === boardId) ?? doc.artboards[0];
  if (!b) return null;
  return { x: b.x, y: b.y, w: b.w, h: b.h };
}

/** 对齐目标盒：选区 / 画板 / 关键对象；关键对象不存在时退回选区。 */
export function alignTarget(
  doc: VexaDoc,
  ids: string[],
  mode: AlignTargetMode,
  boardId: string,
  keyId: string | null,
): Box | null {
  if (mode === "artboard") return artboardBox(doc, boardId);
  if (mode === "key" && keyId && doc.nodes[keyId]) return boxOf(doc, keyId);
  return selectionBox(doc, ids);
}

/** 真正执行对齐；关键对象自身不移动。返回被移动的对象数。 */
export function alignSelectionTo(
  doc: VexaDoc,
  ids: string[],
  mode: AlignMode,
  target: Box,
  keyId: string | null = null,
): number {
  const moving = keyId ? ids.filter((id) => id !== keyId) : ids;
  if (!moving.length) return 0;
  const before = moving.map((id) => boxOf(doc, id));
  alignNodes(doc, moving, mode, target);
  const after = moving.map((id) => boxOf(doc, id));
  let moved = 0;
  for (let i = 0; i < before.length; i++) {
    const a = before[i];
    const b = after[i];
    if (a && b && (Math.abs(a.x - b.x) > 0.001 || Math.abs(a.y - b.y) > 0.001)) moved++;
  }
  return moved;
}

export interface SpreadItem {
  node: Node;
  box: Box;
}

export function spreadItems(doc: VexaDoc, ids: string[], axis: SpreadAxis): SpreadItem[] {
  const items: SpreadItem[] = [];
  for (const id of ids) {
    const n = doc.nodes[id];
    if (!n) continue;
    const b = boxOf(doc, id);
    if (b) items.push({ node: n, box: b });
  }
  items.sort((a, b) => (axis === "h" ? a.box.x - b.box.x : a.box.y - b.box.y));
  return items;
}

/**
 * 按指定间距分布：第一个对象不动，后续对象依次排成「前一个的右/下边 + gap」。
 * 对象尺寸不变，所以间距是实实在在的边到边距离。
 */
export function spreadBySpacing(
  doc: VexaDoc,
  ids: string[],
  axis: SpreadAxis,
  gap: number,
): { moved: number; total: number } {
  const items = spreadItems(doc, ids, axis);
  if (items.length < 2) return { moved: 0, total: items.length };
  const g = Number.isFinite(gap) ? Math.max(-2000, Math.min(2000, gap)) : 0;
  let cursor = axis === "h" ? items[0].box.x + items[0].box.w + g : items[0].box.y + items[0].box.h + g;
  let moved = 0;
  for (let i = 1; i < items.length; i++) {
    const it = items[i];
    const cur = axis === "h" ? it.box.x : it.box.y;
    const d = cursor - cur;
    if (Math.abs(d) > 0.001) {
      translateNode(doc, it.node, axis === "h" ? d : 0, axis === "h" ? 0 : d);
      moved++;
    }
    cursor += (axis === "h" ? it.box.w : it.box.h) + g;
  }
  return { moved, total: items.length };
}

/** 面板底部的一句话状态。 */
export function describeAlignTarget(mode: AlignTargetMode, count: number, keyName: string | null): string {
  if (mode === "artboard") return "对齐到画板";
  if (mode === "key") return keyName ? `对齐到关键对象：${keyName}` : "对齐到关键对象（未设置）";
  return `对齐到选区 · ${count} 个对象`;
}
