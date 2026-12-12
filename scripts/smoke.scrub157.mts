/** 第一百五十七批冒烟：拖动气泡跟随指针。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.8 以上", atLeast(pkg.version, "1.5.8"));
ok("气泡接受指针坐标", /at\?: \{ x: number; y: number \},/.test(src));
ok("拖动时传 clientX/Y", /limit, \{ x: e\.clientX, y: e\.clientY \}\);/.test(src));
ok("跟随用右下偏移", /at\.x \+ 14 \+ half/.test(src) && /at\.y \+ 18/.test(src));
ok("不出窗口下边", /Math\.min\(at\.y \+ 18, window\.innerHeight - hh - 8\)/.test(src));
ok("非拖动仍居中在字段上方", /at \? at\.x \+ 14 \+ half : r\.left \+ r\.width \/ 2/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);