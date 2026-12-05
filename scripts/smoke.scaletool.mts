/** 第一百零二批冒烟：缩放工具（参考点 / 等比 / 副本）与「对象 > 变换 > 缩放…」核心。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import { selectionBox, scaleNodes } from "../src/core/vectorOps";
import {
  SCALE_DEFAULTS,
  describeScale,
  normalizeScale,
  scaleIsIdentity,
  scaleOrigin,
  scaleSelection,
} from "../src/core/scaleSelection";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;
const boxOf = (doc: VexaDoc, id: string) => nodeBox(doc.nodes[id]);

function doc(): VexaDoc {
  const d = createDoc("t", 800, 600);
  const a = rectPath("a", "矩形 A", 0, 0, 100, 100);
  d.nodes[a.id] = a;
  d.root.push(a.id);
  return d;
}
function two(): VexaDoc {
  const d = doc();
  const b = rectPath("b", "矩形 B", 300, 0, 100, 100);
  d.nodes[b.id] = b;
  d.root.push(b.id);
  return d;
}

// —— 参数归一
ok("默认参数是恒等", scaleIsIdentity(normalizeScale(SCALE_DEFAULTS)));
ok("空参数回落 100%", normalizeScale(null).percentX === 100);
ok("缩放 0 夹到正负 1%", Math.abs(normalizeScale({ percentX: 0 }).percentX) === 1);
ok("NaN 回落 100", normalizeScale({ percentX: Number.NaN }).percentX === 100);
ok("超过 1000 夹住", normalizeScale({ percentX: 5000 }).percentX === 1000);
ok("等比时高度跟随宽度", normalizeScale({ percentX: 150, percentY: 20, uniform: true }).percentY === 150);
ok("非等比保留高度", normalizeScale({ percentX: 150, percentY: 20, uniform: false }).percentY === 20);
ok("副本夹到 50 且取整", normalizeScale({ copies: 61.6 }).copies === 50);
ok("未知参考点回落中心", normalizeScale({ ref: "zzz" as never }).ref === "center");

// —— 参考点坐标
{
  const b = { x: 10, y: 20, w: 100, h: 60 };
  ok("左上参考点", JSON.stringify(scaleOrigin(b, "nw")) === JSON.stringify({ x: 10, y: 20 }));
  ok("中心参考点", JSON.stringify(scaleOrigin(b, "center")) === JSON.stringify({ x: 60, y: 50 }));
  ok("右下参考点", JSON.stringify(scaleOrigin(b, "se")) === JSON.stringify({ x: 110, y: 80 }));
  ok("上中参考点", JSON.stringify(scaleOrigin(b, "n")) === JSON.stringify({ x: 60, y: 20 }));
}

// —— 绕中心 200%
{
  const d = doc();
  const before = boxOf(d, "a");
  const r = scaleSelection(d, ["a"], { percentX: 200, ref: "center" });
  const after = boxOf(d, "a");
  ok("缩放对象数", r.scaled === 1 && r.copies === 0);
  ok("中心不动", near(after.x + after.w / 2, before.x + before.w / 2) && near(after.y + after.h / 2, before.y + before.h / 2));
  ok("尺寸翻倍", near(after.w, 200) && near(after.h, 200), `${after.w}×${after.h}`);
}

// —— 绕左上 50%：左上角不动，跑到右下
{
  const d = doc();
  scaleSelection(d, ["a"], { percentX: 50, ref: "nw" });
  const after = boxOf(d, "a");
  ok("左上参考点不动", near(after.x, 0) && near(after.y, 0));
  ok("半尺寸", near(after.w, 50) && near(after.h, 50));
}

// —— 非等比：宽 200%、高 50%
{
  const d = doc();
  scaleSelection(d, ["a"], { percentX: 200, percentY: 50, uniform: false, ref: "nw" });
  const after = boxOf(d, "a");
  ok("非等比宽高各自生效", near(after.w, 200) && near(after.h, 50), `${after.w}×${after.h}`);
}

// —— 多选时整体绕共同包围盒中心
{
  const d = two();
  const both = selectionBox(d, ["a", "b"])!;
  scaleSelection(d, ["a", "b"], { percentX: 50 });
  const after = selectionBox(d, ["a", "b"])!;
  ok("整组中心不动", near(after.x + after.w / 2, both.x + both.w / 2));
  ok("两个对象都收小", near(boxOf(d, "a").w, 50) && near(boxOf(d, "b").w, 50));
  ok("间距同比收缩", near(boxOf(d, "b").x - (boxOf(d, "a").x + 50), 100), `${boxOf(d, "b").x}`);
}

// —— 副本：从上一份再缩一次，按同一参考点层层内收
{
  const d = doc();
  const r = scaleSelection(d, ["a"], { percentX: 50, ref: "nw", copies: 2 });
  ok("副本数", r.copies === 2 && r.lastIds.length === 3, `${r.copies}/${r.lastIds.length}`);
  const sizes = r.lastIds.map((id) => Math.round(boxOf(d, id).w));
  ok("副本尺寸 50 / 25 / 12.5", sizes[0] === 50 && sizes[1] === 25 && sizes[2] === 13, sizes.join(","));
  ok("副本都贴左上参考点", r.lastIds.every((id) => near(boxOf(d, id).x, 0)));
}

// —— 锁定对象跳过
{
  const d = doc();
  d.nodes.a.locked = true;
  const r = scaleSelection(d, ["a"], { percentX: 200 });
  ok("锁定不缩放", r.scaled === 0 && near(boxOf(d, "a").w, 100));
}

// —— 描边缩放开关
{
  const d = doc();
  (d.nodes.a as any).stroke.kind = "solid";
  (d.nodes.a as any).stroke.width = 4;
  scaleSelection(d, ["a"], { percentX: 200, strokeScale: true });
  ok("缩放描边 4→8", near((d.nodes.a as any).stroke.width, 8), String((d.nodes.a as any).stroke.width));
  const d2 = doc();
  (d2.nodes.a as any).stroke.kind = "solid";
  (d2.nodes.a as any).stroke.width = 4;
  scaleSelection(d2, ["a"], { percentX: 200, strokeScale: false });
  ok("不缩放描边保持 4", near((d2.nodes.a as any).stroke.width, 4));
}

// —— 负百分比翻面
{
  const d = doc();
  scaleSelection(d, ["a"], { percentX: -100, uniform: false, percentY: 100, ref: "nw" });
  const after = boxOf(d, "a");
  ok("负缩放翻到参考点另一侧", near(after.x + after.w, 0) && near(after.w, 100), `${after.x},${after.w}`);
}

// —— 与画布缩放手柄同一套 scaleNodes：锚点参考点缩放后参考点保持
{
  const d = doc();
  scaleNodes(d, ["a"], boxOf(d, "a"), 1.5, 1.5, { x: 0, y: 0 });
  const after = boxOf(d, "a");
  ok("scaleNodes 绕原点 150%", near(after.w, 150) && near(after.x, 0));
}

// —— 摘要
{
  ok("摘要等比", describeScale({ percentX: 150 }).includes("等比 150%"));
  ok("摘要参考点", describeScale({ percentX: 150, ref: "nw" }).includes("左上"));
  ok("摘要非等比", describeScale({ percentX: 150, percentY: 50, uniform: false }).includes("150% × 50%"));
  ok("摘要副本与描边", describeScale({ percentX: 120, copies: 2, strokeScale: false }).includes("2 个副本"));
  ok("摘要无副本时不提副本", !describeScale({ percentX: 120 }).includes("副本"));
}

// —— 同一参数连做两次 = 一次平方
{
  const d = doc();
  scaleSelection(d, ["a"], { percentX: 50 });
  scaleSelection(d, ["a"], { percentX: 50 });
  ok("两次 50% = 25%", near(boxOf(d, "a").w, 25), String(boxOf(d, "a").w));
}

console.log(`\n缩放工具 ${pass} 项通过`);
