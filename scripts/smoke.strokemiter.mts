/** 斜接限制 + 箭头交换 + 像素对齐冒烟：数据往返、SVG/PDF 四处一致、对齐结果。 */
import { createDoc } from "../src/core/docOps";
import { exportPDF } from "../src/core/pdf";
import { docToSVG } from "../src/core/svg";
import { alignToPixelGrid } from "../src/core/pixelGrid";
import { solid, type ImageNode, type PathNode } from "../src/core/types";
import { parseVex, serializeVex } from "../src/core/vex";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, actual: boolean) => check(name, actual, true);

const line = (): PathNode => ({
  kind: "path",
  id: "l1",
  name: "尖角",
  subpaths: [{ closed: false, anchors: [
    { x: 20, y: 120, hIn: null, hOut: null, smooth: false },
    { x: 60, y: 40, hIn: { x: 40, y: 80 }, hOut: { x: 80, y: 20 }, smooth: false },
    { x: 120, y: 120, hIn: null, hOut: null, smooth: false },
  ] }],
  fill: solid("#ffffff"),
  stroke: { kind: "solid", color: "#0f76d6", opacity: 1, width: 12, dash: [], join: "miter", arrow: "none", arrowStart: "none" },
  opacity: 1,
  visible: true,
  locked: false,
});

const docOf = (node: PathNode) => {
  const d = createDoc("斜接", 200, 200);
  d.nodes = { l1: node };
  d.root = ["l1"];
  return d;
};

/* ---- 斜接限制 ---- */
{
  const d = docOf(line());
  ok("默认不写斜接限制（等同 10）", !docToSVG(d).includes("stroke-miterlimit"));

  const n = line();
  n.stroke.miterLimit = 3;
  const svg = docToSVG({ ...docOf(n) });
  ok("SVG 写 stroke-miterlimit", svg.includes('stroke-miterlimit="3"'));

  const pdfRes = await exportPDF({ ...docOf(n) }, { fontLoader: () => null, images: false });
  ok("PDF 导出无警告", pdfRes.warnings.length === 0);

  const round = parseVex(serializeVex({ ...docOf(n) }));
  check(".vex 往返保留斜接限制", (round.nodes.l1 as PathNode).stroke.miterLimit, 3);

  const bad = JSON.parse(serializeVex({ ...docOf(n) })) as { doc: { nodes: Record<string, PathNode> } };
  bad.doc.nodes.l1.stroke.miterLimit = 900;
  ok("超范围斜接限制被清掉", !("miterLimit" in (parseVex(JSON.stringify(bad)).nodes.l1 as PathNode).stroke));

  const round2 = line();
  round2.stroke.join = "round";
  round2.stroke.miterLimit = 2;
  ok("圆角不写斜接限制", !docToSVG({ ...docOf(round2) }).includes("stroke-miterlimit"));
}

/* ---- 箭头交换（纯数据操作） ---- */
{
  const n = line();
  n.stroke.arrow = "triangle";
  n.stroke.arrowStart = "diamond";
  const svg = docToSVG({ ...docOf(n) });
  ok("起终点各有一个 marker", (svg.match(/marker-end=/g) ?? []).length + (svg.match(/marker-start=/g) ?? []).length === 2);

  const a = n.stroke.arrow;
  const b = n.stroke.arrowStart;
  n.stroke.arrow = b;
  n.stroke.arrowStart = a;
  check("交换后终点变菱形起点变实心", [n.stroke.arrow, n.stroke.arrowStart], ["diamond", "triangle"]);
}

/* ---- 像素对齐 ---- */
{
  const n = line();
  n.subpaths[0].anchors[0].x = 20.4;
  n.subpaths[0].anchors[0].y = 120.6;
  n.subpaths[0].anchors[1].hIn = { x: 40.3, y: 80.7 };
  n.subpaths[0].anchors[1].hOut = { x: 79.6, y: 20.2 };
  const d = docOf(n);
  const res = alignToPixelGrid(d, ["l1"]);
  const node = d.nodes.l1 as PathNode;
  check("锚点取整", [node.subpaths[0].anchors[0].x, node.subpaths[0].anchors[0].y], [20, 121]);
  check("手柄取整", [node.subpaths[0].anchors[1].hIn, node.subpaths[0].anchors[1].hOut], [{ x: 40, y: 81 }, { x: 80, y: 20 }]);
  check("位移取最大偏差", res.maxShift, 0.4);

  const locked = line();
  locked.locked = true;
  locked.subpaths[0].anchors[0].x = 33.3;
  const d2 = docOf(locked);
  check("锁定对象不对齐", alignToPixelGrid(d2, ["l1"]).changed, 0);
  check("锁定锚点保持原值", (d2.nodes.l1 as PathNode).subpaths[0].anchors[0].x, 33.3);

  const img: ImageNode = { kind: "image", id: "i1", name: "图", x: 10.6, y: 20.2, w: 100, h: 80, src: "x", opacity: 1, visible: true, locked: false };
  const d3 = createDoc("像素", 200, 200);
  d3.nodes = { i1: img };
  d3.root = ["i1"];
  alignToPixelGrid(d3, ["i1"]);
  check("图片位置取整", [(d3.nodes.i1 as ImageNode).x, (d3.nodes.i1 as ImageNode).y], [11, 20]);
}

console.log(`fail ${failed}`);
process.exit(failed ? 1 : 0);
