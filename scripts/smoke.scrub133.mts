/** 133 数值擦洗冒烟：阈值夹紧、步长量化、Shift ×10、滚轮、格式化，以及“全局无滑块”源码约束。 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { formatScrub, scrubPerPx, scrubValue, scrubWheel } from "../src/core/scrubValue";

let pass = 0;
let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  if (cond) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name} ${extra}`);
  }
};

// ── 每像素增量 ───────────────────────────────────────────────
{
  ok("大阈值 0–1000 → 3.125/px", Math.abs(scrubPerPx(0, 1000, 1) - 3.125) < 1e-9);
  ok("窄阈值 0–100 → 不低于 1 步", scrubPerPx(0, 100, 1) === 1);
  ok("小数步长 0–1 step .1 → 不低于 .1", scrubPerPx(0, 1, 0.1) === 0.1);
  ok("负阈值 -180–180 → 1.125/px", Math.abs(scrubPerPx(-180, 180, 1) - 1.125) < 1e-9);
  ok("无上限回退 200/320", Math.abs(scrubPerPx(0, Infinity, 1) - 1) < 1e-9);
}

// ── 拖动位移 ────────────────────────────────────────────────
{
  const r = { min: 0, max: 100, step: 1 };
  ok("不动保持原值", scrubValue(50, 0, r, 1) === 50);
  ok("右拖 20 → 70", scrubValue(50, 20, r, 1) === 70);
  ok("左拖 20 → 30", scrubValue(50, -20, r, 1) === 30);
  ok("右拖越界夹到 max", scrubValue(50, 320, r, scrubPerPx(0, 100, 1)) === 100);
  ok("左拖越界夹到 min", scrubValue(50, -320, r, scrubPerPx(0, 100, 1)) === 0);
  ok("Shift 加速 ×10", scrubValue(20, 30, r, 1, true) === 100);
  ok("Shift 负向 ×10", scrubValue(80, -3, r, 1, true) === 50);
}
{
  const r = { min: 0, max: 1000, step: 1 };
  ok("全阈值 320px 走满", scrubValue(0, 320, r, scrubPerPx(0, 1000, 1)) === 1000);
  ok("半阈值 160px 到 500", scrubValue(0, 160, r, scrubPerPx(0, 1000, 1)) === 500);
  ok("按步长量化 16→20", scrubValue(0, 16, { min: 0, max: 1000, step: 10 }, 1) === 20);
}
{
  const r = { min: 0, max: 1, step: 0.1 };
  ok("小数步长 .5 + 3px → .8", Math.abs(scrubValue(0.5, 3, r, 0.1) - 0.8) < 1e-9);
  ok("0.3 + 2px → 0.5 无浮点尾巴", Math.abs(scrubValue(0.3, 2, r, 0.1) - 0.5) < 1e-9);
  ok("小数夹到 1", scrubValue(0.9, 10, r, 0.1) === 1);
}
{
  const r = { min: -200, max: 200, step: 1 };
  ok("负区间右移 -150 → -130", scrubValue(-150, 20, r, 1) === -130);
  ok("负区间夹到 -200", scrubValue(-150, -1000, r, 1) === -200);
}
{
  const r = { min: 0, max: Infinity, step: 1 };
  ok("无上限可继续增", scrubValue(5, 100, r, 1) === 105);
  const r2 = { min: -Infinity, max: 100, step: 1 };
  ok("无下限可继续减", scrubValue(5, -100, r2, 1) === -95);
}
{
  const r = { min: 0, max: 100, step: 10 };
  ok("大步长量化 6 → 10", scrubValue(0, 6, r, 1) === 10);
  ok("大步长量化 4 → 0", scrubValue(0, 4, r, 1) === 0);
}

// ── 滚轮 ───────────────────────────────────────────────────
{
  const r = { min: 0, max: 100, step: 1 };
  ok("滚轮上滚 +1", scrubWheel(50, 1, r) === 51);
  ok("滚轮下滚 -1", scrubWheel(50, -1, r) === 49);
  ok("滚轮 Shift +10", scrubWheel(50, 1, r, true) === 60);
  ok("滚轮越界夹紧", scrubWheel(95, 1, r, true) === 100);
  const d = { min: 0, max: 1, step: 0.5 };
  ok("滚轮小数步长", scrubWheel(0.5, -1, d) === 0);
}

// ── 文本格式 ───────────────────────────────────────────────
{
  ok("整数无小数点", formatScrub(5, 1) === "5");
  ok("负整数", formatScrub(-3, 1) === "-3");
  ok("半整数", formatScrub(0.5, 0.5) === "0.5");
  ok("去掉浮点尾巴", formatScrub(0.30000000000000004, 0.1) === "0.3");
  ok("千分位不插入逗号", formatScrub(1234, 1) === "1234");
  ok("小数去尾零", formatScrub(2.5, 0.1) === "2.5");
  ok("三位步长", formatScrub(12.345, 0.001) === "12.345");
}

// ── 源码约束：全局不得再有滑块 ─────────────────────────────
{
  const root = "src";
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx|ts|css)$/.test(e.name)) files.push(p);
    }
  };
  walk(root);
  const offenders = files.filter((f) => /type="range"|input\[type="range"\]/.test(readFileSync(f, "utf8")));
  ok("src 内无 type=range / range 选择器", offenders.length === 0, offenders.join(","));

  const against = files.filter((f) => f.endsWith(".tsx") && readFileSync(f, "utf8").includes("data-scrub"));
  ok("擦洗框覆盖至少 14 个界面文件", against.length >= 14, `files=${against.length}`);

  const badBlocks: string[] = [];
  for (const f of against) {
    const src = readFileSync(f, "utf8");
    const re = /<input([\s\S]*?data-scrub[\s\S]*?)>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const block = m[1];
      if (!/\bmin=/.test(block)) badBlocks.push(`${f}: min`);
      if (!/\bmax=/.test(block)) badBlocks.push(`${f}: max`);
    }
  }
  ok("每个擦洗框都带 min/max 阈值", badBlocks.length === 0, badBlocks.slice(0, 6).join(","));

  const global = readFileSync("src/styles/global.css", "utf8");
  ok("全局样式装了擦洗光标", /input\[data-scrub\]/.test(global) && /cursor:\s*ew-resize/.test(global));
  ok("拖动期整页锁定光标", /body\.scrub-dragging/.test(global));
  ok("擦洗内核已挂到入口", /installScrub\(\)/.test(readFileSync("src/main.tsx", "utf8")));
}

console.log(`\nPASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
