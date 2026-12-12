/** 第一百五十八批冒烟：Alt+单击回退上一格值。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.8 以上", atLeast(pkg.version, "1.5.8"));
ok("独立上一格存档", /const prevValid = new WeakMap<HTMLInputElement, string>\(\);/.test(src));
ok("拖动提交时记起点", /prevValid\.set\(a\.el, formatScrub\(a\.startVal, a\.step\)\);/.test(src));
ok("键入提交时记旧值", /if \(before != null && before !== text\) prevValid\.set\(el, before\);/.test(src));
ok("Alt+单击走回退", /if \(e\.altKey\) \{\s*\r?\n\s*const prev = prevValid\.get\(el\);/.test(src));
ok("回退写值并提示", /showTip\(el, formatScrub\(v \?\? 0, r\.step\), r\.min, r\.max, r\.step\);/.test(src));
ok("提示 1s 收", /tipHide = window\.setTimeout\(\(\) => \{ tipHide = null; hideTip\(\); \}, 1000\);/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);