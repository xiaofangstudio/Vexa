/**
 * 键盘快捷键清单（编辑 > 键盘快捷键…）
 *
 * 这张表是「给用户看的说明书」，不是行为来源：真正的按键处理仍在 EditorShell 的
 * onKey 里。两边必须对得上，冒烟脚本只校验表本身的搜索/分组/冲突逻辑，
 * 真机验收再用 CDP 按表里的组合键走一遍关键几条。
 */

export type ShortcutScope = "工具" | "文件" | "编辑" | "视图" | "对象" | "文字" | "面板";

export const SCOPE_ORDER: ShortcutScope[] = ["工具", "文件", "编辑", "对象", "文字", "视图", "面板"];

export interface ShortcutRow {
  id: string;
  scope: ShortcutScope;
  /** 菜单里看到的动作名 */
  label: string;
  /** 按键序列，每个元素是一个键帽 */
  keys: string[];
  /** 补充说明（对着 Illustrator 的额外约定） */
  note?: string;
}

export const SHORTCUTS: ShortcutRow[] = [
  // 工具
  { id: "tool.select", scope: "工具", label: "选择工具", keys: ["V"] },
  { id: "tool.direct", scope: "工具", label: "直接选择工具", keys: ["A"] },
  { id: "tool.pen", scope: "工具", label: "钢笔工具", keys: ["P"] },
  { id: "tool.line", scope: "工具", label: "直线段工具", keys: ["\\"] },
  { id: "tool.pencil", scope: "工具", label: "铅笔工具", keys: ["N"] },
  { id: "tool.width", scope: "工具", label: "宽度工具", keys: ["W"] },
  { id: "tool.eraser", scope: "工具", label: "橡皮擦工具", keys: ["E"] },
  { id: "tool.eyedropper", scope: "工具", label: "吸管工具", keys: ["I"] },
  { id: "tool.gradient", scope: "工具", label: "渐变工具", keys: ["G"] },
  { id: "tool.scissors", scope: "工具", label: "剪刀工具", keys: ["C"] },
  { id: "tool.rect", scope: "工具", label: "矩形工具", keys: ["M"], note: "按住 Shift 切到平滑工具" },
  { id: "tool.rotate", scope: "工具", label: "旋转工具", keys: ["R"], note: "按住 Shift 切回矩形" },
  { id: "tool.roundrect", scope: "工具", label: "圆角矩形工具", keys: ["U"] },
  { id: "tool.ellipse", scope: "工具", label: "椭圆工具", keys: ["L"], note: "按住 Shift 切到圆形工具" },
  { id: "tool.polygon", scope: "工具", label: "多边形工具", keys: ["Y"] },
  { id: "tool.scale", scope: "工具", label: "缩放工具", keys: ["S"], note: "按住 Shift 切到星形工具" },
  { id: "tool.text", scope: "工具", label: "文字工具", keys: ["T"] },
  { id: "tool.hand", scope: "工具", label: "抓手工具", keys: ["H"], note: "空格临时抓手" },
  { id: "tool.zoom", scope: "工具", label: "缩放工具（放大镜）", keys: ["Z"] },
  { id: "tool.artboard", scope: "工具", label: "画板工具", keys: ["Shift", "O"] },

  // 文件
  { id: "file.save", scope: "文件", label: "存储", keys: ["Ctrl", "S"] },
  { id: "file.saveAs", scope: "文件", label: "存储为…", keys: ["Ctrl", "Shift", "S"] },
  { id: "file.export", scope: "文件", label: "导出…", keys: ["Ctrl", "E"] },
  { id: "file.settings", scope: "文件", label: "首选项…", keys: ["Ctrl", ","] },
  { id: "file.docSettings", scope: "文件", label: "文档设置…", keys: ["Ctrl", "Alt", ","] },

  // 编辑
  { id: "edit.undo", scope: "编辑", label: "撤销", keys: ["Ctrl", "Z"] },
  { id: "edit.redo", scope: "编辑", label: "重做", keys: ["Ctrl", "Shift", "Z"] },
  { id: "edit.cut", scope: "编辑", label: "剪切", keys: ["Ctrl", "X"] },
  { id: "edit.copy", scope: "编辑", label: "复制", keys: ["Ctrl", "C"] },
  { id: "edit.paste", scope: "编辑", label: "粘贴", keys: ["Ctrl", "V"] },
  { id: "edit.pasteFront", scope: "编辑", label: "贴在前面", keys: ["Ctrl", "F"] },
  { id: "edit.pasteBack", scope: "编辑", label: "贴在后面", keys: ["Ctrl", "B"] },
  { id: "edit.pasteInPlace", scope: "编辑", label: "原位粘贴", keys: ["Ctrl", "Shift", "V"] },
  { id: "edit.selectAll", scope: "编辑", label: "全部选中", keys: ["Ctrl", "A"] },
  { id: "edit.deselect", scope: "编辑", label: "取消选择", keys: ["Ctrl", "Shift", "A"] },
  { id: "edit.duplicate", scope: "编辑", label: "再制", keys: ["Ctrl", "Shift", "D"] },
  { id: "edit.repeat", scope: "编辑", label: "再次变换", keys: ["Ctrl", "D"] },
  { id: "edit.shortcuts", scope: "编辑", label: "键盘快捷键…", keys: ["Ctrl", "Alt", "K"] },
  { id: "edit.cleanup", scope: "对象", label: "路径 > 清理（孤立点 / 空物件 / 空文本）", keys: ["Ctrl", "Alt", "Shift", "K"] },

  // 对象
  { id: "object.group", scope: "对象", label: "编组", keys: ["Ctrl", "G"] },
  { id: "object.ungroup", scope: "对象", label: "取消编组", keys: ["Ctrl", "Shift", "G"] },
  { id: "object.join", scope: "对象", label: "路径 > 连接", keys: ["Ctrl", "J"] },
  { id: "object.average", scope: "对象", label: "路径 > 平均", keys: ["Ctrl", "Alt", "J"] },
  { id: "object.mask", scope: "对象", label: "建立剪切蒙版", keys: ["Ctrl", "7"] },
  { id: "object.releaseMask", scope: "对象", label: "释放剪切蒙版", keys: ["Ctrl", "Alt", "7"] },
  { id: "object.forward", scope: "对象", label: "排列 > 前移一层", keys: ["Ctrl", "]"] },
  { id: "object.front", scope: "对象", label: "排列 > 置于顶层", keys: ["Ctrl", "Shift", "]"] },
  { id: "object.backward", scope: "对象", label: "排列 > 后移一层", keys: ["Ctrl", "["] },
  { id: "object.back", scope: "对象", label: "排列 > 置于底层", keys: ["Ctrl", "Shift", "["] },
  { id: "object.lock", scope: "对象", label: "锁定 > 所选对象", keys: ["Ctrl", "2"] },
  { id: "object.unlockAll", scope: "对象", label: "锁定 > 解锁全部", keys: ["Ctrl", "Alt", "2"] },
  { id: "object.hide", scope: "对象", label: "隐藏 > 所选对象", keys: ["Ctrl", "3"] },
  { id: "object.showAll", scope: "对象", label: "隐藏 > 显示全部", keys: ["Ctrl", "Alt", "3"] },
  { id: "object.newLayer", scope: "对象", label: "新建图层", keys: ["Ctrl", "L"] },

  // 文字
  { id: "text.bold", scope: "文字", label: "加粗", keys: ["Ctrl", "Alt", "B"], note: "Ctrl+B 是贴在后面" },
  { id: "text.italic", scope: "文字", label: "斜体", keys: ["Ctrl", "I"] },
  { id: "text.outline", scope: "文字", label: "创建轮廓", keys: ["Ctrl", "Shift", "O"] },
  { id: "text.esc", scope: "文字", label: "结束编辑 / 取消当前操作", keys: ["Esc"] },

  // 视图
  { id: "view.fit", scope: "视图", label: "适合画板", keys: ["Ctrl", "0"] },
  { id: "view.actual", scope: "视图", label: "实际大小", keys: ["Ctrl", "1"] },
  { id: "view.zoomIn", scope: "视图", label: "放大", keys: ["Ctrl", "+"] },
  { id: "view.zoomOut", scope: "视图", label: "缩小", keys: ["Ctrl", "-"] },
  { id: "view.rulers", scope: "视图", label: "显示 / 隐藏标尺", keys: ["Ctrl", "R"] },
  { id: "view.recolor", scope: "视图", label: "重新着色图稿…", keys: ["Ctrl", "Alt", "R"] },
  { id: "view.outline", scope: "视图", label: "轮廓模式", keys: ["Ctrl", "Y"] },
  { id: "view.pixelPreview", scope: "视图", label: "像素预览", keys: ["Ctrl", "Alt", "Y"] },
  { id: "view.pixelGrid", scope: "视图", label: "显示像素网格", keys: ["Ctrl", "Alt", "'"] },
  { id: "view.screenMode", scope: "视图", label: "切换屏幕模式", keys: ["F"] },

  // 面板
  { id: "panel.chrome", scope: "面板", label: "显示 / 隐藏工具栏和面板", keys: ["Tab"] },
  { id: "panel.align", scope: "面板", label: "对齐面板", keys: ["F7"] },
  { id: "panel.info", scope: "面板", label: "信息面板", keys: ["F8"] },
  { id: "panel.hand", scope: "面板", label: "临时抓手", keys: ["空格"], note: "按住不放拖动，松开还原工具" },
];

