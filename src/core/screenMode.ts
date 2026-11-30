/** 屏幕模式：对应 Illustrator 的“正常 / 带菜单栏全屏 / 全屏 / 演示”，F 键循环。 */
export type ScreenMode = "normal" | "menu" | "full" | "present";

export const SCREEN_MODE_ORDER: ScreenMode[] = ["normal", "menu", "full", "present"];

export const nextScreenMode = (mode: ScreenMode): ScreenMode => {
  const i = SCREEN_MODE_ORDER.indexOf(mode);
  return SCREEN_MODE_ORDER[(i + 1) % SCREEN_MODE_ORDER.length];
};

export const screenModeLabel = (mode: ScreenMode): string => {
  switch (mode) {
    case "menu": return "带菜单栏全屏";
    case "full": return "全屏";
    case "present": return "演示";
    default: return "正常";
  }
};
