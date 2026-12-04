/** 第九十五批冒烟：对象 > 混合（建立 / 改步数 / 释放）。 */
import assert from "node:assert/strict";
import {
  DEFAULT_BLEND_STEPS,
  MAX_BLEND_STEPS,
  blendInfoOf,
  blendSubpaths,
  clampBlendSteps,
  isBlendGroup,
  lerpPaint,
  makeBlend,
  parseColor,
  rebuildBlend,
  releaseBlend,
  resampleSubpath,
  sameStructure,
} from "../src/core/blend";
import { addNode, circlePath, createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import { parseVex, serializeVex } from "../src/core/vex";
import { anchorAt, solid, type PathNode } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

/* 1. 步数 */
ok("默认步数 12", DEFAULT_BLEND_STEPS === 12);
ok("步数夹取 0→1 / 999→200 / 非法→默认", clampBlendSteps(0) === 1 && clampBlendSteps(999) === MAX_BLEND_STEPS && clampBlendSteps(NaN) === DEFAULT_BLEND_STEPS);

/* 2. 颜色 */
const black = parseColor("#000000")!;
const white = parseColor("#ffffff")!;
ok("实色插值 黑→白 一半得到灰", (() => {
  const g = lerpPaint(solid("#000000"), solid("#ffffff"), 0.5);
  return g.kind === "solid" && g.color.toLowerCase() === "#808080";
})());
ok("非实色按 t 取近端（无填充→实色在 t=0.3 时仍无填充、t=0.7 才有）", (() => {
  const none = { kind: "none" as const, color: "#000000", opacity: 1 };
  return lerpPaint(none, solid("#ff0000"), 0.3).kind === "none" && lerpPaint(none, solid("#ff0000"), 0.7).kind === "solid";
})());
ok("认 rgba() 与 8 位 hex", (() => {
  const a = parseColor("rgba(255,0,0,0.5)");
  const b = parseColor("#ff000080");
  return !!a && a.a === 0.5 && !!b && Math.abs(b.a - 0.5) < 0.01;
})());

/* 3. 几何：结构相同直接插值，结构不同重采样 */
const doc = createDoc("混合板", 900, 700);
const r1 = rectPath("r1", "左矩形", 100, 200, 120, 120);
r1.fill = solid("#e0453f");
addNode(doc, r1);
const c1 = circlePath("c1", "右圆", 600, 260, 60);
c1.fill = solid("#2f6fd0");
addNode(doc, c1);
const rA = doc.nodes["r1"] as PathNode;
const cB = doc.nodes["c1"] as PathNode;

ok("矩形与圆都是 4 锚点闭合 → 结构相同", sameStructure(rA, cB) && rA.subpaths[0].anchors.length === 4);
const mid = blendSubpaths(rA, cB, 0.5);
ok("直接插值保留 4 个锚点（曲线不被打散）", mid[0].anchors.length === 4 && mid[0].closed);
ok("插值带手柄（圆的一半被继承）", !!(mid[0].anchors[0].hIn || mid[0].anchors[0].hOut));
const tri: PathNode = {
  kind: "path",
  id: "t1",
  name: "三角",
  subpaths: [{ anchors: [anchorAt(0, 300), anchorAt(90, 180), anchorAt(180, 300)], closed: true }],
  fill: solid("#2e9b5f"),
  stroke: { ...cB.stroke },
  opacity: 1,
  visible: true,
  locked: false,
};
ok("三角形 3 锚点与矩形 4 锚点结构不同", !sameStructure(rA, tri));
const res = blendSubpaths(rA, tri, 0.5);
ok("结构不同时按等弧长重采样（锚点数 ≥ 24 且两边一致）", res[0].anchors.length >= 24);
ok("重采样点确实落在两条轮廓之间", (() => {
  const b1 = nodeBox(rA);
  const b2 = nodeBox(tri);
  return res[0].anchors.every((a) => a.x >= Math.min(b1.x, b2.x) - 1 && a.x <= Math.max(b1.x + b1.w, b2.x + b2.w) + 1);
})());
const rs = resampleSubpath(tri.subpaths[0], 10);
ok("resampleSubpath 精确给出 requested 点数", rs.length === 10);

/* 4. 建立混合 */
const made = makeBlend(doc, ["r1", "c1"], { steps: 9 });
ok("建立成功返回组与 9 个过渡", !!made.group && made.created.length === 9, JSON.stringify(made.error ?? ""));
const g = doc.nodes[made.group!];
ok("混合组被标记 blendSteps", !!g && g.kind === "group" && g.blendSteps === 9);
ok("组内首尾是两个原对象、中间夹过渡", !!g && g.kind === "group" && g.children[0] === "r1" && g.children[g.children.length - 1] === "c1" && g.children.length === 11);
ok("原对象被移进组、根层只剩混合组", doc.root.length === 1 && doc.root[0] === made.group);
ok("isBlendGroup 认得出混合组", isBlendGroup(g));
const info = blendInfoOf(g);
ok("blendInfoOf 报告步数", !!info && info.steps === 9);

/* 5. 过渡几何确实在两盒之间 */
const firstStep = doc.nodes[made.created[0]] as PathNode;
const midStep = doc.nodes[made.created[4]] as PathNode;
const b1 = nodeBox(rA);
const b2 = nodeBox(cB);
const fm = nodeBox(firstStep);
const mm = nodeBox(midStep);
ok("第 1 个过渡贴着左矩形（靠左）", Math.abs(fm.x - b1.x) < Math.abs(fm.x - b2.x), `x=${fm.x.toFixed(1)}`);
ok("第 5 个过渡更靠近两盒中间", mm.x > fm.x && mm.x < b2.x, `x=${fm.x.toFixed(1)} → ${mm.x.toFixed(1)} → ${b2.x}`);
ok("过渡填充色在红蓝之间（红分量递减、蓝分量递增）", (() => {
  const c = parseColor((midStep.fill as { color: string }).color)!;
  return c.r < 224 && c.r > 47 && c.b > 63 && c.b < 208;
})());

/* 6. 改步数 */
const oldIds = made.created.slice();
const rebuilt = rebuildBlend(doc, made.group!, { steps: 4 });
ok("改步数为 4 后重建出 4 个过渡", rebuilt.steps === 4 && rebuilt.created.length === 4);
ok("旧过渡对象全部被删掉", oldIds.every((id) => !doc.nodes[id]));
const g2 = doc.nodes[made.group!];
ok("组内仍是 2 原对象 + 4 过渡", !!g2 && g2.kind === "group" && g2.children.length === 6 && g2.blendSteps === 4);
ok("两端原对象 id 没变", !!g2 && g2.children[0] === "r1" && g2.children[5] === "c1");

/* 7. 释放 */
const rel = releaseBlend(doc, [made.group!]);
ok("释放移除 4 个过渡、还回 2 个原对象", rel.removed === 4 && rel.freed.length === 2, `removed=${rel.removed}`);
ok("混合组从文档消失", !doc.nodes[made.group!]);
ok("原对象回到根层", doc.root.includes("r1") && doc.root.includes("c1") && doc.root.length === 2);
ok("原对象锚点一个没动", (() => {
  const now = doc.nodes["r1"] as PathNode;
  return now.subpaths[0].anchors.every((a, i) => Math.abs(a.x - rA.subpaths[0].anchors[i].x) < 1e-9);
})());

/* 8. 拒绝条件 */
const doc2 = createDoc("边界", 600, 400);
addNode(doc2, rectPath("x1", "A", 10, 10, 80, 80));
addNode(doc2, rectPath("x2", "B", 200, 10, 80, 80));
ok("只选一个对象时报错", !!makeBlend(doc2, ["x1"], { steps: 3 }).error);
ok("三个对象时报错", !!makeBlend(doc2, ["x1", "x2", "x1"], { steps: 3 }).error);
doc2.nodes["x2"].locked = true;
ok("对象被锁定时报错", !!makeBlend(doc2, ["x1", "x2"], { steps: 3 }).error);
doc2.nodes["x2"].locked = false;
const twoSub = rectPath("x3", "双环", 320, 10, 80, 80);
twoSub.subpaths.push({ anchors: [anchorAt(340, 30), anchorAt(380, 30), anchorAt(380, 70), anchorAt(340, 70)], closed: true });
addNode(doc2, twoSub);
ok("子路径数量不一致时报错", !!makeBlend(doc2, ["x1", "x3"], { steps: 3 }).error);

/* 9. .vex 往返保留混合 */
const doc3 = createDoc("存档", 600, 400);
addNode(doc3, rectPath("p1", "A", 10, 10, 80, 80));
addNode(doc3, rectPath("p2", "B", 220, 10, 80, 80));
const made3 = makeBlend(doc3, ["p1", "p2"], { steps: 3 });
const round = parseVex(serializeVex(doc3));
const g3 = round.nodes[made3.group!];
ok(".vex 往返保留 blendSteps", !!g3 && g3.kind === "group" && g3.blendSteps === 3);
ok(".vex 往返保留过渡对象", made3.created.every((id) => !!round.nodes[id]) && !!g3 && g3.children.length === 5);

console.log(`\n${pass} 项全部通过`);

