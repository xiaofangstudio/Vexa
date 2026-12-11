/** 第一百四十七批冒烟：擦洗顶到阈值时气泡提示（已到上限 / 已到下限）。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean) => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const css = readFileSync("src/styles/global.css", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.4.7 以上", atLeast(pkg.version, "1.4.7"));
ok("showTip 接受 limit", /limit\?: "min" \| "max"/.test(src));
ok("顶到上限加文案", /limit === "max" \? " · 已到上限"/.test(src));
ok("顶到下限加文案", /" · 已到下限"/.test(src));
ok("气泡加 is-limit", /tip\.classList\.toggle\("is-limit", !!limit\)/.test(src));
ok("拖动时算出边界", /const limit = v <= a\.min \? "min" : v >= a\.max \? "max" : undefined;/.test(src));
ok("样式存在", /\.scrub-tip\.is-limit i \{ color: #b45309; \}/.test(css));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);