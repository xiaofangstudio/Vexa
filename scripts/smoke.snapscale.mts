/** 吸附与缩放描边冒烟：点/网格/像素三级优先、缩放描边开关、外观层描边同步。 */
import { createDoc } from "../src/core/docOps";
import { GRID_STEP, snapBox, snapPointTo, strokeScale, type SnapSettings } from "../src/core/snap";
import { scaleNodes } from "../src/core/vectorOps";
import { solid, type PathNode } from "../src/core/types";
import { nodeBox } from "../src/core/geom";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, actual: boolean) => check(name, actual, true);
const near = (name: string, a: number, b: number) => ok(name, Math.abs(a - b) < 0.01);

const rectPath = (id: string, x: number, y: number, w: number, h: number, width = 12): PathNode => ({
  kind: "path",
  id,
  name: id,
  subpaths: [{ closed: true, anchors: [
    { x, y, hIn: null, hOut: null, smooth: false },
    { x: x + w, y, hIn: null, hOut: null, smooth: false },
    { x: x + w, y: y + h, hIn: null, hOut: null, smooth: false },
    { x, y: y + h, hIn: null, hOut: null, smooth: false },
  ] }],
  fill: solid("#ffffff"),
  stroke: { kind: "solid", color: "#0f76d6", opacity: 1, width, dash: [10, 6], dashPhase: 4, join: "miter", arrow: "triangle", arrowStart: "none", arrowScale: 2 },
  opacity: 1,
  visible: true,
  locked: false,
});

const cfg = (p: Partial<SnapSettings> = {}): SnapSettings => ({ snapPoint: false, snapGrid: false, snapPixel: false, ...p });

const docOf = (nodes: PathNode[]) => {
  const d = createDoc("吸附", 400, 300);
  d.nodes = {};
  d.root = [];
  for (const n of nodes) {
    d.nodes[n.id] = n;
    d.root.push(n.id);
  }
  return d;
};

/* ---- 锚点/边吸附 ---- */
{
  const d = docOf([rectPath("a", 100, 100, 40, 40), rectPath("b", 209, 100, 40, 40)]);
  const box = { x: 104, y: 200, w: 40, h: 40 };
  const hit = snapBox(d, box, ["b"], cfg({ snapPoint: true }), 6);
  near("左边缘吸附到已有对象左边缘", hit.dx, -4);
  check("来源标记为 point", hit.source, "point");
  check("吸附线落在目标边缘", hit.lineX, 100);
  near("垂直方向未命中时位移为 0", hit.dy, 0);
}

/* ---- 中线吸附 ---- */
{
  const d = docOf([rectPath("a", 0, 0, 100, 100)]);
  const box = { x: 16, y: 200, w: 20, h: 20 };
  const hit = snapBox(d, box, [], cfg({ snapPoint: true }), 6);
  near("左边缘贴到 16 无位移", hit.dx, 0);
  const hit2 = snapBox(d, { x: 34, y: 200, w: 20, h: 20 }, [], cfg({ snapPoint: true }), 6);
  near("左边缘贴到最近的目标线", hit2.dx, -4);
}

/* ---- 网格 / 像素回退 ---- */
{
  const d = docOf([]);
  const g = snapBox(d, { x: 20, y: 20, w: 10, h: 10 }, [], cfg({ snapGrid: true }), 6);
  check("网格吸附来源", g.source, "grid");
  near("x 吸到 16 的倍数", 20 + g.dx, 16);
  near("y 吸到 16 的倍数", 20 + g.dy, 16);
  ok("网格步长为 16", GRID_STEP === 16);

  const p = snapBox(d, { x: 20.4, y: 20.6, w: 10, h: 10 }, [], cfg({ snapPixel: true }), 6);
  check("像素吸附来源", p.source, "pixel");
  near("x 取整", 20.4 + p.dx, 20);
  near("y 取整", 20.6 + p.dy, 21);

  const off = snapBox(d, { x: 20, y: 20, w: 10, h: 10 }, [], cfg(), 6);
  check("全关时不吸附", off.source, "none");
  check("全关时位移为零", [off.dx, off.dy], [0, 0]);
}

