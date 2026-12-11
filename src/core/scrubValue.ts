/** 数值擦洗的纯计算部分：拖动位移 → 阈值内的步进值，以及键入后的解析与规范化。
 *
 * 与 DOM 解耦，便于冒烟测试；`src/ui/scrub.ts` 只负责指针事件和写值。
 */

export interface ScrubRange {
  min: number;
  max: number;
  step: number;
}

export interface ScrubMods {
  /** Shift：10 倍加速。 */
  shift?: boolean;
  /** Alt：0.1 倍精调，步长同步降到十分之一。 */
  fine?: boolean;
}

/** 每像素增量：320px 走满整个阈值，且不小于一个步长。 */
export function scrubPerPx(min: number, max: number, step: number): number {
  const span = Number.isFinite(max - min) ? Math.max(0, max - min) : 200;
  const safeStep = step > 0 ? step : 1;
  // 宽阈值（±4000、0–6400%）单像素位移收敛到 ≤4 个单位，免得轻轻一拖就飞；快调交给 Shift。
  return Math.min(4, Math.max(safeStep, span / 320));
}

const epsDigits = (step: number): number =>
  step >= 1 ? 0 : Math.min(6, Math.ceil(-Math.log10(step)) + 1);

const roundTo = (v: number, digits: number): number => {
  const p = 10 ** digits;
  return Math.round(v * p) / p;
};

/** 夹到阈值内；min/max 缺失时该侧不设限。 */
export function clampScrub(value: number, range: ScrubRange): number {
  const lo = Number.isFinite(range.min) ? range.min : -Infinity;
  const hi = Number.isFinite(range.max) ? range.max : Infinity;
  return Math.min(hi, Math.max(lo, value));
}

/** 量化到步长（以 min 为基准），再夹紧并消浮点尾巴。 */
export function snapScrub(value: number, range: ScrubRange): number {
  const step = range.step > 0 ? range.step : 1;
  const base = Number.isFinite(range.min) ? range.min : 0;
  const stepped = Math.round((value - base) / step) * step + base;
  return roundTo(clampScrub(stepped, range), epsDigits(step));
}

/** 从起始值开始，水平位移 dx 像素，量化到 step 并夹在 [min,max]。
 *  Shift ×10 加速；Alt 步长降到十分之一做精调。两者同时按下按 Shift 优先，避免互相抵消。 */
export function scrubValue(
  startVal: number,
  dx: number,
  range: ScrubRange,
  perPx: number,
  mods: boolean | ScrubMods = false,
): number {
  const m: ScrubMods = typeof mods === "boolean" ? { shift: mods } : mods;
  const step = range.step > 0 ? range.step : 1;
  const fineStep = m.fine && !m.shift ? step / 10 : step;
  const gain = (m.shift ? 10 : 1) * (m.fine && !m.shift ? 0.1 : 1);
  const base = Number.isFinite(range.min) ? range.min : 0;
  const raw = startVal + dx * perPx * gain;
  const stepped = Math.round((raw - base) / fineStep) * fineStep + base;
  return roundTo(clampScrub(stepped, range), epsDigits(fineStep));
}

/** 数值 → 输入框文本：整数不带小数点，小数去掉尾零。 */
export function formatScrub(value: number, step: number): string {
  if (!Number.isFinite(value)) return "0";
  if (step >= 1) return String(Math.round(value));
  const digits = Math.min(6, Math.ceil(-Math.log10(step)));
  const text = Math.round(value * 10 ** digits) / 10 ** digits;
  return String(text);
}

/** 键入文本 → 数值：容忍全角数字、前后空格、中文负号与多余符号；解析不出返回 null。 */
export function parseScrub(text: string): number | null {
  if (text == null) return null;
  const norm = String(text)
    .replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\uFF0D\u2212\u2013\u2014]/g, "-")
    .replace(/[\uFF0B]/g, "+")
    .replace(/[\uFF0E\u3002]/g, ".")
    .replace(/[^\d.eE+-]/g, "")
    .trim();
  if (!norm || norm === "-" || norm === "." || norm === "+") return null;
  const v = Number(norm);
  return Number.isFinite(v) ? v : null;
}

/** 键入落值：解析 → 量化 → 夹紧；解析失败返回 null（调用方应回退旧值）。 */
export function commitScrub(text: string, range: ScrubRange): number | null {
  const parsed = parseScrub(text);
  if (parsed == null) return null;
  return snapScrub(parsed, range);
}

/** 滚轮一格：沿 step 走，Shift ×10、Alt ÷10。 */
export function scrubWheel(
  value: number,
  dir: 1 | -1,
  range: ScrubRange,
  mods: boolean | ScrubMods = false,
): number {
  const m: ScrubMods = typeof mods === "boolean" ? { shift: mods } : mods;
  const step = range.step > 0 ? range.step : 1;
  const fineStep = m.fine && !m.shift ? step / 10 : step;
  const gain = (m.shift ? 10 : 1) * (m.fine && !m.shift ? 0.1 : 1);
  const next = value + dir * step * gain;
  const base = Number.isFinite(range.min) ? range.min : 0;
  const stepped = Math.round((next - base) / fineStep) * fineStep + base;
  return roundTo(clampScrub(stepped, range), epsDigits(fineStep));
}
