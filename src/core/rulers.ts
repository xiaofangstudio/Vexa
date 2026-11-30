/** 画板标尺：随缩放选取刻度步长，按当前画板左上角为 0 生成刻度。 */
export interface RulerTick {
  /** 屏幕坐标（相对画布左上角）。 */
  pos: number;
  /** 是否长刻度并带数字。 */
  major: boolean;
  label: string;
}

const BASE_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];

/** 选一个使屏幕间距不小于 minPx 的文档步长。 */
export function rulerStep(zoom: number, minPx = 60): number {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  for (const s of BASE_STEPS) if (s * z >= minPx) return s;
  return BASE_STEPS[BASE_STEPS.length - 1];
}

/** 生成从 viewStart 到 viewEnd 的刻度；origin 为画板 0 点的屏幕坐标。 */
export function rulerTicks(origin: number, viewStart: number, viewEnd: number, step: number, zoom: number): RulerTick[] {
  const out: RulerTick[] = [];
  if (!(step > 0) || !(zoom > 0) || !Number.isFinite(origin)) return out;
  const first = Math.floor((viewStart - origin) / (step * zoom));
  const last = Math.ceil((viewEnd - origin) / (step * zoom));
  if (last - first > 2000) return out;
  for (let i = first; i <= last; i++) {
    const pos = origin + i * step * zoom;
    if (pos < viewStart - 1 || pos > viewEnd + 1) continue;
    out.push({ pos, major: step >= 100 ? true : i % 5 === 0, label: String(i * step) });
  }
  return out;
}

/** 标尺标签单位。 */
export const rulerUnit = "px";
