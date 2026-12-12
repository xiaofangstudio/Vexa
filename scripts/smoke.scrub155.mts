/** 第一百五十五批冒烟：擦洗磁吸零点（Alt 精调关闭）。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.5 以上", atLeast(pkg.version, "1.5.5"));
ok("先算原始值", /const raw = scrubValue\(a\.startVal, a\.accPx,/.test(src));
ok("范围内才磁吸", /a\.min <= 0 && a\.max >= 0/.test(src));
ok("吸附半径 1.5 步", /Math\.abs\(raw\) <= a\.step \* 1\.5 \? 0 : raw/.test(src));
ok("Alt 关闭磁吸", /!e\.altKey && a\.min <= 0/.test(src));
ok("注释说明原因", /避免停在 0\.7 这种脏值/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);