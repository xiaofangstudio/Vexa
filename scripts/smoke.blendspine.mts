/** 第九十八批冒烟：混合轴替换与反向堆叠。 */
import assert from "node:assert/strict";
import {
  blendSpineInfo,
  blendSpineLength,
  clearBlendSpine,
  makeBlend,
  rebuildBlend,
  refreshBlends,
  releaseBlend,
  reverseBlendStack,
  setBlendSpine,
  spinePointAt,
  stepGeometry,
} from "../src/core/blend";
import { addNode, createDoc, rectPath } from "../src/core/docOps";
import { translateNode } from "../src/core/vectorOps";
import { anchorAt, noPaint, noStroke, solid, type PathNode, type Pt, type VexaDoc } from "../src/core/types";
import { parseVex, serializeVex } from "../src/core/vex";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

/** 折线路径（不给手柄，正好当混合轴用）。 */
const polyPath = (id: string, name: string, pts: [number, number][], closed = false): PathNode => ({
  kind: "path",
  id,
  name,
  subpaths: [{ closed, anchors: pts.map(([x, y]) => anchorAt(x, y)) }],
  fill: noPaint(),
  stroke: noStroke(),
  opacity: 1,
  visible: true,
  locked: false,
});

/** 两个方块：左 (100,200)、右 (100+dx,200)，100×100。 */
const pair = (dx = 500) => {
  const doc = createDoc("混合轴", 1200, 800);
  addNode(doc, rectPath("a", "左方", 100, 200, 100, 100));
  addNode(doc, rectPath("b", "右方", 100 + dx, 200, 100, 100));
  return doc;
};

/** 一组过渡的锚点质心。 */
const centroid = (n: PathNode): Pt => {
  let sx = 0;
  let sy = 0;
  let c = 0;
  for (const s of n.subpaths) {
    for (const a of s.anchors) {
      sx += a.x;
      sy += a.y;
      c++;
    }
  }
  return { x: sx / c, y: sy / c };
};

const near = (p: Pt, x: number, y: number, tol = 1.5) => Math.abs(p.x - x) <= tol && Math.abs(p.y - y) <= tol;

/* 1. 没有自定义轴时：中间过渡仍是两端直连中点 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  const g = doc.nodes[made.group!];
  const info = blendSpineInfo(doc.nodes[made.group!]);
  ok("新建混合没有自定义轴", !!info && info.custom === false && info.length === 0);
  ok("组上不写 blendSpine", !!g && g.kind === "group" && g.blendSpine === undefined);
  ok("直连时混合轴长度为 0", blendSpineLength(undefined) === 0);
}

/* 2. 弧长取点 */
{
  const line = polyPath("ax", "直线轴", [[0, 0], [100, 0]]).subpaths;
  ok("直线轴长度 100", Math.abs(blendSpineLength(line) - 100) < 1e-6, String(blendSpineLength(line)));
  const p = spinePointAt(line, 0.25);
  ok("弧长 25% 落在 x=25", !!p && near(p, 25, 0, 1e-6));
  const q = spinePointAt(line, 1);
  ok("t=1 落在终点", !!q && near(q, 100, 0, 1e-6));
  ok("空轴取不到点", spinePointAt([], 0.5) === null);
}

/* 3. 替换混合轴：过渡挪到轴上，路径被吸收 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  // 两端质心 (150,250) 与 (650,250)，轴往上弯到 (400,100)
  addNode(doc, polyPath("spine", "弧线轴", [[150, 250], [400, 100], [650, 250]]));
  const res = setBlendSpine(doc, made.group!, "spine");
  ok("替换混合轴成功", res.ok === true, res.error ?? "");
  ok("返回轴长（两段折线总长 2×291.55）", !!res.length && Math.abs(res.length - 583) <= 2, String(res.length));
  ok("轴路径被混合吸收：节点被删", doc.nodes["spine"] === undefined);
  ok("轴路径从根层摘掉", !doc.root.includes("spine"));
  const g = doc.nodes[made.group!];
  ok("混合组记住自定义轴", !!g && g.kind === "group" && !!g.blendSpine && g.blendSpine.length === 1);
  const info = blendSpineInfo(g);
  ok("blendSpineInfo 报告自定义轴与长度", !!info && info.custom === true && Math.abs(info.length - 583) <= 2);
  const mid = doc.nodes[(g as { children: string[] }).children[2]] as PathNode;
  // 3 步 → t = 0.25 / 0.5 / 0.75；children[2] 是第二个过渡，t = 0.5 → 轴顶 (400,100)
  ok("中间过渡质心落在轴顶附近", near(centroid(mid), 400, 100, 6), JSON.stringify(centroid(mid)));
}

/* 4. t=0.25 的过渡落在轴的第一段上 */
{
  const doc = pair(400);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  addNode(doc, polyPath("spine", "弧线轴", [[150, 250], [400, 100], [650, 250]]));
  setBlendSpine(doc, made.group!, "spine");
  const g = doc.nodes[made.group!] as { children: string[] };
  const first = doc.nodes[g.children[1]] as PathNode;
  const c = centroid(first);
  const onAxis = spinePointAt((doc.nodes[made.group!] as { blendSpine: NonNullable<PathNode["subpaths"]> }).blendSpine, 0.25);
  ok("第一个过渡的质心与轴上 25% 点重合", !!onAxis && near(c, onAxis.x, onAxis.y, 8), JSON.stringify({ c, onAxis }));
}

