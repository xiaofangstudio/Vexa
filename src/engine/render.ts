/** 画面渲染：粘贴板点阵、画板、矢量对象、选择框与锚点手柄。 */
import { flatten, nodeBox, textDecorationLines, textLayout, unionBox, type Box } from "../core/geom";
import { brushById, brushPattern, brushStamps, calligraphyStamps } from "../core/brushes";
import { canvasPaint, gradAxis, gradHandlePoints, paintStops, stopAlpha, stopCssColor, strokePaint, strokeSolidColor } from "../core/paint";
import { widthHandles, widthOutline, widthPreview } from "../core/width";
import { strokeAlignLoops } from "../core/strokeAlign";
import { arrowTipShift, fitStrokeDash } from "../core/strokeFit";
import { pointInArtboards } from "../core/artboards";
import { penLengthHandles } from "../core/pen";
import { effectCss, crystallizeOf, featherOf, halftoneOf, innerGlows, mosaicOf, pointillizeOf, radialBlurOf, scribbleOf, cutoutOf, watercolorOf, dryBrushOf, posterEdgesOf, plasticWrapOf, filmGrainOf, frescoOf, roughPastelsOf, spongeOf, coloredPencilOf, texturizerOf, smudgeStickOf, neonGlowOf, paletteKnifeOf, warpedGeometry } from "../core/effects";
import { featherRadius } from "../core/feather";
import { mosaicCell } from "../core/mosaic";
import { pixelCell } from "../core/pixelate";
import { HALFTONE_INK, halftoneRadius, type HalftoneShape } from "../core/halftone";
import { radialBlurCanvas } from "../core/radialBlur";
import { scribbleCanvas, scribbleWidth } from "../core/scribble";
import { cutoutCanvas } from "../core/cutout";
import { watercolorCanvas } from "../core/watercolor";
import { dryBrushCanvas } from "../core/dryBrush";
import { posterEdgesCanvas } from "../core/posterEdges";
import { plasticWrapCanvas } from "../core/plasticWrap";
import { roughPastelsCanvas } from "../core/roughPastels";
import { spongeCanvas } from "../core/sponge";
import { coloredPencilCanvas } from "../core/coloredPencil";
import { texturizerCanvas } from "../core/texturizer";
import { smudgeStickCanvas } from "../core/smudgeStick";
import { neonGlowCanvas } from "../core/neonGlow";
import { paletteKnifeCanvas } from "../core/paletteKnife";
import { filmGrainCanvas } from "../core/filmGrain";
import { frescoCanvas } from "../core/fresco";
import { glowBlur, glowColor } from "../core/glow";
import { outlineLayers, pixelBufferRect, pixelBufferSize, pixelGridOn, trimPolicy } from "../core/viewmode";
import { groupBox } from "./pick";
import { handleLayout } from "./handles";
import type { Anchor, AnchorRef, Node, PathNode, PatternDef, Pt, VexaDoc } from "../core/types";
import { docToScreen, screenToDoc, type View } from "./view";

export type ToolId =
  | "select"
  | "direct"
  | "pen"
  | "line"
  | "pencil"
  | "width"
  | "eyedropper"
  | "gradient"
  | "eraser"
  | "scissors"
  | "smooth"
  | "rect"
  | "roundrect"
  | "ellipse"
  | "circle"
  | "polygon"
  | "star"
  | "scale"
  | "rotate"
  | "text"
  | "artboard"
  | "hand"
  | "zoom";

export interface PenState {
  nodeId: string | null;
  anchors: Anchor[];
  closed: boolean;
  hover: Pt | null;
}

export interface RenderState {
  selected: string[];
  tool: ToolId;
  pen: PenState | null;
  marquee: Box | null;
  hoverId: string | null;
  /** 缩放工具的参考点（文档坐标）；null 表示默认取选区中心 */
  scaleAnchor?: Pt | null;
  /** 旋转工具拖动时的角度提示 */
  rotateHud?: { at: Pt; text: string } | null;
  snapGuides: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  /** 点阵网格，默认开 */
  showGrid?: boolean;
  /** 空画板提示文案（设置里可关） */
  emptyHint?: string | null;
  /** 当前激活画板 id：描边高亮、空板提示都跟着它走 */
  activeBoardId?: string;
  /** 橡皮笔刷预览（文档坐标） */
  eraser?: { points: Pt[]; r: number } | null;
  /** 橡皮悬停时的笔刷圈（未按下也显示） */
  brushHover?: { x: number; y: number; r: number } | null;
  /** 宽度工具悬停位置：节点 id + 弧长比例 */
  widthHover?: { nodeId: string; t: number } | null;
  /** 渐变工具悬停的色标 */
  gradientHover?: { nodeId: string; index: number } | null;
  /** 直接选择里高亮的锚点 */
  anchorSel?: AnchorRef[];
  /** 画板外内容裁掉（默认开） */
  hideOutsideBoards?: boolean;
  /** 视口外节点剔除（默认开） */
  cull?: boolean;
  /** 粘贴板/画板/网格静态层缓存（默认开） */
  cacheBackground?: boolean;
  /** 透明网格：画板纸面换成棋盘格（默认关） */
  transparentGrid?: boolean;
  /** 轮廓模式：只画几何线，不画填充/描边/效果/图像（默认关） */
  outline?: boolean;
  /** 单层轮廓：这些图层（顶层节点 id）只画几何线，其余照常预览 */
  outlineIds?: string[];
  /** 像素预览：先按 1 文档像素出图，再最近邻放大（默认关） */
  pixel?: boolean;
  /** 修剪视图：只留画板内成品，粘贴板点阵与画板名不画（默认关） */
  trim?: boolean;
  /** 像素网格：≥500% 时按 1 文档像素画淡灰格（默认关，像素预览时自动生效） */
  pixelGrid?: boolean;
  /** 预览边界：选框按含描边/投影的边界绘制（默认关） */
  previewBounds?: boolean;
  /** 叠印预览：对象按正片叠底合成，重叠处变暗（只改屏幕，默认关） */
  overprint?: boolean;
  /** 隔离模式：只正常画这棵子树，其余对象变淡（默认关） */
  isolation?: { rootId: string; ids: string[]; ancestors: string[] } | null;
}

const imageCache = new Map<string, HTMLImageElement>();
const imagePending = new Set<string>();

function getImage(src: string, onLoad: () => void): HTMLImageElement | null {
  const hit = imageCache.get(src);
  if (hit) return hit.complete ? hit : null;
  if (imagePending.has(src)) return null;
  imagePending.add(src);
  const img = new Image();
  img.onload = () => {
    imageCache.set(src, img);
    imagePending.delete(src);
    onLoad();
  };
  img.onerror = () => imagePending.delete(src);
  img.src = src;
  return null;
}

export function clearImageCache(): void {
  imageCache.clear();
}