/** 搜索框里的输入：去首尾、压连续空格、统一小写。 */
export function normalizeQuery(q: string): string {
  return q.replace(/\s+/g, " ").trim().toLowerCase();
}

/** 把键帽拼成可搜索 / 可朗读的一串，例如 "ctrl alt k"。 */
export function keysText(keys: string[]): string {
  return keys.map((k) => k.toLowerCase()).join(" ");
}

/** 键帽拼成展示文案："Ctrl + Alt + K"。 */
export function formatKeys(keys: string[]): string {
  return keys.join(" + ");
}

/** 键帽规范化成长键，用来判重：先排序再拼，Ctrl+Alt 与 Alt+Ctrl 视为同一组。 */
export function comboKey(keys: string[]): string {
  return keys
    .map((k) => k.toLowerCase())
    .slice()
    .sort()
    .join("+");
}

/** 一条是否命中搜索词：动作名、键帽、分组名、补充说明都参与匹配。 */
export function matchesShortcut(row: ShortcutRow, query: string): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  const hay = [row.label, formatKeys(row.keys), keysText(row.keys), row.scope, row.note ?? ""]
    .join(" ")
    .toLowerCase();
  return q.split(" ").every((part) => hay.includes(part));
}

export function filterShortcuts(rows: ShortcutRow[], query: string): ShortcutRow[] {
  return rows.filter((r) => matchesShortcut(r, query));
}

