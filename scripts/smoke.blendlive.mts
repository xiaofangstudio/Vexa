/** 第九十六批冒烟：混合是活对象——原对象一动，中间过渡自动重算。 */
import assert from "node:assert/strict";
import { makeBlend, refreshBlends, blendInfoOf } from "../src/core/blend";
import { addNode, circlePath, createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import { translateNode } from "../src/core/vectorOps";
import { solid, type PathNode, type VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

const build = (steps = 5): { doc: VexaDoc; gid: string; mids: string[] } => {
  const doc = createDoc("活混合", 900, 700);
  const a = rectPath("a", "左方", 100, 200, 100, 100);
  a.fill = solid("#2040d0");
  addNode(doc, a);
  const b = circlePath("b", "右圆", 600, 250, 50);
  b.fill = solid("#d02020");
  addNode(doc, b);
  const made = makeBlend(doc, ["a", "b"], { steps });
  if (!made.group) throw new Error(made.error ?? "建立失败");
  return { doc, gid: made.group, mids: made.created };
};

const midBox = (doc: VexaDoc, id: string) => nodeBox(doc.nodes[id] as PathNode)!;

/* 1. 移动原对象：过渡跟着挪 */
{
  const { doc, mids } = build();
  const before = midBox(doc, mids[2]);
  const head = doc.nodes["a"] as PathNode;
  translateNode(doc, head, 80, 40);
  const n = refreshBlends(doc);
  ok("重算返回过渡数量 5", n === 5, `n=${n}`);
  const after = midBox(doc, mids[2]);
  console.log("中间过渡", JSON.stringify(before), "→", JSON.stringify(after));
  ok("过渡对象 id 不变", !!doc.nodes[mids[2]]);
  ok("过渡整体右移（x 增大）", after.x > before.x + 5, `${before.x.toFixed(1)} → ${after.x.toFixed(1)}`);
  ok("过渡整体下移（y 增大）", after.y > before.y + 2, `${before.y.toFixed(1)} → ${after.y.toFixed(1)}`);
  ok("位移量约为 80 的一半（中点是两端的中点）", (() => {
    const dx = after.x - before.x;
    return dx > 30 && dx < 45;
  })(), `dx=${(after.x - before.x).toFixed(1)}`);
  ok("step 数量仍是 5（不多不少）", (doc.nodes[mids[0]] || null) !== null && mids.length === 5);
  const info = blendInfoOf(Object.values(doc.nodes).find((n) => n.kind === "group" && n.blendSteps));
  ok("blendSteps 没被重算改掉", !!info && info.steps === 5);
}

/* 2. 幂等：连算两次结果一致 */
{
  const { doc, mids } = build();
  translateNode(doc, doc.nodes["a"] as PathNode, 40, 0);
  refreshBlends(doc);
  const first = JSON.stringify((doc.nodes[mids[2]] as PathNode).subpaths);
  refreshBlends(doc);
  const second = JSON.stringify((doc.nodes[mids[2]] as PathNode).subpaths);
  ok("重复重算结果稳定（幂等）", first === second);
}

/* 3. 改颜色：过渡填充跟着插值 */
{
  const { doc, mids } = build();
  (doc.nodes["a"] as PathNode).fill = solid("#00ff00");
  refreshBlends(doc);
  const c = (doc.nodes[mids[2]] as PathNode).fill as { kind: string; color: string };
  ok("过渡仍为实色", c.kind === "solid");
  ok("过渡色随原对象改变（绿分量升高）", (() => {
    const g = parseInt(c.color.slice(3, 5), 16);
    return g > 120;
  })(), c.color);
}

/* 4. 原对象结构被换掉：过渡整体重建但步数保持 */
{
  const { doc, gid } = build();
  const a = doc.nodes["a"] as PathNode;
  a.subpaths[0].anchors.push({ x: 150, y: 350, hIn: null, hOut: null, smooth: false });
  refreshBlends(doc);
  const g = doc.nodes[gid];
  ok("重建后组内仍是 2 原对象 + 5 过渡", !!g && g.kind === "group" && g.children.length === 7 && g.blendSteps === 5);
  ok("重建后过渡对象都能取到", !!g && g.kind === "group" && g.children.slice(1, -1).every((id) => !!doc.nodes[id]));
}

/* 5. 没有混合时是零成本空转 */
{
  const doc = createDoc("空", 400, 300);
  addNode(doc, rectPath("r", "R", 10, 10, 50, 50));
  ok("文档里没有混合组时返回 0", refreshBlends(doc) === 0);
}

/* 6. 释放后不再重算 */
{
  const { doc, mids } = build();
  const g = Object.values(doc.nodes).find((n) => n.kind === "group" && n.blendSteps) as { children: string[]; blendSteps?: number };
  g.children = g.children.slice(0, 1).concat(g.children.slice(-1));
  g.blendSteps = undefined;
  for (const id of mids) delete doc.nodes[id];
  ok("blendSteps 清掉后不再重算", refreshBlends(doc) === 0);
}

console.log(`\n${pass} 项全部通过`);
