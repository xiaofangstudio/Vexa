/** 参考线：文档级、只影响编辑视图，不参与任何导出。 */
import type { Guide, VexaDoc } from "./types";

/** 清洗参考线：丢掉坏轴、非有限坐标与重复 id，坐标夹到 ±1e6。 */
export function normalizeGuides(doc: VexaDoc): void {
  if (!Array.isArray(doc.guides)) {
    delete doc.guides;
    return;
  }
  const seen = new Set<string>();
  const out: Guide[] = [];
  for (const g of doc.guides) {
    if (!g || (g.axis !== "x" && g.axis !== "y")) continue;
    if (!Number.isFinite(g.pos)) continue;
    const id = typeof g.id === "string" && g.id && !seen.has(g.id) ? g.id : `gd${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, axis: g.axis, pos: Math.max(-1e6, Math.min(1e6, g.pos)) });
  }
  doc.guides = out;
  if (!out.length) delete doc.guides;
}

export function guidesOf(doc: VexaDoc): Guide[] {
  return Array.isArray(doc.guides) ? doc.guides : [];
}

/** 当前画板内最大参考线数，避免误操作拖出成百上千条。 */
export const MAX_GUIDES = 200;

export function addGuide(doc: VexaDoc, axis: "x" | "y", pos: number): Guide | null {
  const list = Array.isArray(doc.guides) ? doc.guides : (doc.guides = []);
  if (list.length >= MAX_GUIDES) return null;
  let n = list.length + 1;
  let id = `gd${axis}${n}`;
  const used = new Set(list.map((g) => g.id));
  while (used.has(id)) id = `gd${axis}${++n}`;
  const g: Guide = { id, axis, pos: Math.round(pos * 100) / 100 };
  list.push(g);
  return g;
}

export function moveGuide(doc: VexaDoc, id: string, pos: number): boolean {
  const g = (doc.guides ?? []).find((x) => x.id === id);
  if (!g) return false;
  const next = Math.round(pos * 100) / 100;
  if (g.pos === next) return false;
  g.pos = next;
  return true;
}

export function removeGuide(doc: VexaDoc, id: string): boolean {
  const list = doc.guides ?? [];
  const i = list.findIndex((g) => g.id === id);
  if (i < 0) return false;
  list.splice(i, 1);
  if (!list.length) delete doc.guides;
  return true;
}

export function clearGuides(doc: VexaDoc): number {
  const n = (doc.guides ?? []).length;
  delete doc.guides;
  return n;
}

/** 屏幕坐标下离指针最近的参考线；超出容差返回 null。 */
export function guideAt(
  doc: VexaDoc,
  screen: { x: number; y: number },
  view: { zoom: number; panX: number; panY: number },
  tolerance = 4,
): Guide | null {
  let best: Guide | null = null;
  let bestD = tolerance;
  for (const g of doc.guides ?? []) {
    const s = g.axis === "x" ? g.pos * view.zoom + view.panX : g.pos * view.zoom + view.panY;
    const d = Math.abs((g.axis === "x" ? screen.x : screen.y) - s);
    if (d <= bestD) {
      bestD = d;
      best = g;
    }
  }
  return best;
}
