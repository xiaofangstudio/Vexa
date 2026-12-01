/** 虚线对齐与箭头对齐冒烟：按端点微调段长、尖端伸出端点、导出与持久化。 */
import { createDoc } from "../src/core/docOps";
import { pathD } from "../src/core/geom";
import { solid, type PathNode, type VexaDoc } from "../src/core/types";
import { docToSVG } from "../src/core/svg";
import { ARROW_MARKER_SPAN, arrowTipShift, dashPattern, fitDashToLength, fitStrokeDash, nodeLength, subpathLength } from "../src/core/strokeFit";
import { parseVex, serializeVex } from "../src/core/vex";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, actual: boolean) => check(name, actual, true);
const near = (a: number, b: number, tol = 0.02) => Math.abs(a - b) <= tol;

const line = (len = 100): PathNode => ({
  kind: "path",
  id: "d1",
  name: "虚线",
  subpaths: [{ closed: false, anchors: [
    { x: 0, y: 50, hIn: null, hOut: null, smooth: false },
    { x: len, y: 50, hIn: null, hOut: null, smooth: false },
  ] }],
  fill: { kind: "none", color: "#000000", opacity: 1 },
  stroke: { kind: "solid", color: "#111319", opacity: 1, width: 4, dash: [6, 4], join: "miter", arrow: "none", arrowStart: "none" },
  opacity: 1,
  visible: true,
  locked: false,
});

/* ---- 长度与图案 ---- */
check("直线长度", Math.round(subpathLength(line(120).subpaths[0])), 120);
check("奇数项补成偶数", dashPattern({ ...line().stroke, dash: [6] }), [6, 6]);
check("过滤非正数", dashPattern({ ...line().stroke, dash: [6, 0, -2, 4] }), [6, 4]);
check("空虚线", dashPattern({ ...line().stroke, dash: [] }), []);

/* ---- 拟合：长度刚好整数周期时不改 ---- */
{
  const r = fitDashToLength(100, [6, 4]);
  check("100 / 周期10 不改", [r.factor, r.dash], [1, [6, 4]]);
}

/* ---- 拟合：104 长度 → 周期不变，多出一个尾巴，等比拉到 104 ---- */
{
  const r = fitDashToLength(104, [6, 4]);
  ok("104 触发微调", r.factor !== 1);
  ok("缩放后整段落整数周期", near(r.dash.reduce((a, b) => a + b, 0) * Math.round(104 / r.dash.reduce((a, b) => a + b, 0)), 104, 0.5));
  check("图案仍是划短隙长", r.dash[0] > r.dash[1], true);
}

/* ---- 拟合：极端长度受 0.25–4 倍夹取 ---- */
{
  const r = fitDashToLength(1000, [1, 1]);
  check("周期不被无限压缩", r.dash.map((v) => Math.round(v * 100) / 100), [1, 1]);
}

/* ---- 关掉开关时原样返回 ---- */
{
  const n = line(104);
  const s = fitStrokeDash(n);
  check("默认保持精确段长", s.dash, [6, 4]);
  ok("默认不带相位", fitStrokeDash(n).dashPhase === undefined);
}

/* ---- 打开开关：104 长线段被拉成整周期 ---- */
{
  const n = line(104);
  n.stroke = { ...n.stroke, alignDashes: true };
  const s = fitStrokeDash(n);
  const period = s.dash.reduce((a, b) => a + b, 0);
  ok("打开开关后段长变化", Math.abs(period - 10) > 0.01);
  ok("整段刚好 10 个周期", near(period * Math.round(104 / period), 104, 0.4));
}

