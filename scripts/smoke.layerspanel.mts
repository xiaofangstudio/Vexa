/** 图层面板工具条冒烟：新建/子层、复制、拼合、清空层、移入新层、命名选区与 .vex 往返。 */
import { createDoc } from "../src/core/docOps";
import {
  createLayer,
  groupIdsUnder,
  lockOtherLayers,
  soloLayer,
  subtreeIds,
  createSublayer,
  duplicateLayers,
  flattenLayers,
  moveToNewLayer,
  normalizeSavedSelections,
  pruneEmptyLayers,
  recallSelection,
  removeSelection,
  saveSelection,
  savedSelectionsOf,
} from "../src/core/layers";
import { parseVex, serializeVex } from "../src/core/vex";
import { solid, type GroupNode, type PathNode } from "../src/core/types";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};

function rect(x: number, y: number): PathNode {
  return {
    id: "",
    kind: "path",
    name: "矩形",
    visible: true,
    locked: false,
    opacity: 1,
    fill: solid("#3a7bfd"),
    stroke: { kind: "none", color: solid("#000").color, width: 0, cap: "butt", join: "miter", align: "center", dash: [] },
    subpaths: [{ anchors: [{ x, y, hIn: { x, y }, hOut: { x, y } }, { x: x + 40, y: y + 30, hIn: { x, y }, hOut: { x, y } }], closed: true }],
  };
}

const doc = createDoc();
const r1 = rect(10, 10);
r1.id = "r1";
doc.nodes.r1 = r1;
doc.root = ["r1"];

/* ---- 新建图层 ---- */
const layerA = createLayer(doc);
const groupA = doc.nodes[layerA] as GroupNode;
check("新建图层是组", groupA.kind, "group");
check("压在根层最上", doc.root[doc.root.length - 1], layerA);
check("图层名自动编号", /^图层 \d+$/.test(groupA.name), true);
check("新层是空组", groupA.children.length, 0);

const named = createLayer(doc, "  描边稿  ");
check("自定义名去空格", (doc.nodes[named] as GroupNode).name, "描边稿");

/* ---- 新建子图层 ---- */
const sub = createSublayer(doc, layerA, "子稿");
check("子图层挂在选中组内", (doc.nodes[layerA] as GroupNode).children, [sub!]);
check("对非组新建子层返回 null", createSublayer(doc, "r1"), null);
check("对不存在层返回 null", createSublayer(doc, "nope"), null);

/* ---- 移入新图层 ---- */
const packed = moveToNewLayer(doc, ["r1"], "图标");
check("对象被收进新组", (doc.nodes[packed!] as GroupNode).children, ["r1"]);
check("原根层不再直接持有对象", doc.root.includes("r1"), false);
check("新组压在最上", doc.root[doc.root.length - 1], packed);

/* ---- 复制图层 ---- */
const before = doc.root.length;
const dup = duplicateLayers(doc, [packed!]);
check("复制出一个副本", dup.count, 1);
check("根层多一层", doc.root.length, before + 1);
const dupGroup = doc.nodes[dup.ids[0]] as GroupNode;
check("副本名带后缀", dupGroup.name.endsWith("副本"), true);
check("副本子对象是新 id", dupGroup.children[0] !== "r1", true);
check("副本插在原层上方", doc.root.indexOf(dup.ids[0]), doc.root.indexOf(packed!) + 1);
check("原对象仍在", !!doc.nodes.r1, true);
check("副本对象独立", (doc.nodes[dupGroup.children[0]] as PathNode).subpaths[0].anchors[0].x, 10);

/* ---- 拼合 ---- */
const flattened = flattenLayers(doc, [dup.ids[0]]);
check("拼合搬出子对象", flattened, 1);
check("拼合后组消失", doc.nodes[dup.ids[0]], undefined);
check("子对象回到根层", doc.root.includes(dupGroup.children[0]), true);

/* ---- 删除空图层 ---- */
const emptyLayer = createLayer(doc, "空层");
check("空层存在", !!doc.nodes[emptyLayer], true);
const pruned = pruneEmptyLayers(doc);
check("删掉空层", pruned >= 1, true);
check("空层被移除", doc.nodes[emptyLayer], undefined);
check("有内容的层保留", !!doc.nodes[packed!], true);

