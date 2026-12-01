/** 分割为网格 / 下方对象分割冒烟。 */
import { createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import { divideBelow, splitIntoGrid } from "../src/core/pathGrid";
import type { PathNode, VexaDoc } from "../src/core/types";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, cond: boolean) => check(name, cond, true);

const docOf = (nodes: PathNode[], order?: string[]): VexaDoc => {
  const d = createDoc("网格", 800, 800);
  d.nodes = {};
  d.root = [];
  for (const n of nodes) {
    d.nodes[n.id] = n;
    d.root.push(n.id);
  }
  if (order) d.root = order;
  return d;
};

const boxOf = (n: PathNode) => {
  const b = nodeBox(n);
  return b ? [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)] : null;
};

/* ---- 2×2 无间距 ---- */
{
  const r = rectPath("r1", "矩形", 100, 50, 200, 100);
  const d = docOf([r]);
  const res = splitIntoGrid(d, ["r1"], { rows: 2, cols: 2, gutter: 0, keepOriginal: false });
  check("2×2 生成 4 块", res.created.length, 4);
  check("原路径被删", res.removed, ["r1"]);
  check("根列表只剩新块", d.root.length, 4);
  const boxes = res.created.map((id) => boxOf(d.nodes[id] as PathNode));
  check("四块尺寸都是 100×50", boxes.map((b) => [b?.[2], b?.[3]]), [[100, 50], [100, 50], [100, 50], [100, 50]]);
  check("四块位置", boxes.map((b) => [b?.[0], b?.[1]]), [[100, 50], [200, 50], [100, 100], [200, 100]]);
  check("闭合路径", (d.nodes[res.created[0]] as PathNode).subpaths[0].closed, true);
}

/* ---- 3×2 加间距 ---- */
{
  const r = rectPath("r1", "矩形", 0, 0, 300, 100);
  const d = docOf([r]);
  const res = splitIntoGrid(d, ["r1"], { rows: 2, cols: 3, gutter: 10, keepOriginal: false });
  check("3×2 生成 6 块", res.created.length, 6);
  const boxes = res.created.map((id) => boxOf(d.nodes[id] as PathNode));
  // 宽 = (300 - 10*2)/3 = 93.33；高 = (100 - 10)/2 = 45
  check("格宽 93（(300-10*2)/3）", boxes[0]?.[2], 93);
  ok("格高 45", Math.abs((boxes[0]?.[3] ?? 0) - 45) < 0.05);
  check("第二列起点 103", boxes[1]?.[0], 103);
  ok("第二行起点 y=55", Math.abs((boxes[3]?.[1] ?? 0) - 55) < 0.05);
}

/* ---- 保留原路径：只清填色 ---- */
{
  const r = rectPath("r1", "矩形", 0, 0, 100, 100);
  const d = docOf([r]);
  const res = splitIntoGrid(d, ["r1"], { rows: 2, cols: 2, gutter: 0, keepOriginal: true });
  check("保留模式不删原路径", res.removed, []);
  check("原路径还在", !!d.nodes.r1, true);
  check("原路径填色被清", (d.nodes.r1 as PathNode).fill.kind, "none");
  check("仍然生成 4 块", res.created.length, 4);
}

/* ---- 边界：1×1 等于复制一个原尺寸框；间距过大要报错；锁定跳过 ---- */
{
  const r = rectPath("r1", "矩形", 0, 0, 80, 40);
  const d = docOf([r]);
  const res = splitIntoGrid(d, ["r1"], { rows: 1, cols: 1, gutter: 0, keepOriginal: false });
  check("1×1 只生成 1 块", res.created.length, 1);
  check("尺寸与原图一致", boxOf(d.nodes[res.created[0]] as PathNode), [0, 0, 80, 40]);
}
{
  const r = rectPath("r1", "矩形", 0, 0, 100, 100);
  const d = docOf([r]);
  const res = splitIntoGrid(d, ["r1"], { rows: 1, cols: 2, gutter: 120, keepOriginal: false });
  ok("间距过大报错", !!res.error);
  check("报错时不生成", res.created.length, 0);
  check("报错时不删原图", !!d.nodes.r1, true);
}
{
  const r = rectPath("r1", "矩形", 0, 0, 100, 100);
  r.locked = true;
  const d = docOf([r]);
  const res = splitIntoGrid(d, ["r1"], { rows: 2, cols: 2, gutter: 0, keepOriginal: false });
  check("锁定路径不动", res.created.length, 0);
  ok("给出提示", !!res.error);
}

/* ---- 下方对象分割：刀切下方矩形 ---- */
{
  const below = rectPath("b1", "底层", 0, 0, 200, 200);
  const knife = rectPath("k1", "刀", 100, 50, 50, 50);
  const d = docOf([below, knife], ["b1", "k1"]);
  const res = divideBelow(d, ["k1"]);
  check("切开 1 条底层路径", res.split, 1);
  check("生成 2 块（相交 + 其余）", res.created.length, 2);
  check("底层原节点被替换", !!d.nodes.b1, false);
  check("刀仍在", !!d.nodes.k1, true);
  const names = res.created.map((id) => (d.nodes[id] as PathNode).name);
  check("两块命名", names, ["底层 相交", "底层 其余"]);
  const inside = res.created.map((id) => d.nodes[id] as PathNode).find((n) => n.name.includes("相交"))!;
  const ib = nodeBox(inside)!;
  ok("相交块就是刀的范围（50×50）", Math.abs(ib.w - 50) < 1.2 && Math.abs(ib.h - 50) < 1.2);
}

/* ---- 下方对象分割：没有相交就不动 ---- */
{
  const below = rectPath("b1", "底层", 0, 0, 50, 50);
  const knife = rectPath("k1", "刀", 300, 300, 40, 40);
  const d = docOf([below, knife], ["b1", "k1"]);
  const res = divideBelow(d, ["k1"]);
  check("不相交不切", res.split, 0);
  check("底层保留", !!d.nodes.b1, true);
  ok("给出提示", !!res.error);
}

/* ---- 下方对象分割：刀上面的对象不受影响 ---- */
{
  const below = rectPath("b1", "底层", 0, 0, 200, 200);
  const knife = rectPath("k1", "刀", 50, 50, 40, 40);
  const above = rectPath("a1", "上层", 60, 60, 40, 40);
  const d = docOf([below, knife, above], ["b1", "k1", "a1"]);
  const res = divideBelow(d, ["k1"]);
  check("只切刀下方的对象", res.split, 1);
  check("上层对象没动", !!d.nodes.a1, true);
}

console.log(failed ? `\n${failed} 项失败` : "\n全部通过");
process.exit(failed ? 1 : 0);
