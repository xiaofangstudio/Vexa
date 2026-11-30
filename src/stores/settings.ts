/** 应用设置：一处定义、localStorage 持久化、界面即时生效。 */

export interface VexaSettings {
  /** 启动动画 */
  splash: boolean;
  /** 自动保存间隔（秒），0 表示关闭 */
  autoSave: number;
  /** 画布点阵网格 */
  grid: boolean;
  /** 拖拽/移动吸附到整像素 */
  snap: boolean;
  /** 画板标尺 */
  rulers: boolean;
  /** 参考线显示 */
  guidesVisible: boolean;
  /** 参考线锁定 */
  guidesLocked: boolean;
  /** 方向键微移步长（px） */
  nudge: number;
  /** 缩放任选对象时缩放圆角 */
  scaleCorners: boolean;
  /** 缩放对象时缩放描边与效果 */
  scaleStrokes: boolean;
  /** 选择框按含描边的预览边界 */
  previewBounds: boolean;
  /** 吸附到锚点/路径 */
  snapPoint: boolean;
  /** 吸附到网格 */
  snapGrid: boolean;
  /** 吸附到像素 */
  snapPixel: boolean;
  /** 画布外显示透明棋盘格 */
  transparentGrid: boolean;
  /** 文档显示单位（内部统一 px） */
  unit: "px" | "pt" | "mm" | "cm" | "in";
  /** 新工程默认背景 */
  defaultBg: string;
  /** 默认导出格式 */
  exportFmt: "svg" | "png" | "pdf";
  /** 默认导出倍率 */
  exportScale: number;
  /** 界面密度 */
  density: "comfortable" | "compact";
  /** 画布外提示文案 */
  welcomeHints: boolean;
}

export const DEFAULT_SETTINGS: VexaSettings = {
  splash: true,
  autoSave: 120,
  grid: false,
  snap: true,
  rulers: false,
  guidesVisible: true,
  guidesLocked: false,
  nudge: 1,
  scaleCorners: true,
  scaleStrokes: true,
  previewBounds: false,
  snapPoint: true,
  snapGrid: false,
  snapPixel: true,
  transparentGrid: false,
  unit: "px",
  defaultBg: "#ffffff",
  exportFmt: "svg",
  exportScale: 2,
  density: "comfortable",
  welcomeHints: true,
};

const KEY = "vexa.settings.v1";

export function loadSettings(): VexaSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VexaSettings>;
    return sanitize({ ...DEFAULT_SETTINGS, ...parsed });
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function sanitize(s: VexaSettings): VexaSettings {
  return {
    splash: !!s.splash,
    autoSave: clamp(Math.round(Number(s.autoSave) || 0), 0, 600),
    grid: !!s.grid,
    snap: !!s.snap,
    rulers: !!s.rulers,
    guidesVisible: s.guidesVisible !== false,
    guidesLocked: !!s.guidesLocked,
    nudge: clamp(Math.round(Number(s.nudge) || 1), 0.1, 1000),
    scaleCorners: s.scaleCorners !== false,
    scaleStrokes: s.scaleStrokes !== false,
    previewBounds: !!s.previewBounds,
    snapPoint: s.snapPoint !== false,
    snapGrid: !!s.snapGrid,
    snapPixel: s.snapPixel !== false,
    transparentGrid: !!s.transparentGrid,
    unit: ["pt", "mm", "cm", "in"].includes(s.unit as string) ? (s.unit as VexaSettings["unit"]) : "px",
    defaultBg: /^#[0-9a-f]{6}$/i.test(s.defaultBg) ? s.defaultBg : "#ffffff",
    exportFmt: s.exportFmt === "png" ? "png" : s.exportFmt === "pdf" ? "pdf" : "svg",
    exportScale: clamp(Number(s.exportScale) || 1, 1, 4),
    density: s.density === "compact" ? "compact" : "comfortable",
    welcomeHints: !!s.welcomeHints,
  };
}

export function saveSettings(s: VexaSettings): void {
  localStorage.setItem(KEY, JSON.stringify(sanitize(s)));
}

export function resetSettings(): VexaSettings {
  localStorage.removeItem(KEY);
  return { ...DEFAULT_SETTINGS };
}

export function applyDensity(s: VexaSettings): void {
  document.documentElement.dataset.density = s.density;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
