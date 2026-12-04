/** 第九十七批冒烟：混合的三种间距（平滑颜色 / 指定的步数 / 指定的距离）。 */
import assert from "node:assert/strict";
import {
  DEFAULT_BLEND_DISTANCE,
  DEFAULT_BLEND_STEPS,
  MAX_BLEND_STEPS,
  blendColorDistance,
  blendInfoOf,
  blendMeanDistance,
  clampBlendDistance,
  makeBlend,
  rebuildBlend,
  refreshBlends,
  releaseBlend,
  resolveBlendSteps,
  stepsForDistance,
  stepsForSmooth,
} from "../src/core/blend";
import { addNode, circlePath, createDoc, rectPath } from "../src/core/docOps";
import { translateNode } from "../src/core/vectorOps";
import { solid, type PathNode, type VexaDoc } from "../src/core/types";
import { parseVex, serializeVex } from "../src/core/vex";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

/** 两个相距 dx 的方块，颜色可指定。 */
const pair = (dx = 500, ca = "#2040d0", cb = "#d02020") => {
  const doc = createDoc("间距", 1200, 800);
  const a = rectPath("a", "左方", 100, 200, 100, 100);
  a.fill = solid(ca);
  addNode(doc, a);
  const b = rectPath("b", "右方", 100 + dx, 200, 100, 100);
  b.fill = solid(cb);
  addNode(doc, b);
  return { doc, a, b };
};

/* 1. 走回「指定步数」默认值：不传间距时仍是 12 步 */
{
  const { doc } = pair();
  const made = makeBlend(doc, ["a", "b"]);
  ok("不传间距时按默认 12 步", made.steps === DEFAULT_BLEND_STEPS, `steps=${made.steps}`);
  ok("默认间距是 steps", made.spacing === "steps", String(made.spacing));
  const g = doc.nodes[made.group!];
  ok("默认组不写 blendSpacing（与旧工程兼容）", !!g && g.kind === "group" && g.blendSpacing === undefined);
}

/* 2. 指定距离：平均位移 / 间距 - 1 */
{
  const { doc, a, b } = pair(500);
  const mean = blendMeanDistance(doc.nodes["a"] as PathNode, doc.nodes["b"] as PathNode);
  ok("同位置锚点的平均位移等于平移量 500", Math.abs(mean - 500) < 1e-6, mean.toFixed(3));
  const made = makeBlend(doc, ["a", "b"], { spacing: "distance", distance: 40 });
  ok("距离 40 → 500/40-1 ≈ 12 个过渡", Math.abs(made.steps - 12) <= 1, `steps=${made.steps}`);
  const g = doc.nodes[made.group!];
  ok("组上记下 blendSpacing=distance 与 blendDistance=40",
    !!g && g.kind === "group" && g.blendSpacing === "distance" && g.blendDistance === 40);
  ok("锚点没被改写", (doc.nodes["a"] as PathNode).subpaths[0].anchors[0].x === (a.fill && 100));
  ok("过渡数量与 children 中间的个数一致", !!g && g.kind === "group" && g.children.length === made.steps + 2);
}

/* 3. 距离越大步数越少，极端值被夹住 */
{
  const { doc } = pair(500);
  const far = makeBlend(doc, ["a", "b"], { spacing: "distance", distance: 200 });
  ok("距离 200 → 步数约 1–2", far.steps >= 1 && far.steps <= 2, `steps=${far.steps}`);
  const d2 = pair(500);
  const tiny = makeBlend(d2.doc, ["a", "b"], { spacing: "distance", distance: 1 });
  ok("距离 1 → 吃到上限 200 步", tiny.steps === MAX_BLEND_STEPS, `steps=${tiny.steps}`);
  ok("距离传 0 回落到默认 40", clampBlendDistance(0) === DEFAULT_BLEND_DISTANCE);
  ok("距离传 -5 回落到默认 40", clampBlendDistance(-5) === DEFAULT_BLEND_DISTANCE);
  ok("距离传 NaN 回落到默认 40", clampBlendDistance(Number.NaN) === DEFAULT_BLEND_DISTANCE);
}

/* 4. 平滑颜色：按颜色差自动算步数 */
{
  const { doc } = pair(500, "#2040d0", "#d02020");
  const a = doc.nodes["a"] as PathNode;
  const b = doc.nodes["b"] as PathNode;
  const delta = blendColorDistance(a, b);
  ok("蓝→红的颜色差为 176（R 通道）", delta === 176, String(delta));
  const smooth = makeBlend(doc, ["a", "b"], { spacing: "smooth" });
  ok("平滑颜色按 6 级一步折算（176/6≈29）", Math.abs(smooth.steps - 29) <= 1, `steps=${smooth.steps}`);
  ok("平滑颜色至少 2 步", stepsForSmooth(a, b) >= 2);
  const near = pair(500, "#2040d0", "#2042d4");
  const s2 = stepsForSmooth(near.doc.nodes["a"] as PathNode, near.doc.nodes["b"] as PathNode);
  ok("颜色几乎一样时步数很小", s2 <= 3, String(s2));
}

/* 5. 同颜色但离得远：平滑颜色仍按颜色算，不会爆步数 */
{
  const { doc } = pair(900, "#2040d0", "#2040d0");
  const s = makeBlend(doc, ["a", "b"], { spacing: "smooth" });
  ok("同色时平滑颜色只给最少步数 2", s.steps === 2, `steps=${s.steps}`);
}

/* 6. 改不动步数模式的既有混合：重建只按新步数 */
{
  const { doc } = pair(500);
  const made = makeBlend(doc, ["a", "b"], { spacing: "steps", steps: 6 });
  const re = rebuildBlend(doc, made.group!, { spacing: "steps", steps: 4 });
  ok("重建后步数 4", re.steps === 4, String(re.steps));
  const g = doc.nodes[made.group!];
  ok("重建后组内 2+4", !!g && g.kind === "group" && g.children.length === 6);
}

