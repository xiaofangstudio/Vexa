/** 对象 > 路径 > 分割为网格 / 下方对象分割。 */
import { booleanSubpaths } from "./bool";
import { newId } from "./docOps";
import { nodeBox } from "./geom";
import { noPaint, type PathNode, type VexaDoc } from "./types";

export interface GridOptions {
  rows: number;
  cols: number;
  /** 单元格之间的间距；0 表示无间距。 */
  gutter: number;
  /** 是否删掉原路径（Illustrator 的“删除填色”变体：保留原路径但清掉填色）。 */
  keepOriginal: boolean;
}

export interface GridResult {
  created: string[];
  removed: string[];
  error?: string;
}

const clampInt = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(v) || min));

/** 按外框把选中路径切成 rows×cols 个矩形（对象 > 路径 > 分割为网格）。 */
export function splitIntoGrid(doc: VexaDoc, ids: string[], opts: GridOptions): GridResult {
  const paths = ids
    .map((id) => doc.nodes[id])
    .filter((n): n is PathNode => !!n && n.kind === "path" && !n.locked);
  if (!paths.length) return { created: [], removed: [], error: "请先选中路径" };
  const rows = clampInt(opts.rows, 1, 200);
  const cols = clampInt(opts.cols, 1, 200);
  if (rows * cols > 4000) return { created: [], removed: [], error: "格子太多（上限 4000）" };
  const gutter = Math.max(0, opts.gutter || 0);
  const created: string[] = [];
  const removed: string[] = [];
  for (const p of paths) {
    const box = nodeBox(p);
    if (!box || box.w <= 0 || box.h <= 0) continue;
    const cellW = (box.w - gutter * (cols - 1)) / cols;
    const cellH = (box.h - gutter * (rows - 1)) / rows;
    if (cellW <= 0.01 || cellH <= 0.01) return { created: [], removed: [], error: "间距太大，格子宽度或高度不够" };
    const fill = p.fill;
    const stroke = p.stroke;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const id = newId(doc);
        const cell: PathNode = {
          id,
          kind: "path",
          name: `${p.name} ${r + 1}-${c + 1}`,
          visible: p.visible,
          locked: false,
          opacity: p.opacity,
          fill,
          stroke,
          subpaths: [
            {
              closed: true,
              anchors: [
                { x: box.x + c * (cellW + gutter), y: box.y + r * (cellH + gutter) } as never,
                { x: box.x + c * (cellW + gutter) + cellW, y: box.y + r * (cellH + gutter) } as never,
                { x: box.x + c * (cellW + gutter) + cellW, y: box.y + r * (cellH + gutter) + cellH } as never,
                { x: box.x + c * (cellW + gutter), y: box.y + r * (cellH + gutter) + cellH } as never,
              ],
            },
          ],
        };
        // 锚点补齐手柄字段，保持与 rectPath 生成的节点同构
        for (const a of cell.subpaths[0].anchors) {
          a.hIn = null;
          a.hOut = null;
          a.smooth = false;
        }
        doc.nodes[id] = cell;
        doc.root.push(id);
        created.push(id);
      }
    }
    if (opts.keepOriginal) {
      p.fill = noPaint();
    } else {
      delete doc.nodes[p.id];
      doc.root = doc.root.filter((id) => id !== p.id);
      removed.push(p.id);
    }
  }
  return { created, removed };
}

export interface DivideBelowResult {
  templates: number;
  split: number;
  created: string[];
  removed: string[];
  error?: string;
}

const boxHit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * 下方对象分割（对象 > 路径 > 下方对象分割）：
 * 选中的路径当刀，把它下方与它相交的路径切成“相交/不相交”两块，刀本身保留。
 */
export function divideBelow(doc: VexaDoc, ids: string[]): DivideBelowResult {
  const templates = ids
    .map((id) => doc.nodes[id])
    .filter((n): n is PathNode => !!n && n.kind === "path" && !n.locked);
  if (!templates.length) return { templates: 0, split: 0, created: [], removed: [], error: "请先选中一条路径当刀" };
  const order = doc.root.slice();
  const created: string[] = [];
  const removed: string[] = [];
  let split = 0;
  for (const t of templates) {
    const tIndex = order.indexOf(t.id);
    const tBox = nodeBox(t);
    if (tIndex < 0 || !tBox) continue;
    for (const id of order.slice(0, tIndex)) {
      const b = doc.nodes[id];
      if (!b || b.kind !== "path" || b.locked || !b.visible) continue;
      const bBox = nodeBox(b);
      if (!bBox || !boxHit(bBox, tBox)) continue;
      const inside = booleanSubpaths([b, t], "intersect");
      const outside = booleanSubpaths([b, t], "subtract");
      if (!inside.length && !outside.length) continue;
      const make = (subpaths: typeof inside, suffix: string) => {
        if (!subpaths.length) return;
        const nid = newId(doc);
        const node: PathNode = {
          ...b,
          id: nid,
          name: `${b.name} ${suffix}`,
          subpaths,
        };
        delete (node as { locked?: boolean }).locked;
        doc.nodes[nid] = node;
        doc.root.push(nid);
        created.push(nid);
      };
      make(inside, "相交");
      make(outside, "其余");
      delete doc.nodes[b.id];
      doc.root = doc.root.filter((x) => x !== b.id);
      removed.push(b.id);
      split++;
    }
  }
  if (!split) return { templates: templates.length, split: 0, created, removed, error: "下方没有与它相交的路径" };
  return { templates: templates.length, split, created, removed };
}