function ctxFor(cv: HTMLCanvasElement, dpr: number): CanvasRenderingContext2D {
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D 不可用");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function css(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function drawPasteboard(ctx: CanvasRenderingContext2D, w: number, h: number, view: View, dots = true): void {
  ctx.fillStyle = css("--canvas-bg", "#ececf0");
  ctx.fillRect(0, 0, w, h);
  // 点阵跟着画布走，缩放到 40% 以下就隐去，避免糊成一片
  const step = 24;
  const dot = css("--mat-dot", "rgba(24,24,32,0.12)");
  if (dots && view.zoom > 0.4) {
    ctx.fillStyle = dot;
    const ox = ((view.panX % step) + step) % step;
    const oy = ((view.panY % step) + step) % step;
    for (let y = oy; y < h; y += step) {
      for (let x = ox; x < w; x += step) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** 画板辅助网格：16px 细线，缩得太小就不画，避免糊成灰块。 */
function drawBoardGrid(ctx: CanvasRenderingContext2D, doc: VexaDoc, view: View): void {
  if (view.zoom < 0.7) return;
  const step = 16;
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = css("--grid-line", "rgba(0,0,0,0.1)");
  ctx.lineWidth = 1 / view.zoom;
  ctx.beginPath();
  for (const b of doc.artboards) {
    for (let x = Math.ceil(b.x / step) * step; x < b.x + b.w; x += step) {
      ctx.moveTo(x, b.y);
      ctx.lineTo(x, b.y + b.h);
    }
    for (let y = Math.ceil(b.y / step) * step; y < b.y + b.h; y += step) {
      ctx.moveTo(b.x, y);
      ctx.lineTo(b.x + b.w, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

interface BackgroundCache {
  key: string;
  canvas: HTMLCanvasElement;
}
let bgCache: BackgroundCache | null = null;

const cullBoxCache = new Map<string, Box | null>();

function screenIntersects(b: Box, view: View, w: number, h: number, pad: number): boolean {
  const x0 = b.x * view.zoom + view.panX;
  const y0 = b.y * view.zoom + view.panY;
  const x1 = (b.x + b.w) * view.zoom + view.panX;
  const y1 = (b.y + b.h) * view.zoom + view.panY;
  return x1 >= -pad && y1 >= -pad && x0 <= w + pad && y0 <= h + pad;
}

/** 节点盒是否与任一画板相交；没有画板时视为自由画布。 */
function boxOnArtboards(doc: VexaDoc, b: Box): boolean {
  if (!doc.artboards.length) return true;
  return doc.artboards.some((a) => b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y);
}

/** 视口剔除：组取整体包围盒，其余节点取自身盒；空组直接不画。 */
function nodeVisible(
  doc: VexaDoc,
  node: Node,
  view: View,
  w: number,
  h: number,
  hideOutside = false,
): boolean {
  let b = cullBoxCache.get(node.id);
  if (b === undefined) {
    b = node.kind === "group" ? groupBox(doc, node) : nodeBox(warpedGeometry(node));
    cullBoxCache.set(node.id, b);
  }
  if (!b) return node.kind !== "group";
  if (hideOutside) {
    let pad = 12 / view.zoom;
    if (node.kind === "path" && node.stroke.kind !== "none" && node.stroke.width > 0) {
      let factor = 1;
      for (const p of node.stroke.widthPoints ?? []) factor = Math.max(factor, p.left, p.right);
      pad += node.stroke.width * factor / 2;
    }
    const bb: Box = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
    if (!boxOnArtboards(doc, bb)) return false;
  }
  const strokePad = node.kind === "path" ? node.stroke.width / 2 : 0;
  const pad = (strokePad + 12 / view.zoom) * view.zoom;
  return screenIntersects(b, view, w, h, pad + 8);
}

function drawBoards(ctx: CanvasRenderingContext2D, doc: VexaDoc, view: View, activeBoardId?: string, transparentGrid = false, trim = false): void {
  const paper = css("--paper", "#fff");
  const accent = css("--accent", "#0f76d6");
  for (const b of doc.artboards) {
    ctx.save();
    if (!trim) {
      ctx.shadowColor = "rgba(20,20,30,0.10)";
      ctx.shadowBlur = 18 / view.zoom;
      ctx.shadowOffsetY = 6 / view.zoom;
    }
    if (transparentGrid) {
      // 透明网格：屏幕尺度上的 8px 棋盘格，随缩放保持大小恒定。
      const cell = 8 / view.zoom;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = "rgba(120,128,140,0.26)";
      const c0 = Math.floor(b.x / cell);
      const c1 = Math.ceil((b.x + b.w) / cell);
      const r0 = Math.floor(b.y / cell);
      const r1 = Math.ceil((b.y + b.h) / cell);
      if ((c1 - c0) * (r1 - r0) <= 400000) {
        for (let r = r0; r < r1; r++) {
          for (let c = c0; c < c1; c++) {
            if ((r + c) % 2 !== 0) continue;
            ctx.fillRect(c * cell, r * cell, cell, cell);
          }
        }
      }
    } else {
      ctx.fillStyle = b.bg || paper;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.restore();
    if (trim) {
      // 修剪视图只留一圈极淡的纸边，提示画板到哪里为止，不抢戏
      ctx.strokeStyle = "rgba(20,20,30,0.10)";
      ctx.lineWidth = 1 / view.zoom;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      continue;
    }
    const active = b.id === activeBoardId;
    ctx.strokeStyle = active ? accent : "rgba(20,20,30,0.10)";
    ctx.lineWidth = (active ? 1.4 : 1) / view.zoom;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
  }
}

function backgroundKey(doc: VexaDoc, view: View, size: { w: number; h: number }, dpr: number, showGrid: boolean, activeBoardId?: string, transparentGrid = false, trim = false): string {
  const boards = doc.artboards.map((b) => `${b.id},${b.x},${b.y},${b.w},${b.h},${b.bg ?? ""}`).join(";");
  return `${size.w}x${size.h}@${dpr}|${view.zoom}|${view.panX}|${view.panY}|${showGrid ? 1 : 0}|${activeBoardId ?? ""}|${transparentGrid ? 1 : 0}|${trim ? 1 : 0}|${document.documentElement.dataset.theme ?? ""}|${boards}`;
}

/** 粘贴板点阵 + 画板纸面 + 网格只在视口/文档变化时重画，对象拖动时直接贴图。 */
function drawBackground(
  ctx: CanvasRenderingContext2D,
  doc: VexaDoc,
  view: View,
  state: RenderState,
  size: { w: number; h: number },
  dpr: number,
): void {
  const showGrid = state.showGrid !== false;
  const trim = state.trim === true;
  const dots = !trim && trimPolicy().pasteboardDots;
  /** 修剪视图：粘贴板整块收成纸白，像看打印成品一样，不再有灰色垫板和点阵 */
  const paintMat = (target: CanvasRenderingContext2D) => {
    if (trim) {
      target.fillStyle = css("--paper", "#ffffff");
      target.fillRect(0, 0, size.w, size.h);
    } else {
      drawPasteboard(target, size.w, size.h, view, dots);
    }
  };
  if (state.cacheBackground === false) {
    paintMat(ctx);
    ctx.save();
    ctx.translate(view.panX, view.panY);
    ctx.scale(view.zoom, view.zoom);
    drawBoards(ctx, doc, view, state.activeBoardId, state.transparentGrid === true, trim);
    if (showGrid) drawBoardGrid(ctx, doc, view);
    ctx.restore();
    return;
  }
  const key = backgroundKey(doc, view, size, dpr, showGrid, state.activeBoardId, state.transparentGrid === true, trim);
  if (!bgCache || bgCache.key !== key) {
    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(size.w * dpr));
    off.height = Math.max(1, Math.round(size.h * dpr));
    const octx = ctxFor(off, dpr);
    paintMat(octx);
    octx.save();
    octx.translate(view.panX, view.panY);
    octx.scale(view.zoom, view.zoom);
    drawBoards(octx, doc, view, state.activeBoardId, state.transparentGrid === true, trim);
    if (showGrid) drawBoardGrid(octx, doc, view);
    octx.restore();
    bgCache = { key, canvas: off };
  }
  ctx.drawImage(bgCache.canvas, 0, 0, size.w, size.h);
}

function loopsToPath(ctx: CanvasRenderingContext2D, loops: Pt[][]): void {  for (const loop of loops) {
    if (loop.length < 2) continue;
    ctx.moveTo(loop[0].x, loop[0].y);
    for (let i = 1; i < loop.length; i++) ctx.lineTo(loop[i].x, loop[i].y);
    ctx.closePath();
  }
}

/** 把图案砖画进离屏画布；砖排用 2×2 复制保证半格错位接缝闭合。 */
export function patternTileCanvas(
  doc: VexaDoc,
  def: PatternDef,
  scale = 1,
): { canvas: HTMLCanvasElement; w: number; h: number; res: number } | null {
  const s = Math.min(20, Math.max(0.05, scale));
  const w = Math.max(1, def.w * (def.tile === "brick" ? 2 : 1) * s);
  const h = Math.max(1, def.h * (def.tile === "brick" ? 2 : 1) * s);
  const res = 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * res));
  canvas.height = Math.max(1, Math.round(h * res));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(res, res);
  const temp: VexaDoc = { ...doc, nodes: def.nodes, root: def.root };
  const drawCopy = (x: number, y: number): void => {
    ctx.save();
    ctx.translate(x, y);
    for (const id of def.root) {
      const node = def.nodes[id];
      if (node) drawNode(ctx, temp, node, () => {}, undefined, undefined, false);
    }
    ctx.restore();
  };
  if (def.tile === "brick") {
    drawCopy(0, 0);
    drawCopy(def.w, 0);
    drawCopy(def.w / 2, def.h);
    drawCopy(def.w * 1.5, def.h);
  } else {
    drawCopy(0, 0);
  }
  return { canvas, w, h, res };
}

const patternCache = new WeakMap<VexaDoc, Map<string, { canvas: HTMLCanvasElement; res: number }>>();

/** 画布图案：按定义版本缓存砖图，平铺原点固定在文档 0,0。 */
function patternPaint(ctx: CanvasRenderingContext2D, doc: VexaDoc, fill: import("../core/types").Paint): CanvasPattern | string {
  const def = (doc.patterns ?? []).find((p) => p.id === fill.patternId);
  if (!def) return fill.color || "#0f76d6";
  const scale = Math.min(20, Math.max(0.05, fill.patternScale ?? 1));
  const key = `${def.id}|${def.rev ?? 1}|${scale}|${def.tile}|${def.w}|${def.h}`;
  let cache = patternCache.get(doc);
  if (!cache) {
    cache = new Map();
    patternCache.set(doc, cache);
  }
  let tile = cache.get(key);
  if (!tile) {
    const made = patternTileCanvas(doc, def, scale);
    if (!made) return fill.color || "#0f76d6";
    tile = { canvas: made.canvas, res: made.res };
    if (cache.size > 32) cache.clear();
    cache.set(key, tile);
  }
  const patt = ctx.createPattern(tile.canvas, "repeat");
  if (!patt) return fill.color || "#0f76d6";
  patt.setTransform(new DOMMatrix([1 / tile.res, 0, 0, 1 / tile.res, 0, 0]));
  return patt;
}

function fillPaint(ctx: CanvasRenderingContext2D, doc: VexaDoc, fill: import("../core/types").Paint, box: Box): string | CanvasGradient | CanvasPattern {
  if (fill.kind === "pattern") return patternPaint(ctx, doc, fill);
  return canvasPaint(ctx, fill, box);
}

function nodeToPath(ctx: CanvasRenderingContext2D, node: PathNode): void {
  for (const sub of node.subpaths) {
    const a = sub.anchors;
    if (!a.length) continue;
    ctx.moveTo(a[0].x, a[0].y);
    const count = sub.closed ? a.length : a.length - 1;
    for (let i = 0; i < count; i++) {
      const p = a[i];
      const q = a[(i + 1) % a.length];
      if (!p.hOut && !q.hIn) {
        ctx.lineTo(q.x, q.y);
      } else {
        const c1 = p.hOut ?? p;
        const c2 = q.hIn ?? q;
        ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, q.x, q.y);
      }
    }
    if (sub.closed) ctx.closePath();
  }
}

function drawArrow(ctx: CanvasRenderingContext2D, node: PathNode, atStart = false): void {
  const kind = atStart ? node.stroke.arrowStart : node.stroke.arrow;
  if (!kind || kind === "none") return;
  const scale = Number.isFinite(node.stroke.arrowScale) ? Math.min(1000, Math.max(10, node.stroke.arrowScale!)) / 100 : 1;
  const size = Math.max(6, node.stroke.width * 2.8) * scale;
  for (const sub of node.subpaths) {
    if (sub.closed || sub.anchors.length < 2) continue;
    const tip = atStart ? sub.anchors[0] : sub.anchors[sub.anchors.length - 1];
    const prev = atStart ? sub.anchors[1] : sub.anchors[sub.anchors.length - 2];
    const nearHandle = atStart ? tip.hOut ?? tip : tip.hIn ?? tip;
    const near = Math.hypot(nearHandle.x - tip.x, nearHandle.y - tip.y) > 0.01 ? nearHandle : prev;
    const ux = tip.x - near.x;
    const uy = tip.y - near.y;
    const len = Math.hypot(ux, uy) || 1;
    const u = { x: ux / len, y: uy / len };
    const n = { x: -u.y, y: u.x };
    const shift = arrowTipShift(node.stroke, size);
    const tx = tip.x + u.x * shift;
    const ty = tip.y + u.y * shift;
    const baseX = tx - u.x * size;
    const baseY = ty - u.y * size;
    ctx.beginPath();
    if (kind === "triangle") {
      ctx.moveTo(tx, ty);
      ctx.lineTo(baseX + n.x * size * 0.45, baseY + n.y * size * 0.45);
      ctx.lineTo(baseX - n.x * size * 0.45, baseY - n.y * size * 0.45);
      ctx.fillStyle = node.stroke.color;
      ctx.fill();
    } else if (kind === "diamond") {
      const midX = tx - u.x * size * 0.5;
      const midY = ty - u.y * size * 0.5;
      ctx.moveTo(tx, ty);
      ctx.lineTo(midX + n.x * size * 0.4, midY + n.y * size * 0.4);
      ctx.lineTo(baseX, baseY);
      ctx.lineTo(midX - n.x * size * 0.4, midY - n.y * size * 0.4);
      ctx.fillStyle = node.stroke.color;
      ctx.fill();
    } else {
      ctx.strokeStyle = node.stroke.color;
      ctx.lineWidth = node.stroke.width;
      ctx.moveTo(baseX + n.x * size * 0.5, baseY + n.y * size * 0.5);
      ctx.lineTo(tx, ty);
      ctx.lineTo(baseX - n.x * size * 0.5, baseY - n.y * size * 0.5);
      ctx.stroke();
    }
  }
}

function drawPathStroke(
  ctx: CanvasRenderingContext2D,
  doc: VexaDoc,
  node: PathNode,
  onImage: () => void,
  noBrush = false,
  stroke = node.stroke,
): void {
  if (!((stroke.kind !== "none" && stroke.width > 0) || stroke.brushId)) return;
  stroke = fitStrokeDash({ ...node, stroke });
  ctx.save();
  ctx.globalAlpha *= stroke.opacity;
  const brush = !noBrush && stroke.brushId ? brushById(doc, stroke.brushId) : undefined;
  const pattern = brushPattern(doc, brush);
  const painted = { ...node, stroke };
  const strokeStyle = fillPaint(ctx, doc, strokePaint(stroke), nodeBox(node));
  const alignLoops = brush ? null : strokeAlignLoops(node, stroke);
  if (alignLoops) {
    ctx.fillStyle = strokeStyle;
    ctx.beginPath();
    loopsToPath(ctx, alignLoops);
    ctx.fill("evenodd");
  } else if (brush && brush.kind === "calligraphic") {
    ctx.fillStyle = strokeStyle;
    for (const st of calligraphyStamps(node, brush)) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (brush && pattern) {
    const tileDoc: VexaDoc = { ...doc, nodes: pattern.nodes, root: pattern.root };
    for (const stamp of brushStamps(doc, node, brush)) {
      ctx.save();
      ctx.translate(stamp.x, stamp.y);
      ctx.rotate(stamp.angle);
      ctx.scale(stamp.sx, stamp.sy);
      ctx.translate(-pattern.w / 2, -pattern.h / 2);
      if (stamp.slice) {
        ctx.beginPath();
        ctx.rect(stamp.slice.x, 0, stamp.slice.w, pattern.h);
        ctx.clip();
      }
      for (const id of pattern.root) {
        const child = pattern.nodes[id];
        if (child) drawNode(ctx, tileDoc, child, onImage, undefined, undefined, false, true);
      }
      ctx.restore();
    }
  } else {
    const outline = widthOutline(painted);
    if (outline) {
      ctx.fillStyle = strokeStyle;
      ctx.beginPath();
      loopsToPath(ctx, outline);
      ctx.fill("nonzero");
    } else {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = stroke.width;
      ctx.lineJoin = stroke.join ?? "miter";
      ctx.lineCap = stroke.cap ?? "butt";
      ctx.setLineDash(stroke.dash);
      ctx.lineDashOffset = Number.isFinite(stroke.dashPhase) ? stroke.dashPhase! : 0;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }
    const arrowNode = stroke.kind === "linear" || stroke.kind === "radial"
      ? { ...painted, stroke: { ...stroke, color: strokeSolidColor(stroke) } }
      : painted;
    drawArrow(ctx, arrowNode);
    drawArrow(ctx, arrowNode, true);
  }
  ctx.restore();
}

/** 叠加外观：底层填充/描边绘制完之后，按数组顺序自底向上叠放。 */
function drawAppearance(ctx: CanvasRenderingContext2D, doc: VexaDoc, node: PathNode, onImage: () => void): void {
  for (const item of node.appearance ?? []) {
    if (!item.visible || item.opacity <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= item.opacity;
    if (item.blend && item.blend !== "normal") ctx.globalCompositeOperation = item.blend;
    if (item.kind === "fill") {
      if (item.fill && item.fill.kind !== "none") {
        ctx.beginPath();
        nodeToPath(ctx, node);
        ctx.globalAlpha *= item.fill.opacity;
        ctx.fillStyle = fillPaint(ctx, doc, item.fill, nodeBox(node));
        ctx.fill();
      }
    } else if (item.stroke) {
      drawPathStroke(ctx, doc, node, onImage, true, item.stroke);
    }
    ctx.restore();
  }
}

/** 轮廓模式（View > Outline）：只画几何线，不画填充、描边样式、效果、图片内容。 */
let outlineMode = false;
/** 单层轮廓：这些 id 的图层只画几何线，其他层照常预览。 */
let outlineIdSet: Set<string> = new Set();
/** 像素预览：整块画板按 1 文档像素出图，再最近邻放大。 */
let pixelPreview = false;

function drawOutline(ctx: CanvasRenderingContext2D, node: Node): void {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#20242c";
  ctx.fillStyle = "none";
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  if (node.kind === "path") {
    ctx.beginPath();
    nodeToPath(ctx, node);
    ctx.stroke();
  } else if (node.kind === "text") {
    const lay = textLayout(node);
    ctx.strokeRect(lay.box.x, lay.box.y, lay.box.w, lay.box.h);
    ctx.beginPath();
    ctx.moveTo(lay.box.x, lay.box.y);
    ctx.lineTo(lay.box.x + lay.box.w, lay.box.y + lay.box.h);
    ctx.moveTo(lay.box.x + lay.box.w, lay.box.y);
    ctx.lineTo(lay.box.x, lay.box.y + lay.box.h);
    ctx.stroke();
  } else {
    const b = nodeBox(node);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.moveTo(b.x + b.w, b.y);
    ctx.lineTo(b.x, b.y + b.h);
    ctx.stroke();
  }
  ctx.restore();
}

/** 像素预览离屏层：单张复用，尺寸变了才重建。 */
let pixelBuf: HTMLCanvasElement | null = null;

function acquirePixelBuf(w: number, h: number): HTMLCanvasElement {
  if (!pixelBuf) pixelBuf = document.createElement("canvas");
  if (pixelBuf.width !== w || pixelBuf.height !== h) {
    pixelBuf.width = w;
    pixelBuf.height = h;
  }
  return pixelBuf;
}

const fxLayers: HTMLCanvasElement[] = [];
let fxLayerIdx = 0;

/** 每帧复位，效果图层的复用游标。 */
export function resetFxLayers(): void {
  fxLayerIdx = 0;
}

function acquireFxLayer(w: number, h: number): HTMLCanvasElement {
  let cv = fxLayers[fxLayerIdx];
  if (!cv) {
    cv = document.createElement("canvas");
    fxLayers[fxLayerIdx] = cv;
  }
  fxLayerIdx++;
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  return cv;
}

/** 稳定抖动：同一个格子每帧偏移一致，缩放 / 拖动时晶体面与圆点都不闪。 */
function cellJitter(x: number, y: number, seed: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return v - Math.floor(v);
}

/**
 * 晶格化：先把整层缩成「格数」小图取平均色，给每格一个抖动的站点，
 * 逐格取最近站点的颜色，最后关掉插值放大 —— 得到大小不一的多边形晶面。
 */
function crystallizeInto(src: HTMLCanvasElement, step: number, out: HTMLCanvasElement): boolean {
  const gw = Math.max(2, Math.round(src.width / step));
  const gh = Math.max(2, Math.round(src.height / step));
  const low = document.createElement("canvas");
  low.width = gw;
  low.height = gh;
  const lctx = low.getContext("2d");
  const octx = out.getContext("2d");
  if (!lctx || !octx) return false;
  lctx.imageSmoothingEnabled = true;
  lctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, gw, gh);
  const lowData = lctx.getImageData(0, 0, gw, gh).data;

  const cell = document.createElement("canvas");
  cell.width = gw;
  cell.height = gh;
  const cctx = cell.getContext("2d");
  if (!cctx) return false;
  const imgData = cctx.createImageData(gw, gh);
  const pix = imgData.data;
  // 站点：格子中心加一点抖动（0.8 格以内），最近站点归属形成晶面
  const siteAt = (sx: number, sy: number) => {
    const jx = cellJitter(sx, sy, 1) - 0.5;
    const jy = cellJitter(sx, sy, 2) - 0.5;
    return [sx + 0.5 + jx * 0.8, sy + 0.5 + jy * 0.8] as const;
  };
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let best = 1e9;
      let bx = x;
      let by = y;
      for (let sy = Math.max(0, y - 1); sy <= Math.min(gh - 1, y + 1); sy++) {
        for (let sx = Math.max(0, x - 1); sx <= Math.min(gw - 1, x + 1); sx++) {
          const [px, py] = siteAt(sx, sy);
          const d = (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2;
          if (d < best) {
            best = d;
            bx = sx;
            by = sy;
          }
        }
      }
      const sampleX = Math.min(gw - 1, Math.max(0, Math.floor(siteAt(bx, by)[0])));
      const sampleY = Math.min(gh - 1, Math.max(0, Math.floor(siteAt(bx, by)[1])));
      const si = (sampleY * gw + sampleX) * 4;
      const di = (y * gw + x) * 4;
      pix[di] = lowData[si];
      pix[di + 1] = lowData[si + 1];
      pix[di + 2] = lowData[si + 2];
      pix[di + 3] = lowData[si + 3];
    }
  }
  cctx.putImageData(imgData, 0, 0);
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalCompositeOperation = "source-over";
  octx.globalAlpha = 1;
  octx.clearRect(0, 0, out.width, out.height);
  octx.imageSmoothingEnabled = false;
  octx.drawImage(cell, 0, 0, gw, gh, 0, 0, gw * step, gh * step);
  return true;
}

/**
 * 点状化：按格撒圆点，点的位置与半径都带一点抖动，颜色取该格的平均色。
 * 点与点之间留空，透明度来自原层 —— 底下画布能透出来。
 */
function pointillizeInto(src: HTMLCanvasElement, step: number, out: HTMLCanvasElement): boolean {
  const gw = Math.max(2, Math.round(src.width / step));
  const gh = Math.max(2, Math.round(src.height / step));
  const low = document.createElement("canvas");
  low.width = gw;
  low.height = gh;
  const lctx = low.getContext("2d");
  const octx = out.getContext("2d");
  if (!lctx || !octx) return false;
  lctx.imageSmoothingEnabled = true;
  lctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, gw, gh);
  const lowData = lctx.getImageData(0, 0, gw, gh).data;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalCompositeOperation = "source-over";
  octx.globalAlpha = 1;
  octx.clearRect(0, 0, out.width, out.height);
  octx.imageSmoothingEnabled = true;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const di = (y * gw + x) * 4;
      const a = lowData[di + 3];
      if (a < 6) continue;
      const cx = (x + 0.5 + (cellJitter(x, y, 3) - 0.5) * 0.6) * step;
      const cy = (y + 0.5 + (cellJitter(x, y, 4) - 0.5) * 0.6) * step;
      const r = step * (0.34 + cellJitter(x, y, 5) * 0.12);
      octx.fillStyle = `rgba(${lowData[di]},${lowData[di + 1]},${lowData[di + 2]},${a / 255})`;
      octx.beginPath();
      octx.arc(cx, cy, r, 0, Math.PI * 2);
      octx.fill();
    }
  }
  return true;
}

/**
 * 彩色半调：白纸上按四块印版（青 / 洋红 / 黄 / 黑）各自的网点角度排点，
 * 点半径由该处各通道的覆盖率决定，墨色乘算叠色，最后用对象轮廓裁形。
 */
function halftoneInto(
  src: HTMLCanvasElement,
  radiusPx: number,
  angles: number[],
  out: HTMLCanvasElement,
  shape: HalftoneShape = "round",
): boolean {
  const pitch = Math.max(4, radiusPx * 2);
  const W = src.width;
  const H = src.height;
  const gw = Math.max(1, Math.ceil(W / (pitch / 2)));
  const gh = Math.max(1, Math.ceil(H / (pitch / 2)));
  const low = document.createElement("canvas");
  low.width = gw;
  low.height = gh;
  const lctx = low.getContext("2d");
  const octx = out.getContext("2d");
  if (!lctx || !octx) return false;
  lctx.imageSmoothingEnabled = true;
  lctx.drawImage(src, 0, 0, W, H, 0, 0, gw, gh);
  const lowData = lctx.getImageData(0, 0, gw, gh).data;

  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  octx.clearRect(0, 0, out.width, out.height);
  octx.fillStyle = "#ffffff";
  octx.fillRect(0, 0, out.width, out.height);
  octx.globalCompositeOperation = "multiply";

  const rMax = pitch * 0.5;
  const span = Math.hypot(W, H) * 0.5 + pitch;
  for (let ch = 0; ch < 4; ch++) {
    const ang = ((angles[ch] ?? 0) * Math.PI) / 180;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const ink = HALFTONE_INK[ch];
    octx.fillStyle = `rgb(${ink[0]},${ink[1]},${ink[2]})`;
    for (let v = -span; v <= span; v += pitch) {
      for (let u = -span; u <= span; u += pitch) {
        const x = W / 2 + u * cos - v * sin;
        const y = H / 2 + u * sin + v * cos;
        if (x < -rMax || y < -rMax || x > W + rMax || y > H + rMax) continue;
        const lx = Math.min(gw - 1, Math.max(0, Math.floor((x * gw) / W)));
        const ly = Math.min(gh - 1, Math.max(0, Math.floor((y * gh) / H)));
        const di = (ly * gw + lx) * 4;
        if (lowData[di + 3] < 6) continue;
        const r = lowData[di] / 255;
        const g = lowData[di + 1] / 255;
        const b = lowData[di + 2] / 255;
        const k = 1 - Math.max(r, g, b);
        const den = 1 - k;
        let cov: number;
        if (den > 0.002) {
          cov = [(1 - r - k) / den, (1 - g - k) / den, (1 - b - k) / den, k][ch];
        } else {
          cov = 1;
        }
        const fill = Math.min(1, Math.max(0, cov));
        const rr = rMax * Math.sqrt(fill) * 1.02;
        if (rr < 0.5) continue;
        if (shape === "round") {
          octx.beginPath();
          octx.arc(x, y, rr, 0, Math.PI * 2);
          octx.fill();
        } else if (shape === "square") {
          // 方块：同面积，边长 = 圆面积开方
          const s = rr * 1.772;
          octx.fillRect(x - s / 2, y - s / 2, s, s);
        } else if (shape === "line") {
          // 线条：沿印版角度拉成短刃，宽度收窄、长度 = 直径
          octx.save();
          octx.translate(x, y);
          octx.rotate(ang + Math.PI / 2);
          const wide = rr * 2;
          const thick = rr * 0.9;
          octx.fillRect(-wide / 2, -thick / 2, wide, thick);
          octx.restore();
        } else {
          // 菱形：同面积，对角线 = 圆直径
          const d = rr * 1.414;
          octx.beginPath();
          octx.moveTo(x, y - d);
          octx.lineTo(x + d, y);
          octx.lineTo(x, y + d);
          octx.lineTo(x - d, y);
          octx.closePath();
          octx.fill();
        }
      }
    }
  }
  octx.globalCompositeOperation = "destination-in";
  octx.drawImage(src, 0, 0);
  octx.globalCompositeOperation = "source-over";
  return true;
}

/**
 * 带效果的对象先画到同尺寸离屏层，再整层套滤镜复合回来。
 * 这样投影取的是对象合并后的轮廓，而不是填充、描边各投一次。
 */function drawNodeWithEffects(
  ctx: CanvasRenderingContext2D,
  doc: VexaDoc,
  node: Node,
  onImage: () => void,
  view: View | undefined,
  size: { w: number; h: number } | undefined,
  hideOutside: boolean,
  noBrush: boolean,
): void {
  const fx = node.effects ?? [];
  const m = ctx.getTransform();
  const scale = Math.hypot(m.a, m.b) || 1;
  const cv = ctx.canvas;
  const layer = acquireFxLayer(cv.width, cv.height);
  const lctx = layer.getContext("2d");
  if (!lctx) return;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, layer.width, layer.height);
  lctx.setTransform(m);
  drawNode(lctx, doc, node, onImage, view, size, hideOutside, noBrush, true);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (node.blend && node.blend !== "normal") ctx.globalCompositeOperation = node.blend;
  // 羽化：把轮廓自己模糊一遍当遮罩，原图求交后边缘变软、内部照旧清晰
  const feather = featherOf(fx);
  let src = layer;
  if (feather && featherRadius(feather) > 0) {
    const soft = acquireFxLayer(cv.width, cv.height);
    const sctx = soft.getContext("2d");
    if (sctx) {
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = "source-over";
      sctx.clearRect(0, 0, soft.width, soft.height);
      sctx.filter = `blur(${featherRadius(feather) * scale}px)`;
      sctx.drawImage(layer, 0, 0);
      sctx.filter = "none";
      sctx.globalCompositeOperation = "source-in";
      sctx.drawImage(layer, 0, 0);
      sctx.globalCompositeOperation = "source-over";
      src = soft;
    }
  }
  // 马赛克：整层降采样到「网格格数」再关掉插值放大，得到对齐单元格的硬边色块
  const mosaic = mosaicOf(fx);
  if (mosaic && mosaicCell(mosaic) > 0 && src.width && src.height) {
    const step = Math.max(1, mosaicCell(mosaic) * scale);
    const gw = Math.max(1, Math.round(src.width / step));
    const gh = Math.max(1, Math.round(src.height / step));
    const small = document.createElement("canvas");
    small.width = gw;
    small.height = gh;
    const mctx = small.getContext("2d");
    if (mctx) {
      mctx.imageSmoothingEnabled = true;
      mctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, gw, gh);
      const block = acquireFxLayer(cv.width, cv.height);
      const bctx = block.getContext("2d");
      if (bctx) {
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.globalCompositeOperation = "source-over";
        bctx.clearRect(0, 0, block.width, block.height);
        bctx.imageSmoothingEnabled = false;
        bctx.drawImage(small, 0, 0, gw, gh, 0, 0, gw * step, gh * step);
        src = block;
      }
    }
  }
  // 晶格化：缩成格数小图取平均色，逐格取最近抖动站点的颜色，再关插值放大
  const crystallize = crystallizeOf(fx);
  if (crystallize && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (crystallizeInto(src, Math.max(2, pixelCell(crystallize.cell) * scale), out)) src = out;
  }
  // 点状化：按格撒带抖动的圆点，颜色取格子平均色，空隙透明
  const pointillize = pointillizeOf(fx);
  if (pointillize && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (pointillizeInto(src, Math.max(3, pixelCell(pointillize.cell) * scale), out)) src = out;
  }
  // 彩色半调：白纸上按四块印版的角度排网点，再用原层轮廓裁形
  const halftone = halftoneOf(fx);
  if (halftone && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (halftoneInto(src, Math.max(2, halftoneRadius(halftone) * scale), halftone.angles, out, halftone.shape)) src = out;
  }
  // 径向模糊：绕对象包围盒中心，按圆弧（旋转）或射线（缩放）拉出运动模糊
  const radial = radialBlurOf(fx);
  if (radial && src.width && src.height) {
    const b = nodeBox(node);
    const cxp = m.a * (b.x + b.w / 2) + m.c * (b.y + b.h / 2) + m.e;
    const cyp = m.b * (b.x + b.w / 2) + m.d * (b.y + b.h / 2) + m.f;
    const out = acquireFxLayer(cv.width, cv.height);
    if (radialBlurCanvas(src, out, { x: cxp, y: cyp }, radial)) src = out;
  }
  // 涂抹：整层换成乱线，最后用原层 alpha 裁形（负路径重叠允许向外冒）
  const scribble = scribbleOf(fx);
  if (scribble && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (scribbleCanvas(src, out, { ...scribble, width: scribbleWidth(scribble) }, scale)) src = out;
  }
  // 木刻：边缘先糊平，再把三个通道各压到 n 个色阶，得到套色硬边
  const cutout = cutoutOf(fx);
  if (cutout && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (cutoutCanvas(src, out, cutout, scale)) src = out;
  }
  // 水彩：糊一遍后提饱和、加纸纹、按亮度梯度压边缘
  const wc = watercolorOf(fx);
  if (wc && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (watercolorCanvas(src, out, wc, scale)) src = out;
  }
  // 干画笔：沿同向拉短笔触，再压色阶加干颗粒
  const db = dryBrushOf(fx);
  if (db && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (dryBrushCanvas(src, out, db, scale)) src = out;
  }
  // 海报边缘：压色阶后按亮度梯度描深色边，边可加粗
  const pe = posterEdgesOf(fx);
  if (pe && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (posterEdgesCanvas(src, out, pe, scale)) src = out;
  }
  // 塑料包装：轮廓处的高光脊 + 大块斜向高光带
  const pw = plasticWrapOf(fx);
  if (pw && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (plasticWrapCanvas(src, out, pw, scale)) src = out;
  }
  // 胶片颗粒：单色颗粒，亮部按「高光区域」减淡
  const fg = filmGrainOf(fx);
  if (fg && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (filmGrainCanvas(src, out, fg, scale)) src = out;
  }
  // 壁画：错位取平均色成短笔触块，撒灰泥颗粒
  const fr = frescoOf(fx);
  if (fr && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (frescoCanvas(src, out, fr, scale)) src = out;
  }
  // 粗糙蜡笔：沿斜向拖短笔触，纸纹凸起处漏白
  const rp = roughPastelsOf(fx);
  if (rp && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (roughPastelsCanvas(src, out, rp, scale)) src = out;
  }
  // 海绵：值噪声咬孔，孔边压深
  const sp = spongeOf(fx);
  if (sp && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (spongeCanvas(src, out, sp, scale)) src = out;
  }
  // 彩色铅笔：斜向排线 + 纸纹，颜色往纸白提
  const cp = coloredPencilOf(fx);
  if (cp && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (coloredPencilCanvas(src, out, cp, scale)) src = out;
  }
  // 底纹化：程序化砖 / 粗麻 / 帆布 / 砂岩
  const tx = texturizerOf(fx);
  if (tx && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (texturizerCanvas(src, out, tx, scale)) src = out;
  }
  // 涂抹棒：斜向反复拖色，亮部保留
  const ss = smudgeStickOf(fx);
  if (ss && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (smudgeStickCanvas(src, out, ss, scale)) src = out;
  }
  // 霓虹灯光：按 alpha 拉彩色辉光
  const ng = neonGlowOf(fx);
  if (ng && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (neonGlowCanvas(src, out, ng, scale)) src = out;
  }
  // 调色刀：斜向刀带整体拖色、刀口留脊光
  const pk = paletteKnifeOf(fx);
  if (pk && src.width && src.height) {
    const out = acquireFxLayer(cv.width, cv.height);
    if (paletteKnifeCanvas(src, out, pk, scale)) src = out;
  }
  ctx.filter = effectCss(fx, scale);
  ctx.drawImage(src, 0, 0);
  ctx.filter = "none";
  ctx.restore();
  // 内发光 = 轮廓内「实体减去模糊后的实体」：内部被抹掉，只剩贴着边的一圈，再按原轮廓裁形
  for (const g of innerGlows(fx)) {
    const out = acquireFxLayer(cv.width, cv.height);
    const octx = out.getContext("2d");
    if (!octx) break;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.globalCompositeOperation = "source-over";
    octx.clearRect(0, 0, out.width, out.height);
    octx.fillStyle = glowColor(g);
    octx.fillRect(0, 0, out.width, out.height);
    octx.globalCompositeOperation = "destination-out";
    octx.filter = `blur(${Math.max(0, glowBlur(g) * scale)}px)`;
    octx.drawImage(layer, 0, 0);
    octx.filter = "none";
    octx.globalCompositeOperation = "destination-in";
    octx.drawImage(layer, 0, 0);
    octx.globalCompositeOperation = "source-over";

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (node.blend && node.blend !== "normal") ctx.globalCompositeOperation = node.blend;
    ctx.drawImage(out, 0, 0);
    ctx.restore();
  }
}

