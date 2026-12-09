/** 画布：指针交互 + 直接重绘。视口状态由外层持有，这里只算坐标与手势。 */
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent as RPointerEvent } from "react";
import { anchorAt, type AnchorRef, type Artboard, type Paint, type PathNode, type Pt, type Stroke, type VexaDoc } from "../core/types";
import { anchorsInBox } from "../core/anchorOps";
import { addNode, circlePath, dragHandle, ellipsePath, findAnchor, findSegment, insertAnchorOnSegment, newId, nudgeAnchors, rectPath, removeNode } from "../core/docOps";
import { circleFromDrag, circleThroughThree, constrain45 } from "../core/circle";
import { shapeFromDrag } from "../core/shapes";
import { cornersFromDrag, ellipseFromDrag, rectFromDrag, resizeFromCenter } from "../core/gestures";
import { selectionBox } from "../core/vectorOps";
import { translateNode, scaleNodes, rotateNodesAround, shearNodesAround, clampSkewAngle, splitPathAtPoint, segmentPoint, smoothPathNear, makeSmoothLimits, freehandAnchors, type SmoothLimit } from "../core/vectorOps";
import { boxOfPoints, nodeBox, unionBox, type Box } from "../core/geom";
import { gradAxis, gradHandlePoints, paintStops, toLinearGradient } from "../core/paint";
import { snapBox, snapPointTo, type SnapSettings } from "../core/snap";
import { erasePathNode } from "../core/eraser";
import { nearestOnNode, normalizeWidthPoints, removeWidthPoint, setWidthPoint, widthHandles } from "../core/width";
import { nodeInArtboards, pointInArtboards } from "../core/artboards";
import { pickTop, pickInList, boxSelect, boxSelectIn, groupBox } from "../engine/pick";
import {
  ancestorChain,
  canIsolate,
  crumbTarget,
  isolationCrumbs,
  selectableRoots,
  subtreeIds,
} from "../core/isolation";
import { hitHandle, resizeAnchor, type HandleId } from "../engine/handles";
import { hitPenHandle, penDragPoint, penLengthHandles, type PenLengthHandle } from "../core/pen";
import { renderScene, type PenState, type RenderState, type ToolId } from "../engine/render";
import { screenToDoc, zoomAt, type View } from "../engine/view";
import type { DocStore } from "../stores/docStore";
import type { VexaSettings } from "../stores/settings";
import Rulers, { RULER_SIZE } from "./Rulers";
import Guides from "./Guides";
import { guideAt, moveGuide, removeGuide } from "../core/guides";
import "./CanvasView.css";

interface Props {
  doc: VexaDoc;
  version: number;
  tool: ToolId;
  selected: string[];
  view: View;
  store: DocStore;
  spaceHeld: boolean;
  newFill: Paint;
  newStroke: Stroke;
  shapeOpts?: { radius?: number; sides?: number; points?: number; inner?: number };
  /** 圆形工具：第一点作为圆心 */
  circleFromCenter?: boolean;
  /** 橡皮直径（屏幕 CSS px） */
  eraserRadius?: number;
  /** 画板辅助网格 */
  grid?: boolean;
  /** 画板标尺（Ctrl+R） */
  rulers?: boolean;
  /** 参考线显示开关（视图级） */
  guidesVisible?: boolean;
  /** 参考线锁定后不可拖动 */
  guidesLocked?: boolean;
  /** 参考线拖动结束，外层可提示或落盘 */
  onGuideCommit?: () => void;
  /** 从标尺拖出新参考线：axis 为 x 是竖线 */
  onCreateGuide?: (axis: "x" | "y", pos: number) => void;
  /** 文档单位（标尺与数值换算）。 */
  unit?: VexaSettings["unit"];
  /** 透明网格：画板纸面换成棋盘格。 */
  transparentGrid?: boolean;
  /** 拖动吸附整像素 */
  snap?: boolean;
  /** 缩放时缩放描边与效果 */
  scaleStrokes?: boolean;
  /** 吸附到锚点/边 */
  snapPoint?: boolean;
  /** 吸附到 16px 网格 */
  snapGrid?: boolean;
  /** 吸附到整像素 */
  snapPixel?: boolean;
  /** 预览边界：选框沿描边外缘 */
  previewBounds?: boolean;
  outline?: boolean;
  /** 单层轮廓：这些图层只画几何线 */
  outlineIds?: string[];
  /** 像素预览 */
  pixel?: boolean;
  /** 修剪视图 */
  trim?: boolean;
  /** 叠印预览：对象按正片叠底合成 */
  overprint?: boolean;
  /** 像素网格（≥500% 生效） */
  pixelGrid?: boolean;
  /** 空画板提示，null 表示不显示 */
  emptyHint?: string | null;
  /** 当前画板 */
  activeBoardId?: string;
  onSelect: (ids: string[]) => void;
  /** 吸管：把取到的填充/描边设为当前绘图样式 */
  onSamplePaint?: (fill: Paint | null, stroke: Stroke | null) => void;
  /** 缩放 / 旋转工具拖完后的角度回报（供「再次变换」记住上一次） */
  onRotated?: (deg: number) => void;
  onView: (v: View) => void;
  onCursor: (p: Pt | null) => void;
  onSize: (w: number, h: number) => void;
  onBoardIndex: (i: number) => void;
  /** 右键：在屏幕坐标处打开对象菜单 */
  onContext?: (x: number, y: number) => void;
  /** 直接选择当前选中的锚点 */
  onAnchorSelection?: (refs: AnchorRef[]) => void;
  /** 外部动作（连接锚点）后清空锚点选择 */
  anchorReset?: number;
  /** 隔离模式：只正常显示这个组，其余对象变淡；null 表示未隔离 */
  isolationRoot?: string | null;
  /** 进/退隔离模式（传 null 退出，传组 id 进入该组） */
  onIsolation?: (id: string | null) => void;
  /** 双击组进入隔离；不传则沿用旧行为 */
  dblClickIsolate?: boolean;
}

type Drag =
  | { kind: "move"; before: string; last: Pt; ids: string[]; start: Pt; startBox: Box | null; applied: Pt }  | { kind: "marquee"; start: Pt; anchorIds?: string[]; anchorBase?: AnchorRef[] }
  | { kind: "pan"; startScreen: Pt; startView: View }
  | { kind: "anchor"; before: string; last: Pt; refs: AnchorRef[]; part: "anchor" | "hIn" | "hOut" }
  | { kind: "text"; start: Pt; last: Pt }
  | { kind: "create"; shape: "rect" | "ellipse" | "circle" | "roundrect" | "polygon" | "star"; start: Pt; id: string; before: string; fromCenter?: boolean; second?: Pt; last?: Pt; invalid?: boolean }
  | { kind: "resize"; before: string; ids: string[]; startBox: Box; anchor: Pt; handle: HandleId }
  | { kind: "skew"; before: string; ids: string[]; startBox: Box; handle: HandleId; center: Pt; start: Pt; axis: "x" | "y"; sign: 1 | -1; appliedTan: number }
  | { kind: "rotate"; before: string; ids: string[]; center: Pt; startAngle: number; applied: number }
  | { kind: "scale"; before: string; ids: string[]; anchor: Pt; start: Pt; box: Box; appliedX: number; appliedY: number }
  | { kind: "rotate-tool"; before: string; ids: string[]; anchor: Pt; startAngle: number; applied: number }
  | { kind: "pen"; before: string }
  | { kind: "pen-length"; handle: PenLengthHandle; orig: Pt; start: Pt; index: number }
  | { kind: "line"; before: string; id: string; start: Pt }
  | { kind: "pencil"; before: string; id: string; points: Pt[]; last: Pt }
  | { kind: "width"; before: string; id: string; t: number; side: "left" | "right" | "both"; normal: Pt; center: Pt; base: number }
  | { kind: "gradient"; before: string; start: Pt; ids: string[] }
  | { kind: "grad-stop"; before: string; id: string; index: number; box: Box; axis: { x1: number; y1: number; x2: number; y2: number } }
  | { kind: "eraser"; before: string; points: Pt[]; last: Pt; r: number; targets: string[] }
  | { kind: "smooth"; before: string; last: Pt; limits: Map<string, SmoothLimit> }
  | { kind: "board-move"; before: string; last: Pt; index: number }
  | { kind: "board-resize"; before: string; index: number; orig: Artboard; handle: HandleId }
  | { kind: "board-create"; before: string; start: Pt; index: number }
  | { kind: "guide"; before: string; id: string; axis: "x" | "y" };

const boardCursor = (h: HandleId): string =>
  h === "n" || h === "s" ? "ns-resize" : h === "e" || h === "w" ? "ew-resize" : h === "nw" || h === "se" ? "nwse-resize" : "nesw-resize";

function pointsAlong(a: Pt, b: Pt, step: number): Pt[] {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const count = Math.max(1, Math.ceil(dist / Math.max(2, step)));
  const out: Pt[] = [];
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return out;
}

