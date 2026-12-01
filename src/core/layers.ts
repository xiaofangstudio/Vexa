/** 图层面板的层级操作：新建图层/子图层、复制、拼合、清空空层、命名选区。 */
import type { GroupNode, Node, SavedSelection, VexaDoc } from "./types";

function nextId(doc: VexaDoc): string {
  let n = doc.seq || 1;
  let id = `n${n}`;
  while (doc.nodes[id]) id = `n${++n}`;
  doc.seq = n + 1;
  return id;
}

function layerName(doc: VexaDoc, prefix = "图层"): string {
  let i = 1;
  const used = new Set<string>();
  const walk = (ids: string[]) => {
    for (const id of ids) {
      const n = doc.nodes[id];
      if (!n) continue;
      used.add(n.name);
      if (n.kind === "group") walk(n.children);
    }
  };
  walk(doc.root);
  while (used.has(`${prefix} ${i}`)) i++;
  return `${prefix} ${i}`;
}

export function makeGroup(doc: VexaDoc, name: string): GroupNode {
  return { id: nextId(doc), kind: "group", name, visible: true, locked: false, opacity: 1, children: [] };
}

/** 在最顶层新建图层（组），返回新组 id。 */
export function createLayer(doc: VexaDoc, name?: string): string {
  const g = makeGroup(doc, name?.trim() || layerName(doc));
  doc.nodes[g.id] = g;
  doc.root.push(g.id);
  return g.id;
}

/** 在指定组内新建子图层；父级不是组时返回 null。 */
export function createSublayer(doc: VexaDoc, parentId: string, name?: string): string | null {
  const parent = doc.nodes[parentId];
  if (!parent || parent.kind !== "group") return null;
  const g = makeGroup(doc, name?.trim() || layerName(doc, "子图层"));
  doc.nodes[g.id] = g;
  parent.children.push(g.id);
  return g.id;
}

function cloneSubtree(doc: VexaDoc, srcId: string, out: Record<string, Node>): string | null {
  const src = doc.nodes[srcId];
  if (!src) return null;
  const copy = JSON.parse(JSON.stringify(src)) as Node;
  copy.id = nextId(doc);
  copy.name = `${src.name} 副本`;
  if (copy.kind === "group") {
    const kids: string[] = [];
    for (const child of (src as GroupNode).children) {
      const nid = cloneSubtree(doc, child, out);
      if (nid) kids.push(nid);
    }
    copy.children = kids;
  }
  doc.nodes[copy.id] = copy;
  out[copy.id] = copy;
  return copy.id;
}

export interface DuplicateResult {
  ids: string[];
  count: number;
}

/** 复制选中图层（组会连子层一起复制），副本插到原层级上方。 */
export function duplicateLayers(doc: VexaDoc, ids: string[]): DuplicateResult {
  const made: string[] = [];
  for (const id of ids) {
    const src = doc.nodes[id];
    if (!src) continue;
    const siblings = siblingsOf(doc, id);
    const at = siblings ? siblings.indexOf(id) : -1;
    const nid = cloneSubtree(doc, id, {});
    if (!nid) continue;
    if (siblings && at >= 0) siblings.splice(at + 1, 0, nid);
    else doc.root.push(nid);
    made.push(nid);
  }
  return { ids: made, count: made.length };
}

function siblingsOf(doc: VexaDoc, id: string): string[] | null {
  if (doc.root.includes(id)) return doc.root;
  for (const n of Object.values(doc.nodes)) {
    if (n.kind === "group" && n.children.includes(id)) return n.children;
  }
  return null;
}

/** 拼合：把所有选中层解除分组，子对象按原顺序铺回父级。返回铺开的对象数。 */
export function flattenLayers(doc: VexaDoc, ids: string[]): number {
  let moved = 0;
  for (const id of ids) {
    const n = doc.nodes[id];
    if (!n || n.kind !== "group") continue;
    const siblings = siblingsOf(doc, id);
    if (!siblings) continue;
    const at = siblings.indexOf(id);
    const kids = [...n.children];
    siblings.splice(at, 1, ...kids);
    for (const child of kids) doc.nodes[child] && (doc.nodes[child].visible = n.visible && doc.nodes[child].visible);
    delete doc.nodes[id];
    moved += kids.length;
  }
  return moved;
}

/** 删除没有任何子对象的空组（逐层向内）。返回删除个数。 */
export function pruneEmptyLayers(doc: VexaDoc): number {
  let removed = 0;
  const walk = (ids: string[]): string[] => {
    const keep: string[] = [];
    for (const id of ids) {
      const n = doc.nodes[id];
      if (!n) continue;
      if (n.kind === "group") {
        n.children = walk(n.children);
        if (!n.children.length) {
          delete doc.nodes[id];
          removed++;
          continue;
        }
      }
      keep.push(id);
    }
    return keep;
  };
  doc.root = walk(doc.root);
  return removed;
}

/** 把对象收进一个新图层；返回新组 id。 */
export function moveToNewLayer(doc: VexaDoc, ids: string[], name?: string): string | null {
  const picked = ids.filter((id) => doc.nodes[id]);
  if (!picked.length) return null;
  const g = makeGroup(doc, name?.trim() || layerName(doc));
  doc.nodes[g.id] = g;
  for (const id of picked) {
    const sib = siblingsOf(doc, id);
    if (sib) sib.splice(sib.indexOf(id), 1);
    g.children.push(id);
  }
  doc.root.push(g.id);
  return g.id;
}