function drawNode(
  ctx: CanvasRenderingContext2D,
  doc: VexaDoc,
  node: Node,
  onImage: () => void,
  view?: View,
  size?: { w: number; h: number },
  hideOutside = false,
  noBrush = false,
  skipFx = false,
  forceOutline = false,
): void {
  if (!node.visible) return;
  // 效果 > 变形：非破坏，画的时候才把几何折一次，原锚点不动
  node = warpedGeometry(node) as Node;
  if (view && size && !nodeVisible(doc, node, view, size.w, size.h, hideOutside)) return;
  const ol = forceOutline || outlineMode || outlineIdSet.has(node.id);
  if (ol) {
    if (node.kind === "group") {
      for (const id of node.children) {
        const child = doc.nodes[id];
        if (child) drawNode(ctx, doc, child, onImage, view, size, hideOutside, true, false, true);
      }
      return;
    }
    drawOutline(ctx, node);
    return;
  }
  if (!skipFx && node.effects && node.effects.length) {
    drawNodeWithEffects(ctx, doc, node, onImage, view, size, hideOutside, noBrush);
    return;
  }
  ctx.save();
  ctx.globalAlpha *= node.opacity;
  if (node.blend && node.blend !== "normal") ctx.globalCompositeOperation = node.blend;
  if (node.kind === "path") {
    ctx.beginPath();
    nodeToPath(ctx, node);
    if (node.fill.kind !== "none") {
      ctx.globalAlpha *= node.fill.opacity;
      ctx.fillStyle = fillPaint(ctx, doc, node.fill, nodeBox(node));
      ctx.fill();
      ctx.globalAlpha /= node.fill.opacity || 1;
    }
    drawPathStroke(ctx, doc, node, onImage, noBrush);
    drawAppearance(ctx, doc, node, onImage);
  } else if (node.kind === "text") {
    const lay = textLayout(node);
    const hs = (node.hScale ?? 100) / 100;
    const vs = (node.vScale ?? 100) / 100;
    const tracking = node.tracking ?? 0;
    const paintGlyphs = (paint: import("../core/types").Paint | null, stroke: import("../core/types").Stroke | null) => {
      if (!paint && !stroke) return;
      const stroking = !!stroke && stroke.kind !== "none" && stroke.width > 0;
      const painting = !!paint && paint.kind !== "none";
      if (!stroking && !painting) return;
      ctx.save();
      if (lay.mode === "area") {
        ctx.beginPath();
        ctx.rect(lay.box.x, lay.box.y, lay.box.w, lay.box.h);
        ctx.clip();
      }
      ctx.font = `${node.italic ? "italic " : ""}${node.bold ? "700 " : ""}${node.size}px ${node.font}`;
      if (stroking) {
        ctx.globalAlpha *= stroke.opacity ?? 1;
        ctx.strokeStyle = fillPaint(ctx, doc, strokePaint(stroke), lay.box);
        ctx.lineWidth = stroke.width;
        ctx.lineCap = stroke.cap ?? "butt";
        ctx.lineJoin = stroke.join ?? "miter";
        ctx.miterLimit = Math.min(500, Math.max(1, stroke.miterLimit ?? 10));
        ctx.setLineDash(stroke.dash ?? []);
        ctx.lineDashOffset = Number.isFinite(stroke.dashPhase) ? stroke.dashPhase! : 0;
      } else if (painting) {
        ctx.globalAlpha *= paint.opacity ?? 1;
        ctx.fillStyle = fillPaint(ctx, doc, paint, lay.box);
      }
      const emit = (ch: string, x: number, y: number) => {
        if (stroking) ctx.strokeText(ch, x, y);
        else ctx.fillText(ch, x, y);
      };
      if (lay.mode === "path") {
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        for (const c of lay.path?.chars ?? []) {
          if (!c.ch.trim()) continue;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.angle);
          ctx.scale(hs, vs);
          emit(c.ch, 0, 0);
          ctx.restore();
        }
      } else if (lay.vertical) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (const c of lay.vertical.chars) {
          if (!c.ch.trim()) continue;
          ctx.save();
          ctx.translate(c.x + (c.dx ?? 0), c.y + c.advance / 2 + (c.dy ?? 0));
          if (c.rotate) ctx.rotate(Math.PI / 2);
          ctx.scale(hs, vs);
          emit(c.ch, 0, 0);
          ctx.restore();
        }
      } else {
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        lay.lines.forEach((line) => {
          const chars = Array.from(line.text);
          const widths = chars.map((ch) => ctx.measureText(ch).width);
          const extra = line.extra ?? 0;
          const kern = node.kerning;
          ctx.save();
          ctx.translate(line.x, line.baseline);
          ctx.scale(hs, vs);
          if (tracking === 0 && extra === 0 && !kern) {
            emit(line.text, 0, 0);
          } else {
            // 逐字推进：字距 + 两端对齐拉伸 + 该字对的字偶距
            let x = 0;
            let prev = "";
            chars.forEach((ch, k) => {
              emit(ch, x, 0);
              x += widths[k] + tracking + extra + (prev ? kern?.[prev + ch] ?? 0 : 0);
              prev = ch;
            });
          }
          ctx.restore();
        });
      }
      ctx.restore();
    };

    paintGlyphs(node.fill.kind !== "none" ? node.fill : null, null);
    if (node.stroke) paintGlyphs(null, node.stroke);
    for (const item of node.appearance ?? []) {
      if (!item.visible) continue;
      ctx.save();
      ctx.globalAlpha *= item.opacity;
      if (item.blend && item.blend !== "normal") ctx.globalCompositeOperation = item.blend;
      if (item.kind === "fill" && item.fill) paintGlyphs(item.fill, null);
      else if (item.kind === "stroke" && item.stroke) paintGlyphs(null, item.stroke);
      ctx.restore();
    }

    const decor = textDecorationLines(node, lay);
    if (decor.length && node.fill.kind !== "none") {
      ctx.save();
      ctx.globalAlpha *= node.fill.opacity;
      ctx.strokeStyle = node.fill.color;
      ctx.lineWidth = 1;
      ctx.lineCap = "butt";
      for (const line of decor) {
        ctx.lineWidth = line.thickness;
        ctx.beginPath();
        ctx.moveTo(line.x1, line.y1);
        ctx.lineTo(line.x2, line.y2);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (lay.mode === "area" && lay.overflow) {
      const ox = lay.box.x + lay.box.w - 11;
      const oy = lay.box.y + lay.box.h - 11;
      ctx.fillStyle = "#e5484d";
      ctx.fillRect(ox - 3, oy - 0.6, 6, 1.2);
      ctx.fillRect(ox - 0.6, oy - 3, 1.2, 6);
    }
  } else if (node.kind === "image") {
    const img = getImage(node.src, onImage);
    if (img) ctx.drawImage(img, node.x, node.y, node.w, node.h);
  } else if (node.kind === "symbol") {
    const def = doc.symbols?.find((s) => s.id === node.symbolId);
    if (def) {
      const tempDoc: VexaDoc = { ...doc, nodes: def.nodes, root: def.root };
      const sx = node.w / Math.max(1, def.w);
      const sy = node.h / Math.max(1, def.h);
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.scale(sx, sy);
      for (const id of def.root) {
        const child = def.nodes[id];
        if (child) drawNode(ctx, tempDoc, child, onImage, undefined, undefined, false, noBrush);
      }
      ctx.restore();
    }
  } else {
    // 剪切蒙版：clip 子节点只提供裁切轮廓，本身不绘制
    const clipNode = node.clip ? doc.nodes[node.clip] : undefined;
    if (clipNode && clipNode.kind === "path") {
      ctx.beginPath();
      nodeToPath(ctx, clipNode);
      ctx.clip();
    }
    for (const id of node.children) {
      if (id === node.clip) continue;
      const child = doc.nodes[id];
      if (child) drawNode(ctx, doc, child, onImage, view, size, hideOutside, noBrush);
    }
  }
  ctx.restore();
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  doc: VexaDoc,
  state: RenderState,
  view: View,
): void {
  const accent = css("--accent", "#0f76d6");
  // 画板裁剪开启时，手柄中心落在板外的整颗都不画，避免沿着板边留下半个白方块。
  const chromeInside = (p: Pt) => state.hideOutsideBoards === false || !doc.artboards.length || pointInArtboards(doc, p);
  if (state.brushHover) {
    const bh = state.brushHover;
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1 / view.zoom;
    ctx.beginPath();
    ctx.arc(bh.x, bh.y, bh.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(bh.x, bh.y, Math.max(0.5, bh.r - 1 / view.zoom), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (state.eraser && state.eraser.points.length) {
    const pts = state.eraser.points;
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (pts.length > 1) {
      ctx.globalAlpha = 0.12;
      ctx.lineWidth = state.eraser.r * 2;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.2 / view.zoom;
    const last = pts[pts.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, state.eraser.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const selected = state.selected.map((id) => doc.nodes[id]).filter((n): n is Node => !!n);
  let box: Box | null = null;
  let inflate = 0;
  for (const n of selected) {
    const b = n.kind === "group" ? groupBox(doc, n) : nodeBox(warpedGeometry(n));
    if (b) box = unionBox(box, b);
    if (n.kind === "path" && n.stroke.kind !== "none" && n.stroke.width > 0) {
      inflate = Math.max(inflate, n.stroke.width / 2);
    }
    if (n.kind === "path" && n.appearance) {
      for (const ap of n.appearance) {
        if (ap.kind !== "stroke" || !ap.visible || !ap.stroke) continue;
        if (ap.stroke.kind === "none" || ap.stroke.width <= 0) continue;
        inflate = Math.max(inflate, ap.stroke.width / 2);
      }
    }
  }
  // 预览边界：选框沿描边外缘（叠加各外观层描边宽度）
  if (state.previewBounds && box && inflate > 0) {
    box = { x: box.x - inflate, y: box.y - inflate, w: box.w + inflate * 2, h: box.h + inflate * 2 };
  }

  if (box && state.tool !== "width") {
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.setLineDash([]);
    if (state.tool !== "direct") {
      const layout = handleLayout(box, view.zoom);
      // 旋转柄：顶边中点引一条 26px 的短线 + 圆形手柄
      if (chromeInside(layout.rotate)) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1 / view.zoom;
        ctx.beginPath();
        ctx.moveTo(layout.lineTop.x, layout.lineTop.y);
        ctx.lineTo(layout.rotate.x, layout.rotate.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(layout.rotate.x, layout.rotate.y, layout.rotSize / 2, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
      }

      const hs = layout.size;
      for (const h of layout.points) {
        if (!chromeInside(h.p)) continue;
        const p = h.p;
        ctx.fillStyle = css("--anchor", "#fff");
        ctx.fillRect(p.x - hs / 2, p.y - hs / 2, hs, hs);
        ctx.strokeStyle = css("--anchor-ink", "#1c1c22");
        ctx.strokeRect(p.x - hs / 2, p.y - hs / 2, hs, hs);
      }
    }
    ctx.restore();
  }

  // 缩放 / 旋转工具：画出参考点（十字 + 空心圆），默认落在选区中心
  if ((state.tool === "scale" || state.tool === "rotate") && box) {
    const anchor = state.scaleAnchor ?? { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.fillStyle = css("--paper", "#fff");
    ctx.lineWidth = 1.2 / view.zoom;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 4.2 / view.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const arm = 8 / view.zoom;
    ctx.beginPath();
    ctx.moveTo(anchor.x - arm, anchor.y);
    ctx.lineTo(anchor.x + arm, anchor.y);
    ctx.moveTo(anchor.x, anchor.y - arm);
    ctx.lineTo(anchor.x, anchor.y + arm);
    ctx.stroke();
    ctx.restore();
  }

  // 旋转工具：拖动中显示角度
  if (state.rotateHud) {
    const hud = state.rotateHud;
    ctx.save();
    ctx.font = `${13 / view.zoom}px "Microsoft YaHei", system-ui, sans-serif`;
    const tw = ctx.measureText(hud.text).width;
    const padX = 7 / view.zoom;
    const hgt = 22 / view.zoom;
    const w = tw + padX * 2;
    const x = hud.at.x + 14 / view.zoom;
    const y = hud.at.y - hgt - 10 / view.zoom;
    ctx.fillStyle = css("--ink", "#1c1c22");
    ctx.fillRect(x, y, w, hgt);
    ctx.fillStyle = css("--paper", "#fff");
    ctx.textBaseline = "middle";
    ctx.fillText(hud.text, x + padX, y + hgt / 2);
    ctx.restore();
  }

  // 渐变工具：选中单个渐变对象时显示轴线与色标手柄，可直接拖动
  if (state.tool === "gradient" && state.selected.length === 1) {
    const n = doc.nodes[state.selected[0]];
    if (n?.kind === "path" && (n.fill.kind === "linear" || n.fill.kind === "radial") && n.fill.grad) {
      const box = nodeBox(n);
      const axis = gradAxis(n.fill, box);
      if (axis) {
        const points = gradHandlePoints(n.fill, box);
        const stops = paintStops(n.fill);
        const hoverIndex = state.gradientHover?.nodeId === n.id ? state.gradientHover.index : -1;
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.1 / view.zoom;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash(n.fill.kind === "radial" ? [4 / view.zoom, 4 / view.zoom] : [6 / view.zoom, 4 / view.zoom]);
        ctx.beginPath();
        ctx.moveTo(axis.x1, axis.y1);
        ctx.lineTo(axis.x2, axis.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        points.forEach((q, i) => {
          const s = stops[i];
          if (!s || !chromeInside(q)) return;
          const hovered = i === hoverIndex;
          const r = (hovered ? 7.4 : 5.6) / view.zoom;
          ctx.beginPath();
          ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
          ctx.fillStyle = css("--paper", "#fff");
          ctx.fill();
          ctx.strokeStyle = hovered ? css("--accent", "#0f76d6") : css("--anchor-ink", "#1c1c22");
          ctx.lineWidth = (hovered ? 2 : 1) / view.zoom;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(q.x, q.y, 2.9 / view.zoom, 0, Math.PI * 2);
          ctx.fillStyle = stopCssColor(s);
          ctx.fill();
          if (stopAlpha(s) < 0.25) {
            ctx.beginPath();
            ctx.arc(q.x, q.y, 5.2 / view.zoom, 0, Math.PI * 2);
            ctx.strokeStyle = css("--anchor-ink", "#1c1c22");
            ctx.lineWidth = 0.7 / view.zoom;
            ctx.stroke();
          }
        });
        ctx.restore();
      }
    }
  }

  // 宽度工具：宽度点的左右手柄与悬停预览
  if (state.tool === "width") {
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.fillStyle = css("--anchor", "#fff");
    ctx.lineWidth = 1 / view.zoom;
    const unit = 1 / view.zoom;
    for (const n of selected) {
      if (n.kind !== "path" || n.stroke.kind === "none" || n.stroke.width <= 0) continue;
      for (const h of widthHandles(n)) {
        if (!chromeInside(h.center)) continue;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(h.left.x, h.left.y);
        ctx.lineTo(h.right.x, h.right.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(h.center.x, h.center.y, 2.1 * unit, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        const s = 4.6 * unit;
        for (const q of [h.left, h.right]) {
          if (!chromeInside(q)) continue;
          ctx.fillStyle = css("--anchor", "#fff");
          ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
          ctx.strokeStyle = accent;
          ctx.strokeRect(q.x - s / 2, q.y - s / 2, s, s);
        }
      }
    }
    const hover = state.widthHover;
    const hoverNode = hover ? doc.nodes[hover.nodeId] : undefined;
    if (hover && hoverNode && hoverNode.kind === "path") {
      const h = widthPreview(hoverNode, hover.t);
      if (h) {
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(h.left.x, h.left.y);
        ctx.lineTo(h.right.x, h.right.y);
        ctx.strokeStyle = accent;
        ctx.stroke();
        const r = 3.6 * unit;
        for (const q of [h.left, h.right]) {
          ctx.beginPath();
          ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(h.center.x, h.center.y, 2.4 * unit, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  if (state.tool === "direct") {
    for (const n of selected) {
      if (n.kind !== "path") continue;
      for (let si = 0; si < n.subpaths.length; si++) {
        const sub = n.subpaths[si];
        for (let ai = 0; ai < sub.anchors.length; ai++) {
          const a = sub.anchors[ai];
          if (!chromeInside(a)) continue;
          if (a.hIn || a.hOut) {
            ctx.strokeStyle = css("--handle", "#0f76d6");
            ctx.lineWidth = 1 / view.zoom;
            for (const h of [a.hIn, a.hOut]) {
              if (!h) continue;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(h.x, h.y);
              ctx.stroke();
              if (!chromeInside(h)) continue;
              ctx.beginPath();
              ctx.arc(h.x, h.y, 3 / view.zoom, 0, Math.PI * 2);
              ctx.fillStyle = css("--handle", "#0f76d6");
              ctx.fill();
            }
          }
          const picked = state.anchorSel?.some((r) => r.nodeId === n.id && r.si === si && r.ai === ai) ?? false;
          const s = (picked ? 9 : 6) / view.zoom;
          ctx.fillStyle = css("--anchor", "#fff");
          ctx.fillRect(a.x - s / 2, a.y - s / 2, s, s);
          ctx.strokeStyle = picked ? accent : css("--anchor-ink", "#1c1c22");
          ctx.lineWidth = (picked ? 2 : 1) / view.zoom;
          ctx.strokeRect(a.x - s / 2, a.y - s / 2, s, s);
        }
      }
    }
  }

  // 钢笔实时预览
  if (state.pen && state.pen.anchors.length) {
    const anchors = state.pen.anchors;
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5 / view.zoom;
    ctx.beginPath();
    const first = anchors[0];
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < anchors.length; i++) {
      const p = anchors[i - 1];
      const q = anchors[i];
      const c1 = p.hOut ?? p;
      const c2 = q.hIn ?? q;
      if (!p.hOut && !q.hIn) ctx.lineTo(q.x, q.y);
      else ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, q.x, q.y);
    }
    const last = anchors[anchors.length - 1];
    if (state.pen.hover) {
      const c1 = last.hOut ?? last;
      ctx.bezierCurveTo(c1.x, c1.y, state.pen.hover.x, state.pen.hover.y, state.pen.hover.x, state.pen.hover.y);
    }
    ctx.stroke();
    // 锚点小点
    for (const a of anchors) {
      ctx.beginPath();
      ctx.arc(a.x, a.y, 2.4 / view.zoom, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
    }
    if (state.pen.hover) {
      ctx.beginPath();
      ctx.arc(state.pen.hover.x, state.pen.hover.y, 3.2 / view.zoom, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.stroke();
    }
    // 长度手柄：首尾各一根短杆 + 空心圆，拖它拉长 / 缩短这一笔
    for (const h of penLengthHandles(anchors, view.zoom, state.pen.closed)) {
      ctx.beginPath();
      ctx.moveTo(h.anchor.x, h.anchor.y);
      ctx.lineTo(h.tip.x, h.tip.y);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2 / view.zoom;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(h.tip.x, h.tip.y, 3.6 / view.zoom, 0, Math.PI * 2);
      ctx.fillStyle = css("--canvas-bg", "#ffffff");
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4 / view.zoom;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 框选
  if (state.marquee) {
    ctx.save();
    ctx.fillStyle = css("--marquee", "rgba(15,118,214,0.12)");
    ctx.fillRect(state.marquee.x, state.marquee.y, state.marquee.w, state.marquee.h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1 / view.zoom;
    ctx.strokeRect(state.marquee.x, state.marquee.y, state.marquee.w, state.marquee.h);
    ctx.restore();
  }

  // 智能参考线
  if (state.snapGuides.length) {
    ctx.save();
    ctx.strokeStyle = css("--guide", "#24a2ff");
    ctx.lineWidth = 1 / view.zoom;
    for (const g of state.snapGuides) {
      ctx.beginPath();
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 悬停高亮
  if (state.hoverId && !state.selected.includes(state.hoverId)) {
    const n = doc.nodes[state.hoverId];
    if (n) {
      const b = n.kind === "group" ? groupBox(doc, n) : nodeBox(warpedGeometry(n));
      if (!b) return;
      ctx.save();
      ctx.strokeStyle = "rgba(15,118,214,0.55)";
      ctx.lineWidth = 1 / view.zoom;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    }
  }
}

/** 隔离模式下画一棵根子树：根内正常，根外压到 0.22 透明度；祖先组只为走进根而递归。 */
function drawIsolated(
  ctx: CanvasRenderingContext2D,
  doc: VexaDoc,
  id: string,
  iso: Set<string>,
  anc: Set<string>,
  onImage: () => void,
  cullView?: View,
  cullSize?: { w: number; h: number },
  hideOutside?: boolean,
): void {
  const n = doc.nodes[id];
  if (!n) return;
  if (iso.has(id)) {
    drawNode(ctx, doc, n, onImage, cullView, cullSize, hideOutside);
    return;
  }
  // 带剪切/混合的祖先组整组照常画，避免隔离后丢掉裁切与混合观感
  if (anc.has(id) && n.kind === "group" && !n.clip && !n.blend) {
    for (const c of n.children) drawIsolated(ctx, doc, c, iso, anc, onImage, cullView, cullSize, hideOutside);
    return;
  }
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * 0.22;
  drawNode(ctx, doc, n, onImage, cullView, cullSize, hideOutside);
  ctx.globalAlpha = prev;
}

export function renderScene(
  cv: HTMLCanvasElement,
  doc: VexaDoc,
  view: View,
  state: RenderState,
  dpr: number,
  size: { w: number; h: number },
): void {
  const ctx = ctxFor(cv, dpr);
  outlineMode = state.outline === true;
  outlineIdSet = new Set(outlineLayers(state.outlineIds ?? []));
  pixelPreview = state.pixel === true;
  const trim = state.trim === true;
  ctx.clearRect(0, 0, size.w, size.h);
  drawBackground(ctx, doc, view, state, size, dpr);

  cullBoxCache.clear();
  resetFxLayers();
  ctx.save();
  ctx.translate(view.panX, view.panY);
  ctx.scale(view.zoom, view.zoom);
  const hideOutside = (state.hideOutsideBoards !== false || trim) && doc.artboards.length > 0;

  const onImage = () => {
    renderScene(cv, doc, view, state, dpr, size);
  };
  const cullView = state.cull === false ? undefined : view;
  const cullSize = state.cull === false ? undefined : size;

  // 隔离模式：根内正常，根外压淡
  const isoSet = state.isolation ? new Set(state.isolation.ids) : null;
  const isoAnc = state.isolation ? new Set(state.isolation.ancestors) : null;

  // 像素预览：先把全部对象按 1 文档像素画进离屏层，再最近邻放大贴回来。
  // 这样放大后看到的是真正的像素方块，缩小时也按成品分辨率抗锯齿。
  const rect = pixelPreview ? pixelBufferRect(doc) : null;
  const bufSize = rect ? pixelBufferSize(rect) : null;
  let pixelDone = false;
  if (rect && bufSize) {
    const buf = acquirePixelBuf(bufSize.w, bufSize.h);
    const bctx = buf.getContext("2d");
    if (bctx) {
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.clearRect(0, 0, bufSize.w, bufSize.h);
      bctx.imageSmoothingEnabled = false;
      bctx.setTransform(1, 0, 0, 1, -rect.x, -rect.y);
      bctx.save();
      bctx.beginPath();
      for (const b of doc.artboards) bctx.rect(b.x, b.y, b.w, b.h);
      bctx.clip();
      for (const id of doc.root) {
        const n = doc.nodes[id];
        if (n) drawNode(bctx, doc, n, onImage, undefined, undefined, true);
      }
      bctx.restore();
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
      pixelDone = true;
    }
  }

  if (!pixelDone) {
    // 画板外内容裁掉，避免对象跑到灰色粘贴板上仍显示
    ctx.save();
    if (hideOutside) {
      ctx.beginPath();
      for (const b of doc.artboards) ctx.rect(b.x, b.y, b.w, b.h);
      ctx.clip();
    }
    ctx.globalCompositeOperation = state.overprint === true ? "multiply" : "source-over";
    for (const id of doc.root) {
      const n = doc.nodes[id];
      if (!n) continue;
      if (isoSet && isoAnc) drawIsolated(ctx, doc, id, isoSet, isoAnc, onImage, cullView, cullSize, hideOutside);
      else drawNode(ctx, doc, n, onImage, cullView, cullSize, hideOutside);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
  }

  const accent = css("--accent", "#0f76d6");

  // 画板工具：当前板的八个缩放柄
  if (state.tool === "artboard") {
    const b = doc.artboards.find((a) => a.id === state.activeBoardId) ?? doc.artboards[0];
    if (b) {
      const l = handleLayout(b, view.zoom);
      const s = 6 / view.zoom;
      for (const h of l.points) {
        ctx.fillStyle = css("--paper", "#fff");
        ctx.fillRect(h.p.x - s / 2, h.p.y - s / 2, s, s);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1 / view.zoom;
        ctx.strokeRect(h.p.x - s / 2, h.p.y - s / 2, s, s);
      }
    }
  }

  if (pixelGridOn(view.zoom, state.pixelGrid === true, pixelPreview)) drawPixelGrid(ctx, doc, view, size);

  // 选择框、锚点、框选、悬停同样不越过画板边界，
  // 否则对象被裁掉后只剩一圈手柄浮在粘贴板上，仍像“内容露出来了”。
  ctx.save();
  if (hideOutside) {
    ctx.beginPath();
    for (const b of doc.artboards) ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
  }
  drawOverlay(ctx, doc, state, view);
  ctx.restore();

  ctx.restore();

  // 画板名（屏幕坐标）；修剪视图只要成品，不画这些辅助标注
  if (!trim) {
    ctx.save();
    ctx.font = `500 11px ${css("--font-ui", "Segoe UI")}`;
    ctx.fillStyle = css("--text-3", "#8f8f9c");
    for (const b of doc.artboards) {
      const p = docToScreen(view, b.x, b.y);
      ctx.fillText(b.name, p.x, p.y - 8);
    }
    ctx.restore();
  }

  // 空画板提示（屏幕坐标，居中在画板上）
  if (state.emptyHint && doc.root.length === 0) {
    const b = doc.artboards.find((a) => a.id === state.activeBoardId) ?? doc.artboards[0];
    if (b) {
      const c = docToScreen(view, b.x + b.w / 2, b.y + b.h / 2);
      ctx.save();
      ctx.font = `400 12.5px ${css("--font-ui", "Segoe UI")}`;
      ctx.fillStyle = css("--text-3", "#8f8f9c");
      ctx.textAlign = "center";
      ctx.fillText(state.emptyHint, c.x, c.y);
      ctx.restore();
    }
  }
}

/** 像素网格：放大到能看见单个像素时，按 1 文档像素画淡灰格子（只在屏幕，不进导出）。 */
function drawPixelGrid(ctx: CanvasRenderingContext2D, doc: VexaDoc, view: View, size: { w: number; h: number }): void {
  const rect = pixelBufferRect(doc);
  if (!rect) return;
  const a = screenToDoc(view, 0, 0);
  const b = screenToDoc(view, size.w, size.h);
  const l = Math.max(rect.x, Math.ceil(a.x));
  const r = Math.min(rect.x + rect.w, Math.floor(b.x));
  const t = Math.max(rect.y, Math.ceil(a.y));
  const bo = Math.min(rect.y + rect.h, Math.floor(b.y));
  if (!(r > l) || !(bo > t)) return;
  ctx.save();
  ctx.beginPath();
  for (const bd of doc.artboards) ctx.rect(bd.x, bd.y, bd.w, bd.h);
  ctx.clip();
  ctx.strokeStyle = "rgba(20,20,30,0.16)";
  ctx.lineWidth = 1 / view.zoom;
  ctx.beginPath();
  const cap = 4000;
  let n = 0;
  for (let x = l; x <= r && n < cap; x++, n++) {
    const sx = x + 0.5 / view.zoom;
    ctx.moveTo(sx, t);
    ctx.lineTo(sx, bo);
  }
  for (let y = t; y <= bo && n < cap; y++, n++) {
    const sy = y + 0.5 / view.zoom;
    ctx.moveTo(l, sy);
    ctx.lineTo(r, sy);
  }
  ctx.stroke();
  ctx.restore();
}

/** 命中检测用：把一条路径的子路径拍平成折线。 */
export function polylineOf(node: PathNode): Pt[][] {
  return node.subpaths.map((s) => flatten(s));
}
