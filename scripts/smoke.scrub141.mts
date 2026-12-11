/** 第一百四十一批冒烟：数值框聚焦不跳位、悬停底色、擦洗隐藏光标。 */
import { readFileSync } from "node:fs";

let pass = 0;
let fail = 0;
const atLeast = (v: string, base: string) => {
  const a = v.split(".").map(Number);
  const b = base.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
};
const ok = (name: string, cond: boolean) => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
};

const css = readFileSync("src/styles/global.css", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const focusBlock = css.match(/input\[type="number"\]\[min\]\[max\]:focus \{[\s\S]{0,300}?\}/)?.[0] ?? "";

ok("版本已到 1.4.1 以上", atLeast(pkg.version, "1.4.1"));
ok("聚焦块存在", focusBlock.length > 0);
ok("聚焦保持右对齐", /text-align: right;/.test(focusBlock));
ok("失焦也右对齐", /input\[data-scrub\]:not\(:focus\),\s*\r?\ninput\[type="number"\]\[min\]\[max\]:not\(:focus\) \{ text-align: right; \}/.test(css));
ok("聚焦不再左对齐", !/text-align: left;/.test(focusBlock));
ok("悬停边框变强调色", /input\[type="number"\]\[min\]\[max\]:hover \{ border-color: var\(--accent\); \}/.test(css));
ok("擦洗中隐藏插入光标", /body\.scrub-dragging input\[data-scrub\],\s*\r?\nbody\.scrub-dragging input\[type="number"\]\[min\]\[max\] \{ caret-color: transparent; \}/.test(css));
ok("聚焦仍有焦点环", /box-shadow: 0 0 0 2px var\(--accent-ring\)/.test(focusBlock));
ok("擦洗中仍禁用选中", /body\.scrub-dragging[\s\S]{0,200}user-select: none/.test(css));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
ok("Cargo 版本同步", readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + JSON.parse(readFileSync("package.json", "utf8")).version + '"'));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