export default function CanvasView(props: Props) {
  const { doc, version, tool, selected, view, store, spaceHeld } = props;

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const dragRef = useRef<Drag | null>(null);
  const [guideDragId, setGuideDragId] = useState<string | null>(null);
  const marqueeRef = useRef<Box | null>(null);
  const hoverRef = useRef<string | null>(null);
  const penRef = useRef<PenState | null>(null);
  const eraserRef = useRef<RenderState["eraser"]>(null);
  const cursorRef = useRef<Pt | null>(null);
  const widthHoverRef = useRef<RenderState["widthHover"]>(null);
  const gradientHoverRef = useRef<RenderState["gradientHover"]>(null);
  const anchorSelRef = useRef<AnchorRef[]>([]);
  const circlePendingRef = useRef<{ first: Pt; fromCenter: boolean } | null>(null);
  /** 缩放工具参考点：Alt+点按设定，切工具或换选区后回到选区中心 */
  const scaleAnchorRef = useRef<Pt | null>(null);
  /** 旋转工具拖动中的角度提示 */
  const rotateHudRef = useRef<{ at: Pt; text: string } | null>(null);
  const guidesRef = useRef<RenderState["snapGuides"]>([]);
  const propsRef = useRef(props);
   const rafRef = useRef(0);
  const viewRef = useRef<View>(view);
  const wheelCommitRef = useRef<number | undefined>(undefined);
  propsRef.current = props;
  viewRef.current = view;

  /** 隔离模式下可拾取的一层对象；未隔离时为 null。 */
  const isoScope = (d: VexaDoc): string[] | null => selectableRoots(d, propsRef.current.isolationRoot ?? null);
  const pickScope = (d: VexaDoc, p: Pt, tol: number, deep: boolean): string | null => {
    const scope = isoScope(d);
    return scope ? pickInList(d, scope, p, tol, deep) : pickTop(d, p, tol, deep);
  };
  const crumbs = useMemo(() => (props.isolationRoot ? isolationCrumbs(doc, props.isolationRoot, doc.artboards.find((b) => b.id === props.activeBoardId)?.name) : []), [doc, props.isolationRoot, props.activeBoardId]);
  const isoActive = !!props.isolationRoot && !!doc.nodes[props.isolationRoot];

  useEffect(() => {
    if (tool !== "circle") circlePendingRef.current = null;
  }, [tool]);

  useEffect(() => {
    // 缩放 / 旋转共用同一个参考点；换到别的工具才清掉
    if (tool !== "scale" && tool !== "rotate") scaleAnchorRef.current = null;
  }, [tool]);
  useEffect(() => {
    scaleAnchorRef.current = null;
    rotateHudRef.current = null;
  }, [selected.join(",")]);

  useEffect(() => {
    const w = wrapRef.current;
    if (!w) return;
    if (tool === "scale") w.style.cursor = selected.length ? "nwse-resize" : "crosshair";
    else if (tool === "rotate") w.style.cursor = "crosshair";
    else if (w.style.cursor === "nwse-resize" || w.style.cursor === "crosshair") w.style.cursor = "";
  }, [tool, selected.length]);


  const drawNow = useCallback(() => {
    const cv = canvasRef.current;
    const s = sizeRef.current;
    if (!cv || !s.w) return;
    const p = propsRef.current;
    const state: RenderState = {
      selected: p.selected,
      tool: p.tool,
      scaleAnchor: p.tool === "scale" || p.tool === "rotate" ? scaleAnchorRef.current : null,
      rotateHud: rotateHudRef.current,
      pen: penRef.current,
      marquee: marqueeRef.current,
      hoverId: hoverRef.current,
      snapGuides: guidesRef.current,
      showGrid: p.grid !== false,
      transparentGrid: p.transparentGrid === true,
      previewBounds: p.previewBounds === true,
      outline: p.outline === true,
      outlineIds: p.outlineIds,
      pixel: p.pixel === true,
      trim: p.trim === true,
      pixelGrid: p.pixelGrid === true,
      overprint: p.overprint === true,
      emptyHint: p.emptyHint ?? null,
      activeBoardId: p.activeBoardId,
      eraser: eraserRef.current,
      brushHover:
        p.tool === "eraser" && !dragRef.current && cursorRef.current
          ? { x: cursorRef.current.x, y: cursorRef.current.y, r: (p.eraserRadius ?? 24) / 2 / viewRef.current.zoom }
          : null,
      widthHover: widthHoverRef.current,
      gradientHover: gradientHoverRef.current,
      anchorSel: anchorSelRef.current,
      isolation: p.isolationRoot && p.doc.nodes[p.isolationRoot]
        ? {
            rootId: p.isolationRoot,
            ids: subtreeIds(p.doc, p.isolationRoot),
            ancestors: ancestorChain(p.doc, p.isolationRoot).slice(0, -1),
          }
        : null,
    };
    renderScene(cv, p.doc, viewRef.current, state, s.dpr, { w: s.w, h: s.h });
    // 调试观测点：当前钢笔草稿的锚点数与手柄尖端（屏幕坐标），给真机验收脚本读
    const wrap = wrapRef.current;
    if (wrap) {
      const vv = viewRef.current;
      wrap.dataset.view = JSON.stringify({ zoom: vv.zoom, panX: vv.panX, panY: vv.panY });
      const sb = selectionBox(p.doc, state.selected);
      if (sb) wrap.dataset.sel = JSON.stringify({ x: sb.x, y: sb.y, w: sb.w, h: sb.h });
      else delete wrap.dataset.sel;
      const pen = penRef.current;
      if (pen && pen.anchors.length) {
        const v = viewRef.current;
        const tips = penLengthHandles(pen.anchors, v.zoom, pen.closed).map((h) => ({
          side: h.side,
          x: Math.round(h.tip.x * v.zoom + v.panX),
          y: Math.round(h.tip.y * v.zoom + v.panY),
        }));
        wrap.dataset.pen = JSON.stringify({ n: pen.anchors.length, tips, pts: pen.anchors.map((a) => ({ x: Math.round(a.x), y: Math.round(a.y) })) });
      } else if (wrap.dataset.pen) {
        delete wrap.dataset.pen;
      }
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !circlePendingRef.current) return;
      circlePendingRef.current = null;
      drawNow();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawNow]);

  // 指针高频移动时合并到一帧画一次，避免一移动就全场景重绘
  const draw = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      drawNow();
    });
  }, [drawNow]);

  const applyAnchorSel = useCallback(
    (list: AnchorRef[]) => {
      anchorSelRef.current = list;
      propsRef.current.onAnchorSelection?.(list);
      draw();
    },
    [draw],
  );

  // 工具切换或重新挂载时同步锚点选择
  useEffect(() => {
    propsRef.current.onAnchorSelection?.(anchorSelRef.current);
  }, [props.tool]);

  // 连接锚点后由外层发起清空
  useEffect(() => {
    if (anchorSelRef.current.length) applyAnchorSel([]);
  }, [applyAnchorSel, props.anchorReset]);

  // 切换对象或文档变化后，丢掉已经失效的锚点引用
  useEffect(() => {
    if (props.tool !== "direct") {
      if (anchorSelRef.current.length) applyAnchorSel([]);
      return;
    }
    const current = anchorSelRef.current;
    if (!current.length) return;
    const valid = current.filter((r) => {
      if (!props.selected.includes(r.nodeId)) return false;
      const node = props.doc.nodes[r.nodeId];
      return !!node && node.kind === "path" && !!node.subpaths[r.si]?.anchors[r.ai];
    });
    if (valid.length !== current.length) applyAnchorSel(valid);
  }, [applyAnchorSel, props.doc, props.selected, props.tool, props.version]);

  // 锚点被选中时，方向键只推锚点，不再推整个对象
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (propsRef.current.tool !== "direct" || !anchorSelRef.current.length) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const step = e.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowLeft") dx = -step;
      else if (e.key === "ArrowRight") dx = step;
      else if (e.key === "ArrowUp") dy = -step;
      else if (e.key === "ArrowDown") dy = step;
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
      store.commit((d) => {
        nudgeAnchors(d, anchorSelRef.current, dx, dy);
      });
      draw();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [draw, store]);

  /** 高频平移 / 缩放：只改视口对象并重绘画布，不惊动 React 壳层。 */
  const applyView = useCallback(
    (next: View) => {
      const v = viewRef.current;
      v.zoom = next.zoom;
      v.panX = next.panX;
      v.panY = next.panY;
      draw();
    },
    [draw],
  );

  const commitView = useCallback(() => {
    window.clearTimeout(wheelCommitRef.current);
    wheelCommitRef.current = window.setTimeout(() => {
      propsRef.current.onView({ ...viewRef.current });
    }, 120);
  }, []);

  const commitViewNow = useCallback(() => {
    window.clearTimeout(wheelCommitRef.current);
    propsRef.current.onView({ ...viewRef.current });
  }, []);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    window.clearTimeout(wheelCommitRef.current);
  }, []);

  // 尺寸自适应
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
      sizeRef.current = { w: r.width, h: r.height, dpr };
      const cv = canvasRef.current;
      if (cv) {
        cv.width = Math.round(r.width * dpr);
        cv.height = Math.round(r.height * dpr);
      }
      propsRef.current.onSize(r.width, r.height);
      draw();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [draw]);

  // 任何状态变化都重绘
  useEffect(() => {
    draw();
  }, [draw, doc, version, view, selected, tool, props.grid, props.snap, props.emptyHint, props.activeBoardId, props.transparentGrid, props.unit, props.guidesVisible, props.guidesLocked, props.outline, props.outlineIds, props.pixel, props.trim, props.pixelGrid, props.previewBounds, props.overprint, props.isolationRoot]);

  // 拖拽 / 连续编辑走 live：这里直接收通知重绘，不依赖父组件版本号。
  useEffect(() => store.subscribeCanvas(draw), [store.subscribeCanvas, draw]);

  useEffect(() => {
    hoverRef.current = null;
    widthHoverRef.current = null;
    gradientHoverRef.current = null;
  }, [tool]);

  // 滚轮：Ctrl 缩放、其余平移
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = wrap.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.0016);
        applyView(zoomAt(viewRef.current, sx, sy, viewRef.current.zoom * factor));
      } else {
        applyView({
          ...viewRef.current,
          panX: viewRef.current.panX - e.deltaX,
          panY: viewRef.current.panY - e.deltaY,
        });
      }
      commitView();
    };
    wrap.addEventListener("wheel", onWheel, { passive: false });
    return () => wrap.removeEventListener("wheel", onWheel);
  }, [applyView, commitView]);

  // 离开时清掉光标坐标
  useEffect(() => {
    return () => propsRef.current.onCursor(null);
  }, []);

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = wrapRef.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };

  const docPt = (e: { clientX: number; clientY: number }): Pt => {
    const s = local(e);
    return screenToDoc(propsRef.current.view, s.x, s.y);
  };

  const tol = () => 5 / propsRef.current.view.zoom;

  const hitAnchor = (ids: string[], p: Pt) => {
    const t = tol();
    for (const id of ids) {
      const n = propsRef.current.doc.nodes[id];
      if (!n || n.kind !== "path") continue;
      const hit = findAnchor(n, p.x, p.y, Math.max(3 / propsRef.current.view.zoom, t));
      if (hit) return { node: n, ...hit };
    }
    return null;
  };

  /* ---------------- 钢笔 ---------------- */

  const penCommit = () => {
    const pen = penRef.current;
    penRef.current = null;
    if (!pen || pen.anchors.length < 2) {
      draw();
      return;
    }
    const anchors = pen.anchors.map((a) => ({ ...a }));
    const fill = { ...propsRef.current.newFill };
    store.commit((doc2) => {
      const id = newId(doc2);
      const node: PathNode = {
        kind: "path",
        id,
        name: "路径",
        subpaths: [{ anchors, closed: pen.closed }],
        fill,
        stroke: { ...propsRef.current.newStroke },
        opacity: 1,
        visible: true,
        locked: false,
      };
      addNode(doc2, node);
    });
    draw();
  };

  /* ---------------- 指针 ---------------- */

  // 钢笔：回车结束开放路径，Esc 取消当前未落地的路径
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (propsRef.current.tool !== "pen" || !penRef.current) return;
      if (e.key === "Enter") {
        penRef.current.closed = false;
        penCommit();
      } else if (e.key === "Backspace") {
        // 回退上一个锚点；退光就放弃这一笔
        e.preventDefault();
        const pen = penRef.current;
        pen.anchors.pop();
        if (!pen.anchors.length) penRef.current = null;
        draw();
      } else if (e.key === "Escape") {
        penRef.current = null;
        draw();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draw]);

  // 拖拽中按 Esc：原地回滚到按下前快照（不进撤销栈），并拦住后续的“取消选择”
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const dg = dragRef.current as { before?: string } | null;
      if (!dg || !dg.before) return;
      e.preventDefault();
      e.stopPropagation();
      store.restore(dg.before);
      dragRef.current = null;
      marqueeRef.current = null;
      eraserRef.current = null;
      draw();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [store, draw]);

  // 切走钢笔时丢弃未完成的预览
  useEffect(() => {
    if (tool !== "pen" && penRef.current) {
      penRef.current = null;
      draw();
    }
  }, [tool, draw]);

  /** 选区包围盒：组用 groupBox 递归。 */
  const boxOfIds = (ids: string[], d = propsRef.current.doc): Box | null => {
    let box: Box | null = null;
    for (const id of ids) {
      const n = d.nodes[id];
      if (!n) continue;
      box = unionBox(box, n.kind === "group" ? groupBox(d, n) ?? nodeBox(n) : nodeBox(n));
    }
    return box;
  };

  /** 宽度工具：找最近的可调描边路径。 */
  const widthTargetAt = (d: VexaDoc, p: Pt, zoom: number) => {
    let best: { id: string; node: PathNode; t: number; point: Pt; tangent: Pt; dist: number } | null = null;
    for (const id of Object.keys(d.nodes)) {
      const n = d.nodes[id];
      if (n.kind !== "path" || !n.visible || n.locked) continue;
      if (n.stroke.kind === "none" || n.stroke.width <= 0) continue;
      const hit = nearestOnNode(n, p);
      if (!hit) continue;
      const maxF = normalizeWidthPoints(n.stroke.widthPoints).reduce((m, q) => Math.max(m, q.left, q.right), 1);
      const tol = 8 / zoom + n.stroke.width * maxF / 2;
      if (hit.distance > tol) continue;
      if (!best || hit.distance < best.dist) {
        best = { id, node: n, t: hit.t, point: hit.point, tangent: hit.tangent, dist: hit.distance };
      }
    }
    return best;
  };

  /** 宽度工具：命中已有宽度点的左侧 / 右侧手柄或中心。 */
  const widthHandleAt = (n: PathNode, p: Pt, zoom: number) => {
    let best: { t: number; side: "left" | "right" | "both"; normal: Pt; center: Pt; dist: number } | null = null;
    for (const h of widthHandles(n)) {
      for (const [side, q] of [["left", h.left], ["right", h.right]] as const) {
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d <= 8 / zoom && (!best || d < best.dist)) {
          best = { t: h.t, side, normal: h.normal, center: h.center, dist: d };
        }
      }
      const dc = Math.hypot(p.x - h.center.x, p.y - h.center.y);
      if (dc <= 6 / zoom && (!best || dc < best.dist)) {
        best = { t: h.t, side: "both", normal: h.normal, center: h.center, dist: dc };
      }
    }
    return best;
  };

  const gradientHandleAt = (n: PathNode, p: Pt, zoom: number) => {
    if (!(n.fill.kind === "linear" || n.fill.kind === "radial") || !n.fill.grad) return null;
    const box = nodeBox(n);
    const axis = gradAxis(n.fill, box);
    if (!axis) return null;
    let best: { index: number; box: Box; axis: { x1: number; y1: number; x2: number; y2: number }; dist: number } | null = null;
    for (const [index, q] of gradHandlePoints(n.fill, box).entries()) {
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d <= 8 / zoom && (!best || d < best.dist)) best = { index, box, axis, dist: d };
    }
    return best;
  };

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || e.button === 2) return;
    const p = docPt(e);
    const prev = propsRef.current;
    try { wrapRef.current?.setPointerCapture(e.pointerId); } catch { /* 合成指针没有捕获权，忽略 */ }
    if (spaceHeld || prev.tool === "hand") {
      dragRef.current = { kind: "pan", startScreen: local(e), startView: { ...viewRef.current } };
      return;
    }

    // 参考线优先：未锁定且指针压在某条线上时直接拖动它，不进入任何工具逻辑
    if (!prev.guidesLocked && prev.guidesVisible !== false) {
      const hitGuide = guideAt(prev.doc, local(e), viewRef.current, 5);
      if (hitGuide) {
        dragRef.current = { kind: "guide", before: store.snapshot(), id: hitGuide.id, axis: hitGuide.axis };
        setGuideDragId(hitGuide.id);
        return;
      }
    }

    if (prev.tool === "zoom") {
      const s = local(e);
      const z = e.altKey ? 1 / 1.5 : 1.5;
      applyView(zoomAt(viewRef.current, s.x, s.y, viewRef.current.zoom * z));
      commitView();
      return;
    }

    // 缩放工具：选区非空时拖拽绕参考点缩放；Alt+点按先设参考点（不拖动）
    if (prev.tool === "scale" && prev.selected.length) {
      const box = boxOfIds(prev.selected);
      if (box) {
        if (e.altKey) {
          scaleAnchorRef.current = { x: p.x, y: p.y };
          draw();
          return;
        }
        const anchor = scaleAnchorRef.current ?? { x: box.x + box.w / 2, y: box.y + box.h / 2 };
        dragRef.current = {
          kind: "scale",
          before: store.snapshot(),
          ids: prev.selected,
          anchor,
          start: p,
          box,
          appliedX: 1,
          appliedY: 1,
        };
        return;
      }
    }

    // 旋转工具：选区非空时拖拽绕参考点旋转；Alt+点按先设参考点（不拖动）
    if (prev.tool === "rotate" && prev.selected.length) {
      const box = boxOfIds(prev.selected);
      if (box) {
        if (e.altKey) {
          scaleAnchorRef.current = { x: p.x, y: p.y };
          draw();
          return;
        }
        const anchor = scaleAnchorRef.current ?? { x: box.x + box.w / 2, y: box.y + box.h / 2 };
        dragRef.current = {
          kind: "rotate-tool",
          before: store.snapshot(),
          ids: prev.selected,
          anchor,
          startAngle: (Math.atan2(p.y - anchor.y, p.x - anchor.x) * 180) / Math.PI,
          applied: 0,
        };
        return;
      }
    }

    if (prev.tool === "pen") {
      const pen = penRef.current ?? { nodeId: null, anchors: [], closed: false, hover: p };
      // 长度手柄优先：拖首 / 尾端点外侧的小圆拉长或缩短这一笔
      if (pen.anchors.length >= 2 && !pen.closed) {
        const handle = hitPenHandle(pen.anchors, prev.view.zoom, p, pen.closed);
        if (handle) {
          const index = handle.side === "start" ? 0 : pen.anchors.length - 1;
          const a = pen.anchors[index];
          dragRef.current = {
            kind: "pen-length",
            handle,
            orig: { x: a.x, y: a.y },
            start: { x: p.x, y: p.y },
            index,
          };
          draw();
          return;
        }
      }
      if (pen.anchors.length >= 2) {
        const first = pen.anchors[0];
        if (Math.hypot(first.x - p.x, first.y - p.y) < 7 / prev.view.zoom) {
          pen.closed = true;
          penRef.current = pen;
          dragRef.current = { kind: "pen", before: store.snapshot() };
          penCommit();
          return;
        }
      }
      // 按住 Shift：从上一锚点起按 45° 档吸附
      let q: Pt = { x: p.x, y: p.y };
      if (e.shiftKey && pen.anchors.length) {
        const last = pen.anchors[pen.anchors.length - 1];
        const dist = Math.hypot(p.x - last.x, p.y - last.y);
        const step = Math.PI / 4;
        const ang = Math.round(Math.atan2(p.y - last.y, p.x - last.x) / step) * step;
        if (dist > 0.5) q = { x: last.x + Math.cos(ang) * dist, y: last.y + Math.sin(ang) * dist };
      }
      pen.anchors.push({ ...anchorAt(q.x, q.y), smooth: false });
      pen.hover = q;
      penRef.current = pen;
      dragRef.current = { kind: "pen", before: store.snapshot() };
      draw();
      return;
    }

    if (prev.tool === "line" || prev.tool === "pencil") {
      const before = store.snapshot();
      const id = `n${doc.seq}`;
      const stroke: Stroke = { ...prev.newStroke };
      if (stroke.kind === "none") {
        stroke.kind = "solid";
        stroke.width = Math.max(1, stroke.width);
      }
      store.live((d) => {
        d.seq += 1;
        const node: PathNode = {
          kind: "path",
          id,
          name: prev.tool === "line" ? "直线" : "铅笔路径",
          subpaths: [{ anchors: [anchorAt(p.x, p.y)], closed: false }],
          fill: { kind: "none", color: "#000000", opacity: 1 },
          stroke,
          opacity: 1,
          visible: true,
          locked: false,
        };
        if (prev.tool === "line") node.subpaths[0].anchors.push(anchorAt(p.x, p.y));
        d.nodes[id] = node;
        d.root.push(id);
      });
      dragRef.current = prev.tool === "line"
        ? { kind: "line", before, id, start: p }
        : { kind: "pencil", before, id, points: [p], last: p };
      prev.onSelect([id]);
      return;
    }

    if (prev.tool === "width") {
      const zoom = prev.view.zoom;
      const target = widthTargetAt(prev.doc, p, zoom);
      if (!target) {
        prev.onSelect([]);
        return;
      }
      const handle = widthHandleAt(target.node, p, zoom);
      const normal = handle ? handle.normal : { x: target.tangent.y, y: -target.tangent.x };
      const center = handle ? handle.center : target.point;
      const t = handle ? handle.t : target.t;
      let side: "left" | "right" | "both" = handle ? handle.side : "both";
      if (!handle) {
        const off = (p.x - center.x) * normal.x + (p.y - center.y) * normal.y;
        if (Math.abs(off) > 3 / zoom) side = off > 0 ? "left" : "right";
      }
      dragRef.current = {
        kind: "width",
        before: store.snapshot(),
        id: target.id,
        t,
        side,
        normal,
        center,
        base: Math.max(0.01, target.node.stroke.width),
      };
      widthHoverRef.current = null;
      prev.onSelect([target.id]);
      draw();
      return;
    }

    if (prev.tool === "scissors") {
      const tol = 8 / prev.view.zoom;
      let bestId = "";
      let bestSi = 0;
      let bestSeg = 0;
      let bestT = 0;
      let bestD = Infinity;
      for (const n of Object.values(prev.doc.nodes)) {
        if (n.kind !== "path" || !n.visible || n.locked) continue;
        for (let si = 0; si < n.subpaths.length; si++) {
          const sub = n.subpaths[si];
          const count = sub.anchors.length;
          if (!sub.closed && count < 2) continue;
          const segs = sub.closed ? count : count - 1;
          for (let seg = 0; seg < segs; seg++) {
            const a = sub.anchors[seg];
            const b = sub.anchors[(seg + 1) % count];
            let nearT = 0;
            let nearD = Infinity;
            const steps = 18;
            for (let k = 0; k <= steps; k++) {
              const t = k / steps;
              const q = segmentPoint(a, b, t);
              const d = Math.hypot(q.x - p.x, q.y - p.y);
              if (d < nearD) { nearD = d; nearT = t; }
            }
            // 在采样最优点附近再做一轮三分细化，点在线段中段也能切准。
            let lo = Math.max(0, nearT - 1 / steps);
            let hi = Math.min(1, nearT + 1 / steps);
            for (let it = 0; it < 14; it++) {
              const m1 = lo + (hi - lo) / 3;
              const m2 = hi - (hi - lo) / 3;
              const q1 = segmentPoint(a, b, m1);
              const q2 = segmentPoint(a, b, m2);
              const d1 = Math.hypot(q1.x - p.x, q1.y - p.y);
              const d2 = Math.hypot(q2.x - p.x, q2.y - p.y);
              if (d1 < d2) hi = m2; else lo = m1;
            }
            const t = (lo + hi) / 2;
            const q = segmentPoint(a, b, t);
            const d = Math.hypot(q.x - p.x, q.y - p.y);
            if (d <= tol && d < bestD) {
              bestId = n.id;
              bestSi = si;
              bestSeg = seg;
              bestT = t;
              bestD = d;
            }
          }
        }
      }
      if (bestId) {
        store.commit((d) => {
          splitPathAtPoint(d, bestId, bestSi, bestSeg, bestT);
        });
        prev.onSelect([bestId]);
      }
      return;
    }

    if (prev.tool === "smooth") {
      const before = store.snapshot();
      const limits = makeSmoothLimits(prev.doc, 16 / prev.view.zoom);
      store.live((d) => smoothPathNear(d, [p], 16 / prev.view.zoom, 0.34, limits));
      dragRef.current = { kind: "smooth", before, last: p, limits };
      return;
    }

    if (prev.tool === "artboard") {
      const active = prev.doc.artboards.find((b) => b.id === prev.activeBoardId) ?? prev.doc.artboards[0];
      if (active) {
        const hit = hitHandle(active, prev.view.zoom, p);
        if (hit && hit.kind === "resize") {
          const index = prev.doc.artboards.findIndex((b) => b.id === active.id);
          dragRef.current = { kind: "board-resize", before: store.snapshot(), index, orig: { ...active }, handle: hit.id };
          return;
        }
      }
      const under = [...prev.doc.artboards].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      if (under) {
        const index = prev.doc.artboards.findIndex((b) => b.id === under.id);
        prev.onBoardIndex(index);
        dragRef.current = { kind: "board-move", before: store.snapshot(), last: p, index };
        return;
      }
      const before = store.snapshot();
      const index = prev.doc.artboards.length;
      const bg = active?.bg || "#ffffff";
      store.live((d) => {
        d.artboards.push({
          id: newId(d, "ab"),
          name: `画板 ${d.artboards.length + 1}`,
          x: Math.round(p.x * 2) / 2,
          y: Math.round(p.y * 2) / 2,
          w: 1,
          h: 1,
          bg,
        });
      });
      prev.onBoardIndex(index);
      dragRef.current = { kind: "board-create", before, start: p, index };
      return;
    }

    if (prev.tool === "circle" && circlePendingRef.current) {
      const pending = circlePendingRef.current;
      circlePendingRef.current = null;
      const before = store.snapshot();
      const id = `${doc.seq}`;
      const second = e.shiftKey ? constrain45(pending.first, p) : p;
      const geom = circleFromDrag(pending.first, second, pending.fromCenter, false, e.altKey, prev.view.zoom);
      store.live((d) => {
        d.seq += 1;
        const nid = `n${id}`;
        const node = circlePath(nid, "圆形", geom.cx, geom.cy, geom.r);
        node.fill = { ...propsRef.current.newFill };
        node.stroke = { ...propsRef.current.newStroke };
        addNode(d, node);
      });
      dragRef.current = {
        kind: "create",
        shape: "circle",
        start: pending.first,
        id: `n${id}`,
        before,
        fromCenter: pending.fromCenter,
        second,
        last: p,
      };
      return;
    }

    if (prev.tool === "rect" || prev.tool === "ellipse" || prev.tool === "circle" || prev.tool === "roundrect" || prev.tool === "polygon" || prev.tool === "star") {
      const before = store.snapshot();
      const shape = prev.tool;
      const id = `${doc.seq}`;
      // Alt 按下：所有形状都从中心展开（圆还认“从中心绘制”的粘性设置）
      const fromCenter = shape === "circle" ? (prev.circleFromCenter ?? false) || e.altKey : e.altKey;
      store.live((d) => {
        d.seq += 1;
        const nid = `n${id}`;
        const node =
          shape === "rect"
            ? rectPath(nid, "矩形", p.x, p.y, 0, 0)
            : shape === "ellipse"
              ? ellipsePath(nid, "椭圆", p.x, p.y, 0, 0)
              : shape === "circle"
                ? circlePath(nid, "圆形", p.x, p.y, 0)
                : shapeFromDrag(shape, nid, p.x, p.y, p.x, p.y, prev.shapeOpts);
        node.fill = { ...propsRef.current.newFill };
        node.stroke = { ...propsRef.current.newStroke };
        addNode(d, node);
      });
      dragRef.current = { kind: "create", shape, start: p, id: `n${id}`, before, fromCenter };
      return;
    }

    if (prev.tool === "text") {
      dragRef.current = { kind: "text", start: p, last: p };
      return;
    }

    if (prev.tool === "eyedropper") {
      const hitId = pointInArtboards(prev.doc, p) ? pickScope(prev.doc, p, 4, true) : null;
      if (!hitId) {
        if (!prev.selected.length) prev.onSelect([]);
        return;
      }
      const src = prev.doc.nodes[hitId];
      if (!src || (src.kind !== "path" && src.kind !== "text")) {
        if (!prev.selected.length) prev.onSelect([]);
        return;
      }
      const fill: Paint | null = { ...src.fill };
      const stroke: Stroke | null = src.kind === "path" ? { ...src.stroke } : null;
      const tstyle = src.kind === "text"
        ? {
            font: src.font, size: src.size, bold: src.bold, italic: src.italic,
            lineHeight: src.lineHeight, tracking: src.tracking, align: src.align,
            hScale: src.hScale, vScale: src.vScale, baseline: src.baseline,
          }
        : null;
      propsRef.current.onSamplePaint?.(fill, stroke);
      const targets = prev.selected.length ? prev.selected : [hitId];
      if (prev.selected.length) {
        store.commit((d) => {
          const apply = (nid: string) => {
            const n = d.nodes[nid];
            if (!n) return;
            if (n.kind === "group") {
              n.children.forEach(apply);
              return;
            }
            if (n.kind === "path") {
              n.fill = { ...fill };
              if (stroke) n.stroke = { ...stroke };
            } else if (n.kind === "text") {
              n.fill = { ...fill };
              if (tstyle) Object.assign(n, tstyle);
            }
          };
          targets.forEach(apply);
        });
      } else {
        prev.onSelect([hitId]);
      }
      draw();
      return;
    }

    if (prev.tool === "gradient") {
      const selectedNode = prev.selected.length === 1 ? prev.doc.nodes[prev.selected[0]] : undefined;
      if (selectedNode?.kind === "path") {
        const hit = gradientHandleAt(selectedNode, p, prev.view.zoom);
        if (hit) {
          gradientHoverRef.current = { nodeId: selectedNode.id, index: hit.index };
          dragRef.current = {
            kind: "grad-stop",
            before: store.snapshot(),
            id: selectedNode.id,
            index: hit.index,
            box: hit.box,
            axis: hit.axis,
          };
          draw();
          return;
        }
      }
      const collect = (id: string): string[] => {
        const n = prev.doc.nodes[id];
        if (!n) return [];
        if (n.kind === "path") return [id];
        if (n.kind === "group") return n.children.flatMap(collect);
        return [];
      };
      let ids = prev.selected.flatMap(collect);
      if (!ids.length) {
        const hit = pointInArtboards(prev.doc, p) ? pickScope(prev.doc, p, 4, true) : null;
        if (hit) ids = collect(hit);
      }
      if (!ids.length) return;
      const before = store.snapshot();
      store.live((d) => {
        for (const id of ids) {
          const n = d.nodes[id];
          if (!n || n.kind !== "path") continue;
          n.fill = toLinearGradient(n.fill);
          if (n.fill.grad) n.fill.grad.angle = 90;
        }
      });
      dragRef.current = { kind: "gradient", before, start: p, ids };
      if (!prev.selected.length) prev.onSelect(ids);
      return;
    }

    if (prev.tool === "eraser") {
      const collect = (id: string): string[] => {
        const n = prev.doc.nodes[id];
        if (!n) return [];
        if (n.kind === "path") return [id];
        if (n.kind === "group") return n.children.flatMap(collect);
        return [];
      };
      const selectedPaths = prev.selected.flatMap(collect);
      const targets = selectedPaths.length
        ? selectedPaths
        : Object.values(prev.doc.nodes).filter((n) => n.kind === "path" && n.visible && !n.locked).map((n) => n.id);
      if (!targets.length) return;
      const before = store.snapshot();
      const r = (prev.eraserRadius ?? 24) / 2 / prev.view.zoom;
      eraserRef.current = { points: [p], r };
      dragRef.current = { kind: "eraser", before, points: [p], last: p, r, targets };
      draw();
      return;
    }

    if (prev.tool === "direct") {
      const hit = hitAnchor(prev.selected, p);
      if (hit) {
        const ref = { nodeId: hit.node.id, si: hit.si, ai: hit.ai };
        if (hit.part !== "anchor") {
          applyAnchorSel([ref]);
          dragRef.current = {
            kind: "anchor",
            refs: [ref],
            part: hit.part,
            before: store.snapshot(),
            last: p,
          };
          return;
        }
        if (e.shiftKey) {
          const has = anchorSelRef.current.some((r) => r.nodeId === ref.nodeId && r.si === ref.si && r.ai === ref.ai);
          applyAnchorSel(has ? anchorSelRef.current.filter((r) => !(r.nodeId === ref.nodeId && r.si === ref.si && r.ai === ref.ai)) : [...anchorSelRef.current, ref]);
          return;
        }
        const has = anchorSelRef.current.some((r) => r.nodeId === ref.nodeId && r.si === ref.si && r.ai === ref.ai);
        const refs = has ? anchorSelRef.current : [ref];
        if (!has) applyAnchorSel(refs);
        dragRef.current = {
          kind: "anchor",
          refs,
          part: "anchor",
          before: store.snapshot(),
          last: p,
        };
        return;
      }
      const prevAnchors = anchorSelRef.current;
      if (!e.shiftKey && prevAnchors.length) applyAnchorSel([]);
      const anchorIds = prev.selected.filter((id) => {
        const n = prev.doc.nodes[id];
        return !!n && (n.kind === "path" || n.kind === "group");
      });
      if (anchorIds.length) {
        dragRef.current = { kind: "marquee", start: p, anchorIds, anchorBase: e.shiftKey ? prevAnchors : [] };
        marqueeRef.current = { x: p.x, y: p.y, w: 0, h: 0 };
        draw();
        return;
      }
    }

    // 选择工具：先命中变换手柄（旋转柄 / 八个缩放柄），再命中对象
    if (prev.tool === "select" && prev.selected.length) {
      const box = boxOfIds(prev.selected);
      const hit = box ? hitHandle(box, prev.view.zoom, p) : null;
      if (box && hit) {
        const before = store.snapshot();
        if (hit.kind === "rotate") {
          dragRef.current = {
            kind: "rotate",
            before,
            ids: prev.selected,
            center: { x: box.x + box.w / 2, y: box.y + box.h / 2 },
            startAngle: (Math.atan2(p.y - (box.y + box.h / 2), p.x - (box.x + box.w / 2)) * 180) / Math.PI,
            applied: 0,
          };
        } else if (e.ctrlKey && (hit.id === "n" || hit.id === "s" || hit.id === "e" || hit.id === "w")) {
          const sideX = hit.id === "e" || hit.id === "w";
          dragRef.current = {
            kind: "skew",
            before,
            ids: prev.selected,
            startBox: box,
            handle: hit.id,
            center: { x: box.x + box.w / 2, y: box.y + box.h / 2 },
            start: p,
            axis: sideX ? "y" : "x",
            sign: (hit.id === "s" || hit.id === "e" ? 1 : -1) as 1 | -1,
            appliedTan: 0,
          };
        } else {
          dragRef.current = {
            kind: "resize",
            before,
            ids: prev.selected,
            startBox: box,
            anchor: resizeAnchor(box, hit.id),
            handle: hit.id,
          };
        }
        return;
      }
    }

    // 选择 / 直接选择：先命中
    const hitId = pointInArtboards(prev.doc, p) ? pickScope(prev.doc, p, 4, prev.tool === "direct") : null;
    if (hitId) {
      let ids = prev.selected;
      if (e.shiftKey) {
        ids = ids.includes(hitId) ? ids.filter((i) => i !== hitId) : [...ids, hitId];
      } else if (!ids.includes(hitId)) {
        ids = [hitId];
      }
      prev.onSelect(ids);
      dragRef.current = { kind: "move", before: store.snapshot(), last: p, ids, start: p, startBox: boxOfIds(ids, prev.doc), applied: { x: 0, y: 0 } };
      return;
    }

    if (!e.shiftKey) prev.onSelect([]);
    dragRef.current = { kind: "marquee", start: p };
    marqueeRef.current = { x: p.x, y: p.y, w: 0, h: 0 };
    draw();
  };

  /** 吸附开关组合：主开关关闭时全部不吸附。 */
  const snapCfg = (): SnapSettings => {
    const p = propsRef.current;
    return { snapPoint: p.snapPoint === true, snapGrid: p.snapGrid === true, snapPixel: p.snapPixel === true };
  };

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const p = docPt(e);
    cursorRef.current = p;
    // 橡皮悬停：没按下也要让笔刷圈跟手
    if (!dragRef.current && propsRef.current.tool === "eraser") draw();
    propsRef.current.onCursor(p);
    const drag = dragRef.current;

    if (!drag) {
      const current = propsRef.current;
      if (current.tool === "gradient") {
        const selectedNode = current.selected.length === 1 ? current.doc.nodes[current.selected[0]] : undefined;
        const hit = selectedNode?.kind === "path" ? gradientHandleAt(selectedNode, p, current.view.zoom) : null;
        if (hit) {
          gradientHoverRef.current = { nodeId: selectedNode!.id, index: hit.index };
          if (wrapRef.current) wrapRef.current.style.cursor = "grab";
          draw();
          return;
        }
        if (gradientHoverRef.current) {
          gradientHoverRef.current = null;
          draw();
        }
      }
      if (current.tool === "width") {
        const hit = widthTargetAt(current.doc, p, current.view.zoom);
        widthHoverRef.current = hit ? { nodeId: hit.id, t: hit.t } : null;
        if (wrapRef.current) wrapRef.current.style.cursor = hit ? "crosshair" : "";
        draw();
        return;
      }
      if (current.tool === "scale") {
        if (wrapRef.current) wrapRef.current.style.cursor = current.selected.length ? "nwse-resize" : "crosshair";
        draw();
        return;
      }
      if (current.tool === "artboard") {
        const active = current.doc.artboards.find((b) => b.id === current.activeBoardId) ?? current.doc.artboards[0];
        let cursor = "crosshair";
        if (active) {
          const hit = hitHandle(active, current.view.zoom, p);
          if (hit && hit.kind === "resize") cursor = boardCursor(hit.id);
          else if (current.doc.artboards.some((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)) cursor = "move";
        }
        if (wrapRef.current) wrapRef.current.style.cursor = cursor;
      } else if (wrapRef.current) {
        wrapRef.current.style.cursor = current.tool === "smooth" || current.tool === "scissors" || current.tool === "line" || current.tool === "pencil" || current.tool === "eyedropper" || current.tool === "gradient" || current.tool === "eraser" ? "crosshair" : "";
      }
      if (current.tool === "artboard" || current.tool === "smooth") {
        draw();
        return;
      }
      if (current.tool === "pen" && penRef.current) {
        penRef.current.hover = p;
        draw();
        return;
      }
      const hit = pointInArtboards(current.doc, p) ? pickScope(current.doc, p, 4, current.tool === "direct") : null;
      if (hit !== hoverRef.current) {
        hoverRef.current = hit;
        draw();
      }
      return;
    }

    if (drag.kind === "guide") {
      const next = drag.axis === "x" ? p.x : p.y;
      store.live((d) => { moveGuide(d, drag.id, next); });
      draw();
      return;
    }

    if (drag.kind === "pan") {
      const s = local(e);
      applyView({
        ...drag.startView,
        panX: drag.startView.panX + (s.x - drag.startScreen.x),
        panY: drag.startView.panY + (s.y - drag.startScreen.y),
      });
      return;
    }

    if (drag.kind === "marquee") {
      const x = Math.min(drag.start.x, p.x);
      const y = Math.min(drag.start.y, p.y);
      marqueeRef.current = { x, y, w: Math.abs(p.x - drag.start.x), h: Math.abs(p.y - drag.start.y) };
      draw();
      return;
    }

    if (drag.kind === "text") {
      drag.last = p;
      marqueeRef.current = {
        x: Math.min(drag.start.x, p.x),
        y: Math.min(drag.start.y, p.y),
        w: Math.abs(p.x - drag.start.x),
        h: Math.abs(p.y - drag.start.y),
      };
      draw();
      return;
    }

    if (drag.kind === "pen-length") {
      const pen = penRef.current;
      if (!pen) return;
      const a = pen.anchors[drag.index];
      if (!a) return;
      const q = penDragPoint(drag.handle, drag.start, p, e.shiftKey ? 10 : 0);
      const dx = q.x - drag.orig.x;
      const dy = q.y - drag.orig.y;
      a.x = q.x;
      a.y = q.y;
      if (a.hIn) a.hIn = { x: a.hIn.x + dx, y: a.hIn.y + dy };
      if (a.hOut) a.hOut = { x: a.hOut.x + dx, y: a.hOut.y + dy };
      draw();
      return;
    }

    if (drag.kind === "pen") {
      const pen = penRef.current;
      if (!pen) return;
      const last = pen.anchors[pen.anchors.length - 1];
      if (!last) return;
      last.hOut = { x: p.x, y: p.y };
      // Alt：只改出向手柄，另一侧不镜像 —— 得到尖角（Illustrator 的手感）
      if (e.altKey) {
        last.hIn = null;
        last.smooth = false;
      } else {
        last.hIn = { x: 2 * last.x - p.x, y: 2 * last.y - p.y };
        last.smooth = true;
      }
      draw();
      return;
    }

    if (drag.kind === "width") {
      const nx = drag.normal.x;
      const ny = drag.normal.y;
      let off = (p.x - drag.center.x) * nx + (p.y - drag.center.y) * ny;
      if (drag.side === "right") off = -off;
      if (drag.side === "both") off = Math.abs(off);
      const factor = Math.max(0.01, (off * 2) / drag.base);
      store.live((d) => {
        const n = d.nodes[drag.id];
        if (!n || n.kind !== "path") return;
        n.stroke.widthPoints = setWidthPoint(n.stroke.widthPoints, drag.t, drag.side, factor);
      });
      draw();
      return;
    }

    if (drag.kind === "grad-stop") {
      const dx = drag.axis.x2 - drag.axis.x1;
      const dy = drag.axis.y2 - drag.axis.y1;
      const len2 = dx * dx + dy * dy;
      if (len2 <= 1e-6) return;
      const u = ((p.x - drag.axis.x1) * dx + (p.y - drag.axis.y1) * dy) / len2;
      store.live((d) => {
        const n = d.nodes[drag.id];
        if (!n || n.kind !== "path" || !n.fill.grad) return;
        const stops = paintStops(n.fill);
        if (!stops[drag.index]) return;
        const prev = drag.index > 0 ? stops[drag.index - 1].offset : 0;
        const next = drag.index < stops.length - 1 ? stops[drag.index + 1].offset : 1;
        const lo = Math.min(1, Math.max(0, drag.index > 0 ? prev + 0.002 : 0));
        const hi = Math.min(1, Math.max(0, drag.index < stops.length - 1 ? next - 0.002 : 1));
        const offset = lo <= hi ? Math.min(hi, Math.max(lo, u)) : stops[drag.index].offset;
        stops[drag.index] = { ...stops[drag.index], offset };
        n.fill = { ...n.fill, color: stops[0]?.color ?? n.fill.color, grad: { angle: n.fill.grad.angle, stops } };
      });
      draw();
      return;
    }

    if (drag.kind === "gradient") {
      const dx = p.x - drag.start.x;
      const dy = p.y - drag.start.y;
      if (Math.hypot(dx, dy) < 2) return;
      let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (e.shiftKey) angle = Math.round(angle / 15) * 15;
      else angle = Math.round(angle * 10) / 10;
      store.live((d) => {
        for (const id of drag.ids) {
          const n = d.nodes[id];
          if (n && n.kind === "path" && n.fill.kind === "linear" && n.fill.grad) n.fill.grad.angle = angle;
        }
      });
      draw();
      return;
    }

    if (drag.kind === "eraser") {
      const zoom = propsRef.current.view.zoom;
      const samples = pointsAlong(drag.last, p, 4 / zoom);
      drag.points.push(...samples);
      drag.last = p;
      eraserRef.current = { points: drag.points, r: drag.r };
      draw();
      return;
    }

    if (drag.kind === "line") {
      let q = p;
      if (e.shiftKey) {
        const dx = p.x - drag.start.x;
        const dy = p.y - drag.start.y;
        const ang = Math.atan2(dy, dx);
        const step = Math.PI / 12;
        const snapped = Math.round(ang / step) * step;
        const len = Math.hypot(dx, dy);
        q = { x: drag.start.x + Math.cos(snapped) * len, y: drag.start.y + Math.sin(snapped) * len };
      }
      store.live((d) => {
        const n = d.nodes[drag.id];
        if (!n || n.kind !== "path") return;
        const sub = n.subpaths[0];
        if (sub.anchors[1]) sub.anchors[1] = anchorAt(q.x, q.y);
      });
      draw();
      return;
    }

    if (drag.kind === "pencil") {
      const step = 2 / propsRef.current.view.zoom;
      if (Math.hypot(p.x - drag.last.x, p.y - drag.last.y) >= step) {
        drag.points.push(p);
        drag.last = p;
        store.live((d) => {
          const n = d.nodes[drag.id];
          if (!n || n.kind !== "path") return;
          n.subpaths[0].anchors = drag.points.map((q) => anchorAt(q.x, q.y));
        });
      }
      draw();
      return;
    }

    if (drag.kind === "smooth") {
      const zoom = propsRef.current.view.zoom;
      const samples = pointsAlong(drag.last, p, 8 / zoom);
      store.live((d) => smoothPathNear(d, samples, 16 / zoom, 0.34, drag.limits));
      drag.last = p;
      draw();
      return;
    }

    if (drag.kind === "board-move") {
      const dx = p.x - drag.last.x;
      const dy = p.y - drag.last.y;
      drag.last = p;
      store.live((d) => {
        const b = d.artboards[drag.index];
        if (!b) return;
        b.x = Math.round((b.x + dx) * 2) / 2;
        b.y = Math.round((b.y + dy) * 2) / 2;
      });
      draw();
      return;
    }

    if (drag.kind === "board-resize") {
      let x = drag.orig.x;
      let y = drag.orig.y;
      let w = drag.orig.w;
      let h = drag.orig.h;
      const hs = drag.handle;
      if (hs.includes("w")) {
        x = p.x;
        w = drag.orig.x + drag.orig.w - p.x;
      } else if (hs.includes("e")) {
        w = p.x - drag.orig.x;
      }
      if (hs.includes("n")) {
        y = p.y;
        h = drag.orig.y + drag.orig.h - p.y;
      } else if (hs.includes("s")) {
        h = p.y - drag.orig.y;
      }
      if (w < 0) { x += w; w = -w; }
      if (h < 0) { y += h; h = -h; }
      w = Math.max(4, w);
      h = Math.max(4, h);
      if (hs.includes("w")) x = drag.orig.x + drag.orig.w - w;
      if (hs.includes("n")) y = drag.orig.y + drag.orig.h - h;
      x = Math.round(x * 2) / 2;
      y = Math.round(y * 2) / 2;
      w = Math.round(w * 2) / 2;
      h = Math.round(h * 2) / 2;
      store.live((d) => {
        const b = d.artboards[drag.index];
        if (!b) return;
        b.x = x;
        b.y = y;
        b.w = Math.max(4, w);
        b.h = Math.max(4, h);
      });
      draw();
      return;
    }

    if (drag.kind === "board-create") {
      let x1 = p.x;
      let y1 = p.y;
      if (e.shiftKey) {
        const s = Math.max(Math.abs(p.x - drag.start.x), Math.abs(p.y - drag.start.y));
        x1 = drag.start.x + Math.sign(p.x - drag.start.x || 1) * s;
        y1 = drag.start.y + Math.sign(p.y - drag.start.y || 1) * s;
      }
      const x = Math.min(drag.start.x, x1);
      const y = Math.min(drag.start.y, y1);
      const w = Math.abs(x1 - drag.start.x);
      const h = Math.abs(y1 - drag.start.y);
      store.live((d) => {
        const b = d.artboards[drag.index];
        if (!b) return;
        b.x = Math.round(x * 2) / 2;
        b.y = Math.round(y * 2) / 2;
        b.w = Math.max(1, w);
        b.h = Math.max(1, h);
      });
      draw();
      return;
    }

    if (drag.kind === "create") {
      if (drag.shape === "circle" && drag.second) {
        drag.last = p;
        const zoom = propsRef.current.view.zoom;
        const nearFirst = Math.hypot(drag.second.x - drag.start.x, drag.second.y - drag.start.y) <= 3 / zoom;
        const moved = Math.hypot(p.x - drag.second.x, p.y - drag.second.y) >= 2 / zoom;
        let geom: { cx: number; cy: number; r: number } | null;
        if (drag.fromCenter) {
          geom = circleFromDrag(drag.start, p, true, e.shiftKey, e.altKey, zoom);
        } else if (nearFirst) {
          geom = circleFromDrag(drag.start, p, false, e.shiftKey, e.altKey, zoom);
        } else if (moved) {
          geom = circleThroughThree(drag.start, drag.second, p);
        } else {
          geom = circleFromDrag(drag.start, drag.second, false, false, e.altKey, zoom);
        }
        drag.invalid = !geom || geom.r < 1e-6;
        store.live((d) => {
          const n = d.nodes[drag.id];
          if (!n || n.kind !== "path") return;
          if (drag.invalid || !geom) {
            n.subpaths = [];
            return;
          }
          const node = circlePath(n.id, n.name, geom.cx, geom.cy, geom.r);
          n.subpaths = node.subpaths;
        });
        draw();
        return;
      }
      const shift = e.shiftKey;
      store.live((d) => {
        const n = d.nodes[drag.id];
        if (!n || n.kind !== "path") return;
        if (drag.shape === "rect") {
          const r = rectFromDrag(drag.start, p, drag.fromCenter ?? false, shift);
          const node = rectPath(n.id, n.name, r.x, r.y, r.w, r.h);
          n.subpaths = node.subpaths;
        } else if (drag.shape === "ellipse") {
          const el = ellipseFromDrag(drag.start, p, drag.fromCenter ?? false, shift);
          const node = ellipsePath(n.id, n.name, el.cx, el.cy, el.rx, el.ry);
          n.subpaths = node.subpaths;
        } else if (drag.shape === "circle") {
          const geom = circleFromDrag(drag.start, p, drag.fromCenter ?? false, shift, e.altKey, propsRef.current.view.zoom);
          const node = circlePath(n.id, n.name, geom.cx, geom.cy, geom.r);
          n.subpaths = node.subpaths;
        } else {
          // 圆角矩形 / 多边形 / 星形：按拖拽框实时重算（Alt 从中心）
          const c = cornersFromDrag(drag.start, p, drag.fromCenter ?? false, shift);
          const node = shapeFromDrag(drag.shape, n.id, c.x1, c.y1, c.x2, c.y2, propsRef.current.shapeOpts);
          n.subpaths = node.subpaths;
        }
      });
      draw();
      return;
    }

    if (drag.kind === "anchor") {
      const dx = p.x - drag.last.x;
      const dy = p.y - drag.last.y;
      drag.last = p;
      store.live((d) => {
        if (drag.part === "anchor") {
          nudgeAnchors(d, drag.refs, dx, dy);
          return;
        }
        const ref = drag.refs[0];
        if (!ref) return;
        const n = d.nodes[ref.nodeId];
        if (!n || n.kind !== "path") return;
        dragHandle(n, ref.si, ref.ai, drag.part, p.x, p.y);
      });
      draw();
      return;
    }

    if (drag.kind === "resize") {
      const cur = boxOfIds(drag.ids);
      if (!cur) return;
      const h = drag.handle;
      const usesX = h.includes("e") || h.includes("w");
      const usesY = h.includes("n") || h.includes("s");
      const snapTol = 6 / Math.max(0.05, propsRef.current.view.zoom);
      const sp = snapPointTo(propsRef.current.doc, p, drag.ids, snapCfg(), snapTol);
      const px = sp ? sp.x : p.x;
      const py = sp ? sp.y : p.y;
      // Alt：以起始包围盒中心为锚，向两侧对称缩放
      const alt = e.altKey;
      const a = alt
        ? { x: drag.startBox.x + drag.startBox.w / 2, y: drag.startBox.y + drag.startBox.h / 2 }
        : drag.anchor;
      let w = usesX ? Math.max(1, Math.abs(px - a.x)) : drag.startBox.w;
      let hh = usesY ? Math.max(1, Math.abs(py - a.y)) : drag.startBox.h;
      if (alt) {
        const r = resizeFromCenter(drag.startBox, { x: px, y: py }, h, e.shiftKey);
        w = r.w;
        hh = r.h;
      } else {
        const ratio = drag.startBox.w / (drag.startBox.h || 1);
        if (e.shiftKey) {
          if (usesX && !usesY) hh = w / ratio;
          else if (usesY && !usesX) w = hh * ratio;
          else hh = w / ratio;
        }
      }
      const sx = usesX ? w / Math.max(0.01, cur.w) : 1;
      const sy = usesY ? hh / Math.max(0.01, cur.h) : 1;
      if (Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4) return;
      store.live((d) => scaleNodes(d, drag.ids, cur, sx, sy, a, { scaleStrokes: propsRef.current.scaleStrokes === true }));
      draw();
      return;
    }

    if (drag.kind === "rotate-tool") {
      const a = drag.anchor;
      let total = (Math.atan2(p.y - a.y, p.x - a.x) * 180) / Math.PI - drag.startAngle;
      while (total > 180) total -= 360;
      while (total < -180) total += 360;
      const deg = e.shiftKey ? Math.round(total / 15) * 15 : Math.round(total * 10) / 10;
      const delta = deg - drag.applied;
      rotateHudRef.current = { at: p, text: `${deg > 0 ? "+" : ""}${deg}°` };
      if (Math.abs(delta) < 1e-4) {
        draw();
        return;
      }
      drag.applied = deg;
      store.live((d) => rotateNodesAround(d, drag.ids, a.x, a.y, delta));
      draw();
      return;
    }

    if (drag.kind === "scale") {
      const a = drag.anchor;
      const d0 = Math.hypot(drag.start.x - a.x, drag.start.y - a.y);
      if (d0 < 1e-6) return;
      let tx = drag.start.x === a.x ? 1 : (p.x - a.x) / (drag.start.x - a.x);
      let ty = drag.start.y === a.y ? 1 : (p.y - a.y) / (drag.start.y - a.y);
      if (e.shiftKey) {
        const s = Math.hypot(p.x - a.x, p.y - a.y) / d0;
        tx = s;
        ty = s;
      }
      tx = Math.abs(tx) < 0.01 ? Math.sign(tx || 1) * 0.01 : tx;
      ty = Math.abs(ty) < 0.01 ? Math.sign(ty || 1) * 0.01 : ty;
      const fx = tx / drag.appliedX;
      const fy = ty / drag.appliedY;
      if (Math.abs(fx - 1) < 1e-5 && Math.abs(fy - 1) < 1e-5) return;
      const cur = boxOfIds(drag.ids);
      if (!cur) return;
      drag.appliedX = tx;
      drag.appliedY = ty;
      store.live((d) => scaleNodes(d, drag.ids, cur, fx, fy, a, { scaleStrokes: propsRef.current.scaleStrokes === true }));
      draw();
      return;
    }

    if (drag.kind === "skew") {
      const half = Math.max(1, drag.axis === "x" ? drag.startBox.h / 2 : drag.startBox.w / 2);
      const delta = drag.axis === "x" ? p.x - drag.start.x : p.y - drag.start.y;
      let deg = (Math.atan2(drag.sign * delta, half) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      deg = clampSkewAngle(deg);
      const targetTan = Math.tan((deg * Math.PI) / 180);
      const addTan = targetTan - drag.appliedTan;
      if (Math.abs(addTan) < 1e-6) return;
      drag.appliedTan = targetTan;
      store.live((d) => shearNodesAround(d, drag.ids, drag.center.x, drag.center.y, drag.axis === "x" ? addTan : 0, drag.axis === "y" ? addTan : 0));
      draw();
      return;
    }

    if (drag.kind === "rotate") {
      const total =
        (Math.atan2(p.y - drag.center.y, p.x - drag.center.x) * 180) / Math.PI - drag.startAngle;
      const snapped = e.shiftKey ? Math.round(total / 15) * 15 : total;
      const delta = snapped - drag.applied;
      if (Math.abs(delta) < 1e-4) return;
      drag.applied = snapped;
      store.live((d) => rotateNodesAround(d, drag.ids, drag.center.x, drag.center.y, delta));
      draw();
      return;
    }

    // move
    if (drag.kind === "move") {
      const raw = { dx: p.x - drag.last.x, dy: p.y - drag.last.y };
      if (Math.abs(raw.dx) < 1e-6 && Math.abs(raw.dy) < 1e-6) return;
      // 总位移相对拖动起点计算，吸附才不会被逐帧增量抵消。
      let total = { dx: p.x - drag.start.x, dy: p.y - drag.start.y };
      if (drag.startBox) {
        const cfg = snapCfg();
        const tol = 6 / Math.max(0.05, propsRef.current.view.zoom);
        const probe = { x: drag.startBox.x + total.dx, y: drag.startBox.y + total.dy, w: drag.startBox.w, h: drag.startBox.h };
        const hit = snapBox(propsRef.current.doc, probe, drag.ids, cfg, tol);
        total = { dx: total.dx + hit.dx, dy: total.dy + hit.dy };
        guidesRef.current = [];
        if (propsRef.current.snap === false) { /* 吸附线属于智能参考线，主开关关掉时不画 */ }
        else if (hit.lineX !== undefined) {
          const b = propsRef.current.doc.artboards[0];
          guidesRef.current.push({ x1: hit.lineX, y1: b.y - 40, x2: hit.lineX, y2: b.y + b.h + 40 });
        }
        if (hit.lineY !== undefined) {
          const b = propsRef.current.doc.artboards[0];
          guidesRef.current.push({ x1: b.x - 40, y1: hit.lineY, x2: b.x + b.w + 40, y2: hit.lineY });
        }
      }
      let mx = total.dx - drag.applied.x;
      let my = total.dy - drag.applied.y;
      if (e.shiftKey) {
        if (Math.abs(total.dx) > Math.abs(total.dy)) { my = -drag.applied.y; total = { dx: total.dx, dy: drag.applied.y }; }
        else { mx = -drag.applied.x; total = { dx: drag.applied.x, dy: total.dy }; }
      }
      if (Math.abs(mx) < 1e-9 && Math.abs(my) < 1e-9) return;
      drag.applied = { x: total.dx, y: total.dy };
      drag.last = p;
      store.live((d) => {
        for (const id of drag.ids) {
          const n = d.nodes[id];
          if (n) translateNode(d, n, mx, my);
        }
      });
      draw();
    }
  };

  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    guidesRef.current = [];
    if (!drag) return;

    if (drag.kind === "guide") {
      setGuideDragId(null);
      // 拖回标尺条即删除这条参考线（与 Illustrator 一致）
      const s = local(e);
      const backToRuler = drag.axis === "x" ? s.x <= RULER_SIZE + 4 : s.y <= RULER_SIZE + 4;
      if (backToRuler) {
        try {
          const base = JSON.parse(drag.before) as VexaDoc;
          removeGuide(base, drag.id);
          store.reset(base);
        } catch {
          store.finish(drag.before);
          store.commit((d) => { removeGuide(d, drag.id); });
        }
        propsRef.current.onGuideCommit?.();
        return;
      }
      store.finish(drag.before);
      propsRef.current.onGuideCommit?.();
      return;
    }

    if (drag.kind === "pan") {
      commitViewNow();
      draw();
      return;
    }

    if (drag.kind === "text") {
      const box = marqueeRef.current;
      marqueeRef.current = null;
      const p = drag.last;
      const areaBox = box && box.w > 8 && box.h > 8 ? box : null;
      const prev = propsRef.current;
      const fill = { ...prev.newFill };
      const id = `t${prev.doc.seq}`;
      store.commit((d) => {
        d.seq += 1;
        d.nodes[id] = areaBox
          ? {
              kind: "text",
              id,
              name: "区域文本",
              x: areaBox.x,
              y: areaBox.y,
              text: "输入文字",
              size: 28,
              font: "Microsoft YaHei",
              textMode: "area",
              boxW: areaBox.w,
              boxH: areaBox.h,
              fill,
              opacity: 1,
              visible: true,
              locked: false,
            }
          : {
              kind: "text",
              id,
              name: "文本",
              x: p.x,
              y: p.y,
              text: "输入文字",
              size: 28,
              font: "Microsoft YaHei",
              fill,
              opacity: 1,
              visible: true,
              locked: false,
            };
        d.root.push(id);
      });
      prev.onSelect([id]);
      draw();
      return;
    }

    if (drag.kind === "marquee") {
      const box = marqueeRef.current;
      marqueeRef.current = null;
      if (drag.anchorIds) {
        if (box && box.w > 2 && box.h > 2) {
          const hits = anchorsInBox(propsRef.current.doc, drag.anchorIds, box);
          const base = drag.anchorBase ?? [];
          const merged: AnchorRef[] = [];
          for (const r of [...base, ...hits]) {
            if (!merged.some((m) => m.nodeId === r.nodeId && m.si === r.si && m.ai === r.ai)) merged.push(r);
          }
          applyAnchorSel(merged);
        } else {
          applyAnchorSel(drag.anchorBase ?? []);
          if (!drag.anchorBase?.length) propsRef.current.onSelect([]);
        }
        draw();
        return;
      }
      if (box && box.w > 2 && box.h > 2) {
        const doc = propsRef.current.doc;
        const scope = selectableRoots(doc, propsRef.current.isolationRoot ?? null);
      propsRef.current.onSelect((scope ? boxSelectIn(doc, box, scope) : boxSelect(doc, box)).filter((id) => nodeInArtboards(doc, id)));
      }
      else propsRef.current.onSelect([]);
      draw();
      return;
    }

    if (drag.kind === "create") {
      const d = propsRef.current.doc;
      const n = d.nodes[drag.id];
      if (n && n.kind === "path") {
        if (drag.shape === "circle" && drag.second) {
          const zoom = propsRef.current.view.zoom;
          const last = drag.last ?? drag.second;
          const nearFirst = Math.hypot(drag.second.x - drag.start.x, drag.second.y - drag.start.y) <= 3 / zoom;
          const moved = Math.hypot(last.x - drag.second.x, last.y - drag.second.y) >= 2 / zoom;
          let geom: { cx: number; cy: number; r: number } | null = null;
          if (drag.fromCenter) {
            const through = moved ? last : drag.second;
            geom = circleFromDrag(drag.start, through, true, false, e.altKey, zoom);
          } else if (nearFirst) {
            geom = moved ? circleFromDrag(drag.start, last, false, false, e.altKey, zoom) : null;
          } else if (moved) {
            geom = circleThroughThree(drag.start, drag.second, last);
          } else {
            geom = circleFromDrag(drag.start, drag.second, false, false, e.altKey, zoom);
          }
          if (geom && geom.r > 1e-6) {
            store.live((dd) => {
              const node = dd.nodes[drag.id];
              if (!node || node.kind !== "path") return;
              const next = circlePath(node.id, node.name, geom.cx, geom.cy, geom.r);
              node.subpaths = next.subpaths;
            });
            store.finish(drag.before);
            propsRef.current.onSelect([drag.id]);
          } else {
            store.live((dd) => removeNode(dd, drag.id));
            circlePendingRef.current = nearFirst ? { first: drag.start, fromCenter: drag.fromCenter ?? false } : null;
          }
          draw();
          return;
        }
        const b = boxOfPoints(n.subpaths.flatMap((s) => s.anchors));
        if (b.w < 2 && b.h < 2) {
          store.live((dd) => removeNode(dd, drag.id));
          if (drag.shape === "circle") {
            circlePendingRef.current = { first: drag.start, fromCenter: drag.fromCenter ?? false };
          }
        } else {
          store.finish(drag.before);
          propsRef.current.onSelect([drag.id]);
        }
      }
      return;
    }

    if (drag.kind === "eraser") {
      eraserRef.current = null;
      const last = drag.points[drag.points.length - 1];
      if (last && Math.hypot(last.x - drag.last.x, last.y - drag.last.y) > 1) drag.points.push(drag.last);
      let changed = false;
      store.live((d) => {
        for (const id of drag.targets) {
          const n = d.nodes[id];
          if (!n || n.kind !== "path") continue;
          const result = erasePathNode(n, drag.points, drag.r);
          if (result === null) continue;
          changed = true;
          if (!result.length) {
            removeNode(d, id);
          } else {
            n.subpaths = result;
          }
        }
      });
      if (changed) store.finish(drag.before);
      draw();
      return;
    }

    if (drag.kind === "width") {
      store.finish(drag.before);
      widthHoverRef.current = null;
      draw();
      return;
    }

    if (drag.kind === "grad-stop") {
      store.finish(drag.before);
      gradientHoverRef.current = null;
      draw();
      return;
    }

    if (drag.kind === "gradient") {
      store.finish(drag.before);
      draw();
      return;
    }

    if (drag.kind === "line") {
      const n = propsRef.current.doc.nodes[drag.id];
      const sub = n && n.kind === "path" ? n.subpaths[0] : undefined;
      const a = sub?.anchors[0];
      const b = sub?.anchors[1];
      if (!a || !b || Math.hypot(b.x - a.x, b.y - a.y) < 2) {
        store.live((d) => removeNode(d, drag.id));
      } else {
        store.finish(drag.before);
        propsRef.current.onSelect([drag.id]);
      }
      draw();
      return;
    }

    if (drag.kind === "pencil") {
      const total = drag.points.reduce((sum, q, i) => {
        const prev = drag.points[i - 1];
        return sum + (prev ? Math.hypot(q.x - prev.x, q.y - prev.y) : 0);
      }, 0);
      if (drag.points.length < 2 || total < 3) {
        store.live((d) => removeNode(d, drag.id));
      } else {
        store.live((d) => {
          const n = d.nodes[drag.id];
          if (!n || n.kind !== "path") return;
          n.subpaths[0].anchors = freehandAnchors(drag.points, 1);
        });
        store.finish(drag.before);
        propsRef.current.onSelect([drag.id]);
      }
      draw();
      return;
    }

    if (drag.kind === "smooth") {
      store.finish(drag.before);
      return;
    }

    if (drag.kind === "board-move" || drag.kind === "board-resize") {
      store.finish(drag.before);
      return;
    }

    if (drag.kind === "board-create") {
      const b = propsRef.current.doc.artboards[drag.index];
      if (!b || b.w < 6 || b.h < 6) {
        store.live((d) => {
          const at = d.artboards.findIndex((a) => a.id === b?.id);
          if (at >= 0) d.artboards.splice(at, 1);
        });
        propsRef.current.onBoardIndex(0);
      } else {
        store.finish(drag.before);
      }
      draw();
      return;
    }

    if (drag.kind === "rotate-tool") {
      rotateHudRef.current = null;
      if (Math.abs(drag.applied) > 1e-4) {
        store.finish(drag.before);
        propsRef.current.onRotated?.(drag.applied);
      } else {
        store.finish(drag.before);
      }
      draw();
      return;
    }

    if (drag.kind === "move" || drag.kind === "anchor" || drag.kind === "resize" || drag.kind === "rotate" || drag.kind === "skew" || drag.kind === "scale") {
      store.finish(drag.before);
      return;
    }

    if (drag.kind === "pen-length") {
      draw();
      return;
    }

    if (drag.kind === "pen") {
      // 拖出过一次手柄就不用再处理；点下来的情况继续加锚点
      void e;
      draw();
    }
  };

  const onDouble = (e: MouseEvent<HTMLDivElement>) => {
    const prev = propsRef.current;
    // 双击空白：取消选择并退出隔离（Illustrator 手感）
    if ((prev.tool === "select" || prev.tool === "direct") && !e.altKey) {
      const p0 = docPt(e);
      const hit0 = pointInArtboards(prev.doc, p0) ? pickScope(prev.doc, p0, 4, true) : null;
      if (!hit0) {
        if (prev.selected.length) prev.onSelect([]);
        if (prev.isolationRoot && prev.onIsolation) prev.onIsolation(null);
        return;
      }
    }
    if (prev.dblClickIsolate && prev.tool === "select" && prev.onIsolation) {
      // 双击组进入隔离：命中的若是组内子对象，就往上找最近的组
      const p = docPt(e);
      const hit = pointInArtboards(prev.doc, p) ? pickScope(prev.doc, p, 4, true) : null;
      if (hit) {
        const chain = ancestorChain(prev.doc, hit);
        const target = [...chain].reverse().find((cid) => canIsolate(prev.doc.nodes[cid]));
        if (target && target !== prev.isolationRoot) {
          prev.onIsolation(target);
          return;
        }
      }
    }
    if (prev.tool === "width") {
      const p = docPt(e);
      const zoom = prev.view.zoom;
      const target = widthTargetAt(prev.doc, p, zoom);
      if (!target) return;
      const handle = widthHandleAt(target.node, p, zoom);
      if (handle && handle.t > 1e-4 && handle.t < 1 - 1e-4) {
        store.commit((d) => {
          const n = d.nodes[target.id];
          if (n && n.kind === "path") n.stroke.widthPoints = removeWidthPoint(n.stroke.widthPoints, handle.t);
        });
        draw();
      }
      return;
    }
    if (prev.tool !== "direct" && prev.tool !== "select") return;
    const p = docPt(e);
    for (const id of prev.selected) {
      const n = prev.doc.nodes[id];
      if (!n || n.kind !== "path") continue;
      const seg = findSegment(n, p.x, p.y, 10 / prev.view.zoom);
      if (seg) {
        store.commit((d) => {
          const nn = d.nodes[id];
          if (nn && nn.kind === "path") insertAnchorOnSegment(nn, seg.si, seg.gi, seg.t);
        });
        return;
      }
    }
  };

  const onCtx = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const prev = propsRef.current;
    if (prev.tool === "pen" && penRef.current) {
      if (penRef.current.anchors.length >= 2) penRef.current.closed = false;
      penCommit();
    }
    const p = docPt(e);
    const hit = pointInArtboards(prev.doc, p) ? pickScope(prev.doc, p, 3 / prev.view.zoom, false) : null;
    if (hit) {
      if (!prev.selected.includes(hit)) prev.onSelect([hit]);
    } else if (prev.selected.length) {
      prev.onSelect([]);
    }
    prev.onContext?.(e.clientX, e.clientY);
  };

  const cursor =
    spaceHeld || tool === "hand"
      ? "grab"
      : tool === "pen" || tool === "line" || tool === "pencil" || tool === "width" || tool === "eyedropper" || tool === "gradient" || tool === "eraser" || tool === "scissors" || tool === "smooth" || tool === "artboard"
        ? "crosshair"
        : tool === "rect" || tool === "roundrect" || tool === "ellipse" || tool === "circle" || tool === "polygon" || tool === "star" || tool === "text"
          ? "crosshair"
          : tool === "zoom"
            ? "zoom-in"
            : "default";

  return (
    <div
      className="cv-wrap"
      ref={wrapRef}
      style={{ cursor }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDoubleClick={onDouble}
      onContextMenu={onCtx}
      onPointerLeave={() => {
        props.onCursor(null);
        cursorRef.current = null;
        draw();
        if (widthHoverRef.current) {
          widthHoverRef.current = null;
          draw();
        }
        if (gradientHoverRef.current) {
          gradientHoverRef.current = null;
          draw();
        }
        if (wrapRef.current) wrapRef.current.style.cursor = "";
      }}
    >
      <canvas ref={canvasRef} className="cv-canvas" />
      {isoActive && props.onIsolation && (
        <div className="cv-iso" role="status" aria-label="隔离模式">
          <span className="cv-iso-tag">隔离模式</span>
          <span className="cv-iso-path">
            {crumbs.map((c, i) => (
              <span key={c.id ?? "board"} className="cv-iso-step">
                {i > 0 && <span className="cv-iso-sep">›</span>}
                <button
                  type="button"
                  className={"cv-iso-crumb" + (i === crumbs.length - 1 ? " is-current" : "")}
                  title={i === crumbs.length - 1 ? "当前隔离层" : "退回到这一层"}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    const next = crumbTarget(doc, props.isolationRoot!, c.id);
                    props.onIsolation!(next);
                  }}
                >
                  {c.name}
                </button>
              </span>
            ))}
          </span>
          <span className="cv-iso-count">{Math.max(0, subtreeIds(doc, props.isolationRoot!).length - 1)} 个对象</span>
          <button
            type="button"
            className="cv-iso-exit"
            title="退出隔离模式（Esc）"
            onClick={(ev) => {
              ev.stopPropagation();
              props.onIsolation!(null);
            }}
          >
            退出
          </button>
        </div>
      )}
      {props.guidesVisible !== false && props.doc.guides && props.doc.guides.length > 0 && (
        <Guides guides={props.doc.guides} view={props.view} activeId={guideDragId} />
      )}
      {props.rulers && (() => {
        const b = props.doc.artboards.find((x) => x.id === props.activeBoardId) ?? props.doc.artboards[0];
        return b ? <Rulers view={props.view} board={b} unit={props.unit} onCreateGuide={props.onCreateGuide} /> : null;
      })()}
    </div>
  );
}