export interface ShortcutGroup {
  scope: ShortcutScope;
  rows: ShortcutRow[];
}

/** 按固定分组顺序归类，空组丢掉（搜索后只留命中的分组）。 */
export function groupShortcuts(rows: ShortcutRow[]): ShortcutGroup[] {
  return SCOPE_ORDER.map((scope) => ({ scope, rows: rows.filter((r) => r.scope === scope) })).filter(
    (g) => g.rows.length > 0,
  );
}

export interface ShortcutConflict {
  combo: string;
  /** 展示用的按键顺序（取第一行的写法） */
  keys: string[];
  ids: string[];
}

/** 找出同一组合键挂在两条以上动作上的情况（表维护时自查用）。 */
export function findConflicts(rows: ShortcutRow[]): ShortcutConflict[] {
  const map = new Map<string, ShortcutRow[]>();
  for (const r of rows) {
    const key = comboKey(r.keys);
    const list = map.get(key);
    if (list) list.push(r);
    else map.set(key, [r]);
  }
  const out: ShortcutConflict[] = [];
  for (const [combo, list] of map) {
    if (list.length > 1) out.push({ combo, keys: list[0].keys, ids: list.map((r) => r.id) });
  }
  return out;
}

/** 冲突行的 id 集合，面板上给这些行加标记。 */
export function conflictIdSet(rows: ShortcutRow[]): Set<string> {
  const set = new Set<string>();
  for (const c of findConflicts(rows)) for (const id of c.ids) set.add(id);
  return set;
}

/** 搜索框右侧的统计文案。 */
export function resultLabel(total: number, shown: number): string {
  if (total <= 0) return "没有快捷键";
  return shown === total ? `${total} 条` : `${shown} / ${total} 条`;
}

/** 空搜索时的提示语。 */
export function emptyHint(query: string): string {
  const q = normalizeQuery(query);
  return q ? `没有匹配「${q}」的快捷键` : "没有快捷键";
}
