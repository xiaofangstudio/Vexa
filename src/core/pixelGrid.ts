/** 对齐像素网格：把路径锚点与手柄、文字/图片位置四舍五入到整数像素。 */
import type { ImageNode, PathNode, TextNode, VexaDoc } from "./types";

export interface PixelAlignResult {
  /** 真正处理过的对象数。 */
  changed: number;
  /** 最大位移（px），用于提示。 */
  maxShift: number;
}

const r = (v: number): number => Math.round(v);

function alignPath(node: PathNode): number {
  let max = 0;
  for (const sub of node.subpaths) {
    for (const a of sub.anchors) {
      const nx = r(a.x);
      const ny = r(a.y);
      max = Math.max(max, Math.abs(nx - a.x), Math.abs(ny - a.y));
      a.x = nx;
      a.y = ny;
      if (a.hIn) {
        a.hIn.x = r(a.hIn.x);
        a.hIn.y = r(a.hIn.y);
      }
      if (a.hOut) {
        a.hOut.x = r(a.hOut.x);
        a.hOut.y = r(a.hOut.y);
      }
    }
  }
  return max;
}

function alignText(node: TextNode): number {
  const nx = r(node.x);
  const ny = r(node.y);
  const max = Math.max(Math.abs(nx - node.x), Math.abs(ny - node.y));
  node.x = nx;
  node.y = ny;
  return max;
}

function alignImage(node: ImageNode): number {
  const nx = r(node.x);
  const ny = r(node.y);
  const max = Math.max(Math.abs(nx - node.x), Math.abs(ny - node.y));
  node.x = nx;
  node.y = ny;
  return max;
}

/** 对给定 id 列表做像素对齐；组与符号递归到子层，锁定/隐藏对象跳过。 */
export function alignToPixelGrid(doc: VexaDoc, ids: string[], seen = new Set<string>()): PixelAlignResult {
  let changed = 0;
  let maxShift = 0;
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const node = doc.nodes[id];
    if (!node || node.locked || !node.visible) continue;
    if (node.kind === "group") {
      const inner = alignToPixelGrid(doc, node.children, seen);
      changed += inner.changed;
      maxShift = Math.max(maxShift, inner.maxShift);
      continue;
    }
    if (node.kind === "symbol") {
      const nx = Math.round(node.x);
      const ny = Math.round(node.y);
      const nw = Math.round(node.w);
      const nh = Math.round(node.h);
      maxShift = Math.max(maxShift, Math.abs(nx - node.x), Math.abs(ny - node.y), Math.abs(nw - node.w), Math.abs(nh - node.h));
      node.x = nx;
      node.y = ny;
      node.w = nw;
      node.h = nh;
      changed++;
      continue;
    }
    if (node.kind === "path") maxShift = Math.max(maxShift, alignPath(node));
    else if (node.kind === "text") maxShift = Math.max(maxShift, alignText(node));
    else if (node.kind === "image") maxShift = Math.max(maxShift, alignImage(node));
    else continue;
    changed++;
  }
  return { changed, maxShift: Math.round(maxShift * 1000) / 1000 };
}
