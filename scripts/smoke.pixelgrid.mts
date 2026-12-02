/** 第九十二批冒烟：像素网格（视图 > 显示像素网格，Ctrl+Alt+'）的显示规则。 */
import assert from "node:assert/strict";
import {
  PIXEL_GRID_MIN_ZOOM,
  pixelGridOn,
  viewModeLabel,
} from "../src/core/viewmode";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

ok("阈值是 500%", PIXEL_GRID_MIN_ZOOM === 5);
ok("没开也不在像素预览时不画", !pixelGridOn(8, false, false));
ok("手动打开且放大够才画", pixelGridOn(8, true, false));
ok("刚好 500% 就画", pixelGridOn(5, true, false));
ok("499% 不画", !pixelGridOn(4.99, true, false));
ok("放大不够时手动打开也不画", !pixelGridOn(2, true, false));
ok("像素预览会自动带出网格", pixelGridOn(6, false, true));
ok("像素预览但缩得很小时也不画", !pixelGridOn(1, false, true));
ok("关掉后像素网格消失", !pixelGridOn(10, false, false));

ok("标签含像素网格", (viewModeLabel({ outline: false, pixel: false, trim: false, grid: true }) ?? "").includes("像素网格"));
ok(
  "标签可组合",
  viewModeLabel({ outline: false, pixel: true, trim: false, grid: true }) === "像素预览 · 像素网格",
);
ok("全关时标签为空", viewModeLabel({ outline: false, pixel: false, trim: false }) === null);
ok("不传 grid 时标签不变", viewModeLabel({ outline: true, pixel: false, trim: false }) === "轮廓");

console.log(`\n${pass} 项全部通过`);
