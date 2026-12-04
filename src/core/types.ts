/** Vexa 文档模型：纯数据，可 JSON 序列化。 */

import type { NodeEffect } from "./effects";

export type Pt = { x: number; y: number };

export type PaintKind = "none" | "solid" | "linear" | "radial" | "pattern";

export interface GradStop {
  offset: number;
  color: string;
  /** 色标自身透明度 0..1；缺省为 1。与填充整体 opacity 相乘。 */
  alpha?: number;
  /** 与上一个色标之间的插值中点 0..1；缺省 0.5。首个色标忽略。 */
  midpoint?: number;
}

/** 线性渐变：角度按数学方向（0° 向右，90° 向下）。径向渐变复用 stops，中心在 bbox 中心。 */
export interface LinearGrad {
  angle: number;
  stops: GradStop[];
}

export interface Paint {
  kind: PaintKind;
  color: string;
  opacity: number;
  grad?: LinearGrad;
  /** 图案填充引用的文档级 PatternDef。 */
  patternId?: string;
  /** 图案平铺缩放，1 = 定义原始尺寸。 */
  patternScale?: number;
  /** 链接的文档色板 id；仅实色填充/描边有效，改色板时同步换色。 */
  swatch?: string;
}

/** 文档色板。process 为印刷色，spot 为专色（当前按 sRGB 近似显示）。 */
export type SwatchKind = "process" | "spot";

export interface Swatch {
  id: string;
  name: string;
  color: string;
  kind: SwatchKind;
}

/** 文档级图案画笔：把图案砖沿路径切线重复盖章。 */
export type BrushKind = "pattern" | "art" | "scatter" | "calligraphic";

/** 文档级画笔：图案/艺术/散点引用图案砖，书法画笔只用角度与圆度生成笔锋。 */
export interface BrushDef {
  id: string;
  name: string;
  kind: BrushKind;
  /** 图案/艺术/散点画笔引用的图案砖；书法画笔为空。 */
  patternId?: string;
  /** 砖缩放或书法笔宽倍数，0.1–10。 */
  scale: number;
  /** 图案/散点画笔的砖间距，占砖宽百分比，20–400。 */
  spacing: number;
  /** 书法笔锋角度，0–180°。 */
  angle?: number;
  /** 书法笔锋圆度，0–100%。 */
  roundness?: number;
  /** 散点随机幅度，0–100%。 */
  jitter?: number;
  /** 散点偏离路径幅度，0–200%。 */
  spread?: number;
  rev?: number;
}

/** 文档级图形样式：记录填充、描边、透明度、混合模式与外观栈；套用后可继续更新链接对象。 */
export interface GraphicStyle {
  id: string;
  name: string;
  fill: Paint;
  stroke?: Stroke;
  opacity: number;
  blend?: BlendMode;
  /** 叠加在底层填充/描边之上的外观栈，随样式捕获与套用。 */
  appearance?: AppearanceItem[];
}

/** 宽度点：t 为沿子路径长度的比例；left / right 是相对描边宽度的倍数。 */
export interface WidthPoint {
  t: number;
  left: number;
  right: number;
}

export type StrokeCap = "butt" | "round" | "square";

/** 段落对齐：三种单行对齐 + 三种“最后一行左/中/右”的两端对齐 + 全部两端对齐。 */
export type TextAlign = "left" | "center" | "right" | "justify" | "justifyCenter" | "justifyRight" | "justifyAll";

/** 两端对齐类型：需要按行拉伸字符间距。 */
export const isJustifyAlign = (a: TextAlign | undefined): boolean =>
  a === "justify" || a === "justifyCenter" || a === "justifyRight" || a === "justifyAll";

/** 两端对齐时最后一行（或全部不能拉伸时）落到的单行对齐方式。 */
export const lastLineAlign = (a: TextAlign | undefined): "left" | "center" | "right" =>
  a === "center" || a === "justifyCenter" ? "center" : a === "right" || a === "justifyRight" ? "right" : "left";
export type StrokeJoin = "miter" | "round" | "bevel";

