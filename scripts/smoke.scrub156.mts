/** 第一百五十六批冒烟：键入超界后夹紧并提示。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.6 以上", atLeast(pkg.version, "1.5.6"));
ok("引入算式解析", /import \{ commitScrub, evalExpr, formatScrub, parseScrub,/.test(src));
ok("离焦后比对原值", /const rawText = el\.value;/.test(src) && /const typed = evalExpr\(rawText\) \?\? parseScrub\(rawText\);/.test(src));
ok("超界才提示", /if \(typed != null && \(typed < r\.min \|\| typed > r\.max\)\)/.test(src));
ok("按方向报上下限", /const side = typed < r\.min \? "min" : "max";/.test(src));
ok("提示 1.1s 自动收", /tipHide = window\.setTimeout\(\(\) => \{ tipHide = null; hideTip\(\); \}, 1100\);/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);