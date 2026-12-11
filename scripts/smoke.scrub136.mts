/** 第一百三十六批冒烟：Tab 链式编辑数值框（源码合同 + 版本同步）。 */
import { readFileSync } from "node:fs";

const atLeast = (v: string, base: string) => {
  const a = v.split(".").map(Number);
  const b = base.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
};
let pass = 0;
let fail = 0;
const ok = (name: string, cond: boolean) => {
  if (cond) {
    pass++;
    console.log(`PASS ${name}`);
  } else {
    fail++;
    console.log(`FAIL ${name}`);
  }
};

const scrub = readFileSync("src/ui/scrub.ts", "utf8");
const core = readFileSync("src/core/scrubValue.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

ok("版本已到 1.3.6 以上", atLeast(pkg.version, "1.3.6"));
ok("擦洗内核已装 Tab 分支", /e\.key === "Tab"/.test(scrub));
ok("Tab 支持 Shift 反向", /e\.shiftKey \? list\[\(i - 1 \+ list\.length\) % list\.length\]/.test(scrub));
ok("链式查找有同组选择器", /CHAIN_SELECTOR/.test(scrub));
ok("链式容器要求至少两格", /list\.length > 1/.test(scrub));
ok("链式跳过隐藏与禁用", /!f\.disabled && !f\.readOnly && f\.offsetParent !== null/.test(scrub));
ok("Tab 前先落值（blur）", /e\.key === "Tab"[\s\S]{0,200}el\.blur\(\)/.test(scrub));
ok("推进后全选目标格", /next\.focus\(\);\s*\n\s*next\.select\(\);/.test(scrub));
ok("推进前记忆目标格的有效值", /remember\(next\);/.test(scrub));
ok("Enter 落值后仍留在本格", /e\.key === "Enter"[\s\S]{0,160}focusAndSelect\(el\);/.test(scrub));
ok("Enter 仍然 preventDefault", /e\.key === "Enter"[\s\S]{0,80}e\.preventDefault\(\)/.test(scrub));
ok("无同组邻居时放行原生 Tab", /if \(i < 0 \|\| list\.length < 2\) return;/.test(scrub));
ok("Esc 仍只撤本格", /stopImmediatePropagation\(\)[\s\S]{0,80}revert\(el\)/.test(scrub));
ok("键盘监听挂在 window 捕获", /window\.addEventListener\("keydown", onKeyDown, true\)/.test(scrub));
ok("解析仍认全角数字", /\\uFF10-\\uFF19/.test(core));
ok("量化夹紧仍在", /export function clampScrub|export const clampScrub/.test(core) || /clampScrub/.test(core));
ok("工程里没有 type=range", !/type="range"/.test(readFileSync("src/ui/EditorShell.tsx", "utf8")));
ok("有界框自动擦洗标记仍在", /input\[type="number"\]\[min\]\[max\]/.test(readFileSync("src/styles/global.css", "utf8")));
ok("版本号写在 Cargo.toml", /^version = "1\.[34]\.\d+"/m.test(readFileSync("src-tauri/Cargo.toml", "utf8")));
ok("版本号写在 tauri.conf.json", /"version": "1\.[34]\.\d+"/.test(readFileSync("src-tauri/tauri.conf.json", "utf8")));
ok("关于框版本同步", /1\.[34]\.\d+/.test(readFileSync("src/ui/AboutDialog.tsx", "utf8")));
ok("状态栏版本同步", /1\.[34]\.\d+/.test(readFileSync("src/ui/EditorShell.tsx", "utf8")));
ok("工程生成器版本同步", /1\.[34]\.\d+/.test(readFileSync("src/core/vex.ts", "utf8")));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
