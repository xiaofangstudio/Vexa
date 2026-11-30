/** 画板标尺：随缩放选取刻度步长，按当前画板左上角为 0 生成刻度。 */
import { fmtUnit, type Unit, unitToPx } from "./units";

export interface RulerTick {
  /** 屏幕坐标（相对画布左上角）。 */
  pos: number;
  /** 是否长刻度并带数字。 */
  major: boolean;
  label: string;
}

const BASE_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];

/** 选一个使屏幕间距不小于 minPx 的文档步长（单位按文档单位，返回文档 px）。 */
export function rulerStep(zoom: number, minPx = 60, ppx = 1): number {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const k = Number.isFinite(ppx) && ppx > 0 ? ppx : 1;
  for (const s of BASE_STEPS) if (s * k * z >= minPx) return s * k;
  return BASE_STEPS[BASE_STEPS.length - 1] * k;
}

/** 生成从 viewStart 到 viewEnd 的刻度；origin 为画板 0 点的屏幕坐标。 */
export function rulerTicks(origin: number, viewStart: number, viewEnd: number, step: number, zoom: number, ppx = 1, unit: Unit = "px"): RulerTick[] {
  const out: RulerTick[] = [];
  if (!(step > 0) || !(zoom > 0) || !Number.isFinite(origin)) return out;
  const k = Number.isFinite(ppx) && ppx > 0 ? ppx : 1;
  const first = Math.floor((viewStart - origin) / (step * zoom));
  const last = Math.ceil((viewEnd - origin) / (step * zoom));
  if (last - first > 2000) return out;
  for (let i = first; i <= last; i++) {
    const pos = origin + i * step * zoom;
    if (pos < viewStart - 1 || pos > viewEnd + 1) continue;
    out.push({ pos, major: step / k >= 100 ? true : i % 5 === 0, label: fmtUnit(i * step, unit, 0) });
  }
  return out;
}

/** 标尺标签单位。 */
export const rulerUnit = "px";

/** 指定单位下，1 单位对应的文档 px。 */
export function rulerPx(unit: Unit): number {
  return unitToPx(unit);
}