/* ---- 命名选区 ---- */
const s1 = saveSelection(doc, ["r1"], "主图形");
check("保存选区", s1?.name, "主图形");
check("选区数量", savedSelectionsOf(doc).length, 1);
check("取回选区", recallSelection(doc, s1!.id), ["r1"]);
check("同名覆盖不新增", saveSelection(doc, ["r1"], "主图形")?.name, "主图形");
check("覆盖后仍是 1 条", savedSelectionsOf(doc).length, 1);
check("空选不保存", saveSelection(doc, []), null);
check("不存在对象不保存", saveSelection(doc, ["ghost"]), null);
check("删除后取回为空", (() => {
  const s2 = saveSelection(doc, ["r1"], "临时");
  removeSelection(doc, s2!.id);
  return recallSelection(doc, s2!.id);
})(), []);

/* ---- .vex 往返 ---- */
const back = parseVex(serializeVex(doc));
check(".vex 保留命名选区", savedSelectionsOf(back).map((s) => s.name), ["主图形"]);
check(".vex 保留选区对象", savedSelectionsOf(back)[0]?.ids, ["r1"]);

/* ---- 清洗 ---- */
const dirty = createDoc();
dirty.nodes.r1 = rect(0, 0);
dirty.nodes.r1.id = "r1";
dirty.root = ["r1"];
dirty.savedSelections = [
  { id: "a", name: "", ids: ["r1"] },
  { id: "a", name: "重名", ids: ["ghost"] },
  { id: "b", name: "有效", ids: ["r1", "ghost"] },
];
normalizeSavedSelections(dirty);
check("清洗后只剩有效项", dirty.savedSelections?.length, 2);
check("空名补默认", /^选区 \d+$/.test(dirty.savedSelections![0].name), true);
check("重复 id 去重", new Set(dirty.savedSelections!.map((s) => s.id)).size, 2);
check("无效对象被剔除", dirty.savedSelections![1].ids, ["r1"]);

const empty = createDoc();
empty.savedSelections = [];
normalizeSavedSelections(empty);
check("空数组删除字段", empty.savedSelections, undefined);

/* ---- Alt 点眼睛：独显 ---- */
const soloDoc = createDoc();
for (const [id, x] of [["a", 0], ["b", 60], ["c", 120]] as const) {
  const n = rect(x, 0);
  n.id = id;
  soloDoc.nodes[id] = n;
}
soloDoc.root = ["a", "b", "c"];
const solo1 = soloLayer(soloDoc, "b");
check("独显命中 2 层", solo1.changed, 2);
check("选中层可见", soloDoc.nodes.b.visible, true);
check("其他层隐藏", [soloDoc.nodes.a.visible, soloDoc.nodes.c.visible], [false, false]);
const solo2 = soloLayer(soloDoc, "b");
check("再点恢复", solo2.soloed, false);
check("恢复后都可见", Object.values(soloDoc.nodes).every((n) => n.visible), true);

/* ---- Alt 点锁：锁其他 ---- */
const lockDoc = createDoc();
for (const [id, x] of [["a", 0], ["b", 60]] as const) {
  const n = rect(x, 0);
  n.id = id;
  lockDoc.nodes[id] = n;
}
lockDoc.root = ["a", "b"];
const lock1 = lockOtherLayers(lockDoc, "b");
check("锁其他命中 1 层", lock1.changed, 1);
check("其他层锁定", lockDoc.nodes.a.locked, true);
check("自己未锁", lockDoc.nodes.b.locked, false);
const lock2 = lockOtherLayers(lockDoc, "b");
check("再点解锁其他", lockDoc.nodes.a.locked, false);
check("解锁返回未锁态", lock2.soloed, false);

/* ---- 子树与展开 ---- */
const treeDoc = createDoc();
const top = createLayer(treeDoc, "外");
const mid = createSublayer(treeDoc, top, "中")!;
const leaf = createSublayer(treeDoc, mid, "内")!;
check("子树含三层", subtreeIds(treeDoc, top).length, 3);
check("展开目标是三个组", groupIdsUnder(treeDoc, top), [top, mid, leaf]);

console.log(failed ? `fail ${failed}` : "fail 0");
process.exit(failed ? 1 : 0);
