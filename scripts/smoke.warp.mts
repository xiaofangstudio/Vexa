/** 第九十批冒烟：封套扭曲（用变形建立）的样式函数、边界与写入结果。 */
import assert from "node:assert/strict";
import { addNode, circlePath, createDoc, rectPath } from "../src/core/docOps";
import { WARP_LABELS, defaultWarp, isIdentityWarp, normalizeWarp, warpOffset, warpPoint, warpSelection, type WarpOptions } from "../src/core/warp";
import { nodeBox } from "../src/core/geom";
import { noStroke, solid, type GroupNode, type TextNode, type VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

ok("十二种变形样式", WARP_LABELS.length === 12, String(WARP_LABELS.length));
ok("默认样式为弧形", defaultWarp().style === "arc" && defaultWarp().bend === 50);
ok("样式表含弧形/拱形/旗形/扭转", ["arc", "arch", "flag", "twist"].every((id) => WARP_LABELS.some(([x]) => x === id)));

const zero: WarpOptions = { style: "arc", bend: 0, distH: 0, distV: 0 };
ok("零参数判定为恒等", isIdentityWarp(zero));
ok("零参数位移为 0", (() => { for (const [id] of WARP_LABELS) { const d = warpOffset(0.3, 0.7, { ...zero, style: id }); if (!near(d.x, 0) || !near(d.y, 0)) return false; } return true; })());
ok("非零参数不是恒等", !isIdentityWarp(defaultWarp()));

const clamped = normalizeWarp({ style: "arc", bend: 999, distH: -999, distV: 50.4 });
ok("参数夹到 ±100", clamped.bend === 100 && clamped.distH === -100 && clamped.distV === 50.4);
ok("未知样式回退弧形", normalizeWarp({ style: "nope" as unknown as WarpOptions["style"], bend: 1, distH: 0, distV: 0 }).style === "arc");

const arc = { style: "arc" as const, bend: 100, distH: 0, distV: 0 };
const dTop = warpOffset(0.5, 0, arc);
const dCorner = warpOffset(0, 0, arc);
ok("弧形在中点位移最大", Math.abs(dTop.y) > Math.abs(dCorner.y) && near(dCorner.y, 0, 1e-9), `${dTop.y} / ${dCorner.y}`);
ok("弧形左右对称", near(warpOffset(0.25, 0, arc).y, warpOffset(0.75, 0, arc).y));
ok("弧形不横向位移", near(dTop.x, 0) && near(dCorner.x, 0));
const negArc = warpOffset(0.5, 0, { ...arc, bend: -100 });
ok("弯曲取反方向相反", near(negArc.y, -dTop.y));

const bulgeA = warpOffset(0.5, 0.5, { style: "bulge", bend: 100, distH: 0, distV: 0 });
ok("凸起中心不动", near(bulgeA.x, 0) && near(bulgeA.y, 0));
const bulgeCorner = warpOffset(0.2, 0.5, { style: "bulge", bend: 100, distH: 0, distV: 0 });
ok("凸起把内部点向外推", bulgeCorner.x < 0, String(bulgeCorner.x));

const twistA = warpOffset(0.5, 0.1, { style: "twist", bend: 100, distH: 0, distV: 0 });
ok("扭转越靠外位移越大", Math.hypot(twistA.x, twistA.y) > 0.01);
const dh = warpOffset(0.5, 0.5, { style: "arc", bend: 0, distH: 100, distV: 0 });
ok("水平扭曲只在中间行最大", near(dh.x, 0.5, 1e-9) && near(dh.y, 0));
const dv = warpOffset(0.5, 0.5, { style: "arc", bend: 0, distH: 0, distV: 100 });
ok("垂直扭曲在中间列最大", near(dv.y, 0.5, 1e-9) && near(dv.x, 0));

const box = { x: 100, y: 100, w: 200, h: 100 };
ok("变形点是文档坐标", (() => { const p = warpPoint({ x: 200, y: 100 }, box, arc); return near(p.x, 200) && p.y < 100; })());
ok("退化包围盒不改点", (() => { const p = warpPoint({ x: 5, y: 6 }, { x: 0, y: 0, w: 0, h: 10 }, arc); return p.x === 5 && p.y === 6; })());

const doc: VexaDoc = createDoc("封套", 800, 600);
const rect = rectPath("红块", "#ff0000", 100, 100, 200, 100);
addNode(doc, rect);
const before = rect.subpaths[0].anchors.map((a) => ({ ...a }));
const fillBefore = JSON.stringify(rect.fill) + JSON.stringify(rect.stroke);
const res = warpSelection(doc, [rect.id], { style: "arc", bend: 80, distH: 0, distV: 0 });
ok("改写路径计数", res.paths === 1 && res.anchors >= 4, JSON.stringify(res));
const after = doc.nodes[rect.id] as typeof rect;
ok("上边被抬起并细分出锚点", Math.min(...after.subpaths[0].anchors.map((x) => x.y)) < Math.min(...before.map((x) => x.y)) - 1, `${after.subpaths[0].anchors.length}`);
ok("下边保持不动", near(Math.max(...after.subpaths[0].anchors.map((x) => x.y)), Math.max(...before.map((x) => x.y)), 1e-6));
ok("细分出的锚点不带手柄（避免毛刺）", after.subpaths[0].anchors.every((a) => !a.hIn && !a.hOut));

const bboxBefore = nodeBox(rect);
ok("包围盒宽度不变", near(bboxBefore.w, 200, 1e-6), String(bboxBefore.w));

const doc2: VexaDoc = createDoc("封套零", 400, 400);
const r2 = rectPath("块", "#00ff00", 10, 10, 50, 50);
addNode(doc2, r2);
const copy = JSON.stringify(doc2.nodes[r2.id]);
const noop = warpSelection(doc2, [r2.id], zero);
ok("零参数不改动锚点", noop.paths === 0 && noop.anchors === 0 && JSON.stringify(doc2.nodes[r2.id]) === copy);

// 组与不支持的对象
const doc3: VexaDoc = createDoc("组", 400, 400);
const a = circlePath("圆", "#ff0000", 50, 50, 30);
const b = rectPath("方", "#00ff00", 120, 60, 60, 60);
addNode(doc3, a);
addNode(doc3, b);
const g: GroupNode = { kind: "group", id: "grp", name: "组", children: [a.id, b.id], opacity: 1, visible: true, locked: false };
doc3.nodes[g.id] = g;
doc3.root = [g.id];
const grouped = warpSelection(doc3, [g.id], { style: "flag", bend: 60, distH: 0, distV: 0 });
ok("组按方法递归到子路径", grouped.paths === 2, JSON.stringify(grouped));

const doc4: VexaDoc = createDoc("文字", 400, 400);
const t: TextNode = { kind: "text", id: "t1", name: "文字", x: 40, y: 60, text: "hello", size: 14, font: "Arial", fill: solid("#000000"), stroke: noStroke(), opacity: 1, visible: true, locked: false };
addNode(doc4, t);
const skipped = warpSelection(doc4, [t.id], defaultWarp());
ok("文字被跳过并计数", skipped.paths === 0 && skipped.skipped === 1, JSON.stringify(skipped));
ok("缺 id 也计入跳过", warpSelection(doc4, ["不存在"], defaultWarp()).skipped === 1);

const doc5: VexaDoc = createDoc("多选", 600, 400);
const p1 = rectPath("p1", "#ff0000", 0, 0, 100, 100);
const p2 = rectPath("p2", "#0000ff", 200, 0, 100, 100);
addNode(doc5, p1); addNode(doc5, p2);
warpSelection(doc5, [p1.id, p2.id], { style: "rise", bend: 100, distH: 0, distV: 0 });
const left = (doc5.nodes[p1.id] as typeof p1).subpaths[0].anchors.map((x) => x.y);
const right = (doc5.nodes[p2.id] as typeof p2).subpaths[0].anchors.map((x) => x.y);
ok("多选按整体包围盒变形", Math.min(...right) < Math.min(...left), `${Math.min(...left)} / ${Math.min(...right)}`);

ok("填充与描边不被变形改写", JSON.stringify((doc.nodes[rect.id] as typeof rect).fill) + JSON.stringify((doc.nodes[rect.id] as typeof rect).stroke) === fillBefore);

console.log(`\n${pass} 项全部通过`);
