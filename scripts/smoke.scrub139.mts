/** 第一百三十九批冒烟：全应用数值框「可擦洗或已标注」普查 + 零滑块。 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const atLeast = (v: string, base: string) => {
  const a = v.split(".").map(Number);
  const b = base.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
};
let pass = 0;
let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`, extra); }
};

const walk = (dir: string): string[] => {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
};

const files = walk("src/ui");
const unbounded: string[] = [];
const ranges: string[] = [];
let numeric = 0;
let scrubbable = 0;

for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (/type="range"/.test(text)) ranges.push(file);
  for (const m of text.matchAll(/<input[\s\S]{0,400}?\/>/g)) {
    const tag = m[0];
    const isNumeric = /type="number"|inputMode="decimal"|data-scrub/.test(tag);
    if (!isNumeric) continue;
    numeric++;
    const bounded = /\bmin=\S/.test(tag) && /\bmax=\S/.test(tag);
    const marked = /data-scrub/.test(tag);
    if (bounded || marked) scrubbable++;
    else unbounded.push(`${file.replace(/\\/g, "/")}: ${tag.slice(0, 70).replace(/\s+/g, " ")}`);
  }
}

ok("版本已到 1.3.9 以上", atLeast((JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version, "1.3.9"));
ok("工程里没有 type=range", ranges.length === 0, ranges.join(", "));
ok("扫到了成规模的数值框", numeric >= 60, `numeric=${numeric}`);
ok("每个数值框都可擦（有界或已标注）", unbounded.length === 0, unbounded.slice(0, 4).join(" | "));
ok("擦洗覆盖率 100%", scrubbable === numeric, `${scrubbable}/${numeric}`);
ok("投影偏移已给上下限", /fx-dx[\s\S]{0,120}min=\{-400\}\s+max=\{400\}/.test(readFileSync("src/ui/EffectDialog.tsx", "utf8")));
ok("缩放百分比有上下限", /min=\{-1000\}[\s\S]{0,60}max=\{3200\}/.test(readFileSync("src/ui/ScaleDialog.tsx", "utf8")));
ok("缩放框带 % 单位", /data-unit="%"/.test(readFileSync("src/ui/ScaleDialog.tsx", "utf8")));
ok("scrubInput 仍只认显式标注或有界", /el\.hasAttribute\("data-scrub"\)/.test(readFileSync("src/ui/scrub.ts", "utf8")));

console.log(`\nPASS=${pass} FAIL=${fail} numeric=${numeric}`);
process.exit(fail === 0 ? 0 : 1);
