/** 隔离模式：只编辑一个组（或符号）里的内容，其余对象在画布上变淡。 */
import type { Node, VexaDoc } from "./types";

/** 组/符号能装内容，可以作为隔离根；路径、文字、图片没有子对象。 */
export function canIsolate(n: Node | undefined | null): boolean {
  return !!n && n.kind === "group" && n.children.length > 0;
}

export function childIds(n: Node | undefined | null): string[] {
  return n && n.kind === "group" ? n.children.slice() : [];
}

/** 隔离根及其全部后代（文档顺序，深度优先）。 */
export function subtreeIds(doc: VexaDoc, rootId: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id)) return;
    const n = doc.nodes[id];
    if (!n) return;
    seen.add(id);
    out.push(id);
    if (n.kind === "group") for (const c of n.children) walk(c);
  };
  walk(rootId);
  return out;
}

/** 父节点表：没有父的（顶层）记 null。 */
export function parentMap(doc: VexaDoc): Map<string, string | null> {
  const map = new Map<string, string | null>();
  for (const id of doc.root) map.set(id, null);
  for (const id of Object.keys(doc.nodes)) {
    const n = doc.nodes[id];
    if (n.kind !== "group") continue;
    for (const c of n.children) map.set(c, id);
  }
  return map;
}

/** 从顶层到该对象的祖先链（含自身）；不在文档里返回空数组。 */
export function ancestorChain(doc: VexaDoc, id: string): string[] {
  if (!doc.nodes[id]) return [];
  const parents = parentMap(doc);
  const chain: string[] = [];
  let cur: string | null | undefined = id;
  const guard = new Set<string>();
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    chain.unshift(cur);
    cur = parents.get(cur) ?? null;
  }
  return chain;
}

export function isAncestor(doc: VexaDoc, maybeAncestor: string, id: string): boolean {
  return ancestorChain(doc, id).slice(0, -1).includes(maybeAncestor);
}

export function depthOf(doc: VexaDoc, id: string): number {
  return Math.max(0, ancestorChain(doc, id).length - 1);
}

export interface IsolationCrumb {
  id: string | null;
  name: string;
  /** board = 画板层（点它退出隔离） */
  kind: "board" | Node["kind"];
}

/** 面包屑：画板 › 外层组 › … › 隔离根。 */
export function isolationCrumbs(doc: VexaDoc, rootId: string, boardName?: string): IsolationCrumb[] {
  const crumbs: IsolationCrumb[] = [{ id: null, name: boardName?.trim() || "画板", kind: "board" }];
  for (const id of ancestorChain(doc, rootId)) {
    const n = doc.nodes[id];
    if (!n) continue;
    crumbs.push({ id, name: n.name || kindName(n.kind), kind: n.kind });
  }
  return crumbs;
}

export function kindName(kind: Node["kind"]): string {
  switch (kind) {
    case "group":
      return "组";
    case "path":
      return "路径";
    case "text":
      return "文字";
    case "image":
      return "图片";
    case "symbol":
      return "符号";
    default:
      return "对象";
  }
}

/** 一条面包屑文字，例如「隔离模式 · 未命名画板 › 组」。 */
export function isolationLabel(crumbs: IsolationCrumb[]): string {
  return crumbs.map((c) => c.name).join(" › ");
}

/** 面包屑点某一层：返回新的隔离根；点画板返回 null（退出）。 */
export function crumbTarget(doc: VexaDoc, rootId: string, crumbId: string | null): string | null {
  if (!crumbId) return null;
  if (!doc.nodes[crumbId]) return null;
  const chain = ancestorChain(doc, rootId);
  return chain.includes(crumbId) ? crumbId : null;
}

/** 选中对象里最外层那个组：进入隔离时的默认根。 */
export function isolationRootOf(doc: VexaDoc, ids: string[]): string | null {
  const parents = parentMap(doc);
  const picked = new Set(ids);
  for (const id of ids) {
    const n = doc.nodes[id];
    if (!canIsolate(n)) continue;
    // 父也在选中里就交给父，保证拿到最外层
    let p = parents.get(id) ?? null;
    let nested = false;
    while (p) {
      if (picked.has(p)) {
        nested = true;
        break;
      }
      p = parents.get(p) ?? null;
    }
    if (!nested) return id;
  }
  return null;
}

/** 当前隔离根失效（被删、被取消编组）时自动退出。 */
export function clampIsolation(doc: VexaDoc, rootId: string | null): string | null {
  if (!rootId) return null;
  const n = doc.nodes[rootId];
  if (!canIsolate(n)) return null;
  return rootId;
}

export function insideSubtree(ids: string[] | Set<string>, id: string): boolean {
  return ids instanceof Set ? ids.has(id) : ids.includes(id);
}

export function countInside(doc: VexaDoc, rootId: string): number {
  return Math.max(0, subtreeIds(doc, rootId).length - 1);
}

/** 隔离时能选的对象：根的直接子对象（组作为整体）；根是组就有子。 */
export function selectableRoots(doc: VexaDoc, rootId: string | null): string[] | null {
  if (!rootId) return null;
  const n = doc.nodes[rootId];
  if (!n || n.kind !== "group") return [];
  return n.children.filter((c) => !!doc.nodes[c]);
}

export function isolationHint(crumbs: IsolationCrumb[]): string {
  return `已隔离「${crumbs[crumbs.length - 1]?.name ?? "组"}」，只显示组内对象 · Esc 退出`;
}
