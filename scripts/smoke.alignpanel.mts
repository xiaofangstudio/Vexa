/** 第一百零五批冒烟：窗口 > 对齐面板（对齐到画板 / 关键对象 / 按间距分布）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import {
  ALIGN_LABELS,
  alignSelectionTo,
  alignTarget,
  artboardBox,
  boxOf,
  describeAlignTarget,
  spreadBySpacing,
  spreadItems,
} from "../src/core/alignPanel";
import type { PathNode, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

function doc3(): VexaDoc {
  const d = createDoc("t", 800, 600);
  const a: PathNode = rectPath("a", "A", 20, 30, 100, 60);
  const b: PathNode = rectPath("b", "B", 200, 100, 40, 20);
  const c: PathNode = rectPath("c", "C", 420, 260, 80, 120);
  for (const n of [a, b, c]) {
    d.nodes[n.id] = n;
    d.root.push(n.id);
  }
  return d;
}

const d = doc3();
const ids = ["a", "b", "c"];

// —— 盒与目标
ok("boxOf 取对象盒", near(boxOf(d, "b")!.x, 200));
ok("boxOf 未知对象为 null", boxOf(d, "zzz") === null);
const ab = artboardBox(d, d.artboards[0].id)!;
ok("artboardBox 等于画板 0 尺寸", ab.x === 0 && ab.y === 0 && ab.w === 800 && ab.h === 600);
ok("目标=选区 取并集", (() => { const t = alignTarget(d, ids, "selection", d.artboards[0].id, null)!; return near(t.x, 20) && near(t.y, 30) && near(t.w, 480); })());
ok("目标=画板 忽略选区", alignTarget(d, ids, "artboard", d.artboards[0].id, null)!.w === 800);
ok("目标=关键对象 取关键盒", (() => { const t = alignTarget(d, ids, "key", d.artboards[0].id, "c")!; return near(t.x, 420) && near(t.w, 80); })());
ok("关键对象缺失时退回选区", alignTarget(d, ids, "key", d.artboards[0].id, "nope")!.w > 400);
ok("关键对象已删同样退回选区", (() => { const t = alignTarget(d, ids, "key", d.artboards[0].id, "ghost")!; return near(t.x, 20); })());

// —— 对齐到画板
const d1 = doc3();
ok("对齐到画板左边移动 3 个", alignSelectionTo(d1, ids, "left", artboardBox(d1, d1.artboards[0].id)!) === 3);
ok("左对齐后 x 全为 0", ids.every((id) => near(boxOf(d1, id)!.x, 0)));
ok("左对齐不动 y", near(boxOf(d1, "c")!.y, 260));

const d2 = doc3();
alignSelectionTo(d2, ids, "bottom", artboardBox(d2, d2.artboards[0].id)!);
ok("底对齐后底边全为 600", ids.every((id) => { const b = boxOf(d2, id)!; return near(b.y + b.h, 600); }));
ok("底对齐不动 x", near(boxOf(d2, "a")!.x, 20));

const d3 = doc3();
alignSelectionTo(d3, ids, "hcenter", artboardBox(d3, d3.artboards[0].id)!);
ok("水平居中后中心 x 全为 400", ids.every((id) => { const b = boxOf(d3, id)!; return near(b.x + b.w / 2, 400); }));

// —— 关键对象自己不动
const d4 = doc3();
alignSelectionTo(d4, ids, "left", boxOf(d4, "c")!, "c");
ok("关键对象位置不变", near(boxOf(d4, "c")!.x, 420));
ok("其余对象左边缘贴到关键对象", near(boxOf(d4, "a")!.x, 420) && near(boxOf(d4, "b")!.x, 420));

const d5 = doc3();
ok("关键对象已对齐时返回 0", alignSelectionTo(d5, ["c"], "left", boxOf(d5, "c")!, "c") === 0);

// —— 按间距分布
const d6 = doc3();
const sp = spreadBySpacing(d6, ids, "h", 16);
ok("按间距分布返回移动数", sp.moved === 2 && sp.total === 3);
ok("首对象不动", near(boxOf(d6, "a")!.x, 20));
ok("第二个贴 16px", near(boxOf(d6, "b")!.x, 20 + 100 + 16));
ok("第三个贴 16px", near(boxOf(d6, "c")!.x, 20 + 100 + 16 + 40 + 16));
ok("纵向不动", near(boxOf(d6, "b")!.y, 100) && near(boxOf(d6, "c")!.y, 260));

const d7 = doc3();
spreadBySpacing(d7, ids, "v", 0);
ok("零间距纵向紧贴", near(boxOf(d7, "b")!.y, 30 + 60) && near(boxOf(d7, "c")!.y, 30 + 60 + 20));

const d8 = doc3();
spreadBySpacing(d8, ["a", "b", "c"].reverse(), "h", 16);
ok("乱序选择按实际位置排序", (() => {
  const bs = spreadItems(d8, ids, "h").map((it) => it.box);
  return near(bs[0].x, 20) && near(bs[1].x, bs[0].x + bs[0].w + 16) && near(bs[2].x, bs[1].x + bs[1].w + 16);
})());

const d9 = doc3();
ok("单对象不分布", spreadBySpacing(d9, ["a"], "h", 16).moved === 0);
const d10 = doc3();
spreadBySpacing(d10, ids, "h", -400);
ok("负间距可重叠", boxOf(d10, "c")!.x < boxOf(d10, "b")!.x);

// —— 排序与文案
const items = spreadItems(d, ids, "h");
ok("spreadItems 按 x 升序", items[0].node.id === "a" && items[2].node.id === "c");
ok("spreadItems 跳过未知 id", spreadItems(d, ["a", "zz"], "h").length === 1);
ok("竖排排序按 y", spreadItems(d, ids, "v")[0].node.id === "a");
ok("六种对齐文案齐全", Object.keys(ALIGN_LABELS).length === 6 && ALIGN_LABELS.bottom === "底对齐");
ok("文案：选区带数量", describeAlignTarget("selection", 3, null).includes("3"));
ok("文案：画板", describeAlignTarget("artboard", 3, null) === "对齐到画板");
ok("文案：关键对象带名字", describeAlignTarget("key", 3, "矩形 A").includes("矩形 A"));
ok("文案：关键对象未设", describeAlignTarget("key", 3, null).includes("未设置"));

console.log(`\n对齐面板：${pass} 项全部通过`);
