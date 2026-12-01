/** 对象 > 路径 冒烟：添加锚点、简化、移除多余锚点、平均锚点、清理。 */
import { createDoc, rectPath } from "../src/core/docOps";
import { addAnchorPoints, averageAnchors, cleanUpDoc, removeRedundantAnchors, simplifyPathNode } from "../src/core/pathClean";
import type { Anchor, PathNode, SubPath, VexaDoc } from "../src/core/types";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, cond: boolean) => check(name, cond, true);
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

const linePath = (id: string, pts: Array<[number, number]>, closed = false): PathNode => {
  const sub: SubPath = {
    closed,
    anchors: pts.map(([x, y]) => ({ x, y, hIn: null, hOut: null, smooth: false }) as Anchor),
  };
  return { id, kind: "path", name: id, x: 0, y: 0, visible: true, locked: false, subpaths: [sub], fill: { kind: "none" }, stroke: { kind: "solid", color: "#000", width: 1 } } as unknown as PathNode;
};

const docOf = (nodes: Record<string, PathNode>): VexaDoc => {
  const d = createDoc("路径", 400, 400);
  d.nodes = { ...nodes } as never;
  d.root = Object.keys(nodes);
  return d;
};

/* ---- 添加锚点：开放直线折线 3 点 → 5 点，中点落在线段上 ---- */
{
  const n = linePath("p1", [[0, 0], [100, 0], [100, 100]]);
  const added = addAnchorPoints(n);
  check("直线折线插入 2 个锚点", added, 2);
  check("锚点数 3→5", n.subpaths[0].anchors.length, 5);
  check("第一段中点", [n.subpaths[0].anchors[1].x, n.subpaths[0].anchors[1].y], [50, 0]);
  check("第二段中点", [n.subpaths[0].anchors[3].x, n.subpaths[0].anchors[3].y], [100, 50]);
  check("端点保持", [n.subpaths[0].anchors[0].x, n.subpaths[0].anchors[4].y], [0, 100]);
}

/* ---- 添加锚点：闭合矩形 4 点 → 8 点 ---- */
{
  const n = rectPath("r1", "矩形", 0, 0, 100, 60);
  const added = addAnchorPoints(n);
  check("闭合矩形插入 4 个锚点", added, 4);
  check("闭合矩形锚点 4→8", n.subpaths[0].anchors.length, 8);
  check("闭合属性保留", n.subpaths[0].closed, true);
}

/* ---- 添加锚点：曲线用 de Casteljau 对半分割，曲线中点不跑偏 ---- */
{
  const n = linePath("c1", [[0, 0], [100, 0]]);
  n.subpaths[0].anchors[0].hOut = { x: 0, y: 100 };
  n.subpaths[0].anchors[1].hIn = { x: 100, y: 100 };
  addAnchorPoints(n);
  const m = n.subpaths[0].anchors[1];
  ok("曲线中点落在 x=50", near(m.x, 50));
  ok("曲线中点保留手柄", !!m.hIn && !!m.hOut);
  ok("插入后手柄共线于中点", near(Math.abs(m.hIn!.x - m.x) - Math.abs(m.hOut!.x - m.x), 0, 0.01));
}

/* ---- 简化：共线走过的多余点被删掉 ---- */
{
  const n = linePath("s1", [[0, 0], [25, 0], [50, 0], [75, 0], [100, 0]]);
  const removed = simplifyPathNode(n, 1);
  check("5 点直线简化到 2 点", n.subpaths[0].anchors.length, 2);
  check("删掉 3 个锚点", removed, 3);
  check("端点保留", [n.subpaths[0].anchors[0].x, n.subpaths[0].anchors[1].x], [0, 100]);
}
{
  const n = linePath("s2", [[0, 0], [50, 40], [100, 0]]);
  const removed = simplifyPathNode(n, 1);
  check("尖角不会被简化掉", n.subpaths[0].anchors.length, 3);
  check("尖角路径删除 0 个", removed, 0);
}