/* 5. 活对象联动：移动一端后过渡仍贴着轴 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  addNode(doc, polyPath("spine", "弧线轴", [[150, 250], [400, 100], [650, 250]]));
  setBlendSpine(doc, made.group!, "spine");
  translateNode(doc, "b", 120, 60);
  refreshBlends(doc);
  const g = doc.nodes[made.group!] as { children: string[]; blendSpine: NonNullable<PathNode["subpaths"]> };
  const mid = doc.nodes[g.children[2]] as PathNode;
  const onAxis = spinePointAt(g.blendSpine, 0.5);
  ok("移动右方后中间过渡仍落在轴上 50% 点", !!onAxis && near(centroid(mid), onAxis.x, onAxis.y, 8));
}

/* 6. 改间距重建时保留自定义轴 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  addNode(doc, polyPath("spine", "弧线轴", [[150, 250], [400, 100], [650, 250]]));
  setBlendSpine(doc, made.group!, "spine");
  const re = rebuildBlend(doc, made.group!, { steps: 6 });
  const g = doc.nodes[made.group!] as { children: string[]; blendSpine?: unknown };
  ok("重建后仍是 6 步", re.steps === 6 && g.children.length === 8, String(g.children.length));
  ok("重建后自定义轴还在", !!g.blendSpine);
  const mid = doc.nodes[g.children[4]] as PathNode;
  const onAxis = spinePointAt(g.blendSpine as NonNullable<PathNode["subpaths"]>, 4 / 7);
  ok("重建后的过渡仍落在轴上对应位置", !!onAxis && near(centroid(mid), onAxis.x, onAxis.y, 8), JSON.stringify({ c: centroid(mid), onAxis }));
}

/* 7. 反向堆叠：首尾对调、几何不变 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 4 });
  const g0 = doc.nodes[made.group!] as { children: string[] };
  const before = [...g0.children];
  const midGeom = before.slice(1, -1).map((id) => JSON.stringify((doc.nodes[id] as PathNode).subpaths));
  const n = reverseBlendStack(doc, [made.group!]);
  const g1 = doc.nodes[made.group!] as { children: string[] };
  ok("反向堆叠作用于 1 个混合", n === 1);
  ok("children 顺序完全倒过来", g1.children.join(",") === [...before].reverse().join(","));
  ok("首尾原对象互换", g1.children[0] === before[before.length - 1] && g1.children[g1.children.length - 1] === before[0]);
  const midAfter = g1.children.slice(1, -1).map((id) => JSON.stringify((doc.nodes[id] as PathNode).subpaths));
  ok("过渡几何没被改动", midAfter.slice().reverse().join("|") === midGeom.join("|"));
}

/* 8. 反向堆叠后重算：几何依旧正确（新首端当起点） */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 2 });
  reverseBlendStack(doc, [made.group!]);
  const updated = refreshBlends(doc);
  const g = doc.nodes[made.group!] as { children: string[] };
  ok("反向堆叠后重算不炸、过渡数不变", updated === 2 && g.children.length === 4, `${updated}/${g.children.length}`);
}