const MAX_SAVED = 24;

export function savedSelectionsOf(doc: VexaDoc): SavedSelection[] {
  return Array.isArray(doc.savedSelections) ? doc.savedSelections : [];
}

/** 保存当前选区为命名选区；同名覆盖，仅保留仍存在的对象。 */
export function saveSelection(doc: VexaDoc, ids: string[], name?: string): SavedSelection | null {
  const live = ids.filter((id) => doc.nodes[id]);
  if (!live.length) return null;
  const list = Array.isArray(doc.savedSelections) ? doc.savedSelections : (doc.savedSelections = []);
  const label = name?.trim() || `选区 ${list.length + 1}`;
  const found = list.find((s) => s.name === label);
  if (found) {
    found.ids = live;
    return found;
  }
  const item: SavedSelection = { id: `ss${list.length + 1}${live.length}`, name: label, ids: live };
  const used = new Set(list.map((s) => s.id));
  let k = list.length + 1;
  while (used.has(item.id)) item.id = `ss${++k}`;
  list.push(item);
  if (list.length > MAX_SAVED) list.splice(0, list.length - MAX_SAVED);
  return item;
}

export function removeSelection(doc: VexaDoc, id: string): boolean {
  const list = doc.savedSelections ?? [];
  const i = list.findIndex((s) => s.id === id);
  if (i < 0) return false;
  list.splice(i, 1);
  if (!list.length) delete doc.savedSelections;
  return true;
}

/** 取回命名选区，丢掉已删除的对象。 */
export function recallSelection(doc: VexaDoc, id: string): string[] {
  const s = (doc.savedSelections ?? []).find((x) => x.id === id);
  if (!s) return [];
  return s.ids.filter((nid) => doc.nodes[nid]);
}

/** 清洗：丢掉坏 id、空选区、重复名字。 */
export function normalizeSavedSelections(doc: VexaDoc): void {
  if (!Array.isArray(doc.savedSelections)) {
    delete doc.savedSelections;
    return;
  }
  const out: SavedSelection[] = [];
  const seen = new Set<string>();
  for (const s of doc.savedSelections) {
    if (!s || typeof s.name !== "string" || !Array.isArray(s.ids)) continue;
    const ids = s.ids.filter((id) => typeof id === "string" && doc.nodes[id]);
    if (!ids.length) continue;
    let id = typeof s.id === "string" && s.id ? s.id : `ss${out.length + 1}`;
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    out.push({ id, name: s.name.slice(0, 60) || `选区 ${out.length + 1}`, ids });
  }
  if (out.length) doc.savedSelections = out;
  else delete doc.savedSelections;
}

/** 收集某节点及其全部后代 id。 */
export function subtreeIds(doc: VexaDoc, id: string): string[] {
  const out: string[] = [];
  const walk = (cur: string) => {
    const n = doc.nodes[cur];
    if (!n) return;
    out.push(cur);
    if (n.kind === "group") for (const c of n.children) walk(c);
  };
  walk(id);
  return out;
}

export interface SoloResult {
  /** true 表示本次执行的是“独显”，false 表示恢复。 */
  soloed: boolean;
  /** 被改动的图层数。 */
  changed: number;
}

/**
 * Alt 点眼睛：只显示该图层（连同它的子层），其他全部隐藏；
 * 再点一次恢复成全部显示。
 */
export function soloLayer(doc: VexaDoc, id: string): SoloResult {
  const keep = new Set(subtreeIds(doc, id));
  const others = Object.values(doc.nodes).filter((n) => !keep.has(n.id));
  const alreadySolo = others.every((n) => !n.visible);
  let changed = 0;
  for (const n of others) {
    const next = alreadySolo;
    if (n.visible !== next) {
      n.visible = next;
      changed++;
    }
  }
  const self = doc.nodes[id];
  if (self && !self.visible) {
    self.visible = true;
    changed++;
  }
  return { soloed: !alreadySolo, changed };
}

/** Alt 点锁：锁定除该图层（含子层）以外的所有图层；已锁定时解锁其他。 */
export function lockOtherLayers(doc: VexaDoc, id: string): SoloResult {
  const keep = new Set(subtreeIds(doc, id));
  const others = Object.values(doc.nodes).filter((n) => !keep.has(n.id));
  const alreadySolo = others.length > 0 && others.every((n) => n.locked);
  let changed = 0;
  for (const n of others) {
    const next = !alreadySolo;
    if (n.locked !== next) {
      n.locked = next;
      changed++;
    }
  }
  const self = doc.nodes[id];
  if (self && self.locked) {
    self.locked = false;
    changed++;
  }
  return { soloed: !alreadySolo, changed };
}

/** Alt 点组三角：展开该组下所有层级的分组。 */
export function groupIdsUnder(doc: VexaDoc, id: string): string[] {
  return subtreeIds(doc, id).filter((nid) => doc.nodes[nid]?.kind === "group");
}
