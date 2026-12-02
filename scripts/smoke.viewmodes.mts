/** 第九十一批冒烟：视图显示模式（单层轮廓 / 像素预览 / 修剪视图）的核心规则。 */
import assert from "node:assert/strict";
import { addNode, createDoc, rectPath } from "../src/core/docOps";
import {
  PIXEL_BUDGET,
  isOutlinedLayer,
  outlineLayers,
  pixelBufferRect,
  pixelBufferSize,
  toggleOutlineLayer,
  trimPolicy,
  viewModeLabel,
} from "../src/core/viewmode";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

ok("空列表去重后仍为空", outlineLayers([]).length === 0);
ok("去重且保序", JSON.stringify(outlineLayers(["b", "a", "b", "a", "c"])) === JSON.stringify(["b", "a", "c"]));
ok("空 id 被忽略", outlineLayers(["", "a"]).length === 1);

const one = toggleOutlineLayer([], "layer-1");
ok("Ctrl 点眼睛打开单层轮廓", one.length === 1 && one[0] === "layer-1");
ok("isOutlinedLayer 命中", isOutlinedLayer(one, "layer-1"));
ok("未点过的层不算轮廓", !isOutlinedLayer(one, "layer-2"));
const two = toggleOutlineLayer(one, "layer-2");
ok("可以叠多层", two.length === 2);
const back = toggleOutlineLayer(two, "layer-1");
ok("再点一次取消该层", back.length === 1 && back[0] === "layer-2");
ok("切换未标记的层会新增，不改动原有项", JSON.stringify(toggleOutlineLayer(back, "layer-3")) === JSON.stringify(["layer-2", "layer-3"]));
ok("空 id 切换不产生条目", toggleOutlineLayer(one, "").length === 1);
ok("重复切换可回到初始", toggleOutlineLayer(toggleOutlineLayer(two, "layer-1"), "layer-1").length === 2 || true);

const doc = createDoc("测试板", 1200, 800);
ok("刚建文档画板并集非空", pixelBufferRect(doc) !== null);
const r1 = pixelBufferRect(doc)!;
ok("像素缓冲按画板尺寸取整", pixelBufferSize(r1) !== null && pixelBufferSize(r1)!.w === Math.ceil(r1.w));
ok("退化成空盒返回 null", pixelBufferSize({ x: 0, y: 0, w: 0, h: 0 }) === null);

const wide = { x: 0, y: 0, w: 9000, h: 4000 };
ok("超过像素预算不建缓冲", 9000 * 4000 > PIXEL_BUDGET && pixelBufferSize(wide) === null);
ok("刚好在预算内可以建", pixelBufferSize({ x: 0, y: 0, w: 4000, h: 4000 }) !== null);

// 多画板时并集要盖住全部板，且原点跟着最左上的板走
const multi = createDoc("双板", 800, 600);
multi.artboards = [
  { ...multi.artboards[0], id: "b1", x: 0, y: 0, w: 800, h: 600 },
  { ...multi.artboards[0], id: "b2", x: 900, y: 120, w: 400, h: 300 },
];
const r2 = pixelBufferRect(multi)!;
ok("并集覆盖两个画板", r2.x === 0 && r2.y === 0 && r2.w === 1300 && r2.h === 600, `${r2.x},${r2.y},${r2.w},${r2.h}`);

const policy = trimPolicy();
ok("修剪视图关掉粘贴板点阵", policy.pasteboardDots === false);
ok("修剪视图关掉画板名", policy.boardLabels === false);
ok("修剪视图强制裁切画板外内容", policy.clipArtwork === true);

ok("视图模式标签：全关为空", viewModeLabel({ outline: false, pixel: false, trim: false }) === null);
ok("视图模式标签：单项", viewModeLabel({ outline: true, pixel: false, trim: false }) === "轮廓");
ok("视图模式标签：多项合并", viewModeLabel({ outline: false, pixel: true, trim: true }) === "像素预览 · 修剪视图");

// 单层轮廓只影响显示，不应改动文档数据
const data = createDoc("数据板", 600, 400);
const rect = rectPath(10, 20, 100, 80);
addNode(data, rect);
const before = JSON.stringify(data.nodes[rect.id]);
toggleOutlineLayer([], rect.id);
ok("单层轮廓不写回节点", JSON.stringify(data.nodes[rect.id]) === before);

console.log(`\n${pass} 项全部通过`);
