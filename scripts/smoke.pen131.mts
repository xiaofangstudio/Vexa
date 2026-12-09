/** 第一百三十一批冒烟：钢笔长度手柄 + 查找按标记 / 锁定 / 图层排序。 */
import { PEN_HANDLE_LEN, hitPenHandle, penDragPoint, penHandleLength, penLengthHandles } from "../src/core/pen";
import {
  FIND_LOCKS,
  FIND_SORTS,
  FIND_TAGS,
  collectFindItems,
  defaultFind,
  findListText,
  findMatches,
  findSummary,
  normalizeFind,
  sortItems,
} from "../src/core/findObjects";
import type { Anchor, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const A = (x: number, y: number): Anchor => ({ x, y, smooth: false });

// —— 钢笔长度手柄 ——
ok("两个锚点才出手柄", penLengthHandles([A(0, 0)], 1).length === 0);
ok("首尾各一个手柄", penLengthHandles([A(0, 0), A(100, 0)], 1).length === 2);
const hs = penLengthHandles([A(0, 0), A(100, 0)], 1);
ok("首手柄朝 -x", hs[0].side === "start" && hs[0].dir.x === -1 && hs[0].dir.y === 0);
ok("尾手柄朝 +x", hs[1].side === "end" && hs[1].dir.x === 1 && hs[1].dir.y === 0);
ok("手柄长度按缩放折算", Math.abs(penHandleLength(2) - PEN_HANDLE_LEN / 2) < 1e-9 && Math.abs(hs[1].tip.x - (100 + PEN_HANDLE_LEN)) < 1e-9);
ok("NaN 缩放按 1 处理", Math.abs(penHandleLength(Number.NaN) - PEN_HANDLE_LEN) < 1e-9);
ok("闭合后不出手柄", penLengthHandles([A(0, 0), A(100, 0), A(50, 80)], 1, true).length === 0);
ok("重合锚点跳过该手柄", penLengthHandles([A(10, 10), A(10, 10), A(50, 10)], 1).length === 1);

const tail = hs[1];
ok("点在手柄尖端命中尾端", hitPenHandle([A(0, 0), A(100, 0)], 1, { x: 131, y: 0 })?.side === "end");
ok("离手柄太远不命中", hitPenHandle([A(0, 0), A(100, 0)], 1, { x: 180, y: 0 }) === null);
ok("缩放越大命中半径越小", hitPenHandle([A(0, 0), A(100, 0)], 1, { x: 137, y: 0 }) !== null && hitPenHandle([A(0, 0), A(100, 0)], 4, { x: 137, y: 0 }) === null);
ok("首端也能命中", hitPenHandle([A(0, 0), A(100, 0)], 1, { x: -29, y: 0 })?.side === "start");

// 拖动投影：起点是按下时的指针位置
const dragStart = { x: 100, y: 0 };
ok("沿方向拉长", Math.abs(penDragPoint(tail, dragStart, { x: 160, y: 30 }).x - 160) < 1e-9);
ok("垂直方向不产生位移", Math.abs(penDragPoint(tail, dragStart, { x: 100, y: 90 }).x - 100) < 1e-9);
ok("往里拖缩短", Math.abs(penDragPoint(tail, dragStart, { x: 70, y: 0 }).x - 70) < 1e-9);
ok("Shift 按 10 单位吸附", penDragPoint(tail, dragStart, { x: 164, y: 0 }, 10).x === 160);
ok("Shift 吸附下方同样生效", penDragPoint(tail, dragStart, { x: 73, y: 0 }, 10).x === 70);

// —— 查找：标记 / 锁定 / 图层排序 ——
ok("标记筛选八个选项", FIND_TAGS.length === 8 && FIND_TAGS.map(([k]) => k).join(",") === "any,none,red,orange,yellow,green,blue,purple");
ok("锁定筛选三项", FIND_LOCKS.length === 3 && FIND_LOCKS[1][0] === "locked");
ok("排序新增按图层", FIND_SORTS.some(([k, l]) => k === "layer" && l === "按所属图层"));
ok("默认标记 / 锁定为任意", defaultFind().tag === "any" && defaultFind().lock === "any");
ok("非法标记回退任意", normalizeFind({ tag: "pink" as never }).tag === "any");
ok("非法锁定回退任意", normalizeFind({ lock: "open" as never }).lock === "any");
ok("未标记条件不算空筛选", (() => {
  const f = normalizeFind({ tag: "none" });
  return f.tag === "none" && findSummary(f).includes("未标记");
})());
ok("只看锁定进摘要", findSummary(normalizeFind({ lock: "locked" })).includes("只看锁定"));
ok("标记摘要带中文色名", findSummary(normalizeFind({ tag: "blue" })).includes("标记 蓝"));

const doc = {
  nodes: {
    g: { id: "g", kind: "group", name: "编组", children: ["a", "b"], visible: true, locked: false, opacity: 1 },
    g2: { id: "g2", kind: "group", name: "甲组", children: ["c"], visible: true, locked: false, opacity: 1 },
    a: { id: "a", kind: "path", name: "矩形", subpaths: [{ anchors: [A(0, 0), A(40, 0), A(40, 30), A(0, 30)], closed: true }], fill: { kind: "solid", color: "#3366cc", opacity: 1 }, stroke: { kind: "none", width: 0 }, visible: true, locked: true, opacity: 1, tag: "red" },
    b: { id: "b", kind: "path", name: "椭圆", subpaths: [{ anchors: [A(60, 0), A(100, 0), A(100, 30), A(60, 30)], closed: true }], fill: { kind: "solid", color: "#cc3366", opacity: 1 }, stroke: { kind: "none", width: 0 }, visible: true, locked: false, opacity: 1, tag: "blue" },
    c: { id: "c", kind: "path", name: "星形", subpaths: [{ anchors: [A(0, 60), A(40, 60), A(40, 90), A(0, 90)], closed: true }], fill: { kind: "solid", color: "#33cc66", opacity: 1 }, stroke: { kind: "none", width: 0 }, visible: true, locked: false, opacity: 1 },
  },
  root: ["g", "g2"], artboards: [], swatches: [], guides: [],
} as unknown as VexaDoc;

const items = collectFindItems(doc);
ok("结果带标记色", items.find((i) => i.id === "a")?.tag === "red" && items.find((i) => i.id === "b")?.tag === "blue");
ok("未标记对象为 null", items.find((i) => i.id === "c")?.tag === null);
ok("结果带锁定状态", items.find((i) => i.id === "a")?.locked === true && items.find((i) => i.id === "b")?.locked === false);
ok("按红标记筛到 1 个", findMatches(items, normalizeFind({ tag: "red" })).map((i) => i.id).join(",") === "a");
ok("未标记筛到星形", findMatches(items, normalizeFind({ tag: "none", kind: "path" })).map((i) => i.id).join(",") === "c");
ok("只看锁定筛到矩形", findMatches(items, normalizeFind({ lock: "locked" })).map((i) => i.id).join(",") === "a");
ok("只看未锁定排除矩形", findMatches(items, normalizeFind({ lock: "unlocked" })).every((i) => i.id !== "a"));
ok("标记 + 锁定可叠加", findMatches(items, normalizeFind({ tag: "red", lock: "locked", skipHidden: true })).length === 1);
ok("图层排序同名同层连续", (() => {
  const s = sortItems(items, "layer");
  const seen: string[] = [];
  let prev = "";
  for (const it of s) {
    if (it.layer !== prev) { if (seen.includes(it.layer)) return false; seen.push(it.layer); prev = it.layer; }
  }
  return true;
})());
ok("按图层排序后段与组名一致", sortItems(items, "layer").find((i) => i.id === "c")?.layer === "甲组");
ok("复制清单带标记与锁定", (() => {
  const txt = findListText(findMatches(items, normalizeFind({ tag: "red" })), normalizeFind({ tag: "red" }));
  return txt.includes("标记 红") && txt.includes("已锁定");
})());

console.log(`\nPEN131 ${pass} checks, exit ${process.exitCode ?? 0}`);