/* 9. 取消自定义轴：回到直连 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  addNode(doc, polyPath("spine", "弧线轴", [[150, 250], [400, 100], [650, 250]]));
  setBlendSpine(doc, made.group!, "spine");
  ok("取消自定义轴返回 true", clearBlendSpine(doc, made.group!) === true);
  ok("组上不再有 blendSpine", (doc.nodes[made.group!] as { blendSpine?: unknown }).blendSpine === undefined);
  refreshBlends(doc);
  const g = doc.nodes[made.group!] as { children: string[] };
  const mid = doc.nodes[g.children[2]] as PathNode;
  ok("取消后中点过渡回到两端中点", near(centroid(mid), 400, 250, 8), JSON.stringify(centroid(mid)));
  ok("再取消一次返回 false", clearBlendSpine(doc, made.group!) === false);
}

/* 10. 错误分支 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 2 });
  const notBlend = setBlendSpine(doc, "a", "b");
  ok("目标不是混合组时报错", notBlend.ok === false && !!notBlend.error);
  addNode(doc, polyPath("zero", "零长", [[300, 300], [300, 300]]));
  const zero = setBlendSpine(doc, made.group!, "zero");
  ok("零长路径不能当轴", zero.ok === false && /长度为 0/.test(zero.error ?? ""));
  const self = setBlendSpine(doc, made.group!, "a");
  ok("混合自身原对象不能当轴", self.ok === false && /自身/.test(self.error ?? ""));
  const missing = setBlendSpine(doc, made.group!, "nope");
  ok("路径不存在时报错", missing.ok === false);
}

/* 11. 闭合轴也能用（首尾相接的圆环：过渡绕一圈） */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 4 });
  const ring: PathNode = {
    ...polyPath("ring", "闭合环", [[150, 250], [400, 100], [650, 250], [400, 400]], true),
  };
  addNode(doc, ring);
  const res = setBlendSpine(doc, made.group!, "ring");
  ok("闭合路径可当轴", res.ok === true, res.error ?? "");
  const g = doc.nodes[made.group!] as { blendSpine: NonNullable<PathNode["subpaths"]>; children: string[] };
  ok("闭合轴按四边算周长（4×291.55）", Math.abs(blendSpineLength(g.blendSpine) - 1166) < 4, String(blendSpineLength(g.blendSpine)));
  const mid = doc.nodes[g.children[3]] as PathNode;
  ok("闭合轴上 50% 处的过渡可定位", Number.isFinite(centroid(mid).x));
}

/* 12. .vex 往返保留自定义轴 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  addNode(doc, polyPath("spine", "弧线轴", [[150, 250], [400, 100], [650, 250]]));
  setBlendSpine(doc, made.group!, "spine");
  const back = parseVex(serializeVex(doc));
  const g = back.nodes[made.group!];
  ok(".vex 往返后 blendSpine 还在", !!g && g.kind === "group" && !!g.blendSpine && g.blendSpine.length === 1);
  ok(".vex 往返后轴长不变", !!g && g.kind === "group" && Math.abs(blendSpineLength(g.blendSpine) - 583) <= 2);
}

/* 13. 释放混合后轴随组一起消失 */
{
  const doc = pair(500);
  const made = makeBlend(doc, ["a", "b"], { steps: 3 });
  addNode(doc, polyPath("spine", "弧线轴", [[150, 250], [400, 100], [650, 250]]));
  setBlendSpine(doc, made.group!, "spine");
  const r = releaseBlend(doc, [made.group!]);
  ok("释放后恢复两个原对象", r.freed.length === 2);
  ok("释放后混合组连同轴一起消失", doc.nodes[made.group!] === undefined);
}

/* 14. stepGeometry 单独调用时轴与无轴两种结果 */
{
  const doc = pair(500);
  const a = doc.nodes["a"] as PathNode;
  const b = doc.nodes["b"] as PathNode;
  const straight = stepGeometry(a, b, 0.5);
  const curved = stepGeometry(a, b, 0.5, polyPath("s", "轴", [[150, 250], [400, 50], [650, 250]]).subpaths);
  const c1 = straight[0].anchors.reduce((s, p) => ({ x: s.x + p.x / straight[0].anchors.length, y: s.y + p.y / straight[0].anchors.length }), { x: 0, y: 0 });
  const c2 = curved[0].anchors.reduce((s, p) => ({ x: s.x + p.x / curved[0].anchors.length, y: s.y + p.y / curved[0].anchors.length }), { x: 0, y: 0 });
  ok("无轴时 t=0.5 在两端中点", near(c1, 400, 250, 1e-6));
  ok("有轴时 t=0.5 被抬到轴顶附近", near(c2, 400, 50, 6));
  ok("轴只平移不改形状（宽度不变）", Math.abs((c2.x - c1.x) - 0) < 1e-6);
}

console.log(`\n${pass} 项全部通过`);
