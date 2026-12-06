/** 第一百一十批冒烟：视图 > 新建视图 / 编辑视图（命名、去重、上限、匹配、序列化）。 */
import assert from "node:assert/strict";
import {
  MAX_VIEWS,
  addView,
  clampView,
  indexOfView,
  normalizeViewName,
  parseViews,
  removeView,
  renameView,
  serializeViews,
  uniqueViewName,
  viewMatches,
  viewZoomLabel,
  type SavedView,
} from "../src/core/views";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const V = (zoom = 1, panX = 0, panY = 0) => ({ zoom, panX, panY });
const mk = (id: string, name: string, zoom = 1, panX = 0, panY = 0, boardId = "a1"): SavedView => ({ id, name, zoom, panX, panY, boardId });

// 命名
ok("空名回退「视图 3」", normalizeViewName("   ", 3) === "视图 3");
ok("首尾空白与连续空格压平", normalizeViewName("  左  上角  ", 1) === "左 上角");
ok("控制字符剔除", normalizeViewName("a\u0007b", 1) === "ab");
ok("超长截到 40 字", normalizeViewName("字".repeat(80), 1).length === 40);
ok("同名自动 (2)", uniqueViewName("视图 1", [{ name: "视图 1" }]) === "视图 1 (2)");
ok("同名三连 (3)", uniqueViewName("视图 1", [{ name: "视图 1" }, { name: "视图 1 (2)" }]) === "视图 1 (3)");
ok("不重名原样返回", uniqueViewName("右 下", [{ name: "左上" }]) === "右 下");

// 夹取
const c1 = clampView({ zoom: 999, panX: NaN, panY: 12 });
ok("缩放夹到 64", c1.zoom === 64);
ok("NaN 平移归 0", c1.panX === 0 && c1.panY === 12);
ok("过小缩放夹到 0.02", clampView({ zoom: 0.0001 }).zoom === 0.02);

// 匹配
const v33 = mk("x", "视图 1", 0.328, 160.7, 56);
ok("同缩放平移算命中", viewMatches(v33, V(0.328, 160.7, 56), "a1"));
ok("平移差 1px 不命中", !viewMatches(v33, V(0.328, 161.7, 56), "a1"));
ok("画板不同不命中", !viewMatches(v33, V(0.328, 160.7, 56), "a2"));
ok("索引命中第 2 个", indexOfView([mk("a", "a", 1), v33], V(0.328, 160.7, 56), "a1") === 1);
ok("都不命中返回 -1", indexOfView([v33], V(2, 0, 0), "a1") === -1);

// 新增
const r1 = addView([], { name: "左上", view: V(2, -100, -80), boardId: "a1", id: "v1" });
ok("新增得到 1 条", r1.list.length === 1 && r1.item.name === "左上");
ok("新增记录缩放平移画板", r1.item.zoom === 2 && r1.item.panX === -100 && r1.item.boardId === "a1");
const r2 = addView(r1.list, { name: "左上", view: V(4, 0, 0), boardId: "a1", id: "v2" });
ok("重复名自动加序号", r2.item.name === "左上 (2)" && r2.list.length === 2);
const many = Array.from({ length: MAX_VIEWS }, (_, i) => mk(`o${i}`, `旧 ${i + 1}`));
const r3 = addView(many, { name: "新", view: V(1), boardId: "a1", id: "new" });
ok(`超过 ${MAX_VIEWS} 个丢最早的`, r3.list.length === MAX_VIEWS && r3.list[0].id === "o1" && r3.list[MAX_VIEWS - 1].id === "new");

// 重命名 / 删除
const base = [mk("a", "左上"), mk("b", "右下")];
ok("重命名生效", renameView(base, "a", " 画面 A ")[0].name === "画面 A");
ok("重命名撞名加序号", renameView(base, "a", "右下")[0].name === "右下 (2)");
ok("重命名空名回退序号", renameView(base, "b", "  ")[1].name === "视图 2");
ok("重命名未知 id 原样返回", renameView(base, "zzz", "x").length === 2);
ok("删除单条", removeView(base, "a").map((v) => v.id).join() === "b");
ok("删除未知 id 不变", removeView(base, "zzz").length === 2);

// 序列化
const round = parseViews(serializeViews(base));
ok("序列化往返字段一致", round.length === 2 && round[0].name === "左上" && round[1].boardId === "a1");
ok("坏 JSON 当空", parseViews("{oops").length === 0);
ok("非数组当空", parseViews('{"a":1}').length === 0);
ok("缺 id 的条目跳过", parseViews('[{"name":"x"},{"id":"k","name":"好"}]').length === 1);
ok("空串当空", parseViews("").length === 0);

// 文案
ok("33% 文案", viewZoomLabel(0.328) === "33%");
ok("1200% 文案带千分位", viewZoomLabel(12) === "1,200%");
ok("0.5% 至少 1%", viewZoomLabel(0.005) === "1%");

assert.equal(pass, 33);
console.log(`\n${pass} checks passed`);