export interface Stroke {
  kind: PaintKind;
  color: string;
  opacity: number;
  width: number;
  dash: number[];
  /** 虚线相位（描边起点落在图案内的距离），0 或省略表示从图案起点开始。 */
  dashPhase?: number;
  /** 开放子路径两端端帽；默认 butt。 */
  cap?: StrokeCap;
  /** 子路径拐角连接；默认 miter。 */
  join?: StrokeJoin;
  /** 斜接限制（miter 尖角上限倍数），默认 10；有效范围 1–500。 */
  miterLimit?: number;
  /** 端点箭头，仅对开放子路径的末端生效。 */
  arrow?: "none" | "triangle" | "open" | "diamond";
  /** 起点箭头，仅对开放子路径的起点生效；与终点箭头独立。 */
  arrowStart?: "none" | "triangle" | "open" | "diamond";
  /** 箭头比例（10–1000%），默认 100；两端共用。 */
  arrowScale?: number;
  /** 箭头对齐：tip=尖端正好落在端点（默认），extend=尖端伸出端点、箭尾贴端点。 */
  arrowAlign?: "tip" | "extend";
  /** 虚线是否按拐角与路径端点对齐（等比微调划/隙使整段刚好落整数个周期）；默认 false=保持精确段长。 */
  alignDashes?: boolean;
  /** 非均匀描边宽度点；缺省或少于 2 个时按均匀宽度绘制。 */
  widthPoints?: WidthPoint[];
  /** 链接的文档色板 id；仅实色描边有效。 */
  swatch?: string;
  /** 图案画笔 id；存在时描边改由画笔沿路径盖章，忽略宽度/虚线。 */
  brushId?: string;
  /** 线性/径向描边使用；无时按 color 兜底。 */
  grad?: LinearGrad;
  /** 闭合路径描边对齐；缺省/center 表示以路径为中心，inside/outside 贴路径内侧/外侧。 */
  align?: "center" | "inside" | "outside";
}

/** 锚点。hIn / hOut 是绝对坐标；null 表示该侧没有手柄（直线段）。 */
export interface Anchor {
  x: number;
  y: number;
  hIn: Pt | null;
  hOut: Pt | null;
  smooth: boolean;
}

/** 直接选择里被选中的锚点：节点 + 子路径 + 锚点序号。 */
export interface AnchorRef {
  nodeId: string;
  si: number;
  ai: number;
}

export interface SubPath {
  anchors: Anchor[];
  closed: boolean;
}

export type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

export const BLEND_MODES: BlendMode[] = [
  "normal", "multiply", "screen", "overlay", "darken", "lighten",
  "color-dodge", "color-burn", "hard-light", "soft-light",
  "difference", "exclusion", "hue", "saturation", "color", "luminosity",
];

export type LayerTag = "red" | "orange" | "yellow" | "green" | "blue" | "purple";

export const LAYER_TAGS: Array<{ id: LayerTag; label: string; color: string }> = [
  { id: "red", label: "红", color: "#d65a4a" },
  { id: "orange", label: "橙", color: "#d98a3b" },
  { id: "yellow", label: "黄", color: "#c9a63d" },
  { id: "green", label: "绿", color: "#4f9b6b" },
  { id: "blue", label: "蓝", color: "#4c82c4" },
  { id: "purple", label: "紫", color: "#8b6bb3" },
];

export type AppearanceKind = "fill" | "stroke";

/** 路径叠加外观：底层填充/描边之上再叠一层，可单独显隐、调透明度与排序。 */
export interface AppearanceItem {
  id: string;
  kind: AppearanceKind;
  /** 填充项使用；描边项为空。 */
  fill?: Paint;
  /** 描边项使用；不参与画笔盖章。 */
  stroke?: Stroke;
  /** 该项自身不透明度，0–1。 */
  opacity: number;
  visible: boolean;
  /** 该项叠加时的混合模式；缺省按正常。 */
  blend?: BlendMode;
}

export interface PathNode {
  kind: "path";
  id: string;
  name: string;
  subpaths: SubPath[];
  fill: Paint;
  stroke: Stroke;
  /** 叠加在底层填充/描边之上的外观栈，最多 8 项；底层始终先绘制。 */
  appearance?: AppearanceItem[];
  /** 链接的图形样式 id；样式面板更新时同步外观。 */
  graphicStyle?: string;
  opacity: number;
  visible: boolean;
  locked: boolean;
  blend?: BlendMode;
  /** 图层颜色标记，仅用于图层面板分组和筛选。 */
  /** 效果栈：投影 / 高斯模糊，原图稿不被改写。 */
  effects?: NodeEffect[];
  tag?: LayerTag;
}

