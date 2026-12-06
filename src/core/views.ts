/**
 * 视图管理（视图 > 新建视图 / 编辑视图）。
 * Illustrator 把「缩放 + 平移 + 当前画板」存成一个具名视图，随时跳回；这里保持同样的语义。
 * 纯函数：命名、去重、上限、匹配当前视图、序列化。
 */

import { MAX_ZOOM, MIN_ZOOM, clampZoom, type View } from "../engine/view";

export interface SavedView {
  id: string;
  name: string;
  zoom: number;
  panX: number;
  panY: number;
  /** 恢复时切到这个画板；画板已被删则只恢复缩放平移 */
  boardId: string;
}

export const MAX_VIEWS = 20;
export const NAME_MAX = 40;

const FALLBACK = "视图";

/** 去掉首尾空白、压掉连续空格，超长截断；空名给「视图 N」。 */
export function normalizeViewName(raw: string, seq: number): string {
  const flat = String(raw ?? "")
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX);
  return flat || `${FALLBACK} ${seq}`;
}

/** 同名时追加「 (2)」「 (3)」，仍然超长就直接截断前缀。 */
export function uniqueViewName(base: string, existing: Array<{ name: string }>): string {
  const taken = new Set(existing.map((v) => v.name));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const suffix = ` (${i})`;
    const next = base.slice(0, Math.max(1, NAME_MAX - suffix.length)) + suffix;
    if (!taken.has(next)) return next;
  }
  return `${FALLBACK} ${existing.length + 1}`;
}

export function clampView(v: Partial<SavedView> & { zoom?: number; panX?: number; panY?: number }): View {
  const zoom = clampZoom(Number.isFinite(v.zoom) ? Number(v.zoom) : 1);
  const pan = (n: unknown) => (Number.isFinite(n) ? Number(n) : 0);
  return { zoom, panX: pan(v.panX), panY: pan(v.panY) };
}

/** 当前视口是否就是这个视图（缩放、平移、画板都一致），用于菜单勾选。 */
export function viewMatches(
  v: SavedView,
  view: View,
  boardId: string,
  tolZoom = 0.002,
  tolPan = 0.5,
): boolean {
  if (v.boardId && boardId && v.boardId !== boardId) return false;
  if (Math.abs(v.zoom - view.zoom) > Math.max(tolZoom, view.zoom * tolZoom)) return false;
  return Math.abs(v.panX - view.panX) <= tolPan && Math.abs(v.panY - view.panY) <= tolPan;
}

export function indexOfView(
  list: SavedView[],
  view: View,
  boardId: string,
): number {
  for (let i = 0; i < list.length; i++) if (viewMatches(list[i], view, boardId)) return i;
  return -1;
}

/** 新建：命名去重后追加；超过上限丢最早的（Illustrator 最多 20 个）。 */
export function addView(
  list: SavedView[],
  input: { name: string; view: View; boardId: string; id: string },
): { list: SavedView[]; item: SavedView } {
  const v = clampView(input.view);
  const name = uniqueViewName(normalizeViewName(input.name, list.length + 1), list);
  const item: SavedView = { id: input.id, name, zoom: v.zoom, panX: v.panX, panY: v.panY, boardId: input.boardId };
  const next = [...list, item];
  while (next.length > MAX_VIEWS) next.shift();
  return { list: next, item };
}

/** 重命名：空名回退到「视图 N」，同名自动加序号。 */
export function renameView(list: SavedView[], id: string, raw: string): SavedView[] {
  const idx = list.findIndex((v) => v.id === id);
  if (idx < 0) return list;
  const base = normalizeViewName(raw, idx + 1);
  const others = list.filter((v) => v.id !== id);
  const name = uniqueViewName(base, others);
  return list.map((v) => (v.id === id ? { ...v, name } : v));
}

export function removeView(list: SavedView[], id: string): SavedView[] {
  return list.filter((v) => v.id !== id);
}

/** 序列化到 localStorage；坏数据一律当空列表，别让面板崩掉。 */
export function serializeViews(list: SavedView[]): string {
  return JSON.stringify(list.map((v) => ({ id: v.id, name: v.name, zoom: v.zoom, panX: v.panX, panY: v.panY, boardId: v.boardId })));
}

export function parseViews(raw: string | null | undefined): SavedView[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: SavedView[] = [];
    for (const it of data) {
      if (!it || typeof it !== "object") continue;
      if (typeof it.id !== "string" || !it.id) continue;
      if (typeof it.name !== "string") continue;
      const v = clampView(it);
      out.push({
        id: it.id,
        name: normalizeViewName(it.name, out.length + 1),
        zoom: v.zoom,
        panX: v.panX,
        panY: v.panY,
        boardId: typeof it.boardId === "string" ? it.boardId : "",
      });
      if (out.length >= MAX_VIEWS) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** 菜单里显示的百分比文本（如 33% / 1,200%）。 */
export function viewZoomLabel(zoom: number): string {
  const pct = Math.round(zoom * 100);
  const text = String(Math.max(1, Math.min(6400, pct)));
  return `${text.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}%`;
}

export const VIEW_ZOOM_RANGE = { min: MIN_ZOOM, max: MAX_ZOOM };