/* 7. 从步数切到距离：过渡数量按两端距离重算 */
{
  const { doc } = pair(500);
  const made = makeBlend(doc, ["a", "b"], { spacing: "steps", steps: 6 });
  const re = rebuildBlend(doc, made.group!, { spacing: "distance", distance: 100 });
  ok("500px / 100 间距 → 4 个过渡", re.steps === 4, String(re.steps));
  const g = doc.nodes[made.group!];
  ok("切换后组记下 blendSpacing=distance / 100",
    !!g && g.kind === "group" && g.blendSpacing === "distance" && g.blendDistance === 100);
  ok("blendSteps 跟着变成 4", !!g && g.kind === "group" && g.blendSteps === 4);
}

/* 8. 活对象 + 距离：原对象拉远，过渡数量自己变多 */
{
  const { doc } = pair(500);
  const made = makeBlend(doc, ["a", "b"], { spacing: "distance", distance: 100 });
  const before = made.steps;
  translateNode(doc, doc.nodes["b"] as PathNode, 500, 0);
  refreshBlends(doc);
  const g = doc.nodes[made.group!];
  const after = g && g.kind === "group" ? g.blendSteps : -1;
  ok("目标拉远一倍后过渡数量翻倍", after === before * 2 || after === before * 2 + 1, `${before} → ${after}`);
  ok("children 长度同步（2 + 新步数）", !!g && g.kind === "group" && g.children.length === (after ?? 0) + 2);
  ok("过渡对象全部可取", !!g && g.kind === "group" && g.children.slice(1, -1).every((id) => !!doc.nodes[id]));
}

/* 9. 活对象 + 平滑颜色：改原对象颜色，过渡数量跟着变 */
{
  const { doc } = pair(500, "#2040d0", "#d02020");
  const made = makeBlend(doc, ["a", "b"], { spacing: "smooth" });
  const before = made.steps;
  (doc.nodes["b"] as PathNode).fill = solid("#2042d4");
  refreshBlends(doc);
  const g = doc.nodes[made.group!];
  const after = g && g.kind === "group" ? g.blendSteps : -1;
  ok("两端颜色变接近后过渡数量减少", after < before, `${before} → ${after}`);
}

/* 10. 活对象 + 步数：数量恒等（第九十六批的行为不能被改坏） */
{
  const { doc } = pair(500);
  const made = makeBlend(doc, ["a", "b"], { spacing: "steps", steps: 7 });
  translateNode(doc, doc.nodes["b"] as PathNode, 300, 120);
  refreshBlends(doc);
  const g = doc.nodes[made.group!];
  ok("步数模式下拖动不改步数", !!g && g.kind === "group" && g.blendSteps === 7);
}

/* 11. 结构不同（方块→圆）也能按距离算 */
{
  const doc = createDoc("间距", 1200, 800);
  const a = rectPath("a", "方", 100, 200, 100, 100);
  a.fill = solid("#2040d0");
  addNode(doc, a);
  const b = circlePath("b", "圆", 700, 250, 50);
  b.fill = solid("#d02020");
  addNode(doc, b);
  const s = stepsForDistance(doc.nodes["a"] as PathNode, doc.nodes["b"] as PathNode, 50);
  ok("结构不同时距离也算得出有限步数", Number.isFinite(s) && s >= 1 && s <= MAX_BLEND_STEPS, String(s));
}

/* 12. 面板读到的间距信息 */
{
  const { doc } = pair(500);
  const made = makeBlend(doc, ["a", "b"], { spacing: "distance", distance: 50 });
  const info = blendInfoOf(doc.nodes[made.group!]);
  ok("blendInfoOf 给出 spacing / distance", !!info && info.spacing === "distance" && info.distance === 50);
  ok("blendInfoOf 给出过渡数", !!info && info.steps === made.steps);
}

/* 13. .vex 往返保留间距字段 */
{
  const { doc } = pair(500);
  const made = makeBlend(doc, ["a", "b"], { spacing: "smooth" });
  const raw = serializeVex(doc);
  const back = parseVex(raw);
  const g = back.nodes[made.group!];
  ok(".vex 往返后 blendSpacing 仍是 smooth", !!g && g.kind === "group" && g.blendSpacing === "smooth");
  ok(".vex 往返后 blendSteps 不变", !!g && g.kind === "group" && g.blendSteps === made.steps);
}

/* 14. 释放后间距字段一起清掉 */
{
  const { doc } = pair(500);
  const made = makeBlend(doc, ["a", "b"], { spacing: "distance", distance: 60 });
  const r = releaseBlend(doc, [made.group!]);
  ok("释放后恢复两个原对象", r.freed.length === 2, String(r.freed.length));
  ok("释放后不再有混合组", Object.values(doc.nodes).every((n) => n.kind !== "group" || !n.blendSteps));
}

/* 15. resolveBlendSteps 三种方式各就各位 */
{
  const { doc } = pair(400);
  const a = doc.nodes["a"] as PathNode;
  const b = doc.nodes["b"] as PathNode;
  ok("steps 方式直接用传入步数", resolveBlendSteps(a, b, { steps: 9 }).steps === 9);
  ok("distance 方式忽略传入步数", resolveBlendSteps(a, b, { steps: 9, spacing: "distance", distance: 80 }).steps === 4);
  ok("smooth 方式忽略传入步数", resolveBlendSteps(a, b, { steps: 9, spacing: "smooth" }).steps === 29);
}

console.log(`\n${pass} 项全部通过`);

