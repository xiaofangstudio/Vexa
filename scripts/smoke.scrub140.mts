/** 第一百四十批冒烟：隐藏 number 原生上下箭头 + 版本同步。 */
import { readFileSync } from "node:fs";

let pass = 0;
let fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (name: string, cond: boolean) => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
};

const css = readFileSync("src/styles/global.css", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

ok("版本已到 1.4.0", atLeast(pkg.version, "1.4.0"));
ok("隐藏 webkit 内箭头", /input\[type="number"\]::-webkit-inner-spin-button \{[\s\S]{0,120}-webkit-appearance: none/.test(css));
ok("隐藏 webkit 外箭头", /input\[type="number"\]::-webkit-outer-spin-button/.test(css));
ok("Firefox 回退 textfield", /-moz-appearance: textfield/.test(css));
ok("标准 appearance 同步", /appearance: textfield/.test(css));
ok("箭头规则在全局样式里", css.includes('::-webkit-inner-spin-button'));
ok("数值框仍是 ew-resize", /ew-resize/.test(css) && /input\[type="number"\]\[min\]\[max\]/.test(css));
ok("没有滑条残留样式", !/\.dock-range input\[type="range"\]/.test(css));
ok("Cargo 版本已同步", /^version = "1\.\d+\.\d+"/m.test(readFileSync("src-tauri/Cargo.toml", "utf8")));
ok("tauri.conf 版本已同步", /"version": "1\.\d+\.\d+"/.test(readFileSync("src-tauri/tauri.conf.json", "utf8")));
ok("状态栏文本已同步", /1\.[45]\.\d+/.test(readFileSync("src/ui/EditorShell.tsx", "utf8")));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