export interface TextNode {
  kind: "text";
  id: string;
  name: string;
  x: number;
  y: number;
  text: string;
  size: number;
  font: string;
  bold?: boolean;
  italic?: boolean;
  /** 行距倍数，默认 1.25 */
  lineHeight?: number;
  /** 字距，单位 px */
  tracking?: number;
  /**
   * 字偶距（kerning）：按「前一个字符 + 后一个字符」精确调整这一对之间的间距，
   * key 是两个字拼成的字符串（如 "AV"），值单位 px，正数拉开、负数收紧。
   * Illustrator 靠文本插入点选中字对，Vexa 没有文内光标，改为按字对入表，效果等价。
   */
  kerning?: Record<string, number>;
  /**
   * 段落对齐七种（对齐 Illustrator 段落面板）：
   * left/center/right 单行对齐；justify/justifyCenter/justifyRight 两端对齐且最后一行左/中/右；
   * justifyAll 全部行都两端对齐。两端类型只有区域文字能拉伸，单点文字按最后一行对齐方式排。
   */
  align?: TextAlign;
  /** 水平/垂直缩放百分比，100 为原大 */
  hScale?: number;
  vScale?: number;
  /** 基线偏移，单位 px，正数向上 */
  baseline?: number;
  /** point = 单点文字（x/y 为基线锚点）；area = 区域文字（x/y 为文本框左上角）；path = 路径文字 */
  textMode?: "point" | "area" | "path";
  /** 区域文字框宽高，仅 textMode=area 时有效 */
  boxW?: number;
  boxH?: number;
  /** 路径文字的承载路径，绝对坐标；仅 textMode=path 时有效。 */
  pathSubpaths?: SubPath[];
  /** 路径文字从路径起点开始的偏移，单位 px。 */
  pathStart?: number;
  /** 路径文字排在路径左侧（上方）还是右侧（下方）。 */
  pathSide?: "left" | "right";
  /** 区域文字在框内的垂直对齐，默认 top。 */
  areaVAlign?: "top" | "middle" | "bottom";
  /** 段落首行缩进，单位 px；仅区域文字。 */
  firstIndent?: number;
  /** 首行之后的悬挂缩进，单位 px；仅区域文字。 */
  hangingIndent?: number;
  /** 段落左侧缩进，单位 px；仅横排区域文字，分栏时作用于每栏。 */
  leftIndent?: number;
  /** 段落右侧缩进，单位 px；仅横排区域文字，分栏时作用于每栏。 */
  rightIndent?: number;
  /** 区域文字四边内边距，单位 px；默认 4，横排/直排共用。 */
  textInset?: number;
  /** 段间距，单位 px；仅区域文字。 */
  paraSpace?: number;
  /** 每段之前的额外间距，单位 px；仅横排区域文字。 */
  spaceBefore?: number;
  /** 每段之后的额外间距，单位 px；仅横排区域文字。 */
  spaceAfter?: number;
  /** 区域文字分栏数，默认 1；仅区域文字。 */
  columns?: number;
  /** 分栏之间的栏距，单位 px；仅区域文字。 */
  columnGutter?: number;
  /** 文字方向：缺省横排；vertical 为直排（逐字向下、换列向左）。 */
  textDirection?: "horizontal" | "vertical";
  /** 下划线；颜色跟随填充。 */
  underline?: boolean;
  /** 删除线；颜色跟随填充。 */
  strike?: boolean;
  /** 区域文字避头尾：行首不落收尾标点、行末不落起首标点；缺省关闭。 */
  kinsoku?: boolean;
  /** 直排标点挤压：收尾/起首标点的字格缩到 0.55em；缺省关闭。 */
  punctCompress?: boolean;
  fill: Paint;
  /** 文字轮廓描边；未设置时文字只有填充。 */
  stroke?: Stroke;
  /** 叠加在底层填充/描边之上的外观栈，最多 8 项；底层始终先绘制。 */
  appearance?: AppearanceItem[];
  /** 链接的图形样式 id；样式面板更新时同步外观。 */
  graphicStyle?: string;
  opacity: number;
  visible: boolean;
  locked: boolean;
  blend?: BlendMode;
  /** 图层颜色标记，仅用于图层面板分组和筛选。 */
  /** 效果栈：投影 / 高斯模糊，原图稿不被改写。 */
  effects?: NodeEffect[];
  tag?: LayerTag;
}

export interface ImageNode {
  kind: "image";
  id: string;
  name: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  blend?: BlendMode;
  /** 图层颜色标记，仅用于图层面板分组和筛选。 */
  /** 效果栈：投影 / 高斯模糊，原图稿不被改写。 */
  effects?: NodeEffect[];
  tag?: LayerTag;
}

