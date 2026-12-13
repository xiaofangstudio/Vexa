/** 第一百六十二批冒烟：属性坞数值框也能擦洗。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/EditorShell.tsx", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.6.1 以上", atLeast(pkg.version, "1.6.1"));
ok("NumField 带上下限", /min = -10000, max = 10000, step = 1/.test(src));
ok("数值框标了 data-scrub", /className="field-input num"\s*\r?\n\s*type="number"\s*\r?\n\s*min=\{min\}/.test(src));
ok("没有漏掉的裸 value 框", /max=\{max\}\s*\r?\n\s*step=\{step\}\s*\r?\n\s*data-scrub/.test(src));
ok("提交时夹紧而非硬回退", /const c = Math\.min\(max, Math\.max\(min, v\)\);/.test(src));
ok("Enter / Esc 不再自己处理", /if \(e\.key === "Enter" \|\| e\.key === "Escape"\) e\.stopPropagation\(\);/.test(src));
ok("属性坞 X 还是走 NumField", /<NumField label="X" value=\{Math\.round\(box\.x\)\}/.test(src));
ok("状态栏版本同步", src.includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);