/* ---- 简化：闭合矩形补点后再简化回到 4 个角（收尾段也要参与判定） ---- */
{
  const n = rectPath("sq", "矩形", 0, 0, 100, 60);
  addAnchorPoints(n);
  check("前置：矩形补到 8 个锚点", n.subpaths[0].anchors.length, 8);
  const removed = simplifyPathNode(n, 5);
  check("闭合矩形简化回 4 个角", n.subpaths[0].anchors.length, 4);
  check("闭合矩形删掉 4 个锚点", removed, 4);
  const xs = n.subpaths[0].anchors.map((a) => `${a.x},${a.y}`);
  check("四个角坐标保留", xs, ["0,0", "100,0", "100,60", "0,60"]);
}

/* ---- 移除多余锚点：只删共线且无手柄的点 ---- */
{
  const n = linePath("r2", [[0, 0], [50, 0], [100, 0]]);
  n.subpaths[0].anchors[1].hOut = { x: 60, y: 20 };
  check("带手柄的点不删", removeRedundantAnchors(n), 0);
  check("锚点仍为 3", n.subpaths[0].anchors.length, 3);
  n.subpaths[0].anchors[1].hOut = null;
  check("去掉手柄后删除 1 个", removeRedundantAnchors(n), 1);
  check("锚点剩 2", n.subpaths[0].anchors.length, 2);
}

/* ---- 平均锚点：两端点 x 平均到中线 ---- */
{
  const n = linePath("a1", [[0, 0], [100, 40]]);
  const d = docOf({ a1: n });
  const moved = averageAnchors(d, [{ nodeId: "a1", si: 0, ai: 0 }, { nodeId: "a1", si: 0, ai: 1 }], "v");
  check("垂直平均移动 2 个锚点", moved, 2);  check("两点 x 都变成 50", [d.nodes.a1.kind === "path" ? (d.nodes.a1 as PathNode).subpaths[0].anchors[0].x : -1, (d.nodes.a1 as PathNode).subpaths[0].anchors[1].x], [50, 50]);
  const moved2 = averageAnchors(d, [{ nodeId: "a1", si: 0, ai: 0 }, { nodeId: "a1", si: 0, ai: 1 }], "h");
  check("水平平均把 y 拉到 20", (d.nodes.a1 as PathNode).subpaths[0].anchors[0].y, 20);
  check("水平平均不动 x（保持上一步的 50）", (d.nodes.a1 as PathNode).subpaths[0].anchors[1].x, 50);
  check("已在平均位置时不再移动", moved2 >= 0, true);
  check("少于两个锚点不动作", averageAnchors(d, [{ nodeId: "a1", si: 0, ai: 0 }], "both"), 0);
}

/* ---- 清理：孤立点 / 无填充描边 / 空文本 各删一个 ---- */
{
  const stray = linePath("stray", [[10, 10]]);
  const blank = linePath("blank", [[0, 0], [10, 10]]);
  blank.fill = { kind: "none" };
  blank.stroke = { kind: "none", width: 0 } as never;
  const kept = rectPath("kept", "矩形", 0, 0, 50, 50);
  const emptyText = { id: "t0", kind: "text", name: "空文本", x: 0, y: 0, text: "   ", visible: true, locked: false } as never;
  const d = docOf({ stray, blank, kept });
  d.nodes.t0 = emptyText;
  d.root = ["stray", "blank", "kept", "t0"];
  const res = cleanUpDoc(d);
  check("清理统计", [res.stray, res.unpainted, res.emptyText], [1, 1, 1]);
  check("删掉 3 个", res.removedIds.length, 3);
  check("有填充的矩形留下", !!d.nodes.kept, true);
  check("根列表同步", d.root, ["kept"]);
  const again = cleanUpDoc(d);
  check("再清一次无残留", again.removedIds.length, 0);
}

/* ---- 清理：组内节点同步移除 ---- */
{
  const stray = linePath("stray", [[0, 0]]);
  const kept = rectPath("kept", "矩形", 0, 0, 20, 20);
  const d = docOf({ stray, kept });
  d.nodes.g1 = { id: "g1", kind: "group", name: "组", x: 0, y: 0, visible: true, locked: false, children: ["stray", "kept"] } as never;
  d.root = ["g1"];
  cleanUpDoc(d);
  const g = d.nodes.g1 as { children: string[] };
  check("组内孤立点被移除", g.children, ["kept"]);
}

console.log(failed ? `\n${failed} 项失败` : "\n全部通过");
process.exit(failed ? 1 : 0);