/* ---- 多子路径按总长拟合 ---- */
{
  const n = line(60);
  n.subpaths = [
    { closed: false, anchors: [
      { x: 0, y: 20, hIn: null, hOut: null, smooth: false },
      { x: 60, y: 20, hIn: null, hOut: null, smooth: false },
    ] },
    { closed: false, anchors: [
      { x: 0, y: 80, hIn: null, hOut: null, smooth: false },
      { x: 42, y: 80, hIn: null, hOut: null, smooth: false },
    ] },
  ];
  check("两段总长", Math.round(nodeLength(n)), 102);
  n.stroke = { ...n.stroke, alignDashes: true };
  const s = fitStrokeDash(n);
  const period = s.dash.reduce((a, b) => a + b, 0);
  ok("按总长落整周期", near(period * Math.round(102 / period), 102, 0.4));
}

/* ---- 箭头对齐 ---- */
{
  const n = line();
  check("默认尖端在端点", arrowTipShift(n.stroke, 20), 0);
  check("伸出端点位移等于箭头长度", arrowTipShift({ ...n.stroke, arrowAlign: "extend" }, 20), 20);
  check("位移不为负", arrowTipShift({ ...n.stroke, arrowAlign: "extend" }, -4), 0);
}

/* ---- SVG 导出：marker refX 前移，虚线仍写出 ---- */
{
  const d = createDoc("虚线", 200, 200);
  const n = line(104);
  n.stroke = { ...n.stroke, alignDashes: true, arrow: "triangle" };
  d.nodes = { d1: n };
  d.root = ["d1"];
  const svg = docToSVG(d);
  ok("导出含虚线", svg.includes("stroke-dasharray="));
  const dash = /stroke-dasharray="([^"]+)"/.exec(svg)![1].split(" ").map(Number);
  ok("导出段长已微调", Math.abs(dash[0] + dash[1] - 10) > 0.01);
  ok("含箭头 marker", svg.includes("marker-end="));
  const refPlain = /refX="([^"]+)"/.exec(docToSVG({ ...d, nodes: { d1: { ...n, stroke: { ...n.stroke, arrowAlign: undefined } } } }))![1];
  const refExtend = /refX="([^"]+)"/.exec(docToSVG({ ...d, nodes: { d1: { ...n, stroke: { ...n.stroke, arrowAlign: "extend" } } } }))![1];
  ok("伸出端点时 refX 前移一个箭头长度", near(Number(refPlain) - Number(refExtend), ARROW_MARKER_SPAN, 0.01));
}

/* ---- .vex 归一化：默认值不落盘，非法值被清掉 ---- */
{
  const d = createDoc("持久化", 200, 200);
  const n = line();
  d.nodes = { d1: n };
  d.root = ["d1"];
  const clean = parseVex(serializeVex(d));
  const cs = (clean.nodes.d1 as PathNode).stroke;
  ok("默认不写 alignDashes", cs.alignDashes === undefined);
  ok("默认不写 arrowAlign", cs.arrowAlign === undefined);

  const clone = (): VexaDoc => JSON.parse(JSON.stringify(d)) as VexaDoc;
  const round = (x: VexaDoc) => parseVex(serializeVex(x));
  const dirty = clone();
  dirty.nodes.d1.stroke.alignDashes = "yes" as unknown as boolean;
  dirty.nodes.d1.stroke.arrowAlign = "center" as unknown as "extend";
  const fixed = round(dirty);
  const fs = (fixed.nodes.d1 as PathNode).stroke;
  ok("非法 alignDashes 被清掉", fs.alignDashes === undefined);
  ok("非法 arrowAlign 被清掉", fs.arrowAlign === undefined);

  const keep = clone();
  keep.nodes.d1.stroke.alignDashes = true;
  keep.nodes.d1.stroke.arrowAlign = "extend";
  const kept = round(keep);
  const ks = (kept.nodes.d1 as PathNode).stroke;
  ok("alignDashes 保留", ks.alignDashes === true);
  ok("arrowAlign 保留", ks.arrowAlign === "extend");
}

/* ---- 路径命令仍完好 ---- */
{
  const n = line();
  ok("路径命令非空", pathD(n).length > 0);
}

console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
process.exit(failed ? 1 : 0);
