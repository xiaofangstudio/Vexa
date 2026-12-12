/** 第一百五十三批冒烟：拖动速度自适应（快拖放大、慢拖变细、倍率切换不跳值）。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.3 以上", atLeast(pkg.version, "1.5.3"));
ok("状态记录等效行程", /accPx: number;/.test(src) && /lastDx: number;/.test(src) && /lastT: number;/.test(src));
ok("按下时初始化", /accPx: 0,\s*\r?\n\s*lastDx: 0,\s*\r?\n\s*lastT: e\.timeStamp,/.test(src));
ok("按速度分档", /speed >= 1\.2 \? 2\.5 : speed >= 0\.5 \? 1\.5 : speed <= 0\.08 \? 0\.4 : 1/.test(src));
ok("等效像素累加", /a\.accPx \+= dPx \* gain;/.test(src));
ok("用等效行程算值", /scrubValue\(a\.startVal, a\.accPx,/.test(src) && !/scrubValue\(a\.startVal, dx,/.test(src));
ok("dt 有下限防抖", /Math\.max\(8, e\.timeStamp - a\.lastT\)/.test(src));
ok("注释说明不跳值", /倍率切换那一刻不会跳值/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);