/** 第一百零八批冒烟：窗口 > 信息面板（光标坐标 / 选区尺寸 / 填充描边读数）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import {
  cursorOnBoard,
  fmtIn,
  fmtNum,
  paintInfo,
  selectionInfo,
  strokeInfo,
  toUnit,
} from "../src/core/infoPanel";
import { currentCursor, publishCursor, subscribeCursor } from "../src/core/infoBus";
import type { GroupNode, PathNode, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

const d: VexaDoc = createDoc("t", 800, 600);
const a: PathNode = rectPath("a", "红块", 20, 30, 100, 60);
const b: PathNode = rectPath("b", "蓝块", 200, 100, 40, 20);
a.fill = { kind: "solid", color: "#e5484d", opacity: 0.8 };
a.stroke = { ...a.stroke, kind: "solid", color: "#17171c", opacity: 1, width: 4 };
b.fill = { kind: "solid", color: "#2f6fed", opacity: 1 };
for (const n of [a, b]) {
  d.nodes[n.id] = n;
  d.root.push(n.id);
}

// —— 填充 / 描边读数
const pi = paintInfo(a.fill)!;
ok("实色填充取大写十六进制", pi.label === "#E5484D", pi.label);
ok("实色填充带出自身透明度", near(pi.alpha, 0.8));
ok("色块颜色保留原值", pi.swatch === "#e5484d");
ok("无填充读作「无」", paintInfo({ kind: "none", color: "#000", opacity: 1 })!.label === "无");
ok("渐变填充读作类型+色标数", paintInfo({ kind: "linear", color: "#000", opacity: 1, grad: { angle: 0, stops: [{ offset: 0, color: "#111" }, { offset: 1, color: "#eee" }] } })!.label === "线性渐变 2 色");
ok("空填充为 null", paintInfo(null) === null);
ok("描边带宽度", near(strokeInfo(a.stroke)!.width, 4));
ok("空描边为 null", strokeInfo(undefined) === null);

// —— 单选
const one = selectionInfo(d, ["a"], d.artboards[0]);
ok("单选数量 1", one.count === 1);
ok("单选包围盒取对象尺寸", !!one.box && near(one.box.x, 20) && near(one.box.y, 30) && near(one.box.w, 100) && near(one.box.h, 60));
ok("相对画板偏移等于文档坐标", !!one.rel && near(one.rel.x, 20) && near(one.rel.y, 30));
ok("单选取到名称", one.name === "红块", String(one.name));
ok("单选填充不混", one.fillMixed === false && one.fill!.label === "#E5484D");
ok("单选描边不混", one.strokeMixed === false && one.stroke!.label === "#17171C");
ok("单选透明度读数", one.opacity !== null && near(one.opacity, 1));

// —— 画板偏移
const board = { ...d.artboards[0], x: 50, y: 40 };
const shifted = selectionInfo(d, ["a"], board);
ok("画板有偏移时读数减去画板原点", !!shifted.rel && near(shifted.rel.x, -30) && near(shifted.rel.y, -10));
ok("文档坐标不随画板偏移", !!shifted.box && near(shifted.box.x, 20));

// —— 多选
const two = selectionInfo(d, ["a", "b"], d.artboards[0]);
ok("多选取并集", !!two.box && near(two.box.x, 20) && near(two.box.y, 30) && near(two.box.w, 220) && near(two.box.h, 90));
ok("填充不同标 mixed", two.fillMixed === true);
ok("描边不同标 mixed", two.strokeMixed === true);
ok("多选不显示名称", two.name === null);
const same = selectionInfo(d, ["a", "a"], d.artboards[0]);
ok("重复 id 只算一个对象", same.count === 1);
ok("未知 id 不计入", selectionInfo(d, ["zzz"], d.artboards[0]).count === 0);
ok("空选择没有盒", selectionInfo(d, [], d.artboards[0]).box === null);
const noBoard = selectionInfo(d, ["b"]);
ok("没有画板时退回文档坐标", !!noBoard.rel && near(noBoard.rel.x, 200));

// —— 组
const g: GroupNode = {
  kind: "group",
  id: "g",
  name: "组",
  children: ["a", "b"],
  opacity: 1,
  visible: true,
  locked: false,
};
d.nodes.g = g;
d.root.push("g");
const grp = selectionInfo(d, ["g"], d.artboards[0]);
ok("组包围盒覆盖子对象", !!grp.box && near(grp.box.w, 220) && near(grp.box.h, 90));
ok("组不计为多选", grp.count === 1);

// —— 单位换算
ok("px 100 原样", fmtIn(100, "px") === "100");
ok("毫米换算", fmtIn(96, "mm") === "25.4", fmtIn(96, "mm"));
ok("1 英寸 = 96px", fmtIn(96, "in") === "1", fmtIn(96, "in"));
ok("toUnit 与 rulerPx 互逆", near(toUnit(96, "in"), 1));
ok("读数保留两位", fmtNum(12.345) === "12.35" && fmtNum(12) === "12");

// —— 光标
ok("光标相对画板", (() => { const c = cursorOnBoard({ x: 120, y: 80 }, d.artboards[0])!; return near(c.x, 120) && near(c.y, 80); })());
ok("光标落在画板外为负值", (() => { const c = cursorOnBoard({ x: 10, y: 10 }, board)!; return near(c.x, -40) && near(c.y, -30); })());
ok("空光标为 null", cursorOnBoard(null, d.artboards[0]) === null);

// —— 光标总线
let got = 0;
let last: { x: number; y: number } | null = null;
const off = subscribeCursor((p) => {
  got++;
  last = p;
});
publishCursor({ x: 7, y: 9 });
ok("订阅者收到光标", got === 1 && !!last && near(last!.x, 7));
ok("总线保存最新值", !!currentCursor() && near(currentCursor()!.x, 7));
off();
publishCursor(null);
ok("退订后不再收到", got === 1);
ok("null 光标也会广播给已退订之外的订阅者", currentCursor() === null);

console.log(`\nTOTAL=${pass + 0} FAILED=0`);