export interface GroupNode {
  kind: "group";
  id: string;
  name: string;
  children: string[];
  opacity: number;
  visible: boolean;
  locked: boolean;
  blend?: BlendMode;
  /** 剪切蒙版：子节点 id，用它的路径裁切本组其余内容（该子节点本身不绘制）。 */
  clip?: string;
  /** 混合组步数：存在即表示本组是「对象 > 混合」的结果，子对象首尾是两个原对象、中间是过渡。 */
  blendSteps?: number;
  /** 混合间距：缺省按「指定的步数」；distance = 指定的距离，smooth = 平滑颜色（自动步数）。 */
  blendSpacing?: "distance" | "smooth";
  /** 「指定的距离」模式下的间距（文档单位 px）。 */
  blendDistance?: number;
  /** 自定义混合轴：替换混合轴后把原路径的几何存下来（原路径对象被混合吸收，不再单独存在）；缺省按两端直连。 */
  blendSpine?: SubPath[];
  /** 图层颜色标记，仅用于图层面板分组和筛选。 */
  /** 效果栈：投影 / 高斯模糊，原图稿不被改写。 */
  effects?: NodeEffect[];
  tag?: LayerTag;
}

/** 符号实例：引用文档级 SymbolDef，按 x/y/w/h 缩放绘制；改定义后所有实例同步。 */
export interface SymbolNode {
  kind: "symbol";
  id: string;
  name: string;
  symbolId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  blend?: BlendMode;
  /** 图层颜色标记，仅用于图层面板分组和筛选。 */
  /** 效果栈：投影 / 高斯模糊，原图稿不被改写。 */
  effects?: NodeEffect[];
  tag?: LayerTag;
}

/** 符号定义：保存一份独立坐标系的 artwork，实例只引用它。 */
export interface SymbolDef {
  id: string;
  name: string;
  w: number;
  h: number;
  nodes: Record<string, Node>;
  root: string[];
}

/** 图案平铺方式：网格逐行对齐，砖排隔行错开半格。 */
export type PatternTile = "grid" | "brick";

/** 图案定义：保存一块独立坐标系的矢量砖，填充时按平铺方式重复。 */
export interface PatternDef {
  id: string;
  name: string;
  w: number;
  h: number;
  tile: PatternTile;
  nodes: Record<string, Node>;
  root: string[];
  /** 定义内容版本，重定义时递增，用于失效画布图案缓存。 */
  rev?: number;
}

export type Node = PathNode | TextNode | ImageNode | GroupNode | SymbolNode;

export interface Artboard {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  bg: string;
}

export interface VexaDoc {
  format: "vexa";
  version: 1;
  name: string;
  unit: "px";
  artboards: Artboard[];
  nodes: Record<string, Node>;
  /** 根层叠顺序，末尾在最上。 */
  root: string[];
  seq: number;
  /** 文档级色板；老工程可缺省。 */
  swatches?: Swatch[];
  /** 文档级图形样式；老工程可缺省。 */
  styles?: GraphicStyle[];
  /** 文档级符号定义；老工程可缺省。 */
  symbols?: SymbolDef[];
  /** 文档级图案定义；老工程可缺省。 */
  patterns?: PatternDef[];
  /** 文档级图案画笔。 */
  brushes?: BrushDef[];
  /** 参考线：axis 为 "x" 时竖线，pos 是文档 x；"y" 时横线，pos 是文档 y。老工程可缺省。 */
  guides?: Guide[];
  /** 图层面板里保存的命名选区；老工程可缺省。 */
  savedSelections?: SavedSelection[];
}

/** 命名选区：只记录对象 id，跟随图层顺序与删除自动失效。 */
export interface SavedSelection {
  id: string;
  name: string;
  ids: string[];
}

/** 参考线只影响编辑视图，不参与导出。 */
export interface Guide {
  id: string;
  axis: "x" | "y";
  pos: number;
}

export const solid = (color: string, opacity = 1): Paint => ({ kind: "solid", color, opacity });
export const linearPaint = (from: string, to: string, angle = 90, opacity = 1): Paint => ({
  kind: "linear",
  color: from,
  opacity,
  grad: {
    angle,
    stops: [
      { offset: 0, color: from },
      { offset: 1, color: to },
    ],
  },
});
export const radialPaint = (from: string, to: string, opacity = 1): Paint => ({
  kind: "radial",
  color: from,
  opacity,
  grad: {
    angle: 0,
    stops: [
      { offset: 0, color: from },
      { offset: 1, color: to },
    ],
  },
});
export const noPaint = (): Paint => ({ kind: "none", color: "#000000", opacity: 1 });
export const noStroke = (color = "#17171c"): Stroke => ({
  kind: "none",
  color,
  opacity: 1,
  width: 1,
  dash: [],
  cap: "butt",
  join: "miter",
});

export function anchorAt(x: number, y: number, smooth = false): Anchor {
  return { x, y, hIn: null, hOut: null, smooth };
}

export function isPath(n: Node | undefined): n is PathNode {
  return !!n && n.kind === "path";
}
