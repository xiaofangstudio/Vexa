/** 135 键入落值：解析容错、量化夹紧、非法回退、Alt 精调、Shift 加速。 */
import { clampScrub, commitScrub, formatScrub, parseScrub, scrubValue, scrubWheel, snapScrub } from "../src/core/scrubValue";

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

// ── 解析 ───────────────────────────────────────────────────
{
  ok("整数", parseScrub("42") === 42);
  ok("负数", parseScrub("-42") === -42);
  ok("小数", parseScrub("3.5") === 3.5);
  ok("前后空格", parseScrub("  12  ") === 12);
  ok("全角数字", parseScrub("１２３") === 123);
  ok("中文负号", parseScrub("−7") === -7);
  ok("全角小数点", parseScrub("2．5") === 2.5);
  ok("混入文字", parseScrub("5px") === 5);
  ok("千分位", parseScrub("1,234") === 1234);
  ok("空串 → null", parseScrub("") === null);
  ok("只有负号 → null", parseScrub("-") === null);
  ok("乱码 → null", parseScrub("abc") === null);
  ok("空白 → null", parseScrub("   ") === null);
  ok("科学计数", parseScrub("1e2") === 100);
}

// ── 量化与夹紧 ─────────────────────────────────────────────
{
  const r = { min: 0, max: 100, step: 1 };
  ok("夹到上界", clampScrub(180, r) === 100);
  ok("夹到下界", clampScrub(-5, r) === 0);
  ok("量化到步长", snapScrub(3.7, { min: 0, max: 100, step: 5 }) === 5);
  ok("量化保留小数", snapScrub(0.26, { min: 0, max: 1, step: 0.5 }) === 0.5);
  ok("量化后夹紧", snapScrub(-40, { min: 0, max: 100, step: 10 }) === 0);
  ok("负区间量化", snapScrub(-12, { min: -20, max: 20, step: 5 }) === -10);
}

// ── 键入落值 ───────────────────────────────────────────────
{
  const r = { min: -80, max: 80, step: 1 };
  ok("合法值原样", commitScrub("55", r) === 55);
  ok("越界夹紧", commitScrub("999", r) === 80);
  ok("小数取整", commitScrub("12.6", r) === 13);
  ok("乱码 → null", commitScrub("abc", r) === null);
  ok("空 → null", commitScrub("", r) === null);
  ok("带单位", commitScrub("30°", r) === 30);
  const d = { min: 0, max: 10, step: 0.5 };
  ok("半步长保留小数", commitScrub("2.3", d) === 2.5);
  ok("半步长夹紧", commitScrub("99", d) === 10);
}

// ── Alt 精调 / Shift 加速 ──────────────────────────────────
{
  const r = { min: 0, max: 100, step: 1 };
  ok("普通 10px 走 10", scrubValue(0, 10, r, 1) === 10);
  ok("Shift 10px 走 100 夹到 100", scrubValue(0, 10, r, 1, { shift: true }) === 100);
  ok("Alt 10px 只走 1", scrubValue(0, 10, r, 1, { fine: true }) === 1);
  ok("Alt 5px 走 0.5", Math.abs(scrubValue(0, 5, r, 1, { fine: true }) - 0.5) < 1e-9);
  ok("Alt 3px 走 0.3", Math.abs(scrubValue(0, 3, r, 1, { fine: true }) - 0.3) < 1e-9);
  ok("Shift 优先于 Alt", scrubValue(0, 3, r, 1, { shift: true, fine: true }) === 30);
  const h = { min: 0, max: 10, step: 0.5 };
  ok("Alt 半步长细到 0.05 仍走到 1", Math.abs(scrubValue(0, 10, h, 1, { fine: true }) - 1) < 1e-9);
}

// ── 滚轮 Alt ───────────────────────────────────────────────
{
  const r = { min: 0, max: 100, step: 1 };
  ok("滚轮 +1", scrubWheel(10, 1, r) === 11);
  ok("滚轮 Shift +10", scrubWheel(10, 1, r, { shift: true }) === 20);
  ok("滚轮 Alt +0.1", Math.abs(scrubWheel(10, 1, r, { fine: true }) - 10.1) < 1e-9);
  const big = { min: 0, max: 1000, step: 10 };
  ok("大步长 Alt +1", scrubWheel(100, 1, big, { fine: true }) === 101);
}

// ── 格式化 ─────────────────────────────────────────────────
{
  ok("整数无小数点", formatScrub(5, 1) === "5");
  ok("负零归一", formatScrub(-0, 1) === "0");
  ok("小数去尾零", formatScrub(2.5, 0.1) === "2.5");
  ok("去掉浮点尾巴", formatScrub(0.30000000000000004, 0.1) === "0.3");
  ok("大数不插逗号", formatScrub(12345, 1) === "12345");
  ok("三位步长", formatScrub(12.345, 0.001) === "12.345");
}

console.log(`\nPASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
