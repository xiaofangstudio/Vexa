/**
 * 光标总线：画布每帧把指针位置发出来，信息面板按需订阅。
 * 状态栏与信息面板各取所需，避免为一个小读数重渲染整个编辑壳。
 */

export interface CursorPt {
  x: number;
  y: number;
}

type Sub = (p: CursorPt | null) => void;

let current: CursorPt | null = null;
const subs = new Set<Sub>();

export function publishCursor(p: CursorPt | null): void {
  current = p;
  for (const s of subs) s(p);
}

export function currentCursor(): CursorPt | null {
  return current;
}

export function subscribeCursor(fn: Sub): () => void {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}
