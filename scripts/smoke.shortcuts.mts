/** 第一百一十一批冒烟：键盘快捷键面板（搜索、分组、冲突、文案、表本身的自洽）。 */
import assert from "node:assert/strict";
import {
  SCOPE_ORDER,
  SHORTCUTS,
  comboKey,
  conflictIdSet,
  emptyHint,
  filterShortcuts,
  findConflicts,
  formatKeys,
  groupShortcuts,
  keysText,
  matchesShortcut,
  normalizeQuery,
  resultLabel,
  type ShortcutRow,
} from "../src/core/shortcuts";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const row = (id: string, label: string, keys: string[], scope: ShortcutRow["scope"] = "编辑", note?: string): ShortcutRow => ({
  id,
  scope,
  label,
  keys,
  note,
});

// 搜索词规范化
ok("查询去首尾空白", normalizeQuery("  ctrl  +  k ") === "ctrl + k");
ok("查询压平连续空格", normalizeQuery("ctrl    alt") === "ctrl alt");
ok("查询小写化", normalizeQuery("Ctrl+Shift") === "ctrl+shift");
ok("空查询保持空", normalizeQuery("   ") === "");

// 键帽文案
ok("键帽拼接 ctrl alt k", keysText(["Ctrl", "Alt", "K"]) === "ctrl alt k");
ok("展示文案带加号", formatKeys(["Ctrl", "Alt", "K"]) === "Ctrl + Alt + K");
ok("单键不加号", formatKeys(["Esc"]) === "Esc");
ok("判重键与顺序无关", comboKey(["Alt", "Ctrl", "K"]) === comboKey(["Ctrl", "Alt", "K"]));
ok("判重区分键集", comboKey(["Ctrl", "K"]) !== comboKey(["Ctrl", "Alt", "K"]));

// 匹配
const g = row("object.group", "编组", ["Ctrl", "G"], "对象");
ok("空词命中", matchesShortcut(g, ""));
ok("按中文名命中", matchesShortcut(g, "编组"));
ok("按键帽命中", matchesShortcut(g, "ctrl g"));
ok("按键帽大小写不敏感", matchesShortcut(g, "CTRL"));
ok("按分组名命中", matchesShortcut(g, "对象"));
ok("不相关词不命中", !matchesShortcut(g, "混合"));
ok("多词全都要中", matchesShortcut(g, "ctrl 编组") && !matchesShortcut(g, "ctrl 混合"));
ok("说明文字也能搜", matchesShortcut({ ...g, note: "按住 Shift 切回矩形" }, "矩形"));

// 过滤与分组
const table = [
  row("a", "编组", ["Ctrl", "G"], "对象"),
  row("b", "取消编组", ["Ctrl", "Shift", "G"], "对象"),
  row("c", "撤销", ["Ctrl", "Z"], "编辑"),
  row("d", "选择工具", ["V"], "工具"),
];
ok("过滤按名字", filterShortcuts(table, "编组").length === 2);
ok("过滤无结果为空", filterShortcuts(table, "不存在").length === 0);
const groups = groupShortcuts(table);
ok("分组按固定顺序", groups.map((x) => x.scope).join(",") === "工具,编辑,对象");
ok("空分组被丢掉", !groups.some((x) => x.rows.length === 0));
ok("分组内条目正确", groups.find((x) => x.scope === "对象")?.rows.length === 2);
ok("分组总条数守恒", groups.reduce((n, x) => n + x.rows.length, 0) === table.length);
ok("分组顺序来自 SCOPE_ORDER", SCOPE_ORDER[0] === "工具" && SCOPE_ORDER[SCOPE_ORDER.length - 1] === "面板");

// 冲突检测
const dup = [row("x", "存储", ["Ctrl", "S"]), row("y", "另存", ["ctrl", "s"]), row("z", "撤销", ["Ctrl", "Z"])];
const conflicts = findConflicts(dup);
ok("同键不同写法的两条算冲突", conflicts.length === 1 && conflicts[0].ids.join(",") === "x,y");
ok("冲突保留首个写法", formatKeys(conflicts[0].keys) === "Ctrl + S");
ok("冲突 id 集合", conflictIdSet(dup).size === 2 && conflictIdSet(dup).has("x"));
ok("无冲突返回空", findConflicts([row("m", "编组", ["Ctrl", "G"])]).length === 0);

// 内置表自洽
ok("内置表条数 >= 60", SHORTCUTS.length >= 60, String(SHORTCUTS.length));
ok("内置表 id 唯一", new Set(SHORTCUTS.map((r) => r.id)).size === SHORTCUTS.length);
ok("内置表没有重复键", findConflicts(SHORTCUTS).length === 0, findConflicts(SHORTCUTS).map((c) => c.combo).join(" / "));
ok("内置表每条都有键帽", SHORTCUTS.every((r) => r.keys.length > 0));
ok("内置表用到的分组都在顺序表里", SHORTCUTS.every((r) => SCOPE_ORDER.includes(r.scope)));
ok("七个分组都有内容", SCOPE_ORDER.every((s) => SHORTCUTS.some((r) => r.scope === s)));
ok("键盘快捷键自己的组合在表里", SHORTCUTS.some((r) => r.id === "edit.shortcuts" && formatKeys(r.keys) === "Ctrl + Alt + K"));
ok("清理不再占 Ctrl+Alt+K", SHORTCUTS.find((r) => r.id === "edit.cleanup")?.keys.join("+") === "Ctrl+Alt+Shift+K");
ok("搜索 Ctrl+Alt 至少命中 3 条", filterShortcuts(SHORTCUTS, "ctrl alt").length >= 3);
ok("搜索「编组」命中 2 条", filterShortcuts(SHORTCUTS, "编组").length === 2);
ok("搜索「工具」命中整组", filterShortcuts(SHORTCUTS, "工具").length >= 15);

// 文案
ok("全部显示时只给总数", resultLabel(70, 70) === "70 条");
ok("过滤后给比例", resultLabel(70, 5) === "5 / 70 条");
ok("空表文案", resultLabel(0, 0) === "没有快捷键");
ok("空搜索无提示词", emptyHint("  ") === "没有快捷键");
ok("有搜索词带引号", emptyHint("  zzz ") === "没有匹配「zzz」的快捷键");

assert.equal(groupShortcuts(SHORTCUTS).reduce((n, x) => n + x.rows.length, 0), SHORTCUTS.length);
console.log(`\n${pass} 项通过`);