/* ---- 点吸附三级优先 ---- */
{
  const d = docOf([rectPath("a", 100, 100, 40, 40)]);
  const s = snapPointTo(d, { x: 99, y: 99.4 }, [], cfg({ snapPoint: true, snapGrid: true, snapPixel: true }), 6);
  check("点吸附优先于网格与像素", s.source, "point");
  near("吸附到对象左上角 x", s.x, 100);
  near("吸附到对象左上角 y", s.y, 100);

  const g = snapPointTo(d, { x: 205, y: 203 }, [], cfg({ snapPoint: true, snapGrid: true, snapPixel: true }), 6);
  check("无锚点时落到网格", g.source, "grid");
  check("x 落到 16 的倍数", g.x % 16, 0);
  check("y 落到 16 的倍数", g.y % 16, 0);

  const px = snapPointTo(d, { x: 200.4, y: 200.6 }, [], cfg({ snapPixel: true }), 6);
  check("只开像素时取整", px.source, "pixel");
  check("像素取整结果", [px.x, px.y], [200, 201]);
}

/* ---- 缩放描边系数 ---- */
{
  near("等比缩放系数为 2", strokeScale(2, 2), 2);
  near("非等比取几何平均", strokeScale(2, 8), 4);
  near("零缩放不炸", strokeScale(0, 3), Math.sqrt(3));
}

/* ---- 缩放描边：开 ---- */
{
  const d = docOf([rectPath("a", 100, 100, 40, 40)]);
  const before = nodeBox(d.nodes.a as PathNode)!;
  scaleNodes(d, ["a"], before, 2, 2, { x: 100, y: 100 }, { scaleStrokes: true });
  const n = d.nodes.a as PathNode;
  near("描边宽度翻倍", n.stroke.width, 24);
  check("虚线同步缩放", n.stroke.dash, [20, 12]);
  near("虚线相位同步缩放", n.stroke.dashPhase ?? 0, 8);
  near("箭头比例同步缩放", n.stroke.arrowScale ?? 1, 4);
}

/* ---- 缩放描边：关 ---- */
{
  const d = docOf([rectPath("a", 100, 100, 40, 40)]);
  const before = nodeBox(d.nodes.a as PathNode)!;
  scaleNodes(d, ["a"], before, 2, 2, { x: 100, y: 100 }, { scaleStrokes: false });
  const n = d.nodes.a as PathNode;
  near("关闭后描边宽度不变", n.stroke.width, 12);
  check("关闭后虚线不变", n.stroke.dash, [10, 6]);
  near("几何仍被放大", nodeBox(n)!.w, 80);
}

/* ---- 外观层描边一起缩放 ---- */
{
  const node = rectPath("a", 100, 100, 40, 40);
  node.appearance = [
    { id: "ap1", kind: "stroke", stroke: { kind: "solid", color: "#ff0000", opacity: 1, width: 8, dash: [4, 4], join: "miter", arrow: "none", arrowStart: "none" }, opacity: 1, visible: true },
    { id: "ap2", kind: "fill", fill: solid("#00ff00"), opacity: 1, visible: true },
  ];
  const d = docOf([node]);
  const before = nodeBox(node)!;
  scaleNodes(d, ["a"], before, 3, 3, { x: 100, y: 100 }, { scaleStrokes: true });
  const n = d.nodes.a as PathNode;
  near("外观层描边宽度跟随", n.appearance![0].stroke!.width, 24);
  check("外观层虚线跟随", n.appearance![0].stroke!.dash, [12, 12]);
  ok("填充层不受影响", !!n.appearance![1].fill);
}

console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
process.exit(failed ? 1 : 0);
