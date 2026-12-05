/** 第一百零一批冒烟：分别变换（各自中心）+ 再次变换的几何与边界。 */
import assert from "node:assert/strict";
import { createDoc, rectPath, circlePath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import { selectionBox } from "../src/core/vectorOps";
import {
  TRANSFORM_EACH_DEFAULTS,
  describeTransformEach,
  normalizeTransformEach,
  transformEach,
  transformEachIsIdentity,
} from "../src/core/transformEach";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

function twoRects(): VexaDoc {
  const doc = createDoc("t", 800, 600);
  const a = rectPath("a", "矩形 A", 0, 0, 100, 100);
  const b = rectPath("b", "矩形 B", 300, 0, 100, 100);
  doc.nodes[a.id] = a;
  doc.nodes[b.id] = b;
  doc.root.push(a.id, b.id);
  return doc;
}

// 参数归一
ok("默认参数是恒等", transformEachIsIdentity(normalizeTransformEach(TRANSFORM_EACH_DEFAULTS)));
ok("空参数回落默认", normalizeTransformEach(null).scaleX === 100);
ok("缩放 0 夹到 1%", normalizeTransformEach({ scaleX: 0 }).scaleX === 1);
ok("NaN 缩放回落 100", normalizeTransformEach({ scaleX: Number.NaN }).scaleX === 100);
ok("旋转夹到 1080", normalizeTransformEach({ rotate: 5000 }).rotate === 1080);
ok("副本夹到 50 且取整", normalizeTransformEach({ copies: 61.6 }).copies === 50);
ok("负副本归零", normalizeTransformEach({ copies: -3 }).copies === 0);

// 200% 绕自身中心
{
  const doc = twoRects();
  const before = nodeBox(doc.nodes.a);
  transformEach(doc, ["a"], { scaleX: 200, scaleY: 200 });
  const after = nodeBox(doc.nodes.a);
  ok("200% 后宽高翻倍", near(after.w, 200) && near(after.h, 200), `${after.w}×${after.h}`);
  ok("中心不动", near(after.x + after.w / 2, before.x + before.w / 2) && near(after.y + after.h / 2, before.y + before.h / 2));
  ok("另一个对象没被带着缩放", near(nodeBox(doc.nodes.b).w, 100));
}

// 各自中心，不是整体包围盒中心
{
  const doc = twoRects();
  transformEach(doc, ["a", "b"], { scaleX: 200, scaleY: 200 });
  const a = nodeBox(doc.nodes.a);
  const b = nodeBox(doc.nodes.b);
  ok("A 在自己的位置长大", near(a.x + a.w / 2, 50), `x=${a.x}`);
  ok("B 也在自己的位置长大", near(b.x + b.w / 2, 350), `x=${b.x}`);
  ok("两对象间距按各自中心扩开", near(b.x - (a.x + a.w), 100), `gap=${b.x - (a.x + a.w)}`);
}

// 位移
{
  const doc = twoRects();
  transformEach(doc, ["a", "b"], { moveX: 40, moveY: -25 });
  const a = nodeBox(doc.nodes.a);
  const b = nodeBox(doc.nodes.b);
  ok("位移对每个对象都生效", near(a.x, 40) && near(a.y, -25) && near(b.x, 340));
}

// 旋转 90° 绕自身中心
{
  const doc = createDoc("t", 800, 600);
  const r = rectPath("r", "长条", 0, 0, 200, 100);
  doc.nodes[r.id] = r;
  doc.root.push(r.id);
  transformEach(doc, ["r"], { rotate: 90 });
  const box = nodeBox(doc.nodes.r);
  ok("旋转 90° 后宽高互换", near(box.w, 100) && near(box.h, 200), `${box.w}×${box.h}`);
  ok("旋转中心不动", near(box.x + box.w / 2, 100) && near(box.y + box.h / 2, 50));
}

// 副本：从上一份再叠一次
{
  const doc = twoRects();
  const res = transformEach(doc, ["a"], { moveX: 20, copies: 2 });
  ok("副本数量正确", res.copies === 2 && doc.root.length === 4, `root=${doc.root.length}`);
  ok("副本插在原对象之后", doc.root[0] === "a");
  const boxes = res.lastIds.map((id) => nodeBox(doc.nodes[id]));
  ok("副本按步长等距排开", near(boxes[0].x, 20) && near(boxes[1].x, 40) && near(boxes[2].x, 60), boxes.map((b) => b.x).join(","));
  ok("原对象只动了一格", near(nodeBox(doc.nodes.a).x, 20));
}

// 锁定对象跳过
{
  const doc = twoRects();
  doc.nodes.a.locked = true;
  const res = transformEach(doc, ["a", "b"], { moveX: 10 });
  ok("锁定对象被跳过", res.changed === 1 && near(nodeBox(doc.nodes.a).x, 0) && near(nodeBox(doc.nodes.b).x, 310));
}

// 组按组中心缩放，子对象相对位置等比
{
  const doc = createDoc("t", 800, 600);
  const g = { kind: "group" as const, id: "g", name: "组", locked: false, children: ["c1", "c2"] };
  const c1 = circlePath("c1", "圆 1", 100, 100, 50);
  const c2 = circlePath("c2", "圆 2", 300, 100, 50);
  doc.nodes.c1 = c1;
  doc.nodes.c2 = c2;
  doc.nodes.g = g;
  doc.root.push("g");
  transformEach(doc, ["g"], { scaleX: 200, scaleY: 200 });
  const box = selectionBox(doc, ["g"])!;
  ok("组整体翻倍", near(box.w, 600) && near(box.h, 200), `${box.w}×${box.h}`);
  ok("组中心不变", near(box.x + box.w / 2, 200));
}

// 说明文字
ok("说明含缩放与副本", describeTransformEach({ scaleX: 150, scaleY: 150, copies: 2 }) === "缩放 150% / 2 个副本");
ok("恒等说明写无变化", describeTransformEach({}) === "无变化");
ok("旋转说明带角度", describeTransformEach({ rotate: -30 }) === "旋转 -30°");

// 两次同样参数 = 再次变换的语义
{
  const doc = twoRects();
  transformEach(doc, ["a"], { moveX: 30 });
  const once = nodeBox(doc.nodes.a);
  transformEach(doc, ["a"], { moveX: 30 });
  const twice = nodeBox(doc.nodes.a);
  ok("再次变换继续累加", near(once.x, 30) && near(twice.x, 60), `${once.x} → ${twice.x}`);
}

console.log(`\n${pass} 项全部通过`);
