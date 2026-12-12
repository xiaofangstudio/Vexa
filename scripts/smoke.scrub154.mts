/** 第一百五十四批冒烟：滚轮攒增量 + 滚轮气泡反馈。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.4 以上", atLeast(pkg.version, "1.5.4"));
ok("滚轮增量累加器", /let wheelAcc = 0;/.test(src) && /wheelAcc \+= e\.deltaMode === 1 \? e\.deltaY \* 40 : e\.deltaY;/.test(src));
ok("不足一格先攒着", /if \(Math\.abs\(wheelAcc\) < threshold\) \{/.test(src));
ok("换框重置累加", /if \(el !== wheelEl\) \{/.test(src));
ok("滚轮显示气泡", /showTip\(el, formatScrub\(v, r\.step\), r\.min, r\.max, r\.step, \{ shift: e\.shiftKey, fine: e\.altKey \}, limit\);/.test(src));
ok("气泡 900ms 自动收", /wheelHide = window\.setTimeout\(\(\) => \{ wheelHide = null; hideTip\(\); \}, 900\);/.test(src));
ok("滚轮也报阈值", /const limit = v <= r\.min \? "min" : v >= r\.max \? "max" : undefined;/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);