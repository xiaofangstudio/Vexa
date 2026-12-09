/** 数值擦洗的纯计算部分：拖动位移 → 阈值内的步进值。
 *
 * 与 DOM 解耦，便于冒烟测试；`src/ui/scrub.ts` 只负责指针事件和写值。
 */

export interface ScrubRange {
  min: number;
  max: number;
  step: number;
}

/** 每像素增量：320px 走满整个阈值，且不小于一个步长。 */
export function scrubPerPx(min: number, max: number, step: number): number {
  const span = Number.isFinite(max - min) ? Math.max(0, max - min) : 200;
  const safeStep = step > 0 ? step : 1;
  return Math.max(safeStep, span / 320);
}

/** 从起始值开始，水平位移 dx 像素（Shift ×10），量化到 step 并夹在 [min,max]。 */
export function scrubValue(
  startVal: number,
  dx: number,
  range: ScrubRange,
  perPx: number,
  shift = false,
): number {
  const step = range.step > 0 ? range.step : 1;
  const base = Number.isFinite(range.min) ? range.min : 0;
  const raw = startVal + dx * perPx * (shift ? 10 : 1);
  const stepped = Math.round((raw - base) / step) * step + base;
  const lo = Number.isFinite(range.min) ? range.min : -Infinity;
  const hi = Number.isFinite(range.max) ? range.max : Infinity;
  const clamped = Math.min(hi, Math.max(lo, stepped));
  // 消除 0.1 + 0.2 一类的浮点尾巴，按步长保留合理位数。
  const digits = step >= 1 ? 0 : Math.min(6, Math.ceil(-Math.log10(step)) + 1);
  const p = 10 ** digits;
  return Math.round(clamped * p) / p;
}

/** 数值 → 输入框文本：整数不带小数点，小数去掉尾零。 */
export function formatScrub(value: number, step: number): string {
  if (!Number.isFinite(value)) return "0";
  if (step >= 1) return String(Math.round(value));
  const digits = Math.min(6, Math.ceil(-Math.log10(step)));
  const text = value.toFixed(digits);
  return text.replace(/\.?0+$/, "");
}

/** 滚轮一格：沿 step 走，Shift ×10。 */
export function scrubWheel(value: number, dir: 1 | -1, range: ScrubRange, shift = false): number {
  const step = range.step > 0 ? range.step : 1;
  const base = Number.isFinite(range.min) ? range.min : 0;
  const next = value + dir * step * (shift ? 10 : 1);
  const stepped = Math.round((next - base) / step) * step + base;
  const lo = Number.isFinite(range.min) ? range.min : -Infinity;
  const hi = Number.isFinite(range.max) ? range.max : Infinity;
  const clamped = Math.min(hi, Math.max(lo, stepped));
  const digits = step >= 1 ? 0 : Math.min(6, Math.ceil(-Math.log10(step)) + 1);
  const p = 10 ** digits;
  return Math.round(clamped * p) / p;
}
