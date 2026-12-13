/** 主编辑壳：顶栏 + 文档标签 + 三栏（工具轨 / 选项栏+画布 / 面板坞）+ 状态栏。 */
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from "react";
import { zh } from "../i18n/zh";
import { isNudgeBurst } from "../core/gestures";
import { addNode, circlePath, newId, removeNode } from "../core/docOps";
import {
  alignAnchors,
  anchorsNeedAlign,
  anchorsNeedDistribute,
  canJoinAnchors,
  deleteAnchors,
  distributeAnchors,
  hasDeletableAnchors,
  joinAnchors,
  type AnchorAlignMode,
  type AnchorDistributeAxis,
} from "../core/anchorOps";
import { addAnchorPoints, averageAnchors, cleanUpDoc, removeRedundantAnchors, simplifyPathNode, type CleanUpResult } from "../core/pathClean";
import { divideBelow, splitIntoGrid, type GridOptions } from "../core/pathGrid";
import { applyRecolor, type RecolorResult } from "../core/recolor";
import { SAME_LABELS, invertSelection, selectSame, type SameKey } from "../core/selectSame";
import { applyEffects, clearEffects, collectEffects, convertShapeEffectOf, crystallizeEffectOf, describeEffect, halftoneEffectOf, radialBlurEffectOf, scribbleEffectOf, cutoutEffectOf, watercolorEffectOf, dryBrushEffectOf, posterEdgesEffectOf, plasticWrapEffectOf, filmGrainEffectOf, frescoEffectOf, roughPastelsEffectOf, spongeEffectOf, coloredPencilEffectOf, texturizerEffectOf, smudgeStickEffectOf, neonGlowEffectOf, paletteKnifeEffectOf, distortEffectOf, glowEffectOf, featherEffectOf, mosaicEffectOf, pointillizeEffectOf, transformEffectOf, warpEffectOf, warpedGeometry, type ConvertShapeEffect, type DistortEffect, type NodeEffect } from "../core/effects";
import { GLOW_LABELS, describeGlow, type GlowKind } from "../core/glow";
import { describeFeather, type FeatherEffect } from "../core/feather";
import { describeMosaic, type MosaicEffect } from "../core/mosaic";
import { describeCrystallize, describePointillize, type PixelateEffect, type PixelateKind } from "../core/pixelate";
import { describeHalftone, type HalftoneEffect } from "../core/halftone";
import { describeRadialBlur, type RadialBlurEffect } from "../core/radialBlur";
import { describeScribble, type ScribbleEffect } from "../core/scribble";
import { describeCutout, type CutoutEffect } from "../core/cutout";
import { describeWatercolor, type WatercolorEffect } from "../core/watercolor";
import { describeDryBrush, type DryBrushEffect } from "../core/dryBrush";
import { describePosterEdges, type PosterEdgesEffect } from "../core/posterEdges";
import { describePlasticWrap, type PlasticWrapEffect } from "../core/plasticWrap";
import { describeFilmGrain, type FilmGrainEffect } from "../core/filmGrain";
import { describeFresco, type FrescoEffect } from "../core/fresco";
import { describeRoughPastels, type RoughPastelsEffect } from "../core/roughPastels";
import { describeSponge, type SpongeEffect } from "../core/sponge";
import { describeColoredPencil, type ColoredPencilEffect } from "../core/coloredPencil";
import { describeTexturizer, type TexturizerEffect } from "../core/texturizer";
import { describeSmudgeStick, type SmudgeStickEffect } from "../core/smudgeStick";
import { describeNeonGlow, type NeonGlowEffect } from "../core/neonGlow";
import { describePaletteKnife, type PaletteKnifeEffect } from "../core/paletteKnife";
import { DISTORT_LABELS, describeDistort, type DistortStyle } from "../core/distort";
import { warpSelection, type WarpOptions } from "../core/warp";
import { BLEND_SPACING_LABELS, DEFAULT_BLEND_DISTANCE, DEFAULT_BLEND_STEPS, blendInfoOf, blendSpineInfo, clearBlendSpine, expandBlend, expandHint, expandLabel, expandableBlendIds, isBlendGroup, makeBlend, rebuildBlend, releaseBlend, resolveBlendSteps, reverseBlendStack, setBlendSpine, type BlendOutcome, type BlendSpacing } from "../core/blend";
import { BOARD_PRESETS, applyBoardPreset, duplicateArtboard, fitBoardToContent, moveArtboard, type DuplicateBoardResult } from "../core/artboards";
import { allLayerFlag, layerDisplayOrder, nextLayerFlagValue, selectLayerIds } from "../core/layerSelection";
import { EMPTY_LAYER_FILTER, filterLayerTree, isLayerFilterActive, type LayerFilter } from "../core/layerFilter";
import { booleanSubpaths, pathfinderPieces, sortPathNodesByZ, type BoolOp, type PathfinderOp } from "../core/bool";
import {
  alignNodes,
  arrangeNodes,
  canGroup,
  canMoveLayer,
  containerOf,
  distributeNodes,
  flipNodes,
  groupNodes,
  moveLayerNode,
  rotateNodes,
  scaleNodes,
  skewNodes,
  translateNode,
  clampSkewAngle,
  MAX_SKEW_ANGLE,
  ungroupNodes,
  type AlignMode,
  type ArrangeMode,
  type LayerDropZone,
  type RefPoint,
  REF_FRACTIONS,
  refPointOf,
} from "../core/vectorOps";
import { docToSVG, svgToNodes, svgToPathNodes } from "../core/svg";
import { loadSystemFont } from "../engine/fonts";
import { loadOutlineFace, outlineText, replaceTextWithOutlines } from "../core/textOutline";
import { offsetPathNode, outlineStrokeNode, smoothPathNode } from "../core/pathfx";
import { inscribedCircleOf } from "../core/inscribed";
import { describeTransformEach, transformEach, type TransformEachOptions } from "../core/transformEach";
import { describeScale, scaleSelection as scaleSelAbout, type ScaleOptions } from "../core/scaleSelection";
import { describeMove, describeReflect, describeRotate, moveSelection, reflectSelection, rotateSelection, type MoveOptions, type ReflectOptions, type RotateOptions } from "../core/transformOps";
import { ALIGN_LABELS as ALIGN_NAMES, alignSelectionTo, alignTarget, boxOf, spreadBySpacing, spreadItems, type AlignTargetMode, type SpreadAxis } from "../core/alignPanel";
import { publishCursor } from "../core/infoBus";
import { CONVERT_SHAPE_LABELS, describeConvertShape, type ConvertShapeKind } from "../core/convertShape";
import type { TransformEffectOptions } from "../core/transformEffect";
import { convertTextMode, nodeBox, unionBox } from "../core/geom";
import { groupBox } from "../engine/pick";
import { noPaint, noStroke, solid, BLEND_MODES, LAYER_TAGS, type AnchorRef, type Artboard, type BlendMode, type GradStop, type GroupNode, type LayerTag, type Node, type Paint, type PathNode, type Pt, type Stroke, type SubPath, type TextNode, type VexaDoc, type Swatch, type SwatchKind, type TextAlign } from "../core/types";
import { insertGradStop, paintPreview, paintStops, stopAlpha, stopCssColor, strokePaint, strokeStops as strokeGradStops } from "../core/paint";
import { addSwatch, deleteSwatch, linkFill, linkStroke, mergeSwatches, swatchById, swatchesOf, updateSwatch, type MergeSwatchesResult, type SwatchResult } from "../core/swatches";
import { fitBoard, zoomAt, type View } from "../engine/view";
import type { ToolId } from "../engine/render";
import { useDocStore } from "../stores/docStore";
import type { VexaSettings } from "../stores/settings";
import { exportPNG, fileNameOf, pickExport, pickImage, pickSVGOpen, pickVexSave, readImageDataURL, readTextFile, traceImage, writeBinaryBytes, writeTextFile, type TraceOptions } from "../engine/io";
import { serializeVex, normalizeVexView, vexViewShowsBoard, type VexView } from "../core/vex";
import { WIDTH_PROFILES, applyWidthProfile, detectProfile, flipProfileEnds, flipProfileSides } from "../core/widthProfiles";
import { applyDocSettings, validateDocSettings, type DocSettings } from "../core/documentSettings";
import { addGuide, clearGuides } from "../core/guides";
import {
  createLayer,
  createSublayer,
  duplicateLayers,
  flattenLayers,
  groupIdsUnder,
  lockOtherLayers,
  moveToNewLayer,
  pruneEmptyLayers,
  recallSelection,
  removeSelection,
  saveSelection,
  savedSelectionsOf,
  soloLayer,
} from "../core/layers";
import { alignToPixelGrid } from "../core/pixelGrid";
import { UNITS, fromUnit } from "../core/units";
import { addPreset, useCustomPresets } from "../stores/boardPresets";
import CanvasView from "./CanvasView";
import BrandMark from "./BrandMark";
import Icon, { type IconName } from "./Icon";
import MenuBar, { type MenuGroup } from "./MenuBar";
import AboutDialog from "./AboutDialog";
import BoardPresetDialog from "./BoardPresetDialog";
import DocumentDialog from "./DocumentDialog";
import PathGridDialog from "./PathGridDialog";
import RecolorDialog from "./RecolorDialog";
import EffectDialog from "./EffectDialog";
import WarpDialog from "./WarpDialog";
import WarpEffectDialog from "./WarpEffectDialog";
import DistortDialog from "./DistortDialog";
import ConvertShapeDialog from "./ConvertShapeDialog";
import TransformEffectDialog from "./TransformEffectDialog";
import AlignPanel from "./AlignPanel";
import InfoPanel from "./InfoPanel";
import DocInfoPanel from "./DocInfoPanel";
import ShortcutPanel from "./ShortcutPanel";
import FindDialog from "./FindDialog";
import LinksPanel from "./LinksPanel";
import GlowDialog from "./GlowDialog";
import FeatherDialog from "./FeatherDialog";
import MosaicDialog from "./MosaicDialog";
import PixelateDialog from "./PixelateDialog";
import HalftoneDialog from "./HalftoneDialog";
import RadialBlurDialog from "./RadialBlurDialog";
import ScribbleDialog from "./ScribbleDialog";
import CutoutDialog from "./CutoutDialog";
import ArtEffectDialog, { type ArtKind } from "./ArtEffectDialog";
import SimplifyDialog from "./SimplifyDialog";
import { applySimplify, type SimplifyOptions } from "../core/simplify";
import { canIsolate, isolationRootOf, selectableRoots } from "../core/isolation";
import NavigatorPanel from "./NavigatorPanel";
import ViewDialog from "./ViewDialog";
import {
  addView,
  parseViews,
  removeView,
  renameView,
  serializeViews,
  viewMatches,
  viewZoomLabel,
  type SavedView,
} from "../core/views";
import TransformEachDialog from "./TransformEachDialog";
import ScaleDialog from "./ScaleDialog";
import { MoveDialog, ReflectDialog, RotateDialog } from "./TransformDialog";
import BlendDialog, { type BlendSettings } from "./BlendDialog";
import SwatchesDialog from "./SwatchesDialog";
import GraphicStylesPanel from "./GraphicStylesPanel";
import SymbolsPanel from "./SymbolsPanel";
import PatternsPanel from "./PatternsPanel";
import BrushesPanel from "./BrushesPanel";
import AppearancePanel from "./AppearancePanel";
import FloatingWindow from "./FloatingWindow";
import { expandSymbolInstance, symbolById, symbolUsage } from "../core/symbols";
import { expandAppearance } from "../core/expandAppearance";
import { nextScreenMode, screenModeLabel, type ScreenMode } from "../core/screenMode";
import { patternById } from "../core/patterns";
import { brushById } from "../core/brushes";
import { overprintHint, toggleOutlineLayer } from "../core/viewmode";
import "./EditorShell.css";
import { BLEND_LABELS } from "./blendLabels";

interface Props {
  initialDoc: VexaDoc;
  initialPath: string | null;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  settings: VexaSettings;
  onSettings: () => void;
  onSettingsChange: (patch: Partial<VexaSettings>) => void;
  closing?: boolean;
  onExit: () => void;
  onOpenRequest: () => void;
  onSaved: (path: string, doc: VexaDoc) => void;
  pendingTrace: string | null;
  /** 工程文件里存下来的视口，进编辑器时还原 */
  initialView?: VexView | null;
}

const TOOLS: Array<{ id: ToolId; icon: IconName; label: string; key: string }> = [
  { id: "select", icon: "select", label: zh.tool.select, key: "V" },
  { id: "direct", icon: "direct", label: zh.tool.direct, key: "A" },
  { id: "pen", icon: "pen", label: zh.tool.pen, key: "P" },
  { id: "line", icon: "line", label: zh.tool.line, key: "\\" },
  { id: "pencil", icon: "pencil", label: zh.tool.pencil, key: "N" },
  { id: "width", icon: "width", label: zh.tool.width, key: "W" },
  { id: "eraser", icon: "eraser", label: zh.tool.eraser, key: "E" },
  { id: "eyedropper", icon: "eyedropper", label: zh.tool.eyedropper, key: "I" },
  { id: "gradient", icon: "gradient", label: zh.tool.gradient, key: "G" },
  { id: "scissors", icon: "scissors", label: zh.tool.scissors, key: "C" },
  { id: "smooth", icon: "smooth", label: zh.tool.smooth, key: "Shift+M" },
  { id: "rect", icon: "rect", label: zh.tool.rect, key: "M" },
  { id: "roundrect", icon: "roundrect", label: zh.tool.roundrect, key: "U" },
  { id: "ellipse", icon: "ellipse", label: zh.tool.ellipse, key: "L" },
  { id: "circle", icon: "circle", label: zh.tool.circle, key: "⇧L" },
  { id: "polygon", icon: "polygon", label: zh.tool.polygon, key: "Y" },
  { id: "star", icon: "star", label: zh.tool.star, key: "⇧S" },
  { id: "scale", icon: "scale", label: zh.tool.scale, key: "S" },
  { id: "rotate", icon: "rotate", label: zh.tool.rotate, key: "R" },
  { id: "text", icon: "text", label: zh.tool.text, key: "T" },
  { id: "artboard", icon: "artboard", label: zh.tool.artboard, key: "⇧O" },
  { id: "hand", icon: "hand", label: zh.tool.hand, key: "H" },
  { id: "zoom", icon: "zoom", label: zh.tool.zoom, key: "Z" },
];

/** 工具按任务分组；双列排布，避免一排 20 个图标没有语义。 */
const TOOL_GROUPS: Array<{ label: string; ids: ToolId[] }> = [
  { label: "选择", ids: ["select", "direct"] },
  { label: "路径与笔", ids: ["pen", "line", "pencil", "width"] },
  { label: "修形", ids: ["eraser", "scissors", "smooth"] },
  { label: "颜色", ids: ["eyedropper", "gradient"] },
  { label: "形状", ids: ["rect", "roundrect", "ellipse", "circle", "polygon", "star", "text"] },
  { label: "变换", ids: ["rotate", "scale"] },
  { label: "画板", ids: ["artboard"] },
  { label: "视图", ids: ["hand", "zoom"] },
];

const PAINT_TOOLS: ToolId[] = ["pen", "rect", "roundrect", "ellipse", "circle", "polygon", "star", "text", "gradient"];
const STROKE_ONLY_TOOLS: ToolId[] = ["line", "pencil"];

const FONTS: Array<[label: string, value: string]> = [
  ["微软雅黑", "Microsoft YaHei"],
  ["宋体", "SimSun"],
  ["黑体", "SimHei"],
  ["楷体", "KaiTi"],
  ["仿宋", "FangSong"],
  ["Arial", "Arial"],
  ["Georgia", "Georgia"],
  ["Times New Roman", "Times New Roman"],
  ["Courier New", "Courier New"],
  ["Segoe UI", "Segoe UI"],
];

const PRESET_OPTS: Array<{ id: TraceOptions["preset"]; label: string; def: Omit<TraceOptions, "preset"> }> = [
  { id: "photo", label: zh.trace.presets[0], def: { colors: 6, detail: 3, smooth: 55, speckle: 10 } },
  { id: "illustration", label: zh.trace.presets[1], def: { colors: 7, detail: 5, smooth: 60, speckle: 4 } },
  { id: "lineart", label: zh.trace.presets[2], def: { colors: 2, detail: 4, smooth: 70, speckle: 6 } },
  { id: "pixel", label: zh.trace.presets[3], def: { colors: 8, detail: 1, smooth: 20, speckle: 0 } },
];

const PALETTE_COLORS = [
  "#0f76d6", "#6fc0ff", "#5ac8fa", "#30d158", "#00c7be", "#ffd60a",
  "#ff9f0a", "#ff375f", "#af52de", "#5856d6", "#8e8e93", "#ffffff",
];

const RECENT_COLORS_KEY = "vexa.recent-colors";
const MAX_RECENT_COLORS = 10;

function readRecentColors(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_COLORS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((c): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)).slice(0, MAX_RECENT_COLORS);
  } catch {
    return [];
  }
}

let recentColors = typeof window === "undefined" ? [] : readRecentColors();
const recentColorListeners = new Set<() => void>();
let recentSaveTimer: ReturnType<typeof setTimeout> | null = null;

function subscribeRecentColors(cb: () => void) {
  recentColorListeners.add(cb);
  return () => recentColorListeners.delete(cb);
}

function rememberColor(color: string) {
  const hex = color.toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(hex) || recentColors[0] === hex) return;
  recentColors = [hex, ...recentColors.filter((c) => c !== hex)].slice(0, MAX_RECENT_COLORS);
  for (const cb of recentColorListeners) cb();
  if (recentSaveTimer) clearTimeout(recentSaveTimer);
  recentSaveTimer = setTimeout(() => {
    try { window.localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(recentColors)); } catch { /* 忽略存储失败 */ }
  }, 250);
}

function ColorSwatches({ value, swatchId, swatches = [], onPick, onManage }: { value?: string; swatchId?: string; swatches?: Swatch[]; onPick: (color: string, swatchId?: string) => void; onManage?: () => void }) {
  const recent = useSyncExternalStore(subscribeRecentColors, () => recentColors, () => recentColors);
  const active = swatchId ? undefined : value?.toLowerCase();
  const chips = (list: string[]) => list.map((color) => (
    <button
      key={color}
      type="button"
      className={"color-chip" + (active === color ? " is-on" : "")}
      style={{ background: color }}
      title={color}
      aria-label={`使用颜色 ${color}`}
      onClick={() => { rememberColor(color); onPick(color); }}
    />
  ));
  const docChips = swatches.map((s) => (
    <button
      key={s.id}
      type="button"
      className={"color-chip color-doc-chip" + (swatchId === s.id ? " is-on" : "") + (s.kind === "spot" ? " is-spot" : "")}
      style={{ background: s.color }}
      title={`${s.name} · ${s.kind === "spot" ? "专色" : "印刷色"} · ${s.color}`}
      aria-label={`使用文档色板 ${s.name}`}
      aria-pressed={swatchId === s.id}
      onClick={() => { rememberColor(s.color); onPick(s.color, s.id); }}
    />
  ));
  const link = swatchId ? swatches.find((s) => s.id === swatchId) : undefined;
  return (
    <div className="color-quick">
      {link && (
        <div className="color-link-note">
          <span className="color-link-dot" style={{ background: link.color }} />
          全局链接 · {link.name}
        </div>
      )}
      {recent.length > 0 && (
        <div className="color-quick-row">
          <span className="color-quick-label">最近</span>
          <div className="color-quick-grid">{chips(recent)}</div>
        </div>
      )}
      {(swatches.length > 0 || onManage) && (
        <div className="color-quick-row">
          <span className="color-quick-label">文档</span>
          <div className="color-quick-grid">
            {docChips}
            {onManage && (
              <button type="button" className="color-manage" onClick={onManage} title="管理文档色板" aria-label="管理文档色板">管理</button>
            )}
          </div>
        </div>
      )}
      <div className="color-quick-row">
        <span className="color-quick-label">色板</span>
        <div className="color-quick-grid">{chips(PALETTE_COLORS)}</div>
      </div>
    </div>
  );
}


function bboxOf(doc: VexaDoc, ids: string[]) {
  let box = null as ReturnType<typeof unionBox> | null;
  for (const id of ids) {
    const n = doc.nodes[id];
    if (!n) continue;
    const b = n.kind === "group" ? groupBox(doc, n) : nodeBox(warpedGeometry(n));
    if (b) box = unionBox(box, b);
  }
  return box;
}

/** 把导入结果等比放进画板中央；组按内部叶子统一缩放，剪裁路径也随内容缩放。 */
function fitNodes(nodes: Node[], board: Artboard, roots?: string[]): void {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const childIds = new Set<string>();
  for (const n of nodes) if (n.kind === "group") for (const c of n.children) childIds.add(c);
  const tops = (roots ?? nodes.filter((n) => !childIds.has(n.id)).map((n) => n.id))
    .map((id) => byId.get(id))
    .filter((n): n is Node => !!n);

  const boxOf = (n: Node): ReturnType<typeof unionBox> | null => {
    if (n.kind !== "group") return nodeBox(n);
    let box: ReturnType<typeof unionBox> | null = null;
    for (const id of n.children) {
      if (id === n.clip) continue;
      const child = byId.get(id);
      if (child) {
        const b = boxOf(child);
        if (b) box = unionBox(box, b);
      }
    }
    return box;
  };

  let box = null as ReturnType<typeof unionBox> | null;
  for (const n of tops) {
    const b = boxOf(n);
    if (b) box = unionBox(box, b);
  }
  if (!box || box.w < 1 || box.h < 1) return;
  const s = Math.min((board.w * 0.86) / box.w, (board.h * 0.86) / box.h);
  const offX = board.x + (board.w - box.w * s) / 2 - box.x * s;
  const offY = board.y + (board.h - box.h * s) / 2 - box.y * s;

  const apply = (n: Node): void => {
    if (n.kind === "group") {
      for (const id of n.children) {
        const child = byId.get(id);
        if (child) apply(child);
      }
      return;
    }
    if (n.kind === "text") {
      n.x = n.x * s + offX;
      n.y = n.y * s + offY;
      n.size = Math.round(n.size * s * 100) / 100;
      if (n.tracking) n.tracking = Math.round(n.tracking * s * 100) / 100;
      if ((n.textMode ?? "point") === "area") {
        n.boxW = Math.max(1, (n.boxW ?? 120) * Math.abs(s));
        n.boxH = Math.max(1, (n.boxH ?? 60) * Math.abs(s));
        if (n.firstIndent) n.firstIndent *= Math.abs(s);
        if (n.paraSpace) n.paraSpace *= Math.abs(s);
      }
      if (n.textMode === "path") {
        for (const sub of n.pathSubpaths ?? []) {
          for (const a of sub.anchors) {
            a.x = a.x * s + offX;
            a.y = a.y * s + offY;
            if (a.hIn) { a.hIn.x = a.hIn.x * s + offX; a.hIn.y = a.hIn.y * s + offY; }
            if (a.hOut) { a.hOut.x = a.hOut.x * s + offX; a.hOut.y = a.hOut.y * s + offY; }
          }
        }
        n.pathStart = (n.pathStart ?? 0) * Math.abs(s);
        if (n.baseline) n.baseline *= Math.abs(s);
      }
      return;
    }
    if (n.kind === "image" || n.kind === "symbol") {
      n.x = n.x * s + offX;
      n.y = n.y * s + offY;
      n.w *= s;
      n.h *= s;
      return;
    }
    for (const sub of n.subpaths) {
      for (const a of sub.anchors) {
        a.x = a.x * s + offX;
        a.y = a.y * s + offY;
        if (a.hIn) { a.hIn.x = a.hIn.x * s + offX; a.hIn.y = a.hIn.y * s + offY; }
        if (a.hOut) { a.hOut.x = a.hOut.x * s + offX; a.hOut.y = a.hOut.y * s + offY; }
      }
    }
  };
  for (const n of tops) apply(n);
}

export default function EditorShell(props: Props) {
  const { initialView } = props;
  const store = useDocStore(props.initialDoc);
  const doc = store.doc;
  const [boardIndex, setBoardIndex] = useState(0);
  const board = doc.artboards[boardIndex] ?? doc.artboards[0];

  const [tool, setTool] = useState<ToolId>("select");
  const [selected, setSelected] = useState<string[]>([]);
  const [anchorSel, setAnchorSel] = useState<AnchorRef[]>([]);
  const [anchorReset, setAnchorReset] = useState(0);
  const anchorCount = anchorSel.length;
  const [vp, setVp] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null);
  const [space, setSpace] = useState(false);
  const [tab, setTab] = useState<"props" | "layers" | "styles" | "symbols" | "patterns" | "brushes" | "appearance">("props");
  const [dockOpen, setDockOpen] = useState(true);
  const [screenMode, setScreenMode] = useState<ScreenMode>("normal");
  const [chromeHidden, setChromeHidden] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  /** 轮廓模式：只画几何线（View > Outline，Ctrl+Y） */
  const [outlineMode, setOutlineMode] = useState(false);
  /** 单层轮廓：Ctrl 点图层面板眼睛，只让这几层走轮廓 */
  const [outlineIds, setOutlineIds] = useState<string[]>([]);
  /** 像素预览（Ctrl+Alt+Y）：按成品像素出图，放大能看到方块 */
  const [pixelPreview, setPixelPreview] = useState(false);
  /** 视图 > 叠印预览：屏幕上按正片叠底压暗重叠处 */
  const [overprint, setOverprint] = useState(false);
  /** 修剪视图：只留画板内成品，隐藏粘贴板点阵与画板名 */
  const [trimView, setTrimView] = useState(false);
  /** 像素网格（Ctrl+Alt+'）：≥500% 时按 1 文档像素画淡灰格 */
  const [pixelGridOn, setPixelGridOn] = useState(false);
  const [ctxShift, setCtxShift] = useState(0);
  const ctxRef = useRef<HTMLDivElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [about, setAbout] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [docSettingsOpen, setDocSettingsOpen] = useState(false);
  const [gridSplitOpen, setGridSplitOpen] = useState(false);
  const [recolorOpen, setRecolorOpen] = useState(false);
  const [effectOpen, setEffectOpen] = useState<NodeEffect["kind"] | null>(null);
  const [lastEffect, setLastEffect] = useState<NodeEffect | null>(null);
  const [warpOpen, setWarpOpen] = useState(false);
  /** 效果 > 变形（非破坏）弹窗 */
  const [warpEffectOpen, setWarpEffectOpen] = useState(false);
  /** 效果 > 扭曲和变换弹窗；值是要打开的样式 */
  const [distortStyle, setDistortStyle] = useState<DistortStyle | null>(null);
  /** 效果 > 转换为形状；值是要打开的形状 */
  const [convertShapeKind, setConvertShapeKind] = useState<ConvertShapeKind | null>(null);
  /** 效果 > 风格化：外 / 内发光 */
  const [glowOpen, setGlowOpen] = useState<GlowKind | null>(null);
  const [featherOpen, setFeatherOpen] = useState(false);
  /** 效果 > 像素化 > 马赛克 */
  const [mosaicOpen, setMosaicOpen] = useState(false);
  /** 效果 > 像素化 > 晶格化 / 点状化（共用一个浮窗） */
  const [pixelateOpen, setPixelateOpen] = useState<PixelateKind | null>(null);
  /** 效果 > 像素化 > 彩色半调 */
  const [halftoneOpen, setHalftoneOpen] = useState(false);
  /** 效果 > 模糊 > 径向模糊 */
  const [radialOpen, setRadialOpen] = useState(false);
  /** 效果 > 风格化 > 涂抹 */
  const [scribbleOpen, setScribbleOpen] = useState(false);
  /** 效果 > 艺术效果 > 木刻 */
  const [cutoutOpen, setCutoutOpen] = useState(false);
  /** 效果 > 艺术效果：水彩 / 干画笔 / 海报边缘 共用弹窗 */
  const [artOpen, setArtOpen] = useState<ArtKind | null>(null);
  /** 效果 > 扭曲和变换 > 变换（副本） */
  const [transformEffectOpen, setTransformEffectOpen] = useState(false);
  /** 对象 > 混合弹窗：make 建立、edit 改步数 */
  const [blendOpen, setBlendOpen] = useState<"make" | "edit" | null>(null);
  const [swatchesOpen, setSwatchesOpen] = useState(false);
  const [xformOpen, setXformOpen] = useState(false);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [rotOpen, setRotOpen] = useState(false);
  const [reflectOpen, setReflectOpen] = useState(false);
  /** 窗口 > 对齐面板（Shift+F7） */
  const [alignOpen, setAlignOpen] = useState(false);
  /** 窗口 > 信息面板（F8） */
  const [infoOpen, setInfoOpen] = useState(false);
  /** 窗口 > 文档信息面板 */
  const [docInfoOpen, setDocInfoOpen] = useState(false);
  /** 窗口 > 导航器面板 */
  const [navOpen, setNavOpen] = useState(false);
  /** 编辑 > 键盘快捷键…（Ctrl+Alt+K） */
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  /** 选择 > 查找… */
  const [findOpen, setFindOpen] = useState(false);
  /** 对象 > 路径 > 简化… */
  const [simplifyOpen, setSimplifyOpen] = useState(false);
  /** 窗口 > 链接面板 */
  const [linksOpen, setLinksOpen] = useState(false);
  /** 隔离模式：当前隔离的组 id（null 表示未隔离） */
  const [isolationId, setIsolationId] = useState<string | null>(null);
  /** 视图 > 新建 / 编辑视图：已存视图（本机保存） */
  const [savedViews, setSavedViews] = useState<SavedView[]>(() => {
    try {
      return parseViews(localStorage.getItem("vexa.views.v1"));
    } catch {
      return [];
    }
  });
  const [viewDlg, setViewDlg] = useState<{ mode: "new" | "rename"; id?: string; value?: string } | null>(null);
  const [alignTargetMode, setAlignTargetMode] = useState<AlignTargetMode>("selection");
  /** 关键对象：其余对象对齐到它，它自己不动 */
  const [alignKeyId, setAlignKeyId] = useState<string | null>(null);
  /** 对齐面板里的「间距」数值，关掉再开还留着 */
  const [alignGap, setAlignGap] = useState(16);
  type LastXform =
    | { kind: "each"; opts: TransformEachOptions }
    | { kind: "scale"; opts: ScaleOptions }
    | { kind: "move"; opts: MoveOptions }
    | { kind: "reflect"; opts: ReflectOptions }
    | { kind: "rotate"; deg: number }
    | { kind: "flip"; axis: "h" | "v" };
  const [lastXform, setLastXform] = useState<LastXform | null>(null);
  /** 悬停提示：工具轨等被 overflow 裁剪的区域改由这一层统一渲染（原先的 ::after 会被滚动容器切掉） */
  const [hoverTip, setHoverTip] = useState<{ text: string; left?: number; right?: number; top: number } | null>(null);

  useEffect(() => {
    let last: HTMLElement | null = null;
    const pick = (target: EventTarget | null): HTMLElement | null => {
      const el = target as HTMLElement | null;
      if (!el || typeof el.closest !== "function") return null;
      return el.closest("[data-tip]") as HTMLElement | null;
    };
    const onOver = (e: PointerEvent) => {
      const el = pick(e.target);
      if (el === last) return;
      last = el;
      if (!el) {
        setHoverTip(null);
        return;
      }
      const text = (el.getAttribute("data-tip") || "").trim();
      if (!text) {
        setHoverTip(null);
        return;
      }
      const r = el.getBoundingClientRect();
      // 工具轨里的按钮只是窄格，提示要对齐整条轨的右缘，否则会压在按钮上
      const rail = el.closest(".ed-rail");
      const anchor = rail ? rail.getBoundingClientRect() : r;
      // 右侧放不下就翻到左边，永远不出窗口
      const flip = anchor.right + 200 > window.innerWidth;
      setHoverTip({
        text,
        left: flip ? undefined : Math.round(anchor.right + 9),
        right: flip ? window.innerWidth - anchor.left + 9 : undefined,
        top: Math.round(r.top + r.height / 2),
      });
    };
    const hide = () => {
      last = null;
      setHoverTip(null);
    };
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerdown", hide);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", hide);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, []);
  const [tracePath, setTracePath] = useState<string | null>(props.pendingTrace);
  const [fileName, setFileName] = useState<string | null>(props.initialPath);
  const [savedVersion, setSavedVersion] = useState(0);
  const [newFill, setNewFill] = useState<Paint>(solid("#0f76d6"));
  const [newStroke, setNewStroke] = useState<Stroke>(noStroke("#17171c"));
  const [shapeOpts, setShapeOpts] = useState({ radius: 12, sides: 5, points: 5, inner: 0.5 });
  const [circleFromCenter, setCircleFromCenter] = useState(false);
  const [eraserDia, setEraserDia] = useState(24);

  const toastTimer = useRef<number | undefined>(undefined);
  const cursorTextRef = useRef<HTMLSpanElement | null>(null);
  const cursorValueRef = useRef<Pt | null>(null);
  const cursorRafRef = useRef(0);

  /** 选择集只在真正变化时更新；重复点选同一对象不再触发整壳重渲染。 */
  const selectIds = useCallback((ids: string[]) => {
    setSelected((prev) =>
      prev.length === ids.length && prev.every((id, i) => id === ids[i]) ? prev : ids,
    );
  }, []);

  /** 鼠标坐标只改状态栏那一小段文本，不触发 EditorShell 重渲染。 */
  const updateCursor = useCallback((p: Pt | null) => {
    cursorValueRef.current = p;
    if (cursorRafRef.current) return;
    cursorRafRef.current = requestAnimationFrame(() => {
      cursorRafRef.current = 0;
      const q = cursorValueRef.current;
      publishCursor(q);
      const el = cursorTextRef.current;
      if (!el) return;
      el.textContent = q ? `X ${Math.round(q.x)}　Y ${Math.round(q.y)}` : "";
      el.style.visibility = q ? "visible" : "hidden";
    });
  }, []);

  useEffect(() => () => {
    if (cursorRafRef.current) cancelAnimationFrame(cursorRafRef.current);
  }, []);

  const say = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // 切画板时自动适合该板（画板工具在画布上切板不触发，避免拖动时视口跳）
  const boardIdRef = useRef("");
  const noFitBoardIdRef = useRef<string | null>(null);

  // 画布尺寸就绪后给一次视口：工程里存过视口就先还原，否则适合画板
  useEffect(() => {
    if (vp.w <= 0 || view) return;
    const saved = normalizeVexView(initialView);
    if (saved && vexViewShowsBoard(saved, board, vp)) {
      noFitBoardIdRef.current = board.id;
      setView({ zoom: saved.zoom, panX: saved.panX, panY: saved.panY });
    } else {
      setView(fitBoard(board, vp.w, vp.h));
    }
  }, [vp, view, board, initialView]);
  useEffect(() => {
    const suppress = board.id === noFitBoardIdRef.current;
    if (suppress) noFitBoardIdRef.current = null;
    if (vp.w > 0 && boardIdRef.current && boardIdRef.current !== board.id && !suppress) {
      setView(fitBoard(board, vp.w, vp.h));
    }
    boardIdRef.current = board.id;
  }, [board, vp]);

  const safeSelected = useMemo(() => selected.filter((id) => !!doc.nodes[id]), [selected, doc, store.version]);
  const widthSel = useMemo(
    () => safeSelected.map((id) => doc.nodes[id]).find((n): n is PathNode => !!n && n.kind === "path" && n.stroke.kind !== "none"),
    [safeSelected, doc, store.version],
  );
  const textNodes = useMemo(
    () => safeSelected.map((id) => doc.nodes[id]).filter((n): n is TextNode => !!n && n.kind === "text"),
    [safeSelected, doc, store.version],
  );
  const selBox = useMemo(() => bboxOf(doc, safeSelected), [doc, safeSelected, store.version]);
  const patchText = useCallback(
    (fn: (n: TextNode) => void) => {
      if (!safeSelected.length) return;
      store.commit((d) => {
        for (const id of safeSelected) {
          const n = d.nodes[id];
          if (n?.kind === "text") fn(n);
        }
      });
    },
    [safeSelected, store],
  );
  const toggleTextStyle = useCallback(
    (field: "bold" | "italic") => {
      const all = textNodes.length > 0 && textNodes.every((n) => !!n[field]);
      patchText((n) => {
        n[field] = !all;
      });
    },
    [patchText, textNodes],
  );
  const setTextAlign = useCallback(
    (align: TextAlign) => patchText((n) => { n.align = align; }),
    [patchText],
  );

  const setTextDirection = useCallback(
    (dir: "horizontal" | "vertical") => patchText((n) => {
      if (n.textMode === "path") return;
      if (dir === "vertical") n.textDirection = "vertical";
      else delete n.textDirection;
    }),
    [patchText],
  );
  const toggleTextDecoration = useCallback(
    (kind: "underline" | "strike") => patchText((n) => {
      if (n.textMode === "path") return;
      if (kind === "underline") {
        if (n.underline) delete n.underline;
        else n.underline = true;
      } else if (n.strike) {
        delete n.strike;
      } else {
        n.strike = true;
      }
    }),
    [patchText],
  );
  const setTextMode = useCallback(
    (mode: "point" | "area") => patchText((n) => convertTextMode(n, mode)),
    [patchText],
  );
  const outlineTextSel = useCallback(async () => {
    if (!textNodes.length) {
      say("请先选中文字");
      return;
    }
    const jobs = await Promise.all(
      textNodes.map(async (n) => {
        try {
          const bytes = await loadSystemFont(n.font, !!n.bold, !!n.italic);
          return { id: n.id, glyphs: outlineText(n, await loadOutlineFace(bytes, !!n.bold, !!n.italic)) };
        } catch {
          return { id: n.id, glyphs: [] as ReturnType<typeof outlineText> };
        }
      }),
    );
    if (!jobs.some((j) => j.glyphs.length)) {
      say("文字转路径失败：没有找到可用的本机字体轮廓");
      return;
    }
    let made: string[] = [];
    let converted = 0;
    store.commit((d) => {
      for (const job of jobs) {
        const ids = replaceTextWithOutlines(d, job.id, job.glyphs);
        if (!ids.length) continue;
        made = made.concat(ids);
        converted++;
      }
    });
    setSelected(made);
    say(converted ? `已把 ${converted} 个文字转为可编辑路径` : "没有转换成功");
  }, [say, store, textNodes]);
  const pathTextSel = useCallback(() => {
    const pathIds = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!pathIds.length) {
      say("路径文字需要先选中一条路径");
      return;
    }
    const pathId = pathIds[0];
    const textId = safeSelected.find((id) => doc.nodes[id]?.kind === "text") ?? "";
    let madeId = "";
    store.commit((d) => {
      const p = d.nodes[pathId];
      if (!p || p.kind !== "path") return;
      const first = p.subpaths[0]?.anchors[0];
      let text: TextNode;
      if (textId && d.nodes[textId]?.kind === "text") {
        text = d.nodes[textId] as TextNode;
      } else {
        madeId = newId(d, "t");
        text = {
          kind: "text",
          id: madeId,
          name: "路径文字",
          x: first?.x ?? 0,
          y: first?.y ?? 0,
          text: "路径文字",
          size: 32,
          font: "Microsoft YaHei",
          fill: p.fill.kind === "none" ? solid("#17171c") : { ...p.fill },
          opacity: p.opacity,
          visible: p.visible,
          locked: p.locked,
          textMode: "path",
        };
        d.nodes[madeId] = text;
        const host = containerOf(d, pathId);
        if (host) host.list.splice(host.list.indexOf(pathId), 1, madeId);
      }
      madeId = text.id;
      text.textMode = "path";
      text.pathSubpaths = structuredClone(p.subpaths) as SubPath[];
      text.pathStart = 0;
      text.pathSide = "left";
      text.baseline = 0;
      text.x = first?.x ?? text.x;
      text.y = first?.y ?? text.y;
      delete text.boxW;
      delete text.boxH;
      delete text.areaVAlign;
      delete text.firstIndent;
      delete text.paraSpace;
      delete text.columns;
      delete text.columnGutter;
      delete text.textDirection;
      removeNode(d, pathId);
    });
    if (!madeId) {
      say("这条路径不能转为文字");
      return;
    }
    setSelected([madeId]);
    say("已转为路径文字，可在属性坞改起点或左右侧");
  }, [doc, safeSelected, say, store]);
  const stepTextSize = useCallback(
    (delta: number) => patchText((n) => { n.size = Math.max(1, Math.min(400, n.size + delta)); }),
    [patchText],
  );
  const selectAllText = useCallback(() => {
    setSelected(Object.values(doc.nodes).filter((n) => n.kind === "text").map((n) => n.id));
  }, [doc, store.version]);
  const setBoardFromCanvas = useCallback((i: number) => {
    noFitBoardIdRef.current = doc.artboards[i]?.id ?? null;
    setBoardIndex(i);
  }, [doc.artboards]);

  // 面板开合或窗口缩放时，保持视口中心对应的文档位置不变
  const prevVpRef = useRef({ w: 0, h: 0 });
  useEffect(() => {
    const prev = prevVpRef.current;
    prevVpRef.current = vp;
    if (!view || !prev.w || !vp.w) return;
    const dx = (vp.w - prev.w) / 2;
    const dy = (vp.h - prev.h) / 2;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    setView((v) => (v ? { ...v, panX: v.panX + dx, panY: v.panY + dy } : v));
  }, [vp, view]);

  // 撤销后清理失效的选中项
  useEffect(() => {
    if (safeSelected.length !== selected.length) setSelected(safeSelected);
  }, [safeSelected, selected]);

  const dirty = store.version !== savedVersion;

  /* ---------------- 文件 ---------------- */

  const doSave = useCallback(
    async (asNew: boolean) => {
      try {
        let path = fileName;
        if (asNew || !path) path = await pickVexSave(doc.name || "未命名");
        if (!path) return;
        await writeTextFile(path, serializeVex(doc, view));
        setFileName(path);
        setSavedVersion(store.version);
        props.onSaved(path, doc);
        say(zh.vex.saved.replace("{path}", path));
      } catch (e) {
        say(zh.vex.saveFail.replace("{msg}", String((e as Error).message ?? e)));
      }
    },
    [doc, fileName, props, say, store.version, view],
  );

  // 自动保存：只在已保存过路径、且有改动时悄悄写盘
  useEffect(() => {
    const sec = props.settings.autoSave;
    if (!sec || !fileName) return;
    const timer = window.setInterval(() => {
      if (store.version !== savedVersion) void doSave(false);
    }, sec * 1000);
    return () => window.clearInterval(timer);
  }, [props.settings.autoSave, fileName, savedVersion, store.version, doSave]);

  const doExport = useCallback(
    async (fmt: "svg" | "png" | "pdf", scale: number, pdfAll: boolean) => {
      try {
        const name = fileName ? fileNameOf(fileName) : doc.name;
        const path = await pickExport(name, fmt);
        if (!path) return;
        if (fmt === "svg") await writeTextFile(path, docToSVG(doc, { boardId: board.id }));
        else if (fmt === "png") await exportPNG(doc, path, scale, board.id);
        else {
          const { exportPDF } = await import("../core/pdf");
          const result = await exportPDF(doc, {
            boardId: pdfAll ? undefined : board.id,
            fontLoader: loadSystemFont,
          });
          await writeBinaryBytes(path, result.bytes);
          setExportOpen(false);
          const done = zh.export.done.replace("{path}", path);
          say(result.warnings.length ? `${done}（${result.warnings[0]}）` : done);
          return;
        }
        setExportOpen(false);
        say(zh.export.done.replace("{path}", path));
      } catch (e) {
        say(zh.export.fail.replace("{msg}", String((e as Error).message ?? e)));
      }
    },
    [board, doc, fileName, say],
  );

  const applyDocumentSettings = useCallback(
    (patch: DocSettings, allBoards: boolean) => {
      const issue = validateDocSettings(patch);
      if (issue) {
        say(issue);
        return;
      }
      let count = 1;
      store.commit((d) => {
        const r = applyDocSettings(d, boardIndex, patch, { allBoards });
        count = r.boards ?? 1;
      });
      setDocSettingsOpen(false);
      say(allBoards && count > 1 ? `文档设置已同步 ${count} 个画板` : "文档设置已应用");
    },
    [boardIndex, say, store],
  );

  const addDocSwatch = useCallback(
    (input: { name: string; color: string; kind: SwatchKind }): SwatchResult => {
      let result: SwatchResult = { ok: false, error: "色板未写入" };
      store.commit((d) => { result = addSwatch(d, input); });
      return result;
    },
    [store],
  );

  const updateDocSwatch = useCallback(
    (id: string, patch: Partial<Pick<Swatch, "name" | "color" | "kind">>): SwatchResult => {
      let result: SwatchResult = { ok: false, error: "色板未写入" };
      store.commit((d) => { result = updateSwatch(d, id, patch); });
      return result;
    },
    [store],
  );

  const removeDocSwatch = useCallback(
    (id: string) => {
      store.commit((d) => { deleteSwatch(d, id); });
    },
    [store],
  );

  const mergeDocSwatches = useCallback(
    (list: Swatch[]): MergeSwatchesResult => {
      let result: MergeSwatchesResult = { added: 0 };
      store.commit((d) => { result = mergeSwatches(d, list); });
      return result;
    },
    [store],
  );

  const doPlaceImage = useCallback(
    async (path?: string) => {
      try {
        const p = path ?? (await pickImage());
        if (!p) return;
        const img = await readImageDataURL(p);
        const b = board;
        const s = Math.min((b.w * 0.9) / img.w, (b.h * 0.9) / img.h, 1);
        const nw = img.w * s;
        const nh = img.h * s;
        const x = b.x + (b.w - nw) / 2;
        const y = b.y + (b.h - nh) / 2;
        store.commit((d) => {
          const id = newId(d, "im");
          d.nodes[id] = {
            kind: "image",
            id,
            name: "图片",
            src: img.dataUrl,
            x,
            y,
            w: nw,
            h: nh,
            opacity: 1,
            visible: true,
            locked: false,
          };
          d.root.push(id);
        });
        say("已置入图片");
      } catch (e) {
        say(`置入失败：${String((e as Error).message ?? e)}`);
      }
    },
    [board, say, store],
  );

  const doTrace = useCallback(
    async (path: string, opts: TraceOptions) => {
      try {
        const svg = await traceImage(path, opts);
        const { nodes, nextSeq } = svgToPathNodes(svg, doc.seq);
        if (!nodes.length) {
          say("没有识别到可描摹的形状");
          return false;
        }
        fitNodes(nodes, board);
        store.commit((d) => {
          d.seq = nextSeq;
          for (const n of nodes) addNode(d, n);
        });
        setSelected(nodes.map((n) => n.id));
        setTracePath(null);
        say(zh.trace.done.replace("{n}", String(nodes.length)));
        return true;
      } catch (e) {
        say(zh.trace.fail.replace("{msg}", String((e as Error).message ?? e)));
        return false;
      }
    },
    [board, doc.seq, say, store],
  );

  /* ---------------- 编辑动作 ---------------- */

  const doImportSVG = useCallback(async () => {
    const path = await pickSVGOpen();
    if (!path) return;
    try {
      const svg = await readTextFile(path);
      const { nodes, roots, nextSeq } = svgToNodes(svg, doc.seq, "导入路径");
      if (!nodes.length) {
        say("没有在 SVG 里识别到可导入的图形或文字");
        return;
      }
      fitNodes(nodes, board, roots);
      store.commit((d) => {
        d.seq = nextSeq;
        for (const n of nodes) d.nodes[n.id] = n;
        for (const id of roots) d.root.push(id);
      });
      setSelected(roots);
      const texts = nodes.filter((n) => n.kind === "text").length;
      const shapes = nodes.filter((n) => n.kind === "path" && n.visible).length;
      const groups = roots.filter((id) => nodes.find((n) => n.id === id)?.kind === "group").length;
      say(
        `已导入 ${roots.length} 个顶层对象（内含 ${shapes} 个图形${texts ? ` · ${texts} 段文字` : ""}` +
          `${groups ? ` · ${groups} 个剪裁组` : ""}，支持渐变、引用、剪裁与基本变换）`,
      );
    } catch (e) {
      say(`SVG 导入失败：${String((e as Error).message ?? e)}`);
    }
  }, [board, doc.seq, say, store]);

  const deleteAnchorSelection = useCallback((): boolean => {
    if (!anchorSel.length) return false;
    if (!hasDeletableAnchors(doc, anchorSel)) {
      say("选中的锚点已经不存在");
      setAnchorSel([]);
      setAnchorReset((n) => n + 1);
      return true;
    }
    let removed = 0;
    store.commit((d) => {
      removed = deleteAnchors(d, anchorSel);
    });
    setSelected((prev) =>
      prev.filter((id) => {
        const n = doc.nodes[id];
        return !!n && (n.kind !== "path" || n.subpaths.length > 0);
      }),
    );
    setAnchorSel([]);
    setAnchorReset((n) => n + 1);
    say(`已删除 ${removed} 个锚点`);
    return true;
  }, [anchorSel, doc, say, store]);

  const deleteSelected = useCallback(() => {
    if (deleteAnchorSelection()) return;
    if (!safeSelected.length) return;
    store.commit((d) => {
      for (const id of safeSelected) removeNode(d, id);
    });
    setSelected([]);
  }, [deleteAnchorSelection, safeSelected, store]);

  const duplicate = useCallback(() => {
    if (!safeSelected.length) return;
    const ids: string[] = [];
    store.commit((d) => {
      for (const id of safeSelected) {
        const n = d.nodes[id];
        if (!n) continue;
        const copy = JSON.parse(JSON.stringify(n)) as Node;
        const nid = newId(d, n.kind === "text" ? "t" : n.kind === "image" ? "im" : n.kind === "symbol" ? "sym" : "n");
        copy.id = nid;
        d.nodes[nid] = copy;
        d.root.push(nid);
        if (copy.kind === "path") {
          for (const sub of copy.subpaths) for (const a of sub.anchors) {
            a.x += 12;
            a.y += 12;
            if (a.hIn) { a.hIn.x += 12; a.hIn.y += 12; }
            if (a.hOut) { a.hOut.x += 12; a.hOut.y += 12; }
          }
        } else if (copy.kind === "text" || copy.kind === "image" || copy.kind === "symbol") {
          copy.x += 12;
          copy.y += 12;
        }
        ids.push(nid);
      }
    });
    setSelected(ids);
  }, [safeSelected, store]);

  const clipboardRef = useRef<{ nodes: Record<string, Node>; tops: string[] } | null>(null);

  const gather = (src: Record<string, Node>, id: string, out: Record<string, Node>) => {
    const n = src[id];
    if (!n || out[id]) return;
    out[id] = n;
    if (n.kind === "group") for (const c of n.children) gather(src, c, out);
  };

  const doCopy = useCallback(
    (cut: boolean) => {
      if (!safeSelected.length) return;
      const nodes: Record<string, Node> = {};
      for (const id of safeSelected) gather(doc.nodes, id, nodes);
      clipboardRef.current = { nodes: JSON.parse(JSON.stringify(nodes)), tops: [...safeSelected] };
      say(`已复制 ${safeSelected.length} 个对象`);
      if (cut) {
        store.commit((d) => {
          for (const id of safeSelected) removeNode(d, id);
        });
        setSelected([]);
      }
    },
    [doc.nodes, safeSelected, say, store],
  );

  const doPaste = useCallback((mode: "offset" | "front" | "back" | "inplace" = "offset") => {
    const clip = clipboardRef.current;
    if (!clip || !clip.tops.length) return;
    const ids: string[] = [];
    store.commit((d) => {
      const map = new Map<string, string>();
      const clone = (id: string): string | null => {
        if (map.has(id)) return map.get(id)!;
        const src = clip.nodes[id];
        if (!src) return null;
        const copy = JSON.parse(JSON.stringify(src)) as Node;
        const nid = newId(d, copy.kind === "text" ? "t" : copy.kind === "image" ? "im" : copy.kind === "group" ? "g" : "n");
        map.set(id, nid);
        copy.id = nid;
        if (copy.kind === "group") {
          const kids: string[] = [];
          for (const c of copy.children) {
            const k = clone(c);
            if (k) kids.push(k);
          }
          copy.children = kids;
        }
        d.nodes[nid] = copy;
        return nid;
      };
      const anchor = mode === "front" || mode === "back" ? safeSelected[safeSelected.length - 1] : null;
      let list: string[] = d.root;
      let at = d.root.length;
      if (anchor) {
        const parent = Object.values(d.nodes).find((n) => n.kind === "group" && n.children.includes(anchor));
        list = parent && parent.kind === "group" ? parent.children : d.root;
        const idx = list.indexOf(anchor);
        at = Math.max(0, idx + (mode === "front" ? 1 : 0));
      }
      for (const id of clip.tops) {
        const nid = clone(id);
        if (!nid) continue;
        if (mode !== "front" && mode !== "back") d.root.push(nid);
        else if (!anchor) d.root.push(nid);
        if (mode === "offset") {
          const n = d.nodes[nid];
          if (n) translateNode(d, n, 16, 16);
        }
        if (anchor) {
          list.splice(at + ids.length, 0, nid);
        }
        ids.push(nid);
      }
    });
    setSelected(ids);
    const label = mode === "front" ? "贴在前面" : mode === "back" ? "贴在后面" : mode === "inplace" ? "原位粘贴" : "粘贴";
    say(`已${label} ${ids.length} 个对象`);
  }, [safeSelected, say, store]);

  const arrange = useCallback(
    (mode: ArrangeMode) => {
      if (!safeSelected.length) return;
      store.commit((d) => arrangeNodes(d, safeSelected, mode));
    },
    [safeSelected, store],
  );

  const alignSel = useCallback(
    (mode: AlignMode) => {
      if (!safeSelected.length) return;
      store.commit((d) => alignNodes(d, safeSelected, mode));
    },
    [safeSelected, store],
  );

  const alignAnchorSel = useCallback(
    (mode: AnchorAlignMode) => {
      if (anchorSel.length < 2) return;
      if (!anchorsNeedAlign(doc, anchorSel, mode)) {
        say("选中的锚点已经对齐");
        return;
      }
      let moved = 0;
      store.commit((d) => {
        moved = alignAnchors(d, anchorSel, mode);
      });
      say(moved ? `已对齐 ${moved} 个锚点` : "选中的锚点已经对齐");
    },
    [anchorSel, doc, say, store],
  );

  const distributeAnchorSel = useCallback(
    (axis: AnchorDistributeAxis) => {
      if (anchorSel.length < 3) return;
      if (!anchorsNeedDistribute(doc, anchorSel, axis)) {
        say("选中的锚点已经分布");
        return;
      }
      let moved = 0;
      store.commit((d) => {
        moved = distributeAnchors(d, anchorSel, axis);
      });
      say(moved ? `已分布 ${moved} 个锚点` : "选中的锚点已经分布");
    },
    [anchorSel, doc, say, store],
  );

  const averageAnchorSel = useCallback(
    (axis: "both" | "h" | "v") => {
      if (anchorSel.length < 2) {
        say("请先选中至少两个锚点");
        return;
      }
      let moved = 0;
      store.commit((d) => {
        moved = averageAnchors(d, anchorSel, axis);
      });
      say(moved ? `已平均 ${moved} 个锚点` : "锚点已经在平均位置");
    },
    [anchorSel, say, store],
  );

  const addAnchorSel = useCallback(() => {
    const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!ids.length) {
      say("请选中路径");
      return;
    }
    let added = 0;
    store.commit((d) => {
      for (const id of ids) {
        const n = d.nodes[id];
        if (n && n.kind === "path" && !n.locked) added += addAnchorPoints(n);
      }
    });
    say(added ? `已添加 ${added} 个锚点` : "这条路径没有可插入的线段");
  }, [doc, safeSelected, say, store]);

  const simplifySel = useCallback((tol: number) => {
    const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!ids.length) {
      say("请选中路径");
      return;
    }
    let removed = 0;
    store.commit((d) => {
      for (const id of ids) {
        const n = d.nodes[id];
        if (n && n.kind === "path" && !n.locked) removed += simplifyPathNode(n, tol);
      }
    });
    say(removed ? `简化完成，删掉 ${removed} 个锚点` : "这条路径已经很精简");
  }, [doc, safeSelected, say, store]);

  /** 简化… 对话框按下「简化」：按面板上的精度 + 角度批量写回。 */
  const simplifyWithOptions = useCallback((opt: SimplifyOptions) => {
    const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!ids.length) {
      say("请选中路径");
      setSimplifyOpen(false);
      return;
    }
    let removed = 0;
    store.commit((d) => {
      for (const id of ids) {
        const n = d.nodes[id];
        if (n && n.kind === "path" && !n.locked) removed += applySimplify(n, opt);
      }
    });
    setSimplifyOpen(false);
    say(removed ? `已简化，删掉 ${removed} 个锚点` : "这条路径已经很精简");
  }, [doc, safeSelected, say, store]);

  /** 进/退隔离模式：进入时把选择收窄到组内，退出时选中整组。 */
  const setIsolation = useCallback((id: string | null) => {
    if (!id) {
      const was = isolationId;
      setIsolationId(null);
      if (was && doc.nodes[was]) {
        selectIds([was]);
        say("已退出隔离模式");
      }
      return;
    }
    const n = doc.nodes[id];
    if (!canIsolate(n)) {
      say("只有含内容的组可以隔离");
      return;
    }
    setIsolationId(id);
    const roots = selectableRoots(doc, id) ?? [];
    if (roots.length) selectIds(roots);
    say(`已隔离「${n.name || "组"}」，只显示组内对象 · Esc 退出`);
  }, [doc, isolationId, say, selectIds]);

  const isolateSelected = useCallback(() => {
    const root = isolationRootOf(doc, safeSelected);
    if (!root) {
      say("请先选中一个组");
      return;
    }
    setIsolation(root);
  }, [doc, safeSelected, say, setIsolation]);

  // 隔离的组被删掉或取消编组后自动退出，避免横条挂在空对象上
  useEffect(() => {
    if (isolationId && !canIsolate(doc.nodes[isolationId])) setIsolationId(null);
  }, [doc, isolationId]);

  const removeRedundantSel = useCallback(() => {
    const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!ids.length) {
      say("请选中路径");
      return;
    }
    let removed = 0;
    store.commit((d) => {
      for (const id of ids) {
        const n = d.nodes[id];
        if (n && n.kind === "path" && !n.locked) removed += removeRedundantAnchors(n);
      }
    });
    say(removed ? `已移除 ${removed} 个多余锚点` : "没有多余锚点");
  }, [doc, safeSelected, say, store]);

  const divideBelowSel = useCallback(() => {
    const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!ids.length) {
      say("请先选中一条路径当刀");
      return;
    }
    let res: { split: number; created: string[]; error?: string } = { split: 0, created: [] };
    store.commit((d) => {
      res = divideBelow(d, ids);
    });
    if (res.error) {
      say(res.error);
      return;
    }
    say(`下方对象分割：切开 ${res.split} 条路径，生成 ${res.created.length} 块`);
    setSelected(res.created);
  }, [doc, safeSelected, say, store, setSelected]);

  const applyGridSplit = useCallback((opts: GridOptions): string | null => {
    const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!ids.length) return "请先选中路径";
    let res: { created: string[]; error?: string } = { created: [] };
    store.commit((d) => {
      res = splitIntoGrid(d, ids, opts);
    });
    if (res.error) return res.error;
    say(`已分割为网格：新建 ${res.created.length} 块`);
    setSelected(res.created);
    return null;
  }, [doc, safeSelected, say, store, setSelected]);

  /** 选区里的混合组（对象 > 混合 的结果），用于「混合选项 / 释放混合」。 */
  const blendGroupId = useMemo(
    () => safeSelected.find((id) => isBlendGroup(doc.nodes[id])) ?? null,
    [doc, safeSelected, store.version],
  );
  const blendInfo = useMemo(() => blendInfoOf(blendGroupId ? doc.nodes[blendGroupId] : undefined), [doc, blendGroupId, store.version]);
  /** 正好两个路径对象才能建混合（其余情况在核心层再校验层级与结构）。 */
  const canBlend = safeSelected.length === 2 && safeSelected.every((id) => doc.nodes[id]?.kind === "path" && !doc.nodes[id]?.locked);

  const applyBlendSel = useCallback((v: BlendSettings) => {
    let res: BlendOutcome = { group: null, created: [], steps: v.steps };
    const editing = blendGroupId;
    store.commit((d) => {
      res = editing
        ? rebuildBlend(d, editing, { spacing: v.spacing, steps: v.steps, distance: v.distance })
        : makeBlend(d, safeSelected, { spacing: v.spacing, steps: v.steps, distance: v.distance });
    });
    if (res.error) {
      say(res.error);
      return;
    }
    const how = v.spacing === "distance"
      ? `按距离 ${Math.round(v.distance)} 自动 ${res.steps} 个过渡`
      : v.spacing === "smooth"
        ? `平滑颜色自动 ${res.steps} 个过渡`
        : `${res.steps} 个过渡`;
    if (editing) {
      say(`混合间距改为${BLEND_SPACING_LABELS[v.spacing]}：${how}`);
      setSelected([editing]);
    } else {
      say(`已建立混合：${how}，两端原对象未改`);
      if (res.group) setSelected([res.group]);
    }
  }, [blendGroupId, safeSelected, say, setSelected, store]);

  /** 间距预览：给弹窗按两端现状折算过渡数量（与核心同一套规则）。 */
  const previewBlendSteps = useCallback((spacing: BlendSpacing, distance: number) => {
    const ids = blendGroupId
      ? [doc.nodes[blendGroupId]?.kind === "group" ? (doc.nodes[blendGroupId] as GroupNode).children[0] : "", doc.nodes[blendGroupId]?.kind === "group" ? (doc.nodes[blendGroupId] as GroupNode).children[(doc.nodes[blendGroupId] as GroupNode).children.length - 1] : ""]
      : safeSelected;
    const a = doc.nodes[ids[0]];
    const b = doc.nodes[ids[1]];
    if (!a || !b || a.kind !== "path" || b.kind !== "path") return DEFAULT_BLEND_STEPS;
    return resolveBlendSteps(a, b, { spacing, distance }).steps;
  }, [blendGroupId, doc, safeSelected, store.version]);

  const releaseBlendSel = useCallback(() => {
    const groups = safeSelected.filter((id) => isBlendGroup(doc.nodes[id]));
    if (!groups.length) return;
    let freed: string[] = [];
    let removed = 0;
    store.commit((d) => {
      const r = releaseBlend(d, groups);
      freed = r.freed;
      removed = r.removed;
    });
    setSelected(freed);
    say(`已释放混合：移除 ${removed} 个过渡对象，恢复 ${freed.length} 个原对象`);
  }, [doc, safeSelected, say, setSelected, store]);

  /** 对象 > 混合 > 扩展：过渡定住成普通组，之后端点再动也不重算。 */
  const expandBlendSel = useCallback(() => {
    const groups = expandableBlendIds(doc, safeSelected);
    if (!groups.length) {
      say(expandHint(0));
      return;
    }
    let r = { expanded: 0, kept: 0 };
    store.commit((d) => {
      r = expandBlend(d, groups);
    });
    setSelected(groups);
    say(expandLabel(r));
  }, [doc, safeSelected, say, setSelected, store]);

  /** 混合轴：选中「一个混合组 + 一条路径」时可用。 */
  const blendSpineSel = useMemo(() => {
    if (safeSelected.length !== 2) return null;
    const gid = safeSelected.find((id) => isBlendGroup(doc.nodes[id]));
    const pid = safeSelected.find((id) => id !== gid && doc.nodes[id]?.kind === "path");
    return gid && pid ? { group: gid, path: pid } : null;
  }, [doc, safeSelected, store.version]);
  const blendSpine = useMemo(() => blendSpineInfo(blendGroupId ? doc.nodes[blendGroupId] : undefined), [doc, blendGroupId, store.version]);

  const replaceBlendSpineSel = useCallback(() => {
    if (!blendSpineSel) return;
    let res: { ok: boolean; length?: number; error?: string } = { ok: false };
    store.commit((d) => {
      res = setBlendSpine(d, blendSpineSel.group, blendSpineSel.path);
    });
    if (!res.ok) {
      say(res.error ?? "替换混合轴失败");
      return;
    }
    setSelected([blendSpineSel.group]);
    say(`已替换混合轴：过渡沿这条路径排布（轴长 ${res.length ?? 0} px），原路径已被混合吸收`);
  }, [blendSpineSel, say, setSelected, store]);

  const clearBlendSpineSel = useCallback(() => {
    if (!blendGroupId) return;
    let done = false;
    store.commit((d) => {
      done = clearBlendSpine(d, blendGroupId);
    });
    say(done ? "已取消自定义混合轴，回到两端直连" : "这个混合本来就没有自定义轴");
  }, [blendGroupId, say, store]);

  const reverseBlendStackSel = useCallback(() => {
    const groups = safeSelected.filter((id) => isBlendGroup(doc.nodes[id]));
    if (!groups.length) return;
    let done = 0;
    store.commit((d) => {
      done = reverseBlendStack(d, groups);
    });
    say(`已反向堆叠 ${done} 个混合：前后顺序对调，过渡几何不变`);
  }, [doc, safeSelected, say, store]);

  const deselectAll = useCallback(() => setSelected([]), [setSelected]);

  const selectSameSel = useCallback((key: SameKey) => {
    const res = selectSame(doc, safeSelected, key);
    if (!res.ids.length) {
      say(`没有可比较的${SAME_LABELS.find(([k]) => k === key)?.[1] ?? "属性"}，或没有其他相同对象`);
      return;
    }
    setSelected(res.ids);
    say(`已选中 ${res.ids.length} 个相同对象`);
  }, [doc, safeSelected, say, setSelected]);

  const invertSel = useCallback(() => {
    const next = invertSelection(doc, safeSelected);
    setSelected(next);
    say(next.length ? `已反向选择 ${next.length} 个对象` : "反向选择：没有其他对象");
  }, [doc, safeSelected, say, setSelected]);

  const applyRecolorSel = useCallback((map: Record<string, string>): RecolorResult => {
    const ids = safeSelected;
    let res: RecolorResult = { paints: 0, stops: 0 };
    store.commit((d) => {
      res = applyRecolor(d, ids, map);
    });
    if (res.paints || res.stops) {
      say(`重新着色：${res.paints} 处填充 / 描边、${res.stops} 个渐变色标`);
    } else {
      say("没有颜色被改写（选区可能只有图案与无填充对象）");
    }
    return res;
  }, [safeSelected, say, store]);
  const effectsInSel = useMemo(() => collectEffects(doc, safeSelected), [doc, safeSelected, store.version]);
  /** 单对象已有变形效果时回填弹窗；多选默认弧形 50 */
  /** 单对象已有发光效果时回填弹窗 */
  const glowInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? glowEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const featherInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? featherEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const mosaicInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? mosaicEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const crystallizeInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? crystallizeEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const radialInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? radialBlurEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const scribbleInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? scribbleEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const watercolorInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? watercolorEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const dryBrushInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? dryBrushEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const posterEdgesInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? posterEdgesEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const plasticWrapInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? plasticWrapEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const filmGrainInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? filmGrainEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const frescoInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? frescoEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const roughPastelsInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? roughPastelsEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const spongeInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? spongeEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const coloredPencilInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? coloredPencilEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const texturizerInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? texturizerEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const smudgeStickInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? smudgeStickEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const neonGlowInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? neonGlowEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const paletteKnifeInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? paletteKnifeEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const cutoutInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? cutoutEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const halftoneInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? halftoneEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const pointillizeInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? pointillizeEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);
  const warpInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? warpEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);

  /** 单对象已有扭曲效果时回填弹窗 */
  const distortInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? distortEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);

  const shapeInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? convertShapeEffectOf(n) : null;
  }, [doc, safeSelected, store.version]);

  const transformFxInitial = useMemo(() => {
    if (safeSelected.length !== 1) return null;
    const n = doc.nodes[safeSelected[0]];
    return n ? transformEffectOf(n)?.opts ?? null : null;
  }, [doc, safeSelected, store.version]);

  /** 选中对象（首个）的包围盒，只用于「相对」时给个尺寸提示 */
  const shapeBox = useMemo(() => {
    const first = safeSelected[0];
    if (!first) return null;
    const b = boxOf(doc, first);
    return b ? { w: b.w, h: b.h } : null;
  }, [doc, safeSelected, store.version]);

  const applyEffectSel = useCallback((fx: NodeEffect) => {
    let applied = 0;
    store.commit((d) => {
      applied = applyEffects(d, safeSelected, [fx]).applied;
    });
    setLastEffect(fx);
    say(`已应用${describeEffect(fx)}，${applied} 个对象`);
  }, [safeSelected, say, store, setLastEffect]);

  const applyLastEffect = useCallback(() => {
    if (lastEffect) applyEffectSel(lastEffect);
  }, [lastEffect, applyEffectSel]);

  const clearEffectSel = useCallback(() => {
    if (!effectsInSel.nodes) return;
    let n = 0;
    store.commit((d) => {
      n = clearEffects(d, safeSelected);
    });
    say(`已清除 ${n} 个对象的效果`);
  }, [effectsInSel.nodes, safeSelected, say, store]);

  const applyWarpSel = useCallback((opt: WarpOptions) => {
    let res: ReturnType<typeof warpSelection> = { paths: 0, anchors: 0, skipped: 0 };
    store.commit((d) => {
      res = warpSelection(d, safeSelected, opt);
    });
    if (!res.paths) {
      say("选区里没有可变形的路径");
      return;
    }
    const tail = res.skipped ? `，跳过 ${res.skipped} 个非路径对象` : "";
    say(`封套扭曲：${res.paths} 条路径 / ${res.anchors} 个锚点${tail}`);
  }, [safeSelected, say, store]);

  const cleanUpSel = useCallback(() => {
    let res: CleanUpResult = { stray: 0, unpainted: 0, emptyText: 0, removed: [], removedIds: [] };
    store.commit((d) => {
      res = cleanUpDoc(d);
    });
    const total = res.stray + res.unpainted + res.emptyText;
    if (!total) {
      say("没有需要清理的物件");
      return;
    }
    const parts: string[] = [];
    if (res.stray) parts.push(`${res.stray} 个孤立点`);
    if (res.unpainted) parts.push(`${res.unpainted} 个无填充描边物件`);
    if (res.emptyText) parts.push(`${res.emptyText} 个空文本`);
    say(`已清理 ${parts.join("、")}`);
    setSelected((prev) => prev.filter((id) => !res.removedIds.includes(id)));
  }, [doc, say, store, setSelected]);

  const joinAnchorSel = useCallback(() => {
    if (!canJoinAnchors(doc, anchorSel)) {
      say("请选中两个开放端点");
      return;
    }
    let result: { ok: boolean; error?: string } = { ok: false, error: "没有可连接的锚点" };
    store.commit((d) => {
      result = joinAnchors(d, anchorSel);
    });
    if (!result.ok) {
      say(result.error ?? "连接失败");
      return;
    }
    setAnchorSel([]);
    setAnchorReset((v) => v + 1);
    say("已连接 2 个锚点");
  }, [anchorSel, doc, say, store]);

  const distributeSel = useCallback(
    (axis: "h" | "v") => {
      if (safeSelected.length < 3) {
        say("分布需要至少 3 个对象");
        return;
      }
      store.commit((d) => distributeNodes(d, safeSelected, axis));
    },
    [safeSelected, store, say],
  );

  // ——— 窗口 > 对齐面板（Shift+F7） ———
  const alignPanelKeyName = alignKeyId && doc.nodes[alignKeyId] ? (doc.nodes[alignKeyId].name ?? "未命名对象") : null;

  const panelAlign = useCallback(
    (mode: AlignMode) => {
      if (!safeSelected.length) return;
      const target = alignTarget(doc, safeSelected, alignTargetMode, board.id, alignKeyId);
      if (!target) return;
      let moved = 0;
      store.commit((d) => {
        moved = alignSelectionTo(d, safeSelected, mode, target, alignKeyId);
      });
      say(moved ? `${ALIGN_NAMES[mode]}：移动了 ${moved} 个对象` : "已经对齐，无需移动");
    },
    [safeSelected, alignTargetMode, alignKeyId, doc, board.id, store, say],
  );

  const panelSpread = useCallback(
    (axis: SpreadAxis, gap: number) => {
      if (safeSelected.length < 2) {
        say("按间距分布需要至少 2 个对象");
        return;
      }
      let moved = 0;
      store.commit((d) => {
        moved = spreadBySpacing(d, safeSelected, axis, gap).moved;
      });
      say(moved ? `按 ${gap}px 间距${axis === "h" ? "横向" : "纵向"}分布：调整了 ${moved} 个对象` : "间距已符合，无需移动");
    },
    [safeSelected, store, say],
  );

  const setAlignKeyFromSelection = useCallback(() => {
    if (safeSelected.length < 2) {
      say("先选两个以上对象，再设关键对象");
      return;
    }
    const first = spreadItems(doc, safeSelected, "h")[0]?.node;
    if (!first) return;
    setAlignKeyId(first.id);
    setAlignTargetMode("key");
    say(`关键对象：${first.name ?? "未命名对象"}（最左的那个）`);
  }, [safeSelected, doc, say]);

  const clearAlignKey = useCallback(() => {
    setAlignKeyId(null);
    setAlignTargetMode("selection");
    say("已清除关键对象");
  }, [say]);

  const rotateSel = useCallback(
    (deg: number) => {
      if (!safeSelected.length) return;
      store.commit((d) => rotateNodes(d, safeSelected, deg));
      setLastXform({ kind: "rotate", deg });
    },
    [safeSelected, store],
  );

  const flipSel = useCallback(
    (axis: "h" | "v") => {
      if (!safeSelected.length) return;
      store.commit((d) => flipNodes(d, safeSelected, axis));
      setLastXform({ kind: "flip", axis });
    },
    [safeSelected, store],
  );

  /** 分别变换：每个对象各自绕自己中心缩放 / 旋转 + 位移，可带副本。 */
  const applyTransformEach = useCallback(
    (opts: TransformEachOptions) => {
      if (!safeSelected.length) return;
      let res = { changed: 0, copies: 0 };
      store.commit((d) => {
        const r = transformEach(d, safeSelected, opts);
        res = { changed: r.changed, copies: r.copies };
        if (r.lastIds.length) setSelected(r.lastIds);
      });
      setLastXform({ kind: "each", opts });
      say(`分别变换：${describeTransformEach(opts)}，${res.changed} 个对象${res.copies ? `、${res.copies} 个副本` : ""}`);
    },
    [safeSelected, store, say],
  );

  /** 对象 > 变换 > 缩放…：整选区绕九宫格参考点缩放，可带副本。 */
  const applyScale = useCallback(
    (opts: ScaleOptions) => {
      if (!safeSelected.length) return;
      let res = { scaled: 0, copies: 0 };
      store.commit((d) => {
        const r = scaleSelAbout(d, safeSelected, opts);
        res = { scaled: r.scaled, copies: r.copies };
        if (r.lastIds.length) setSelected(r.lastIds);
      });
      setLastXform({ kind: "scale", opts });
      say(`缩放：${describeScale(opts)}，${res.scaled} 个对象${res.copies ? `、${res.copies} 个副本` : ""}`);
    },
    [safeSelected, store, say],
  );

  /** 对象 > 变换 > 旋转…：整选区绕参考点旋转，可带副本（扇面）。 */
  const applyRotate = useCallback(
    (opts: RotateOptions) => {
      if (!safeSelected.length) return;
      let res = { affected: 0, copies: 0 };
      store.commit((d) => {
        const r = rotateSelection(d, safeSelected, opts);
        res = { affected: r.affected, copies: r.copies };
        if (r.lastIds.length) setSelected(r.lastIds);
      });
      setLastXform({ kind: "rotate", deg: opts.angle });
      say(`旋转：${describeRotate(opts)}，${res.affected} 个对象${res.copies ? `、${res.copies} 个副本` : ""}`);
    },
    [safeSelected, store, say],
  );

  /** 对象 > 变换 > 镜像… */
  const applyReflect = useCallback(
    (opts: ReflectOptions) => {
      if (!safeSelected.length) return;
      let res = 0;
      store.commit((d) => {
        res = reflectSelection(d, safeSelected, opts).affected;
      });
      setLastXform({ kind: "reflect", opts });
      say(`镜像：${describeReflect(opts)}，${res} 个对象`);
    },
    [safeSelected, store, say],
  );

  /** 对象 > 变换 > 移动…：位移 / 极坐标 + 副本阵列。 */
  const applyMove = useCallback(
    (opts: MoveOptions) => {
      if (!safeSelected.length) return;
      let res = { affected: 0, copies: 0 };
      store.commit((d) => {
        const r = moveSelection(d, safeSelected, opts);
        res = { affected: r.affected, copies: r.copies };
        if (r.lastIds.length) setSelected(r.lastIds);
      });
      setLastXform({ kind: "move", opts });
      say(`移动：${describeMove(opts)}，${res.affected} 个对象${res.copies ? `、${res.copies} 个副本` : ""}`);
    },
    [safeSelected, store, say],
  );

  /** 再次变换（Ctrl+D）：把上一次的旋转 / 翻转 / 分别变换按同样参数再做一遍。 */
  const repeatTransform = useCallback(() => {
    if (!safeSelected.length) return;
    if (!lastXform) {
      say("还没有可重复的变换：先旋转、翻转或用一次「分别变换」");
      return;
    }
    if (lastXform.kind === "rotate") {
      store.commit((d) => rotateNodes(d, safeSelected, lastXform.deg));
      say(`再次变换：旋转 ${lastXform.deg}°`);
    } else if (lastXform.kind === "flip") {
      store.commit((d) => flipNodes(d, safeSelected, lastXform.axis));
      say(`再次变换：${lastXform.axis === "h" ? "水平" : "垂直"}翻转`);
    } else if (lastXform.kind === "scale") {
      applyScale(lastXform.opts);
    } else if (lastXform.kind === "move") {
      applyMove(lastXform.opts);
    } else if (lastXform.kind === "reflect") {
      applyReflect(lastXform.opts);
    } else {
      applyTransformEach(lastXform.opts);
    }
  }, [lastXform, safeSelected, store, say, applyTransformEach, applyScale, applyMove, applyReflect]);

  const groupSel = useCallback(() => {
    if (!canGroup(doc, safeSelected)) {
      say("请选中同一层级的两个以上对象");
      return;
    }
    let gid: string | null = null;
    store.commit((d) => {
      gid = groupNodes(d, safeSelected);
    });
    if (gid) setSelected([gid]);
  }, [doc, safeSelected, store, say]);

  const ungroupSel = useCallback(() => {
    const groups = safeSelected.filter((id) => doc.nodes[id]?.kind === "group");
    if (!groups.length) return;
    let freed: string[] = [];
    store.commit((d) => {
      freed = ungroupNodes(d, groups);
    });
    setSelected(freed);
  }, [doc, safeSelected, store]);

  /** 新建图层：Alt 时建在选中组内部，否则建在根层最上。 */
  const newLayer = useCallback(
    (intoSel: boolean) => {
      let made: string | null = null;
      let sublayer = false;
      store.commit((d) => {
        const parent = intoSel ? safeSelected.find((id) => d.nodes[id]?.kind === "group") : undefined;
        made = parent ? createSublayer(d, parent) : createLayer(d);
        sublayer = !!parent;
      });
      if (made) {
        setSelected([made]);
        say(sublayer ? "已在选中组内新建子图层" : "已新建图层");
      }
    },
    [safeSelected, store, say],
  );

  /** 建立剪切蒙版：选中最上层对象作为裁切轮廓，其余同层对象被裁。 */
  const makeMask = useCallback(() => {
    if (safeSelected.length < 2) {
      say("建立剪切蒙版需要两个以上对象");
      return;
    }
    if (!canGroup(doc, safeSelected)) {
      say("请选中同一层级的对象");
      return;
    }
    const host = containerOf(doc, safeSelected[0]);
    if (!host) return;
    const top = safeSelected.reduce((a, b) => (host.list.indexOf(a) > host.list.indexOf(b) ? a : b));
    const mask = doc.nodes[top];
    if (!mask || mask.kind !== "path") {
      say("最上层对象需要是路径（形状），才能当裁切轮廓");
      return;
    }
    let gid: string | null = null;
    store.commit((d) => {
      gid = groupNodes(d, safeSelected);
      if (gid) {
        const g = d.nodes[gid] as GroupNode;
        g.clip = top;
        g.name = "剪切蒙版";
      }
    });
    if (gid) setSelected([gid]);
  }, [doc, safeSelected, store, say]);

  const releaseMask = useCallback(() => {
    const masks = safeSelected.filter((id) => {
      const n = doc.nodes[id];
      return n?.kind === "group" && !!n.clip;
    });
    if (!masks.length) return;
    let freed: string[] = [];
    store.commit((d) => {
      for (const id of masks) {
        const g = d.nodes[id];
        if (g && g.kind === "group") delete g.clip;
      }
      freed = ungroupNodes(d, masks);
    });
    setSelected(freed);
  }, [doc, safeSelected, store]);

  /** 对选中的路径批量做偏移 / 描边转轮廓 / 平滑。 */
  const pathFxSel = useCallback(
    (kind: "offset" | "outline" | "smooth", amt = 6) => {
      const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
      if (!ids.length) {
        say("请选中一条路径");
        return;
      }
      let done = 0;
      store.commit((d) => {
        for (const id of ids) {
          const n = d.nodes[id];
          if (!n || n.kind !== "path") continue;
          const next =
            kind === "offset" ? offsetPathNode(n, amt) : kind === "outline" ? outlineStrokeNode(n) : smoothPathNode(n);
          if (!next) continue;
          n.subpaths = next.subpaths;
          n.fill = next.fill;
          n.stroke = next.stroke;
          n.name = next.name;
          done++;
        }
      });
      if (!done) say("没有可转换的描边，先设置描边宽度");
      else say(kind === "outline" ? `已把 ${done} 条描边转为轮廓` : kind === "offset" ? `已偏移 ${done} 条路径` : `已平滑 ${done} 条路径`);
    },
    [doc, safeSelected, store, say],
  );

  /** 扩展外观：把选中路径/文字的多层外观拆成组内独立图层。 */
  const expandAppearanceSel = useCallback(() => {
    let groups: string[] = [];
    let layers = 0;
    store.commit((d) => {
      const res = expandAppearance(d, safeSelected);
      groups = res.groups;
      layers = res.layers;
    });
    if (groups.length) {
      setSelected(groups);
      say(`已扩展 ${groups.length} 个对象为 ${layers} 个独立图层`);
    } else {
      say("选中的路径或文字没有叠加外观可扩展");
    }
  }, [safeSelected, store, say]);

  /** Path Precision Tools：给每个选中闭合路径添加最大内切活圆。 */
  const addInscribedCircleSel = useCallback(() => {
    const ids = safeSelected.filter((id) => doc.nodes[id]?.kind === "path");
    if (!ids.length) {
      say("请选中闭合路径或复合路径");
      return;
    }
    let added = 0;
    let open = 0;
    let empty = 0;
    const addedIds: string[] = [];
    store.commit((d) => {
      for (const id of ids) {
        const n = d.nodes[id];
        if (!n || n.kind !== "path") continue;
        if (!n.subpaths.length || n.subpaths.some((sub) => !sub.closed || sub.anchors.length < 3)) {
          open++;
          continue;
        }
        const c = inscribedCircleOf(n);
        if (!c) {
          empty++;
          continue;
        }
        const nid = newId(d, "n");
        const node = circlePath(nid, "内切圆", c.cx, c.cy, c.r);
        node.fill = { ...newFill };
        node.stroke = { ...newStroke };
        d.nodes[nid] = node;
        (containerOf(d, id)?.list ?? d.root).push(nid);
        addedIds.push(nid);
        added++;
      }
    });
    if (added) {
      setSelected(addedIds);
      say(open || empty ? `已添加 ${added} 个内切圆，跳过 ${open + empty} 个无效路径` : `已添加 ${added} 个内切圆`);
    } else if (open) {
      say("开放路径没有内部，请选择闭合路径");
    } else {
      say("选中路径没有可测量的填充面积");
    }
  }, [doc, safeSelected, store, say, newFill, newStroke]);

  const boolSel = useCallback(
    (op: BoolOp) => {
      const paths = sortPathNodesByZ(
        doc,
        safeSelected.map((id) => doc.nodes[id]).filter((n): n is PathNode => !!n && n.kind === "path"),
      );
      if (paths.length < 2) {
        say("路径查找器需要两个以上路径");
        return;
      }
      const sp = booleanSubpaths(paths, op);
      if (!sp.length) {
        say("结果为空（两个形状可能没有重叠）");
        return;
      }
      const base = paths[0];
      let nid = "";
      store.commit((d) => {
        const host = containerOf(d, base.id);
        const parentId = host?.parent ?? "";
        const at = host ? host.list.indexOf(base.id) : -1;
        for (const p of paths) removeNode(d, p.id);
        nid = newId(d, "n");
        d.nodes[nid] = {
          kind: "path",
          id: nid,
          name: "路径",
          subpaths: sp,
          fill: { ...base.fill },
          stroke: { ...base.stroke },
          opacity: 1,
          visible: true,
          locked: false,
        };
        const list = parentId ? ((d.nodes[parentId] as GroupNode | undefined)?.children ?? d.root) : d.root;
        list.splice(at < 0 ? list.length : Math.min(at, list.length), 0, nid);
      });
      setSelected([nid]);
    },
    [doc, safeSelected, store, say],
  );

  const pathfinderSel = useCallback(
    (op: PathfinderOp) => {
      const names: Record<PathfinderOp, string> = { divide: "分割", trim: "修边", merge: "合并", crop: "裁剪", outline: "轮廓" };
      const paths = sortPathNodesByZ(
        doc,
        safeSelected.map((id) => doc.nodes[id]).filter((n): n is PathNode => !!n && n.kind === "path"),
      );
      if (paths.length < (op === "outline" ? 1 : 2)) {
        say(op === "outline" ? "轮廓需要一个以上路径" : "路径查找器需要两个以上路径");
        return;
      }
      const pieces = pathfinderPieces(paths, op);
      if (!pieces.length) {
        say(op === "trim" ? "没有可修边的重叠区域" : op === "crop" ? "顶层路径没有裁到下层内容" : "结果为空");
        return;
      }
      const base = paths[0];
      const ids: string[] = [];
      store.commit((d) => {
        const host = containerOf(d, base.id);
        const parentId = host?.parent ?? "";
        const at = host ? host.list.indexOf(base.id) : -1;
        for (const p of paths) removeNode(d, p.id);
        const list = parentId ? ((d.nodes[parentId] as GroupNode | undefined)?.children ?? d.root) : d.root;
        const insertAt = at < 0 ? list.length : Math.min(at, list.length);
        pieces.forEach((piece, i) => {
          const nid = newId(d, "n");
          d.nodes[nid] = {
            kind: "path",
            id: nid,
            name: `${piece.name} · ${names[op]}${pieces.length > 1 ? ` ${i + 1}` : ""}`,
            subpaths: piece.subpaths,
            fill: piece.fill,
            stroke: piece.stroke,
            opacity: piece.opacity,
            visible: true,
            locked: false,
          };
          list.splice(insertAt + i, 0, nid);
          ids.push(nid);
        });
      });
      setSelected(ids);
      say(`已生成 ${ids.length} 个路径（${names[op]}）`);
    },
    [doc, safeSelected, store, say],
  );

  // 方向键连按合并成一步撤销：首击 commit，700ms 内同方向继续走 live
  const nudgeBurstRef = useRef({ at: 0, dir: "" });
  const nudge = useCallback(
    (dx: number, dy: number) => {
      if (!safeSelected.length) return;
      const dir = `${Math.sign(dx)},${Math.sign(dy)}`;
      const now = Date.now();
      const burst = isNudgeBurst(nudgeBurstRef.current.at, now, nudgeBurstRef.current.dir, dir, 700);
      nudgeBurstRef.current = { at: now, dir };
      const apply = (d: VexaDoc) => {
        for (const id of safeSelected) {
          const n = d.nodes[id];
          if (n) translateNode(d, n, dx, dy);
        }
      };
      if (burst) store.live(apply);
      else store.commit(apply);
    },
    [safeSelected, store],
  );

  /** 锁定 / 解锁（锁定后不可选中、不可框选）。 */
  const toggleLock = useCallback(() => {
    if (!safeSelected.length) return;
    store.commit((d) => {
      const anyUnlocked = safeSelected.some((id) => !d.nodes[id]?.locked);
      for (const id of safeSelected) {
        const n = d.nodes[id];
        if (n) n.locked = anyUnlocked;
      }
    });
    if (safeSelected.some((id) => !doc.nodes[id]?.locked)) setSelected([]);
  }, [doc, safeSelected, store]);

  const unlockAll = useCallback(() => {
    store.commit((d) => {
      for (const n of Object.values(d.nodes)) n.locked = false;
    });
    say("已解锁全部对象");
  }, [store, say]);

  /** 隐藏 / 显示。 */
  const toggleVisible = useCallback(() => {
    if (!safeSelected.length) return;
    store.commit((d) => {
      const anyVisible = safeSelected.some((id) => d.nodes[id]?.visible);
      for (const id of safeSelected) {
        const n = d.nodes[id];
        if (n) n.visible = !anyVisible;
      }
    });
    if (safeSelected.some((id) => doc.nodes[id]?.visible)) setSelected([]);
  }, [doc, safeSelected, store]);

  const showAll = useCallback(() => {
    store.commit((d) => {
      for (const n of Object.values(d.nodes)) n.visible = true;
    });
    say("已显示全部对象");
  }, [store, say]);

  const zoomBy = useCallback(
    (f: number) => {
      const v = view ?? { zoom: 1, panX: 0, panY: 0 };
      if (!vp.w) return;
      setView(zoomAt(v, vp.w / 2, vp.h / 2, v.zoom * f));
    },
    [view, vp],
  );

  const fit = useCallback(() => {
    if (vp.w) setView(fitBoard(board, vp.w, vp.h));
  }, [board, vp]);

  const actualSize = useCallback(() => {
    if (!vp.w) return;
    setView({ zoom: 1, panX: vp.w / 2 - (board.x + board.w / 2), panY: vp.h / 2 - (board.y + board.h / 2) });
  }, [board, vp]);

  /** 链接面板「定位」：选中对象并把它居中放大到视口 80%。 */
  const locateLink = useCallback((id: string) => {
    const n = doc.nodes[id];
    if (!n) return;
    setSelected([id]);
    const b = nodeBox(n);
    if (!b.w || !b.h || !vp.w || !vp.h) return;
    const zoom = Math.max(0.02, Math.min(64, Math.min((vp.w * 0.8) / b.w, (vp.h * 0.8) / b.h)));
    setView({ zoom, panX: vp.w / 2 - (b.x + b.w / 2) * zoom, panY: vp.h / 2 - (b.y + b.h / 2) * zoom });
    say(`已定位到「${n.name || "对象"}」`);
  }, [doc, say, setSelected, vp]);

  /* ---------------- 视图管理 ---------------- */
  useEffect(() => {
    try {
      localStorage.setItem("vexa.views.v1", serializeViews(savedViews));
    } catch {
      /* 存储不可用时只在本次会话里用 */
    }
  }, [savedViews]);

  const saveCurrentView = useCallback(
    (name: string) => {
      if (!view) return;
      const id = `v${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
      const { list, item } = addView(savedViews, { name, view, boardId: board.id, id });
      setSavedViews(list);
      say(`已保存视图「${item.name}」：${viewZoomLabel(item.zoom)}`);
    },
    [savedViews, view, board, say],
  );

  const restoreSavedView = useCallback(
    (v: SavedView) => {
      const idx = doc.artboards.findIndex((b) => b.id === v.boardId);
      if (idx >= 0 && idx !== boardIndex) {
        // 切画板会自动「适合画板」，这里先挂免适配标记，保住存下来的平移
        noFitBoardIdRef.current = v.boardId;
        setBoardIndex(idx);
      }
      setView({ zoom: v.zoom, panX: v.panX, panY: v.panY });
      say(`已回到视图「${v.name}」：${viewZoomLabel(v.zoom)}`);
    },
    [doc, boardIndex, say],
  );


  /* ---------------- 键盘 ---------------- */

  const actionsRef = useRef<Record<string, (...args: any[]) => void>>({});
  actionsRef.current = {
    save: () => void doSave(false),
    saveAs: () => void doSave(true),
    export: () => setExportOpen(true),
    joinAnchors: joinAnchorSel,
    averageAnchor: () => averageAnchorSel("both"),
    cleanUp: cleanUpSel,
    undo: store.undo,
    redo: store.redo,
    del: deleteSelected,
    dup: duplicate,
    repeatTransform,
    copy: () => doCopy(false),
    cut: () => doCopy(true),
    paste: doPaste,
    pasteFront: () => doPaste("front"),
    pasteBack: () => doPaste("back"),
    pasteInPlace: () => doPaste("inplace"),
    fit,
    actual: actualSize,
    zin: () => zoomBy(1.2),
    zout: () => zoomBy(1 / 1.2),
    selectAll: () => setSelected(doc.root.slice()),
    group: groupSel,
    ungroup: ungroupSel,
    newLayer,
    mask: makeMask,
    releaseMask,
    nudge: nudge,
    arrange: (mode: ArrangeMode) => arrange(mode),
    lock: toggleLock,
    unlockAll,
    hide: toggleVisible,
    showAll,
    escape: () => {
      setSelected([]);
      setTracePath(null);
    },
    bold: () => toggleTextStyle("bold"),
    italic: () => toggleTextStyle("italic"),
    outlineText: () => void outlineTextSel(),
    settings: props.onSettings,
  };

  useEffect(() => {
    /** 方向键步长：按当前文档单位把键盘增量换成 px，Shift 走 10 倍。 */
    const nudgePx = (e: KeyboardEvent) => fromUnit(props.settings.nudge, props.settings.unit) * (e.shiftKey ? 10 : 1);
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const a = actionsRef.current;
      if (e.code === "Space") {
        if (!e.repeat) setSpace(true);
        e.preventDefault();
        return;
      }
      if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setChromeHidden((v) => !v);
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setScreenMode((m) => nextScreenMode(m));
        return;
      }
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        setTool("artboard");
        return;
      }
      if (e.key === "F7" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setAlignOpen((v) => !v);
        return;
      }
      if (e.key === "F8" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setInfoOpen((v) => !v);
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === "o" && e.shiftKey) { e.preventDefault(); a.outlineText(); return; }
        if (k === "r") {
          e.preventDefault();
          if (e.altKey) setRecolorOpen(true);
          else props.onSettingsChange({ rulers: !props.settings.rulers });
          return;
        }
        if (k === "f") { e.preventDefault(); a.pasteFront(); return; }
        if (k === "z") { e.preventDefault(); if (e.shiftKey) a.redo(); else a.undo(); return; }
        if (k === "y") {
          e.preventDefault();
          if (e.altKey) setPixelPreview((v) => !v);
          else setOutlineMode((v) => !v);
          return;
        }
        if (k === "'") {
          e.preventDefault();
          const next = !pixelGridOn;
          setPixelGridOn(next);
          say(next ? "像素网格已开：放大到 500% 以上可见 1 像素方格" : "已关闭像素网格");
          return;
        }
        if (k === "s") { e.preventDefault(); if (e.shiftKey) a.saveAs(); else a.save(); return; }
        if (k === ",") {
          e.preventDefault();
          if (e.altKey) setDocSettingsOpen(true);
          else a.settings();
          return;
        }
        if (k === "e") { e.preventDefault(); a.export(); return; }
        if (k === "a") {
          e.preventDefault();
          if (e.shiftKey) setSelected([]);
          else a.selectAll();
          return;
        }
        if (k === "d") { e.preventDefault(); if (e.shiftKey) a.dup(); else a.repeatTransform(); return; }
        if (k === "b") { e.preventDefault(); if (e.altKey) a.bold(); else a.pasteBack(); return; }
        if (k === "i") { e.preventDefault(); a.italic(); return; }
        if (k === "c") { e.preventDefault(); a.copy(); return; }
        if (k === "x") { e.preventDefault(); a.cut(); return; }
        if (k === "v") { e.preventDefault(); if (e.shiftKey) a.pasteInPlace(); else a.paste(); return; }
        if (k === "g") { e.preventDefault(); if (e.shiftKey) a.ungroup(); else a.group(); return; }
        if (k === "l") { e.preventDefault(); a.newLayer(e.altKey); return; }
        if (k === "j") {
          e.preventDefault();
          if (e.altKey) a.averageAnchor();
          else a.joinAnchors();
          return;
        }
        if (k === "k" && e.altKey) {
          e.preventDefault();
          // Ctrl+Alt+K 是键盘快捷键面板（对齐 Illustrator），清理挪到 Ctrl+Alt+Shift+K
          if (e.shiftKey) a.cleanUp();
          else setShortcutsOpen(true);
          return;
        }
        if (k === "o" && e.altKey && !e.shiftKey) {
          e.preventDefault();
          setOverprint((v) => !v);
          return;
        }
        if (k === "7" || e.code === "Digit7") { e.preventDefault(); if (e.altKey) a.releaseMask(); else a.mask(); return; }
        if (e.key === "]" || e.key === "}") { e.preventDefault(); a.arrange(e.shiftKey ? "front" : "forward"); return; }
        if (e.key === "[" || e.key === "{") { e.preventDefault(); a.arrange(e.shiftKey ? "back" : "backward"); return; }
        if (e.key === "2" || e.code === "Digit2") { e.preventDefault(); if (e.altKey) a.unlockAll(); else a.lock(); return; }
        if (e.key === "3" || e.code === "Digit3") { e.preventDefault(); if (e.altKey) a.showAll(); else a.hide(); return; }
        if (k === "0") { e.preventDefault(); a.fit(); return; }
        if (k === "1") { e.preventDefault(); a.actual(); return; }
        if (k === "=" || k === "+") { e.preventDefault(); a.zin(); return; }
        if (k === "-") { e.preventDefault(); a.zout(); return; }
        return;
      }
      switch (e.key.toLowerCase()) {
        case "v": setTool("select"); break;
        case "a": setTool("direct"); break;
        case "p": setTool("pen"); break;
        case "\\": setTool("line"); break;
        case "n": setTool("pencil"); break;
        case "w": setTool("width"); break;
        case "e": setTool("eraser"); break;
        case "i": setTool("eyedropper"); break;
        case "g": setTool("gradient"); break;
        case "c": setTool("scissors"); break;
        case "m": setTool(e.shiftKey ? "smooth" : "rect"); break;
        case "r": setTool(e.shiftKey ? "rect" : "rotate"); break;
        case "u": setTool("roundrect"); break;
        case "l": setTool(e.shiftKey ? "circle" : "ellipse"); break;
        case "y": setTool("polygon"); break;
        case "s": setTool(e.shiftKey ? "star" : "scale"); break;
        case "t": setTool("text"); break;
        case "h": setTool("hand"); break;
        case "z": setTool("zoom"); break;
        case "arrowleft": e.preventDefault(); a.nudge(-nudgePx(e), 0); break;
        case "arrowright": e.preventDefault(); a.nudge(nudgePx(e), 0); break;
        case "arrowup": e.preventDefault(); a.nudge(0, -nudgePx(e)); break;
        case "arrowdown": e.preventDefault(); a.nudge(0, nudgePx(e)); break;
        case "delete":
        case "backspace":
          e.preventDefault();
          a.del();
          break;
        case "escape":
          if (isolationId) {
            setIsolation(null);
            return;
          }
          if (screenMode !== "normal" || chromeHidden) {
            setScreenMode("normal");
            setChromeHidden(false);
            return;
          }
          a.escape();
          break;
        default:
          break;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpace(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => {
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("keyup", onUp);
      };
    }, [screenMode, chromeHidden, props.settings.rulers, pixelGridOn, isolationId, setIsolation]);

  /* ---------------- 菜单 ---------------- */

  const selNone = safeSelected.length === 0;
  const hasPaths = safeSelected.filter((id) => doc.nodes[id]?.kind === "path").length >= 2;
  const hasAnyPath = safeSelected.some((id) => doc.nodes[id]?.kind === "path");
  const hasAppearance = safeSelected.some((id) => {
    const n = doc.nodes[id];
    return (n?.kind === "path" || n?.kind === "text") && (n.appearance?.length ?? 0) > 0;
  });
  const hasGroup = safeSelected.some((id) => doc.nodes[id]?.kind === "group");
  const hasAnyText = Object.values(doc.nodes).some((n) => n.kind === "text");

  const menus: MenuGroup[] = [
    {
      label: zh.menu.file,
      items: [
        { label: "新建工程", key: "Ctrl+N", run: props.onExit },
        { label: "打开工程", key: "Ctrl+O", run: props.onOpenRequest },
        { label: "保存", key: "Ctrl+S", run: () => void doSave(false) },
        { label: "另存为", key: "Ctrl+Shift+S", run: () => void doSave(true) },
        { label: "文档设置…", key: "Ctrl+Alt+,", run: () => setDocSettingsOpen(true) },
        { label: "", sep: true },
        { label: "置入图片…", run: () => void doPlaceImage() },
        { label: "导入 SVG…", run: () => void doImportSVG() },
        { label: "图像描摹…", run: () => setTracePath("") },
        { label: "", sep: true },
        { label: "导出 SVG / PNG / PDF", key: "Ctrl+E", run: () => setExportOpen(true) },
        { label: "", sep: true },
        { label: "关闭工程", run: props.onExit },
      ],
    },
    {
      label: zh.menu.edit,
      items: [
        { label: "撤销", key: "Ctrl+Z", run: store.undo, disabled: !store.canUndo },
        { label: "重做", key: "Ctrl+Y", run: store.redo, disabled: !store.canRedo },
        { label: "", sep: true },
        { label: "复制对象（再制）", key: "Ctrl+Shift+D", run: duplicate, disabled: !safeSelected.length },
        { label: lastXform ? "再次变换" : "再次变换（先做一次旋转 / 翻转 / 缩放 / 分别变换）", key: "Ctrl+D", run: repeatTransform, disabled: selNone || !lastXform },
        { label: "复制", key: "Ctrl+C", run: () => doCopy(false), disabled: !safeSelected.length },
        { label: "剪切", key: "Ctrl+X", run: () => doCopy(true), disabled: !safeSelected.length },
        { label: "粘贴", key: "Ctrl+V", run: () => doPaste() },
        { label: "贴在前面", key: "Ctrl+F", run: () => doPaste("front"), disabled: !safeSelected.length },
        { label: "贴在后面", key: "Ctrl+B", run: () => doPaste("back"), disabled: !safeSelected.length },
        { label: "原位粘贴", key: "Ctrl+Shift+V", run: () => doPaste("inplace") },
        { label: anchorCount ? `删除 ${anchorCount} 个锚点` : "删除", key: "Delete", run: deleteSelected, disabled: !safeSelected.length && !anchorCount },
        { label: "全选", key: "Ctrl+A", run: () => setSelected(doc.root.slice()) },
        { label: "", sep: true },
        { label: "重新着色图稿…", key: "Ctrl+Alt+R", run: () => setRecolorOpen(true), disabled: !safeSelected.length },
        { label: "", sep: true },
        { label: "键盘快捷键…", key: "Ctrl+Alt+K", run: () => setShortcutsOpen(true) },
      ],
    },
    {
      label: zh.menu.object,
      items: [
        { label: "置于顶层", key: "Ctrl+Shift+]", run: () => arrange("front"), disabled: selNone },
        { label: "上移一层", key: "Ctrl+]", run: () => arrange("forward"), disabled: selNone },
        { label: "下移一层", key: "Ctrl+[", run: () => arrange("backward"), disabled: selNone },
        { label: "置于底层", key: "Ctrl+Shift+[", run: () => arrange("back"), disabled: selNone },
        { label: "", sep: true },
        { label: "编组", key: "Ctrl+G", run: groupSel, disabled: safeSelected.length < 2 },
        { label: "取消编组", key: "Ctrl+Shift+G", run: ungroupSel, disabled: !hasGroup },
            { label: "隔离选中的组", run: isolateSelected, disabled: !isolationRootOf(doc, safeSelected) },
            { label: "退出隔离模式", key: "Esc", run: () => setIsolation(null), disabled: !isolationId },
        { label: "建立剪切蒙版", key: "Ctrl+7", run: makeMask, disabled: safeSelected.length < 2 },
        { label: "释放剪切蒙版", key: "Ctrl+Alt+7", run: releaseMask, disabled: !safeSelected.some((id) => { const n = doc.nodes[id]; return n?.kind === "group" && !!n.clip; }) },
        {
          label: "混合",
          disabled: !canBlend && !blendGroupId,
          children: [
            { label: "建立混合…", run: () => setBlendOpen("make"), disabled: !canBlend },
            { label: blendInfo ? `混合选项…（${BLEND_SPACING_LABELS[blendInfo.spacing]} · 当前 ${blendInfo.steps} 个过渡）` : "混合选项…", run: () => setBlendOpen("edit"), disabled: !blendGroupId },
            { label: "扩展（过渡定住）", run: expandBlendSel, disabled: !expandableBlendIds(doc, safeSelected).length },
            { label: "释放混合", run: releaseBlendSel, disabled: !blendGroupId },
            { label: blendSpineSel ? "替换混合轴" : "替换混合轴（需再选一条路径）", run: replaceBlendSpineSel, disabled: !blendSpineSel },
            { label: "反向堆叠", run: reverseBlendStackSel, disabled: !blendGroupId },
            { label: blendSpine?.custom ? `取消自定义混合轴（${blendSpine.length} px）` : "取消自定义混合轴", run: clearBlendSpineSel, disabled: !blendSpine?.custom },
          ],
        },
        { label: "", sep: true },
        { label: "左对齐", run: () => alignSel("left"), disabled: selNone },
        { label: "水平居中", run: () => alignSel("hcenter"), disabled: selNone },
        { label: "右对齐", run: () => alignSel("right"), disabled: selNone },
        { label: "顶对齐", run: () => alignSel("top"), disabled: selNone },
        { label: "垂直居中", run: () => alignSel("vcenter"), disabled: selNone },
        { label: "底对齐", run: () => alignSel("bottom"), disabled: selNone },
        { label: "水平分布", run: () => distributeSel("h"), disabled: safeSelected.length < 3 },
        { label: "垂直分布", run: () => distributeSel("v"), disabled: safeSelected.length < 3 },
        { label: "", sep: true },
        { label: "连接锚点", key: "Ctrl+J", run: joinAnchorSel, disabled: !canJoinAnchors(doc, anchorSel) },
        { label: "锚点左对齐", run: () => alignAnchorSel("left"), disabled: anchorCount < 2 },
        { label: "锚点水平居中", run: () => alignAnchorSel("hcenter"), disabled: anchorCount < 2 },
        { label: "锚点右对齐", run: () => alignAnchorSel("right"), disabled: anchorCount < 2 },
        { label: "锚点顶对齐", run: () => alignAnchorSel("top"), disabled: anchorCount < 2 },
        { label: "锚点垂直居中", run: () => alignAnchorSel("vcenter"), disabled: anchorCount < 2 },
        { label: "锚点底对齐", run: () => alignAnchorSel("bottom"), disabled: anchorCount < 2 },
        { label: "锚点水平分布", run: () => distributeAnchorSel("x"), disabled: anchorCount < 3 },
        { label: "锚点垂直分布", run: () => distributeAnchorSel("y"), disabled: anchorCount < 3 },
        { label: "", sep: true },
        { label: "顺时针旋转 90°", run: () => rotateSel(90), disabled: selNone },
        { label: "逆时针旋转 90°", run: () => rotateSel(-90), disabled: selNone },
        { label: "水平翻转", run: () => flipSel("h"), disabled: selNone },
        { label: "垂直翻转", run: () => flipSel("v"), disabled: selNone },
        { label: "移动…", run: () => setMoveOpen(true), disabled: selNone },
        { label: "旋转…", run: () => setRotOpen(true), disabled: selNone },
        { label: "镜像…", run: () => setReflectOpen(true), disabled: selNone },
        { label: "缩放…", run: () => setScaleOpen(true), disabled: selNone },
        { label: "分别变换…", run: () => setXformOpen(true), disabled: selNone },
        {
          label: lastXform
            ? `再次变换（${
                lastXform.kind === "rotate"
                  ? `旋转 ${lastXform.deg}°`
                  : lastXform.kind === "flip"
                    ? `${lastXform.axis === "h" ? "水平" : "垂直"}翻转`
                    : lastXform.kind === "scale"
                      ? describeScale(lastXform.opts)
                      : lastXform.kind === "move"
                        ? describeMove(lastXform.opts)
                        : lastXform.kind === "reflect"
                          ? describeReflect(lastXform.opts)
                          : describeTransformEach(lastXform.opts)
              }）`
            : "再次变换",
          key: "Ctrl+D",
          run: repeatTransform,
          disabled: selNone || !lastXform,
        },
        { label: "", sep: true },
        { label: "路径查找器 · 联集", run: () => boolSel("union"), disabled: !hasPaths },
        { label: "路径查找器 · 交集", run: () => boolSel("intersect"), disabled: !hasPaths },
        { label: "路径查找器 · 减去顶层", run: () => boolSel("subtract"), disabled: !hasPaths },
        { label: "路径查找器 · 排除重叠", run: () => boolSel("exclude"), disabled: !hasPaths },
        { label: "路径查找器 · 分割", run: () => pathfinderSel("divide"), disabled: !hasPaths },
        { label: "路径查找器 · 修边", run: () => pathfinderSel("trim"), disabled: !hasPaths },
        { label: "路径查找器 · 合并", run: () => pathfinderSel("merge"), disabled: !hasAnyPath },
        { label: "路径查找器 · 裁剪", run: () => pathfinderSel("crop"), disabled: !hasPaths },
        { label: "路径查找器 · 轮廓", run: () => pathfinderSel("outline"), disabled: !hasAnyPath },
        { label: "", sep: true },
        { label: "偏移路径（6px）", run: () => pathFxSel("offset"), disabled: !hasAnyPath },
        { label: "描边转轮廓", run: () => pathFxSel("outline"), disabled: !hasAnyPath },
        { label: "平滑路径", run: () => pathFxSel("smooth"), disabled: !hasAnyPath },
        { label: "添加锚点", run: addAnchorSel, disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path") },
        {
          label: "简化",
          disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path"),
          children: [
            { label: "简化…", run: () => setSimplifyOpen(true) },
            { label: "简化 1px", run: () => simplifySel(1) },
            { label: "简化 2px", run: () => simplifySel(2) },
            { label: "简化 5px", run: () => simplifySel(5) },
          ],
        },
        { label: "移除多余锚点", run: removeRedundantSel, disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path") },
        {
          label: "平均",
          key: "Alt+Ctrl+J",
          run: () => averageAnchorSel("both"),
          disabled: anchorCount < 2,
          children: [
            { label: "水平", run: () => averageAnchorSel("h"), disabled: anchorCount < 2 },
            { label: "垂直", run: () => averageAnchorSel("v"), disabled: anchorCount < 2 },
            { label: "两者兼有", run: () => averageAnchorSel("both"), disabled: anchorCount < 2 },
          ],
        },
        { label: "清理（孤立点 / 空物件 / 空文本）", key: "Ctrl+Alt+Shift+K", run: cleanUpSel },
        {
          label: "分割为网格…",
          run: () => setGridSplitOpen(true),
          disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path"),
        },
        { label: "下方对象分割", run: divideBelowSel, disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path") },
        { label: "扩展外观", run: expandAppearanceSel, disabled: !hasAppearance },
        {
          label: "插件 · 路径精准工具",
          disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path"),
          children: [
            { label: "添加内切圆", run: addInscribedCircleSel, disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path") },
          ],
        },
        { label: "", sep: true },
        { label: "锁定", key: "Ctrl+2", run: toggleLock, disabled: selNone },
        { label: "解锁全部", key: "Ctrl+Alt+2", run: unlockAll },
        { label: "隐藏", key: "Ctrl+3", run: toggleVisible, disabled: selNone },
        { label: "显示全部", key: "Ctrl+Alt+3", run: showAll },
        { label: "", sep: true },
        { label: "描摹选中位图", run: () => setTracePath(""), disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "image") },
        { label: "", sep: true },
        {
          label: "封套扭曲",
          disabled: !safeSelected.some((id) => {
            const n = doc.nodes[id];
            return n?.kind === "path" || n?.kind === "group";
          }),
          children: [
            {
              label: "用变形建立…",
              run: () => setWarpOpen(true),
              disabled: !safeSelected.some((id) => {
                const n = doc.nodes[id];
                return n?.kind === "path" || n?.kind === "group";
              }),
            },
          ],
        },
      ],
    },
    {
      label: "选择",
      items: [
        { label: "全部", key: "Ctrl+A", run: () => setSelected(doc.root.slice()) },
        { label: "取消选择", key: "Ctrl+Shift+A", run: deselectAll, disabled: !safeSelected.length },
        { label: "反向", run: invertSel, disabled: !doc.root.length },
        { label: "", sep: true },
        {
          label: "相同",
          disabled: !safeSelected.length,
          children: SAME_LABELS.map(([k, label]) => ({
            label,
            run: () => selectSameSel(k),
            disabled: !safeSelected.length,
          })),
        },
        { label: "", sep: true },
        { label: "查找…", run: () => setFindOpen(true) },
      ],
    },
    {
      label: zh.menu.text,
      items: [
        { label: "粗体", key: "Ctrl+Alt+B", run: () => toggleTextStyle("bold"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => !!n.bold) },
        { label: "斜体", key: "Ctrl+I", run: () => toggleTextStyle("italic"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => !!n.italic) },
        { label: "下划线", run: () => toggleTextDecoration("underline"), disabled: !textNodes.some((n) => n.textMode !== "path"), checked: textNodes.length > 0 && textNodes.every((n) => !!n.underline) },
        { label: "删除线", run: () => toggleTextDecoration("strike"), disabled: !textNodes.some((n) => n.textMode !== "path"), checked: textNodes.length > 0 && textNodes.every((n) => !!n.strike) },
        { label: "", sep: true },
        { label: "左对齐", run: () => setTextAlign("left"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => (n.align ?? "left") === "left") },
        { label: "居中对齐", run: () => setTextAlign("center"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => n.align === "center") },
        { label: "右对齐", run: () => setTextAlign("right"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => n.align === "right") },
        { label: "两端对齐，末行左对齐", run: () => setTextAlign("justify"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => n.align === "justify") },
        { label: "两端对齐，末行居中", run: () => setTextAlign("justifyCenter"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => n.align === "justifyCenter") },
        { label: "两端对齐，末行右对齐", run: () => setTextAlign("justifyRight"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => n.align === "justifyRight") },
        { label: "全部两端对齐", run: () => setTextAlign("justifyAll"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => n.align === "justifyAll") },
        { label: "", sep: true },
        { label: "直排文字", run: () => setTextDirection("vertical"), disabled: !textNodes.some((n) => n.textMode !== "path"), checked: textNodes.length > 0 && textNodes.every((n) => n.textDirection === "vertical") },
        { label: "横排文字", run: () => setTextDirection("horizontal"), disabled: !textNodes.some((n) => n.textMode !== "path"), checked: textNodes.length > 0 && textNodes.every((n) => n.textDirection !== "vertical") },
        { label: "", sep: true },
        { label: "转区域文字", run: () => setTextMode("area"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => n.textMode === "area") },
        { label: "转单点文字", run: () => setTextMode("point"), disabled: !textNodes.length, checked: textNodes.length > 0 && textNodes.every((n) => (n.textMode ?? "point") === "point") },
        { label: "转为路径文字", run: pathTextSel, disabled: !safeSelected.some((id) => doc.nodes[id]?.kind === "path") },
        { label: "文字转路径", key: "Ctrl+Shift+O", run: () => void outlineTextSel(), disabled: !textNodes.length },
        { label: "", sep: true },
        { label: "字号 +2", run: () => stepTextSize(2), disabled: !textNodes.length },
        { label: "字号 -2", run: () => stepTextSize(-2), disabled: !textNodes.length },
        { label: "", sep: true },
        { label: "选中全部文字", run: selectAllText, disabled: !hasAnyText },
      ],
    },
    {
      label: "效果",
      items: [
        { label: "投影…", run: () => setEffectOpen("dropShadow"), disabled: !safeSelected.length },
        {
          label: "模糊",
          disabled: !safeSelected.length,
          children: [
            { label: "高斯模糊…", run: () => setEffectOpen("blur") },
            { label: "径向模糊…", run: () => setRadialOpen(true) },
            ...(radialInitial
              ? [{ label: "", sep: true }, { label: `${describeRadialBlur(radialInitial)}`, run: () => {}, disabled: true }]
              : []),
          ],
        },
        { label: "变形…", run: () => setWarpEffectOpen(true), disabled: !safeSelected.length },
        {
          label: "像素化",
          disabled: !safeSelected.length,
          children: [
            { label: "马赛克…", run: () => setMosaicOpen(true) },
            { label: "晶格化…", run: () => setPixelateOpen("crystallize") },
            { label: "点状化…", run: () => setPixelateOpen("pointillize") },
            { label: "彩色半调…", run: () => setHalftoneOpen(true) },
            ...(mosaicInitial
              ? [{ label: `当前：${describeMosaic(mosaicInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(crystallizeInitial
              ? [{ label: `${describeCrystallize(crystallizeInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(pointillizeInitial
              ? [{ label: `${describePointillize(pointillizeInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(halftoneInitial
              ? [{ label: `${describeHalftone(halftoneInitial)}`, run: () => {}, disabled: true }]
              : []),
          ],
        },
        {
          label: "风格化",
          disabled: !safeSelected.length,
          children: [
            ...GLOW_LABELS.map(([id, label]) => ({
              label: `${label}…`,
              run: () => setGlowOpen(id),
            })),
            { label: "羽化…", run: () => setFeatherOpen(true) },
            { label: "涂抹…", run: () => setScribbleOpen(true) },
            ...(glowInitial
              ? [{ label: "", sep: true }, { label: `当前：${describeGlow(glowInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(featherInitial
              ? [{ label: `羽化：${describeFeather(featherInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(scribbleInitial
              ? [{ label: `${describeScribble(scribbleInitial)}`, run: () => {}, disabled: true }]
              : []),
          ],
        },
        {
          label: "艺术效果",
          disabled: !safeSelected.length,
          children: [
            { label: "木刻…", run: () => setCutoutOpen(true) },
            { label: "水彩…", run: () => setArtOpen("watercolor") },
            { label: "干画笔…", run: () => setArtOpen("dryBrush") },
            { label: "海报边缘…", run: () => setArtOpen("posterEdges") },
            { label: "塑料包装…", run: () => setArtOpen("plasticWrap") },
            { label: "胶片颗粒…", run: () => setArtOpen("filmGrain") },
            { label: "壁画…", run: () => setArtOpen("fresco") },
          { label: "粗糙蜡笔…", run: () => setArtOpen("roughPastels") },
          { label: "海绵…", run: () => setArtOpen("sponge") },
          { label: "彩色铅笔…", run: () => setArtOpen("coloredPencil") },
          { label: "底纹化…", run: () => setArtOpen("texturizer") },
          { label: "涂抹棒…", run: () => setArtOpen("smudgeStick") },
          { label: "霓虹灯光…", run: () => setArtOpen("neonGlow") },
          { label: "调色刀…", run: () => setArtOpen("paletteKnife") },
            ...(cutoutInitial
              ? [{ label: "", sep: true }, { label: `${describeCutout(cutoutInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(watercolorInitial
              ? [{ label: `${describeWatercolor(watercolorInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(dryBrushInitial
              ? [{ label: `${describeDryBrush(dryBrushInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(posterEdgesInitial
              ? [{ label: `${describePosterEdges(posterEdgesInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(plasticWrapInitial
              ? [{ label: `${describePlasticWrap(plasticWrapInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(filmGrainInitial
              ? [{ label: `${describeFilmGrain(filmGrainInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(frescoInitial
              ? [{ label: `${describeFresco(frescoInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(roughPastelsInitial
              ? [{ label: `${describeRoughPastels(roughPastelsInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(spongeInitial
              ? [{ label: `${describeSponge(spongeInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(coloredPencilInitial
              ? [{ label: `${describeColoredPencil(coloredPencilInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(texturizerInitial
              ? [{ label: `${describeTexturizer(texturizerInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(smudgeStickInitial
              ? [{ label: `${describeSmudgeStick(smudgeStickInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(neonGlowInitial
              ? [{ label: `${describeNeonGlow(neonGlowInitial)}`, run: () => {}, disabled: true }]
              : []),
            ...(paletteKnifeInitial
              ? [{ label: `${describePaletteKnife(paletteKnifeInitial)}`, run: () => {}, disabled: true }]
              : []),
          ],
        },
        {
          label: "扭曲和变换",
          disabled: !safeSelected.length,
          children: [
            ...DISTORT_LABELS.map(([id, label]) => ({
              label: `${label}…`,
              run: () => setDistortStyle(id),
            })),
            { label: "", sep: true },
            { label: "变换（副本）…", run: () => setTransformEffectOpen(true) },
            ...(distortInitial
              ? [{ label: "", sep: true }, { label: `当前：${describeDistort(distortInitial)}`, run: () => {}, disabled: true }]
              : []),
          ],
        },
        { label: "", sep: true },
        {
          label: "转换为形状",
          disabled: !safeSelected.length,
          children: [
            ...CONVERT_SHAPE_LABELS.map(([id, label]) => ({
              label: `${label}…`,
              run: () => setConvertShapeKind(id),
            })),
            ...(shapeInitial
              ? [{ label: "", sep: true }, { label: `当前：${describeConvertShape(shapeInitial.shape)}`, run: () => {}, disabled: true }]
              : []),
          ],
        },
        { label: "", sep: true },
        {
          label: lastEffect ? `应用上次效果：${describeEffect(lastEffect)}` : "应用上次效果",
          run: applyLastEffect,
          disabled: !safeSelected.length || !lastEffect,
        },
        { label: "清除效果", run: clearEffectSel, disabled: !effectsInSel.nodes },
      ],
    },
    {
      label: zh.menu.view,
      items: [
        { label: "放大", key: "Ctrl +", run: () => zoomBy(1.2) },
        { label: "缩小", key: "Ctrl -", run: () => zoomBy(1 / 1.2) },
        { label: "适合画板", key: "Ctrl+0", run: fit },
        { label: "实际大小", key: "Ctrl+1", run: actualSize },
        { label: "新建视图…", run: () => setViewDlg({ mode: "new" }) },
        {
          label: "编辑视图",
          disabled: !savedViews.length,
          children: [
            ...savedViews.map((v) => ({
              label: `重命名「${v.name}」…`,
              run: () => setViewDlg({ mode: "rename", id: v.id, value: v.name }),
            })),
            ...savedViews.map((v) => ({
              label: `删除「${v.name}」`,
              run: () => { setSavedViews((list) => removeView(list, v.id)); say(`已删除视图「${v.name}」`); },
            })),
            { label: "", sep: true },
            { label: "删除全部视图", run: () => { setSavedViews([]); say("已删除全部视图"); } },
          ],
        },
        ...(savedViews.length
          ? savedViews.map((v, i) => ({
              label: `${i + 1}. ${v.name}`,
              key: viewZoomLabel(v.zoom),
              checked: view ? savedViews.find((x) => viewMatches(x, view, board.id))?.id === v.id : false,
              run: () => restoreSavedView(v),
            }))
          : [{ label: "还没有保存视图", disabled: true, run: () => {} }]),
        { label: "显示 / 隐藏工具栏和面板", key: "Tab", checked: !chromeHidden, run: () => setChromeHidden((v) => !v) },
        { label: "", sep: true },
        { label: "切换屏幕模式（正常 → 带菜单栏全屏 → 全屏 → 演示）", key: "F", run: () => setScreenMode((m) => nextScreenMode(m)) },
        { label: "正常屏幕模式", checked: screenMode === "normal", run: () => setScreenMode("normal") },
        { label: "带菜单栏全屏", checked: screenMode === "menu", run: () => setScreenMode("menu") },
        { label: "全屏模式", checked: screenMode === "full", run: () => setScreenMode("full") },
        { label: "演示模式", checked: screenMode === "present", run: () => setScreenMode("present") },
        { label: "", sep: true },
        { label: "显示网格", checked: props.settings.grid, run: () => props.onSettingsChange({ grid: !props.settings.grid }) },
        { label: "吸附到网格", checked: props.settings.snap, run: () => props.onSettingsChange({ snap: !props.settings.snap }) },
        { label: "显示画板标尺", key: "Ctrl+R", checked: props.settings.rulers, run: () => props.onSettingsChange({ rulers: !props.settings.rulers }) },
        { label: "轮廓", key: "Ctrl+Y", checked: outlineMode, run: () => setOutlineMode((v) => !v) },
        { label: "像素预览", key: "Ctrl+Alt+Y", checked: pixelPreview, run: () => setPixelPreview((v) => !v) },
            { label: "叠印预览", key: "Ctrl+Alt+O", checked: overprint, run: () => { setOverprint((v) => { say(overprintHint(!v)); return !v; }); } },
        { label: "修剪视图", checked: trimView, run: () => setTrimView((v) => !v) },
        {
          label: "显示像素网格",
          key: "Ctrl+Alt+'",
          checked: pixelGridOn,
          run: () => {
            const next = !pixelGridOn;
            setPixelGridOn(next);
            say(next ? "像素网格已开：放大到 500% 以上可见 1 像素方格" : "已关闭像素网格");
          },
        },
        {
          label: outlineIds.length ? `清除单层轮廓（${outlineIds.length} 层）` : "单层轮廓（Ctrl 点图层眼睛）",
          disabled: !outlineIds.length,
          run: () => { setOutlineIds([]); say("已恢复所有图层的预览显示"); },
        },
        { label: "", sep: true },
        { label: props.theme === "light" ? "切换到深色" : "切换到浅色", run: props.onToggleTheme },
      ],
    },
    {
      label: zh.menu.window,
      items: [
        { label: "右侧属性 / 图层 / 样式 / 符号 / 图案 / 画笔面板", checked: dockOpen, run: () => setDockOpen((v) => !v) },
        { label: "打开属性面板", run: () => { setTab("props"); setDockOpen(true); } },
        { label: "打开图层面板", run: () => { setTab("layers"); setDockOpen(true); } },
        { label: "打开图形样式面板", run: () => { setTab("styles"); setDockOpen(true); } },
        { label: "打开符号面板", run: () => { setTab("symbols"); setDockOpen(true); } },
        { label: "打开图案面板", run: () => { setTab("patterns"); setDockOpen(true); } },
        { label: "打开画笔面板", run: () => { setTab("brushes"); setDockOpen(true); } },
        { label: "打开外观面板", run: () => { setTab("appearance"); setDockOpen(true); } },
        { label: "文档色板…", run: () => setSwatchesOpen(true) },
        { label: "对齐面板", key: "Shift+F7", checked: alignOpen, run: () => setAlignOpen((v) => !v) },
        { label: "信息面板", key: "F8", checked: infoOpen, run: () => setInfoOpen((v) => !v) },
        { label: "文档信息面板", checked: docInfoOpen, run: () => setDocInfoOpen((v) => !v) },
        { label: "导航器面板", checked: navOpen, run: () => setNavOpen((v) => !v) },
        { label: "链接", checked: linksOpen, run: () => setLinksOpen((v) => !v) },
        { label: "", sep: true },
        { label: "恢复默认工作区", run: () => { setTab("props"); setDockOpen(true); fit(); } },
      ],
    },
    {
      label: zh.menu.help,
      items: [
        { label: "设置…", key: "Ctrl+,", run: props.onSettings },
        { label: "", sep: true },
        { label: zh.about.title, run: () => setAbout(true) },
      ],
    },
  ];

  const dispView = view ?? { zoom: 1, panX: 0, panY: 0 };
  const zoomPct = Math.round(dispView.zoom * 100);
  const tabName = fileName ? fileNameOf(fileName) : doc.name || zh.doc.untitled;
  const currentTool = TOOLS.find((t) => t.id === tool) ?? TOOLS[0];
  const runCtx = (fn?: () => void) => {
    setCtxMenu(null);
    fn?.();
  };

  useEffect(() => {
    if (!ctxMenu) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest(".ctx-menu")) return;
      setCtxMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCtxMenu(null);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [ctxMenu]);

  useLayoutEffect(() => {
    if (!ctxMenu) {
      setCtxShift(0);
      return;
    }
    const h = ctxRef.current?.getBoundingClientRect().height ?? 0;
    const maxY = window.innerHeight - 8;
    setCtxShift(ctxMenu.y + h > maxY ? maxY - h - ctxMenu.y : 0);
  }, [ctxMenu]);

  return (
    <div className={"editor" + (props.closing ? " is-leaving" : "") + ` is-screen-${screenMode}` + (chromeHidden ? " is-chrome-hidden" : "")}>
      {/* 顶栏 */}
      <div className="ed-top">
        <div className="ed-brand">
          <span className="ed-brand-mark">
            <BrandMark size={22} />
          </span>
          <span className="ed-brand-name">Vexa</span>
        </div>
        <div className="top-divider" />
        <MenuBar groups={menus} />
        <div className="spacer" />
        <div className="ed-top-actions">
          <button className="icon-btn" title={zh.btn.undo} onClick={store.undo} disabled={!store.canUndo}>
            <Icon name="undo" />
          </button>
          <button className="icon-btn" title={zh.btn.redo} onClick={store.redo} disabled={!store.canRedo}>
            <Icon name="redo" />
          </button>
          <div className="top-divider" />
          <button className="zoom-label num" title="适合画板（Ctrl+0）" onClick={fit}>{zoomPct}%</button>
          <button className="icon-btn" title={zh.btn.theme} onClick={props.onToggleTheme}>
            <Icon name={props.theme === "light" ? "sun" : "moon"} />
          </button>
          <button
            className={"icon-btn" + (dockOpen ? " is-on" : "")}
            title={dockOpen ? "收起右侧面板" : "展开右侧面板"}
            aria-pressed={dockOpen}
            onClick={() => setDockOpen((v) => !v)}
          >
            <Icon name="layers" />
          </button>
          <button className="icon-btn" title="设置" onClick={props.onSettings}>
            <Icon name="sliders" size={17} />
          </button>
          <button className="btn btn-primary btn-export" onClick={() => setExportOpen(true)}>
            <Icon name="export" size={15} />
            {zh.btn.export}
          </button>
        </div>
      </div>

      {/* 文档标签 */}
      <div className="ed-tabs">
        <div className="tab is-on">
          <span className="tab-name">{tabName}</span>
          {dirty && <span className="tab-dot" />}
          <button className="tab-x" title={zh.btn.close} onClick={props.onExit}>
            <Icon name="close" size={12} />
          </button>
        </div>
        <div className="tabs-spacer" />
        <label className="tabs-board" title="切换当前画板">
          <Icon name="artboard" size={13} />
          <span className="faint">画板</span>
          <select value={boardIndex} onChange={(e) => setBoardIndex(Number(e.target.value))}>
            {doc.artboards.map((b, i) => (
              <option key={b.id} value={i}>
                {b.name || `画板 ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 主体 */}
      <div className="ed-main">
        <div className="ed-rail">
          <div className="rail-groups">
            {TOOL_GROUPS.map((g) => (
              <div className="rail-group" key={g.label}>
                <div className="rail-group-label">{g.label}</div>
                <div className="rail-grid">
                  {g.ids.map((id) => {
                    const t = TOOLS.find((item) => item.id === id);
                    if (!t) return null;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={"tool-btn" + (tool === t.id ? " is-on" : "")}
                        onClick={() => setTool(t.id)}
                        onDoubleClick={() => {
                          if (t.id === "scale" && safeSelected.length) setScaleOpen(true);
                        }}
                        aria-label={`${t.label}（${t.key}）`}
                        data-tip={`${t.label}  ${t.key}`}
                      >
                        <Icon name={t.icon} size={18} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="rail-foot">
            <div className="rail-current" title="当前工具">
              <Icon name={currentTool.icon} size={14} />
              <span>{currentTool.label}</span>
              <kbd>{currentTool.key}</kbd>
            </div>
            <div className="rail-paint">
              <label className="rail-swatch" title={zh.dock.fill}>
                <i style={{ background: paintPreview(newFill), borderStyle: newFill.kind === "none" ? "dashed" : "solid" }} />
                <span>填充</span>
                <input type="color" value={newFill.color} onChange={(e) => { rememberColor(e.target.value); setNewFill((p) => ({ ...p, kind: "solid", color: e.target.value })); }} />
              </label>
              <label className="rail-swatch" title={zh.dock.stroke}>
                <i style={{ background: newStroke.kind === "none" ? "transparent" : newStroke.color, borderStyle: newStroke.kind === "none" ? "dashed" : "solid" }} />
                <span>描边</span>
                <input type="color" value={newStroke.color} onChange={(e) => { rememberColor(e.target.value); setNewStroke((p) => ({ ...p, kind: "solid", color: e.target.value })); }} />
              </label>
            </div>
          </div>
        </div>

        <div className="ed-center">
          <div className="ed-optbar">
            <div className="opt-tool-chip">
              <Icon name={currentTool.icon} size={16} />
              <span>{currentTool.label}</span>
              <kbd>{currentTool.key}</kbd>
            </div>
            <span className="opt-sep" />
            {tool === "select" || tool === "direct" || tool === "scale" || tool === "rotate" ? (
              <div className="opt-selection">
                <span className="faint">已选</span>
                <span className="num opt-sel-count">{safeSelected.length}</span>
                {selBox ? (
                  <span className="opt-size num">{Math.round(selBox.w)} × {Math.round(selBox.h)} px</span>
                ) : (
                  <span className="faint">未选中对象</span>
                )}
                <div className="opt-actions">
                  <button type="button" className="panel-btn" onClick={() => setSelected(doc.root.slice())}>全选</button>
                  {selNone ? (
                    <span className="faint opt-tip">在画布拖框可框选</span>
                  ) : (
                    <>
                      <button type="button" className="panel-btn" onClick={() => setSelected([])}>取消选择</button>
                      <button type="button" className="panel-btn" disabled={safeSelected.length < 2 || !canGroup(doc, safeSelected)} onClick={groupSel}>编组</button>
                      {hasGroup && <button type="button" className="panel-btn" onClick={ungroupSel}>取消编组</button>}
                    </>
                  )}
                </div>
              </div>
            ) : tool === "artboard" ? (
              <div className="opt-artboard">
                <span className="faint">当前画板</span>
                <span className="num">{Math.round(board.w)} × {Math.round(board.h)}</span>
              </div>
            ) : tool === "eraser" ? (
              <div className="opt-artboard">
                <span className="faint">橡皮直径</span>
                <input
                  className="field-input num opt-eraser"
                  value={eraserDia}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 2 && v <= 200) setEraserDia(v);
                  }}
                />
                <span className="faint">px</span>
              </div>
            ) : tool === "width" ? (
              <div className="opt-artboard">
                <span className="faint">描边宽度</span>
                <span className="num">{widthSel ? `${widthSel.stroke.width} px` : "先选中描边路径"}</span>
                <span className="faint">宽度点</span>
                <span className="num">{widthSel?.stroke.widthPoints?.length ?? 0}</span>
              </div>
            ) : PAINT_TOOLS.includes(tool) || STROKE_ONLY_TOOLS.includes(tool) ? (
            <div className="opt-swatches">
              {!STROKE_ONLY_TOOLS.includes(tool) && (
                <label className="opt-swatch" title={zh.dock.fill}>
                  <i style={{ background: paintPreview(newFill), borderStyle: newFill.kind === "none" ? "dashed" : "solid" }} />
                  <span>{zh.dock.fill}</span>
                  <input type="color" value={newFill.color} onChange={(e) => { rememberColor(e.target.value); setNewFill({ kind: "solid", color: e.target.value, opacity: 1 }); }} />
                </label>
              )}
              <label className="opt-swatch" title={zh.dock.stroke}>
                <i style={{ background: newStroke.color, borderStyle: newStroke.kind === "none" ? "dashed" : "solid" }} />
                <span>{zh.dock.stroke}</span>
                <input type="color" value={newStroke.color} onChange={(e) => { rememberColor(e.target.value); setNewStroke({ ...newStroke, kind: "solid", color: e.target.value }); }} />
              </label>
              <div className="opt-width">
                <span className="faint">粗细</span>
                <input
                  className="field-input num opt-width-input"
                  value={newStroke.width}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) setNewStroke((p) => ({ ...p, width: v, kind: v > 0 && p.kind === "none" ? "solid" : p.kind }));
                  }}
                />
              </div>
            </div>
            ) : null}
            {tool === "circle" && (
              <button
                type="button"
                className={"opt-toggle" + (circleFromCenter ? " is-on" : "")}
                title="第一点作为圆心，第二点定半径"
                aria-pressed={circleFromCenter}
                onClick={() => setCircleFromCenter((v) => !v)}
              >
                <Icon name="circle" size={14} />
                从中心
              </button>
            )}
            <div className="spacer" />
            <div className="opt-quick">
              <button
                type="button"
                className={"opt-toggle" + (props.settings.grid ? " is-on" : "")}
                title="显示辅助网格"
                aria-pressed={props.settings.grid}
                onClick={() => props.onSettingsChange({ grid: !props.settings.grid })}
              >
                <Icon name="grid" size={13} />
                网格
              </button>
              <button
                type="button"
                className={"opt-toggle" + (props.settings.snap ? " is-on" : "")}
                title="拖动吸附到整像素"
                aria-pressed={props.settings.snap}
                onClick={() => props.onSettingsChange({ snap: !props.settings.snap })}
              >
                <Icon name="magnet" size={13} />
                吸附
              </button>
              <button
                type="button"
                className={"opt-toggle" + (props.settings.rulers ? " is-on" : "")}
                title="显示画板标尺（Ctrl+R）"
                aria-pressed={props.settings.rulers}
                onClick={() => props.onSettingsChange({ rulers: !props.settings.rulers })}
              >
                <Icon name="ruler" size={13} />
                标尺
              </button>
            </div>
            {(tool === "roundrect" || tool === "polygon" || tool === "star") && (
              <div className="opt-shape">
                {tool === "roundrect" && (
                  <label className="opt-num">
                    <span className="faint">圆角</span>
                    <input
                      className="field-input num opt-width-input"
                      value={shapeOpts.radius}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 0) setShapeOpts((p) => ({ ...p, radius: v }));
                      }}
                    />
                  </label>
                )}
                {tool === "polygon" && (
                  <label className="opt-num">
                    <span className="faint">边数</span>
                    <input
                      className="field-input num opt-width-input"
                      value={shapeOpts.sides}
                      onChange={(e) => {
                        const v = Math.round(Number(e.target.value));
                        if (Number.isFinite(v)) setShapeOpts((p) => ({ ...p, sides: Math.max(3, Math.min(64, v)) }));
                      }}
                    />
                  </label>
                )}
                {tool === "star" && (
                  <>
                    <label className="opt-num">
                      <span className="faint">角数</span>
                      <input
                        className="field-input num opt-width-input"
                        value={shapeOpts.points}
                        onChange={(e) => {
                          const v = Math.round(Number(e.target.value));
                          if (Number.isFinite(v)) setShapeOpts((p) => ({ ...p, points: Math.max(3, Math.min(64, v)) }));
                        }}
                      />
                    </label>
                    <label className="opt-num">
                      <span className="faint">内径比</span>
                      <input
                        className="field-input num opt-width-input"
                        value={shapeOpts.inner}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) setShapeOpts((p) => ({ ...p, inner: Math.max(0.05, Math.min(0.95, v)) }));
                        }}
                      />
                    </label>
                  </>
                )}
              </div>
            )}
            <span className="opt-hint">{tool === "direct" && anchorCount > 0 ? `锚点 ${anchorCount} · Shift 多选 · Delete 删点` : zh.hint[tool]}</span>
          </div>

          <CanvasView
            doc={doc}
            version={store.version}
            tool={tool}
            selected={safeSelected}
            view={dispView}
            store={store}
            spaceHeld={space}
            newFill={newFill}
            newStroke={newStroke}
            shapeOpts={shapeOpts}
            eraserRadius={eraserDia}
            grid={props.settings.grid}
            rulers={props.settings.rulers}
            unit={props.settings.unit}
            transparentGrid={props.settings.transparentGrid}
            guidesVisible={props.settings.guidesVisible}
            guidesLocked={props.settings.guidesLocked}
            onGuideCommit={() => say("参考线已更新")}
            onCreateGuide={(axis, pos) => {
              if (props.settings.guidesLocked) { say("参考线已锁定，先解锁再拖"); return; }
              let made = false;
              store.commit((d) => { made = !!addGuide(d, axis, pos); });
              if (made) say(axis === "x" ? "已添加垂直参考线" : "已添加水平参考线");
              else say("参考线已达上限");
            }}
            snap={props.settings.snap}
            snapPoint={props.settings.snapPoint}
            snapGrid={props.settings.snapGrid}
            snapPixel={props.settings.snapPixel}
            scaleStrokes={props.settings.scaleStrokes}
            previewBounds={props.settings.previewBounds}
            outline={outlineMode}
            outlineIds={outlineIds}
            pixel={pixelPreview}
            trim={trimView}
            pixelGrid={pixelGridOn}
            overprint={overprint}
            emptyHint={props.settings.welcomeHints && !props.settings.transparentGrid ? "拖出形状开始；按 P 钢笔，M 矩形，R 旋转，S 缩放，输入文字按 T" : null}
            activeBoardId={board.id}
            onRotated={(deg) => setLastXform({ kind: "rotate", deg })}
            onSelect={selectIds}
            onSamplePaint={(f, s) => {
              if (f) setNewFill(f);
              if (s) setNewStroke(s);
            }}
            onView={setView}
            onCursor={updateCursor}
            onSize={(w, h) => setVp({ w, h })}
            onBoardIndex={setBoardFromCanvas}
            onContext={(x, y) => setCtxMenu({ x, y })}
            onAnchorSelection={setAnchorSel}
            anchorReset={anchorReset}
            circleFromCenter={circleFromCenter}
            isolationRoot={isolationId}
            onIsolation={setIsolation}
            dblClickIsolate
          />
        </div>

        <Dock
          doc={doc}
          ids={safeSelected}
          tab={tab}
          onTab={setTab}
          store={store}
          onSelect={selectIds}
          onToast={say}
          boardIndex={boardIndex}
          onBoardIndex={setBoardIndex}
          onAlign={alignSel}
          onDistribute={distributeSel}
          onBool={boolSel}
          onPathfinder={pathfinderSel}
          onArrange={arrange}
          onInscribedCircle={addInscribedCircleSel}
          onOutlineText={() => void outlineTextSel()}
          outlineIds={outlineIds}
          onToggleOutline={(id) => setOutlineIds((cur) => toggleOutlineLayer(cur, id))}
          collapsed={!dockOpen}
          onCollapse={() => setDockOpen(false)}
          onSwatches={() => setSwatchesOpen(true)}
          settings={props.settings}
          onSettingsChange={props.onSettingsChange}
          onEditArtboards={() => setTool("artboard")}
          onDocSettings={() => setDocSettingsOpen(true)}
          onGroup={groupSel}
          onMask={makeMask}
          onReleaseMask={releaseMask}
          onPreferences={() => actionsRef.current.settings?.()}
        />
        {!dockOpen && (
          <button type="button" className="dock-reopen" title="展开右侧面板" onClick={() => setDockOpen(true)}>
            <Icon name="chevron" size={13} />
            面板
          </button>
        )}
      </div>

      {/* 状态栏 */}
      <div className="ed-status">
        <span className="status-file" title={fileName ?? undefined}>
          {fileName ? fileNameOf(fileName) : "未命名工程"}
          <span className={"status-save" + (!fileName || dirty ? " is-dirty" : "")}>{!fileName || dirty ? " · 未保存" : " · 已保存"}</span>
        </span>
        <div className="spacer" />
        <span ref={cursorTextRef} className="status-coord num" style={{ visibility: "hidden" }} aria-hidden />
        <span className="status-count num">{safeSelected.length ? `已选 ${safeSelected.length} · ` : ""}{zh.status.objects.replace("{n}", String(doc.root.length))}</span>
        <span className="status-sep" />
        <button className="icon-btn status-zoom" title="缩小" onClick={() => zoomBy(1 / 1.2)}>
          <svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8h9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
        </button>
        <button className="status-zoom-label num" title="适合画板" onClick={fit}>{zoomPct}%</button>
        <button className="icon-btn status-zoom" title="放大" onClick={() => zoomBy(1.2)}>
          <svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8h9M8 3.5v9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
        </button>
        <span className="status-sep" />
        {(screenMode !== "normal") && (
          <span className="status-mode faint">{screenModeLabel(screenMode)}</span>
        )}
        <span className="status-ver faint">Vexa 1.6.1</span>
      </div>

      {(screenMode !== "normal" || chromeHidden) && (
        <button
          type="button"
          className="screen-restore"
          title="Esc 返回正常屏幕模式；F 继续切换；Tab 显示/隐藏面板"
          onClick={() => { setScreenMode("normal"); setChromeHidden(false); }}
        >
          <span className="screen-restore-key">Esc</span>
          返回正常
        </button>
      )}

      {/* 浮层 */}
      {ctxMenu && (
        <div
          ref={ctxRef}
          className="ctx-menu"
          role="menu"
          style={{ left: Math.max(8, Math.min(ctxMenu.x, window.innerWidth - 238)), top: ctxMenu.y, transform: `translateY(${ctxShift}px)` }}
        >
          <div className="ctx-head">{safeSelected.length ? `${safeSelected.length} 个对象` : "画布"}</div>
          <button type="button" className="ctx-item" role="menuitem" disabled={selNone} onClick={() => runCtx(() => doCopy(true))}>
            <span>剪切</span><span className="ctx-key">Ctrl+X</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" disabled={selNone} onClick={() => runCtx(() => doCopy(false))}>
            <span>复制</span><span className="ctx-key">Ctrl+C</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" onClick={() => runCtx(doPaste)}>
            <span>粘贴</span><span className="ctx-key">Ctrl+V</span>
          </button>
          <button type="button" className="ctx-item is-danger" role="menuitem" disabled={selNone} onClick={() => runCtx(deleteSelected)}>
            <span>删除</span><span className="ctx-key">Delete</span>
          </button>
          <div className="ctx-sep" />
          <button
            type="button"
            className="ctx-item"
            role="menuitem"
            disabled={hasGroup ? false : safeSelected.length < 2}
            onClick={() => runCtx(hasGroup ? ungroupSel : groupSel)}
          >
            <span>{hasGroup ? "取消编组" : "编组"}</span><span className="ctx-key">{hasGroup ? "Ctrl+Shift+G" : "Ctrl+G"}</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" disabled={safeSelected.length < 2} onClick={() => runCtx(makeMask)}>
            <span>建立剪切蒙版</span><span className="ctx-key">Ctrl+7</span>
          </button>
          <div className="ctx-sep" />
          <button type="button" className="ctx-item" role="menuitem" disabled={selNone} onClick={() => runCtx(() => arrange("front"))}>
            <span>置于顶层</span><span className="ctx-key">⇧+]</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" disabled={selNone} onClick={() => runCtx(() => arrange("back"))}>
            <span>置于底层</span><span className="ctx-key">⇧+[</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" disabled={selNone} onClick={() => runCtx(toggleLock)}>
            <span>锁定 / 解锁</span><span className="ctx-key">Ctrl+2</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" disabled={selNone} onClick={() => runCtx(toggleVisible)}>
            <span>隐藏 / 显示</span><span className="ctx-key">Ctrl+3</span>
          </button>
          <div className="ctx-sep" />
          <button type="button" className="ctx-item" role="menuitem" onClick={() => runCtx(() => setSelected(doc.root.slice()))}>
            <span>全选</span><span className="ctx-key">Ctrl+A</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" disabled={selNone} onClick={() => runCtx(() => setSelected([]))}>
            <span>取消选择</span><span className="ctx-key">Esc</span>
          </button>
          <button type="button" className="ctx-item" role="menuitem" onClick={() => runCtx(fit)}>
            <span>适合画板</span><span className="ctx-key">Ctrl+0</span>
          </button>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
      {hoverTip && (
        <div
          className="hover-tip"
          style={{ left: hoverTip.left, right: hoverTip.right, top: hoverTip.top }}
          role="tooltip"
        >
          {hoverTip.text}
        </div>
      )}
      {about && <AboutDialog onClose={() => setAbout(false)} />}
      {docSettingsOpen && (
        <DocumentDialog
          doc={store.doc}
          boardIndex={boardIndex}
          onApply={applyDocumentSettings}
          onClose={() => setDocSettingsOpen(false)}
        />
      )}
      {recolorOpen && (
        <RecolorDialog
          doc={store.doc}
          ids={safeSelected}
          onApply={applyRecolorSel}
          onClose={() => setRecolorOpen(false)}
        />
      )}
      {effectOpen && (
        <EffectDialog
          kind={effectOpen}
          initial={effectsInSel.first}
          count={safeSelected.length}
          onApply={applyEffectSel}
          onClose={() => setEffectOpen(null)}
        />
      )}
      {warpOpen && (
        <WarpDialog
          count={safeSelected.length}
          onApply={applyWarpSel}
          onClose={() => setWarpOpen(false)}
        />
      )}
      {glowOpen && (
        <GlowDialog
          kind={glowOpen}
          initial={glowInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx) => applyEffectSel(fx)}
          onClose={() => setGlowOpen(null)}
        />
      )}
      {mosaicOpen && (
        <MosaicDialog
          initial={mosaicInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx: MosaicEffect) => applyEffectSel(fx)}
          onClose={() => setMosaicOpen(false)}
        />
      )}
      {scribbleOpen && (
        <ScribbleDialog
          initial={scribbleInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx: ScribbleEffect) => applyEffectSel(fx)}
          onClose={() => setScribbleOpen(false)}
        />
      )}
      {artOpen && (
        <ArtEffectDialog
          kind={artOpen}
          initial={
            artOpen === "watercolor"
              ? watercolorInitial
              : artOpen === "dryBrush"
                ? dryBrushInitial
                : artOpen === "posterEdges"
                  ? posterEdgesInitial
                  : artOpen === "plasticWrap"
                    ? plasticWrapInitial
                    : artOpen === "filmGrain"
                      ? filmGrainInitial
                      : artOpen === "fresco"
                        ? frescoInitial
                        : artOpen === "roughPastels"
                          ? roughPastelsInitial
                          : artOpen === "sponge"
                            ? spongeInitial
                            : artOpen === "coloredPencil"
                              ? coloredPencilInitial
                              : artOpen === "texturizer"
                                ? texturizerInitial
                                : artOpen === "smudgeStick"
                                  ? smudgeStickInitial
                                  : artOpen === "neonGlow"
                                    ? neonGlowInitial
                                    : paletteKnifeInitial
          }
          count={Math.max(1, safeSelected.length)}
          onApply={(fx) => applyEffectSel(fx as WatercolorEffect | DryBrushEffect | PosterEdgesEffect | PlasticWrapEffect | FilmGrainEffect | FrescoEffect | RoughPastelsEffect | SpongeEffect | ColoredPencilEffect | TexturizerEffect | SmudgeStickEffect | NeonGlowEffect | PaletteKnifeEffect)}
          onClose={() => setArtOpen(null)}
        />
      )}
      {cutoutOpen && (
        <CutoutDialog
          initial={cutoutInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx: CutoutEffect) => applyEffectSel(fx)}
          onClose={() => setCutoutOpen(false)}
        />
      )}
      {radialOpen && (
        <RadialBlurDialog
          initial={radialInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx: RadialBlurEffect) => applyEffectSel(fx)}
          onClose={() => setRadialOpen(false)}
        />
      )}
      {halftoneOpen && (
        <HalftoneDialog
          initial={halftoneInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx: HalftoneEffect) => applyEffectSel(fx)}
          onClose={() => setHalftoneOpen(false)}
        />
      )}
      {pixelateOpen && (
        <PixelateDialog
          kind={pixelateOpen}
          initial={pixelateOpen === "pointillize" ? pointillizeInitial : crystallizeInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx: PixelateEffect) => applyEffectSel(fx)}
          onClose={() => setPixelateOpen(null)}
        />
      )}
      {featherOpen && (
        <FeatherDialog
          initial={featherInitial}
          count={Math.max(1, safeSelected.length)}
          onApply={(fx: FeatherEffect) => applyEffectSel(fx)}
          onClose={() => setFeatherOpen(false)}
        />
      )}
      {warpEffectOpen && (
        <WarpEffectDialog
          count={Math.max(1, effectsInSel.nodes || safeSelected.length)}
          initial={warpInitial}
          onApply={(fx) => applyEffectSel(fx)}
          onClose={() => setWarpEffectOpen(false)}
        />
      )}
      {distortStyle && (
        <DistortDialog
          count={Math.max(1, effectsInSel.nodes || safeSelected.length)}
          style={distortStyle}
          initial={distortInitial && distortInitial.style === distortStyle ? distortInitial : null}
          onApply={(fx: DistortEffect) => applyEffectSel(fx)}
          onClose={() => setDistortStyle(null)}
        />
      )}
      {transformEffectOpen && (
        <TransformEffectDialog
          count={Math.max(1, safeSelected.length)}
          initial={transformFxInitial}
          onApply={(opts: TransformEffectOptions) => applyEffectSel({ kind: "transform", opts })}
          onClose={() => setTransformEffectOpen(false)}
        />
      )}
      {convertShapeKind && (
        <ConvertShapeDialog
          count={Math.max(1, safeSelected.length)}
          kind={convertShapeKind}
          initial={shapeInitial && shapeInitial.shape.kind === convertShapeKind ? shapeInitial : null}
          box={shapeBox}
          onApply={(fx: ConvertShapeEffect) => applyEffectSel(fx)}
          onClose={() => setConvertShapeKind(null)}
        />
      )}
      {alignOpen && (
        <AlignPanel
          count={safeSelected.length}
          target={alignTargetMode}
          keyName={alignPanelKeyName}
          onTarget={setAlignTargetMode}
          onSetKey={setAlignKeyFromSelection}
          onClearKey={clearAlignKey}
          onAlign={panelAlign}
          onDistribute={distributeSel}
          onSpacing={panelSpread}
          gap={alignGap}
          onGap={setAlignGap}
          onClose={() => setAlignOpen(false)}
        />
      )}
      {infoOpen && (
        <InfoPanel
          doc={doc}
          selected={safeSelected}
          board={board}
          unit={props.settings.unit}
          zoomPct={zoomPct}
          onClose={() => setInfoOpen(false)}
        />
      )}
      {docInfoOpen && (
        <DocInfoPanel doc={doc} version={store.version} onClose={() => setDocInfoOpen(false)} />
      )}
      {shortcutsOpen && <ShortcutPanel onClose={() => setShortcutsOpen(false)} />}
      {simplifyOpen && (
        <SimplifyDialog
          nodes={safeSelected
            .map((id) => doc.nodes[id])
            .filter((n): n is import("../core/types").PathNode => !!n && n.kind === "path")}
          onApply={simplifyWithOptions}
          onClose={() => setSimplifyOpen(false)}
        />
      )}
      {findOpen && (
        <FindDialog
          doc={doc}
          version={store.version}
          onClose={() => setFindOpen(false)}
          onPick={(id) => {
            const n = doc.nodes[id];
            if (!n) return;
            setSelected([id]);
            say(`已选中「${n.name || "未命名对象"}」`);
          }}
          onPickAll={(ids) => {
            setSelected(ids);
            say(`已选中 ${ids.length} 个对象`);
          }}
        />
      )}
      {linksOpen && (
        <LinksPanel
          doc={doc}
          version={store.version}
          selected={safeSelected}
          onClose={() => setLinksOpen(false)}
          onPick={(id) => setSelected([id])}
          onLocate={locateLink}
        />
      )}
      {navOpen && (
        <NavigatorPanel
          doc={doc}
          version={store.version}
          board={board}
          view={dispView}
          vp={vp}
          onView={setView}
          onFit={fit}
          onClose={() => setNavOpen(false)}
        />
      )}
      {viewDlg && (
        <ViewDialog
          mode={viewDlg.mode}
          initial={viewDlg.value}
          seq={viewDlg.mode === "rename" ? Math.max(1, savedViews.findIndex((v) => v.id === viewDlg.id) + 1) : savedViews.length + 1}
          subtitle={
            viewDlg.mode === "rename"
              ? `当前 ${zoomPct}%`
              : `${zoomPct}% · ${board.name || `画板 ${boardIndex + 1}`}`
          }
          onApply={(name) => {
            if (viewDlg.mode === "rename" && viewDlg.id) {
              setSavedViews((list) => renameView(list, viewDlg.id!, name));
              say(`已重命名视图「${name}」`);
            } else {
              saveCurrentView(name);
            }
          }}
          onClose={() => setViewDlg(null)}
        />
      )}
      {blendOpen && (
        <BlendDialog
          mode={blendOpen}
          count={blendOpen === "edit" ? (blendInfo?.steps ?? DEFAULT_BLEND_STEPS) : Math.max(2, safeSelected.length)}
          initial={{
            steps: blendOpen === "edit" ? (blendInfo?.steps ?? DEFAULT_BLEND_STEPS) : DEFAULT_BLEND_STEPS,
            spacing: blendOpen === "edit" ? (blendInfo?.spacing ?? "steps") : "steps",
            distance: blendOpen === "edit" ? (blendInfo?.distance ?? DEFAULT_BLEND_DISTANCE) : DEFAULT_BLEND_DISTANCE,
          }}
          preview={previewBlendSteps}
          onApply={(v) => applyBlendSel(v)}
          onClose={() => setBlendOpen(null)}
        />
      )}
      {gridSplitOpen && (
        <PathGridDialog
          count={safeSelected.filter((id) => store.doc.nodes[id]?.kind === "path").length}
          onApply={applyGridSplit}
          onClose={() => setGridSplitOpen(false)}
        />
      )}
      {xformOpen && (
        <TransformEachDialog
          count={safeSelected.length}
          initial={lastXform?.kind === "each" ? lastXform.opts : undefined}
          onApply={applyTransformEach}
          onClose={() => setXformOpen(false)}
        />
      )}
      {scaleOpen && (
        <ScaleDialog
          count={safeSelected.length}
          initial={lastXform?.kind === "scale" ? lastXform.opts : undefined}
          onApply={applyScale}
          onClose={() => setScaleOpen(false)}
        />
      )}
      {moveOpen && (
        <MoveDialog
          count={safeSelected.length}
          initial={lastXform?.kind === "move" ? lastXform.opts : undefined}
          onApply={applyMove}
          onClose={() => setMoveOpen(false)}
        />
      )}
      {rotOpen && (
        <RotateDialog
          count={safeSelected.length}
          initial={lastXform?.kind === "rotate" ? { angle: lastXform.deg } : undefined}
          onApply={applyRotate}
          onClose={() => setRotOpen(false)}
        />
      )}
      {reflectOpen && (
        <ReflectDialog
          count={safeSelected.length}
          initial={lastXform?.kind === "reflect" ? lastXform.opts : undefined}
          onApply={applyReflect}
          onClose={() => setReflectOpen(false)}
        />
      )}
      {swatchesOpen && (
      <SwatchesDialog
          doc={store.doc}
          onAdd={addDocSwatch}
          onUpdate={updateDocSwatch}
          onRemove={removeDocSwatch}
          onMerge={mergeDocSwatches}
          onClose={() => setSwatchesOpen(false)}
        />
      )}
      {exportOpen && (
        <ExportModal
          board={board}
          boardCount={doc.artboards.length}
          defaultFmt={props.settings.exportFmt}
          defaultScale={props.settings.exportScale}
          onClose={() => setExportOpen(false)}
          onRun={(fmt, scale, pdfAll) => void doExport(fmt, scale, pdfAll)}
        />
      )}
      {tracePath !== null && (
        <TraceModal
          initialPath={tracePath}
          onClose={() => setTracePath(null)}
          onRun={(path, opts) => doTrace(path, opts)}
        />
      )}
    </div>
  );
}

/* ================= 右侧面板坞 ================= */

interface DockProps {
  doc: VexaDoc;
  ids: string[];
  tab: "props" | "layers" | "styles" | "symbols" | "patterns" | "brushes" | "appearance";
  onTab: (t: "props" | "layers" | "styles" | "symbols" | "patterns" | "brushes" | "appearance") => void;
  store: ReturnType<typeof useDocStore>;
  onSelect: (ids: string[]) => void;
  onToast: (msg: string) => void;
  boardIndex: number;
  onBoardIndex: (i: number) => void;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (axis: "h" | "v") => void;
  onBool: (op: BoolOp) => void;
  onPathfinder: (op: PathfinderOp) => void;
  onArrange: (mode: ArrangeMode) => void;
  onInscribedCircle: () => void;
  onOutlineText: () => void;
  /** 单层轮廓的图层 id（视图状态，不进文档） */
  outlineIds: string[];
  onToggleOutline: (id: string) => void;
  collapsed: boolean;
  onCollapse: () => void;
  onSwatches: () => void;
  settings: VexaSettings;
  onSettingsChange: (patch: Partial<VexaSettings>) => void;
  onEditArtboards: () => void;
  onDocSettings: () => void;
  onPreferences: () => void;
  onGroup: () => void;
  onMask: () => void;
  onReleaseMask: () => void;
}

/** 段落面板七种对齐：图标形制对齐 Illustrator（末行短线的位置区分离/中/右）。 */
const PARAGRAPH_ALIGNS: Array<{ id: TextAlign; title: string; last: "l" | "c" | "r" | "full"; stretch: boolean }> = [
  { id: "left", title: "左对齐", last: "l", stretch: false },
  { id: "center", title: "居中对齐", last: "c", stretch: false },
  { id: "right", title: "右对齐", last: "r", stretch: false },
  { id: "justify", title: "两端对齐，末行左对齐", last: "l", stretch: true },
  { id: "justifyCenter", title: "两端对齐，末行居中", last: "c", stretch: true },
  { id: "justifyRight", title: "两端对齐，末行右对齐", last: "r", stretch: true },
  { id: "justifyAll", title: "全部两端对齐", last: "full", stretch: true },
];

function AlignIcon({ last, stretch }: { last: "l" | "c" | "r" | "full"; stretch: boolean }) {
  // 三行满宽表现“两端”，末行按 last 缩进/居中/右靠；单行对齐则每行长短不一。
  const rows = stretch ? [0, 1, 2] : [0, 1, 2];
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true">
      {rows.map((r) => {
        const y = 1.5 + r * 4.5;
        const isLast = r === 2;
        const full = stretch && (!isLast || last === "full");
        const w = full ? 14 : isLast ? 8 : 11;
        const x = !stretch ? (last === "c" ? (14 - w) / 2 : last === "r" ? 14 - w : 0) : last === "c" ? (14 - w) / 2 : last === "r" ? 14 - w : 0;
        return <rect key={r} x={x} y={y} width={w} height="1.6" rx="0.8" />;
      })}
    </svg>
  );
}
function Dock({ doc, ids, tab, onTab, store, onSelect, onToast, boardIndex, onBoardIndex, onAlign, onDistribute, onBool, onPathfinder, onArrange, onInscribedCircle, onOutlineText, outlineIds, onToggleOutline, collapsed, onCollapse, onSwatches, settings, onSettingsChange, onEditArtboards, onDocSettings, onPreferences, onGroup, onMask, onReleaseMask }: DockProps) {
  const single = ids.length === 1 ? doc.nodes[ids[0]] : undefined;
  const fillStops = single && (single.kind === "path" || single.kind === "text") && (single.fill.kind === "linear" || single.fill.kind === "radial")
    ? paintStops(single.fill)
    : [];
  const pathStrokeStops = single && single.kind === "path" && (single.stroke.kind === "linear" || single.stroke.kind === "radial")
    ? strokeGradStops(single.stroke)
    : [];
  const box = bboxOf(doc, ids);
  const pathCount = ids.filter((id) => doc.nodes[id]?.kind === "path").length;
  const hasSel = ids.length > 0;
  const [dragLayer, setDragLayer] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<{ id: string; zone: LayerDropZone } | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const [layerMenu, setLayerMenu] = useState(false);
  const [locateFlash, setLocateFlash] = useState<string | null>(null);
  const [layerQuery, setLayerQuery] = useState("");
  const [kernPairText, setKernPairText] = useState("AV");
  const [layerTagFilter, setLayerTagFilter] = useState<LayerTag | null>(null);
  const layerAnchorRef = useRef<string | null>(null);
  const textBeforeRef = useRef<string | null>(null);
  const liveBeforeRef = useRef<string | null>(null);

  const layerDropZone = (e: DragEvent<HTMLElement>, node: Node): LayerDropZone => {
    const row = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - row.top) / Math.max(1, row.height);
    if (node.kind === "group") return y < 0.28 ? "before" : y > 0.72 ? "after" : "inside";
    return y < 0.5 ? "before" : "after";
  };

  const layerMoveError = (reason: ReturnType<typeof canMoveLayer>) => {
    if (reason === "cycle") return "不能把组拖进它自己的内部";
    if (reason === "not-group") return "只有组行中间能放入子层";
    if (reason === "self") return "不能拖到自身";
    return "图层不存在";
  };

  const moveLayer = (fromId: string, toId: string, zone: LayerDropZone) => {
    const reason = canMoveLayer(doc, fromId, toId, zone);
    if (reason) {
      onToast(layerMoveError(reason));
      return false;
    }
    let moved = false;
    store.commit((d) => { moved = moveLayerNode(d, fromId, toId, zone).moved; });
    if (!moved) {
      onToast(layerMoveError("missing"));
      return false;
    }
    if (zone === "inside") setOpenGroups((prev) => new Set(prev).add(toId));
    onSelect([fromId]);
    return true;
  };

  const setNode = (fn: (n: Node) => void) => {
    if (!single) return;
    store.commit((d) => {
      const n = d.nodes[single.id];
      if (n) fn(n);
    });
  };

  const toggleDecoration = (kind: "underline" | "strike") => setNode((n) => {
    if (n.kind !== "text" || n.textMode === "path") return;
    if (kind === "underline") {
      if (n.underline) delete n.underline;
      else n.underline = true;
    } else if (n.strike) {
      delete n.strike;
    } else {
      n.strike = true;
    }
  });

  const beginLive = () => {
    if (!liveBeforeRef.current) liveBeforeRef.current = store.snapshot();
  };

  const endLive = () => {
    if (!liveBeforeRef.current) return;
    store.finish(liveBeforeRef.current);
    liveBeforeRef.current = null;
  };

  const setNodeLive = (fn: (n: Node) => void) => {
    if (!single) return;
    store.live((d) => {
      const n = d.nodes[single.id];
      if (n) fn(n);
    });
  };

  /** 渐变面板的公共写回：保证 stops 排序、首色同步、角度不丢。 */
  const updateFillStops = (fn: (stops: GradStop[]) => GradStop[]) => setNode((n) => {
    if (!("fill" in n)) return;
    const angle = n.fill.grad?.angle ?? 90;
    const stops = fn(paintStops(n.fill));
    if (stops.length < 2) return;
    n.fill = { ...n.fill, color: stops[0]?.color ?? n.fill.color, grad: { angle, stops } };
  });

  const updateStrokeStops = (fn: (stops: GradStop[]) => GradStop[]) => setNode((n) => {
    if (n.kind !== "path" || (n.stroke.kind !== "linear" && n.stroke.kind !== "radial")) return;
    const angle = n.stroke.grad?.angle ?? 90;
    const stops = fn(strokeGradStops(n.stroke));
    if (stops.length < 2) return;
    n.stroke = { ...n.stroke, color: stops[0]?.color ?? n.stroke.color, grad: { angle, stops } };
  });


  const [offsetAmt, setOffsetAmt] = useState(6);
  const [skewX, setSkewX] = useState("");
  const [skewY, setSkewY] = useState("");
  /** 变换参考点：3×3 九宫格里选一个，缩放按它对齐（默认中心，与 Illustrator 一致） */
  const [refPoint, setRefPoint] = useState<RefPoint>("mc");
  /** 锁定宽高比例（变换面板的链条图标） */
  const [lockRatio, setLockRatio] = useState(false);
  const selectionKey = ids.join("|");
  useEffect(() => {
    setSkewX("");
    setSkewY("");
  }, [selectionKey]);

  const applyPathFx = (kind: "offset" | "outline" | "smooth") => {
    if (!single || single.kind !== "path") return;
    if (kind === "outline" && (single.stroke.kind === "none" || single.stroke.width <= 0)) {
      onToast("描边转轮廓前，先给路径设描边宽度");
      return;
    }
    let missing = false;
    store.commit((d) => {
      const n = d.nodes[single.id];
      if (!n || n.kind !== "path") return;
      const next =
        kind === "offset" ? offsetPathNode(n, offsetAmt) : kind === "outline" ? outlineStrokeNode(n) : smoothPathNode(n);
      if (!next) {
        missing = true;
        return;
      }
      n.subpaths = next.subpaths;
      n.fill = next.fill;
      n.stroke = next.stroke;
      n.name = next.name;
    });
    if (missing) onToast("没有可转换的描边");
  };

  const toggleOpenGroup = (id: string) => {
    setOpenGroups((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  /** Alt 点组三角：把这组下面所有层级都展开。 */
  const expandAllUnder = (id: string) => {
    const all = new Set(openGroups);
    for (const gid of groupIdsUnder(doc, id)) all.add(gid);
    setOpenGroups(all);
    onToast("已展开该组下全部子层");
  };

  /** 图层面板当前可见的显示顺序，Shift 连选和锚点都以此为准。 */
  const visibleLayerOrder = layerDisplayOrder(doc, openGroups);

  const selectLayer = (id: string, e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }) => {
    const result = selectLayerIds(ids, id, e, layerAnchorRef.current, visibleLayerOrder);
    onSelect(result.ids);
    layerAnchorRef.current = result.anchor;
  };

  /** 行内眼睛/锁：选中多行时作用于整组选中层，否则只作用于当前行。 */
  const applyLayerFlag = (flag: "visible" | "locked", rowId?: string) => {
    const targetIds = rowId && !(ids.includes(rowId) && ids.length > 1) ? [rowId] : ids;
    if (!targetIds.length) return;
    const nodes = targetIds.map((id) => doc.nodes[id]).filter((n): n is Node => !!n);
    const next = nextLayerFlagValue(nodes, flag);
    let applied = 0;
    store.commit((d) => {
      for (const id of targetIds) {
        const n = d.nodes[id];
        if (!n) continue;
        if (flag === "visible") n.visible = next;
        else n.locked = next;
        applied += 1;
      }
    });
    if (!applied) return;
    onToast(
      flag === "visible"
        ? `${next ? "已显示" : "已隐藏"} ${applied} 个图层`
        : `${next ? "已锁定" : "已解锁"} ${applied} 个图层`,
    );
  };

  const selectedNodes = ids.map((id) => doc.nodes[id]).filter((n): n is Node => !!n);
  const selectedAllVisible = allLayerFlag(selectedNodes, "visible");
  const selectedAllLocked = allLayerFlag(selectedNodes, "locked");
  const savedSelections = savedSelectionsOf(doc);
  const groupSelId = ids.find((id) => doc.nodes[id]?.kind === "group") ?? "";
  const canRelease = ids.some((id) => doc.nodes[id]?.kind === "group" && !!(doc.nodes[id] as GroupNode).clip);

  useEffect(() => {
    if (!locateFlash) return;
    const t = setTimeout(() => setLocateFlash(null), 1400);
    return () => clearTimeout(t);
  }, [locateFlash]);

  useEffect(() => {
    if (!layerMenu) return;
    const onDown = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el || el.closest(".layer-menu-wrap")) return;
      setLayerMenu(false);
    };
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") setLayerMenu(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [layerMenu]);

  const layerFilter = useMemo<LayerFilter>(
    () => ({ ...EMPTY_LAYER_FILTER, query: layerQuery, tag: layerTagFilter }),
    [layerQuery, layerTagFilter],
  );
  const layerFilterActive = isLayerFilterActive(layerFilter);
  const filteredLayers = useMemo(
    () => filterLayerTree(doc, layerFilter),
    [doc, layerFilter, store.version],
  );
  const tagCounts = useMemo(() => {
    const counts: Partial<Record<LayerTag, number>> = {};
    for (const n of Object.values(doc.nodes)) {
      if (n.tag) counts[n.tag] = (counts[n.tag] ?? 0) + 1;
    }
    return counts;
  }, [doc, store.version]);
  const activeTag = LAYER_TAGS.find((t) => t.id === layerTagFilter);
  const selectedTagValues = ids.map((id) => doc.nodes[id]?.tag);
  const commonTag = selectedTagValues.length && selectedTagValues.every((t) => t === selectedTagValues[0]) ? selectedTagValues[0] : undefined;
  const mixedTag = selectedTagValues.length > 1 && !selectedTagValues.every((t) => t === selectedTagValues[0]);
  const applyLayerTag = (tag?: LayerTag) => {
    if (!ids.length) return;
    store.commit((d) => {
      for (const id of ids) {
        const n = d.nodes[id];
        if (!n) continue;
        if (tag) n.tag = tag;
        else delete n.tag;
      }
    });
    onToast(tag ? `已标记 ${ids.length} 个图层` : `已清除 ${ids.length} 个图层的标记`);
  };
  const layerTagSection = ids.length ? (
    <section className="dock-sec layer-tag-sec">
      <div className="dock-sec-head">
        <span>颜色标记</span>
        <span className="faint">{mixedTag ? "多个标记" : commonTag ? LAYER_TAGS.find((t) => t.id === commonTag)?.label : "未标记"}</span>
      </div>
      <LayerTagPicker value={commonTag} onPick={applyLayerTag} />
      <div className="faint layer-tag-hint">只影响图层面板的整理与筛选，不改变画布和导出。</div>
    </section>
  ) : null;

  /** 组可展开；剪裁路径是内部实现，不混进用户图层。 */
  const renderLayerRow = (id: string, depth: number): ReactNode => {
    const n = doc.nodes[id];
    if (!n) return <Fragment key={id} />;
    if (layerFilterActive && !filteredLayers.subtree.has(id)) return <Fragment key={id} />;
    const childIds = n.kind === "group" ? n.children.filter((c) => c !== n.clip && doc.nodes[c]) : [];
    const open = n.kind === "group" && (openGroups.has(id) || (layerFilterActive && filteredLayers.descendant.has(id)));
    const tag = n.tag ? LAYER_TAGS.find((t) => t.id === n.tag) : undefined;
    return (
      <Fragment key={id}>
        <li
          key={id}
          data-layer-id={id}
          data-id={id}
          className={
            "layer-row"
            + (ids.includes(id) ? " is-on" : "")
            + (dragLayer === id ? " is-dragging" : "")
            + (dropHint?.id === id ? ` is-drop-${dropHint.zone}` : "")
            + (locateFlash === id ? " is-flash" : "")
            + (outlineIds.includes(id) ? " is-outline" : "")
          }
          style={{ paddingLeft: 5 + depth * 14 }}
          draggable
          onDragStart={(e) => {
            setDragLayer(id);
            setDropHint(null);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", id);
          }}
          onDragOver={(e) => {
            if (!dragLayer || dragLayer === id) return;
            const zone = layerDropZone(e, n);
            if (canMoveLayer(doc, dragLayer, id, zone)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setDropHint((prev) => (prev?.id === id && prev.zone === zone ? prev : { id, zone }));
          }}
          onDragLeave={(e) => {
            const next = e.relatedTarget as globalThis.Node | null;
            if (next && e.currentTarget.contains(next)) return;
            setDropHint((prev) => (prev?.id === id ? null : prev));
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const from = e.dataTransfer.getData("text/plain") || dragLayer;
            const zone = dropHint?.id === id ? dropHint.zone : layerDropZone(e, n);
            if (from) moveLayer(from, id, zone);
            setDragLayer(null);
            setDropHint(null);
          }}
          onDragEnd={() => { setDragLayer(null); setDropHint(null); }}
        >
          {n.kind === "group" ? (
            <button
              className={"layer-caret" + (open ? " is-open" : "")}
              title={layerFilterActive && filteredLayers.descendant.has(id) ? "筛选时自动展开命中子层" : open ? "收起组" : "展开组"}
              aria-label={layerFilterActive && filteredLayers.descendant.has(id) ? "筛选时自动展开命中子层" : open ? "收起组" : "展开组"}
              aria-expanded={open}
              disabled={layerFilterActive && filteredLayers.descendant.has(id)}
              onClick={(e) => {
                e.stopPropagation();
                if (e.altKey) expandAllUnder(id);
                else toggleOpenGroup(id);
              }}
            >
              <Icon name="chevron" size={12} />
            </button>
          ) : (
            <span className="layer-caret-space" />
          )}
          <button
            className="layer-eye"
            title={`${n.visible ? zh.dock.hide : zh.dock.show}（Alt 点：只显示这一层；Ctrl 点：只把这一层显示成轮廓）`}
            aria-label={n.visible ? zh.dock.hide : zh.dock.show}
            onClick={(e) => {
              e.stopPropagation();
              if (e.ctrlKey || e.metaKey) {
                const on = !outlineIds.includes(id);
                onToggleOutline(id);
                onToast(on ? `“${n.name}”只显示轮廓，其余层照常预览` : `“${n.name}”恢复预览显示`);
                return;
              }
              if (e.altKey) {
                let res = { soloed: false, changed: 0 };
                store.commit((d) => { res = soloLayer(d, id); });
                onToast(res.soloed ? `只显示“${n.name}”，其余 ${res.changed} 层已隐藏` : "已恢复显示所有图层");
                return;
              }
              applyLayerFlag("visible", id);
            }}
          >
            <Icon name={n.visible ? "eye" : "eye-off"} size={14} />
          </button>
          <button
            className="layer-lock"
            title={`${n.locked ? zh.dock.unlock : zh.dock.lock}（Alt 点：锁定其他层）`}
            aria-label={n.locked ? zh.dock.unlock : zh.dock.lock}
            onClick={(e) => {
              e.stopPropagation();
              if (e.altKey) {
                let res = { soloed: false, changed: 0 };
                store.commit((d) => { res = lockOtherLayers(d, id); });
                onToast(res.soloed ? `已锁定其余 ${res.changed} 层` : "已解锁其他图层");
                return;
              }
              applyLayerFlag("locked", id);
            }}
          >
            <Icon name={n.locked ? "lock" : "unlock"} size={13} />
          </button>
          <button
            className="layer-name"
            aria-pressed={ids.includes(id)}
            onClick={(e) => selectLayer(id, e)}
            onDoubleClick={() => { if (n.kind === "group") toggleOpenGroup(id); }}
            title={n.kind === "group" ? `${n.name}（双击展开/收起，Ctrl/Shift 多选）` : `${n.name}（Ctrl/Shift 多选）`}
          >
            {n.name}
          </button>
          {tag && (
            <button
              className={"layer-tag" + (layerTagFilter === tag.id ? " is-on" : "")}
              type="button"
              data-layer-tag={tag.id}
              title={`只看${tag.label}色标记图层`}
              aria-label={`只看${tag.label}色标记图层`}
              aria-pressed={layerTagFilter === tag.id}
              onClick={(e) => {
                e.stopPropagation();
                setLayerTagFilter((current) => current === tag.id ? null : tag.id);
              }}
            >
              <span className="layer-tag-dot" style={{ background: tag.color }} />
            </button>
          )}
          <span className="layer-kind faint">{kindGlyph(n)}</span>
        </li>
        {open && [...childIds].reverse().map((c) => renderLayerRow(c, depth + 1))}
      </Fragment>
    );
  };

  const translateSelection = (dx: number, dy: number) => {
    if (!ids.length) return;
    store.commit((d) => {
      for (const id of ids) {
        const n = d.nodes[id];
        if (n) translateNode(d, n, dx, dy);
      }
    });
  };

  const scaleSelection = (sx: number, sy: number) => {
    if (!box || !ids.length) return;
    store.commit((d) => scaleNodes(d, ids, box, sx, sy));
  };
  void scaleSelection;

  /** 按当前参考点缩放：缩放后把参考点拉回原处（默认中心点，与 Illustrator 变换面板一致）。 */
  const scaleFromRef = (sx: number, sy: number) => {
    if (!box || !ids.length) return;
    const origin = refPointOf(box, refPoint);
    store.commit((d) => scaleNodes(d, ids, box, sx, sy, origin));
  };

  const hasSkewablePath = (id: string): boolean => {
    const n = doc.nodes[id];
    if (!n) return false;
    if (n.kind === "path") return true;
    return n.kind === "group" && n.children.some(hasSkewablePath);
  };
  const canSkew = !ids.length || ids.some(hasSkewablePath);

  const applySkew = () => {
    const ax = clampSkewAngle(Number(skewX) || 0);
    const ay = clampSkewAngle(Number(skewY) || 0);
    if (!ax && !ay) {
      onToast("请输入斜切角度");
      return;
    }
    store.commit((d) => skewNodes(d, ids, ax, ay));
    setSkewX("");
    setSkewY("");
    const parts = [ax ? `X ${ax}°` : "", ay ? `Y ${ay}°` : ""].filter(Boolean);
    onToast(`已斜切 ${parts.join(" / ")}`);
  };

  const transformSection = box ? (
    <section className="dock-sec">
      <div className="dock-sec-head">
        <span>{zh.dock.position}</span>
        <span className="faint num">{Math.round(box.w)} × {Math.round(box.h)}</span>
      </div>
      <div className="transform-ref">
        <div className="ref-grid" role="group" aria-label="变换参考点">
          {(Object.keys(REF_FRACTIONS) as RefPoint[]).map((p) => (
            <button
              key={p}
              type="button"
              className={"ref-dot" + (refPoint === p ? " is-on" : "")}
              aria-label={`参考点 ${p}`}
              aria-pressed={refPoint === p}
              title={`参考点 ${p}（缩放时固定这个角/边/中心）`}
              onClick={() => setRefPoint(p)}
            />
          ))}
        </div>
        <button
          type="button"
          className={"icon-chip" + (lockRatio ? " is-on" : "")}
          aria-pressed={lockRatio}
          title={lockRatio ? "已锁定宽高比例：改 W 或 H 会等比缩放" : "锁定宽高比例"}
          onClick={() => setLockRatio((v) => !v)}
        >
          <Icon name={lockRatio ? "link" : "unlink"} size={14} />
        </button>
      </div>
      <div className="dock-grid">
        <NumField label="X" value={Math.round(box.x)} onCommit={(v) => translateSelection(v - box.x, 0)} />
        <NumField label="Y" value={Math.round(box.y)} onCommit={(v) => translateSelection(0, v - box.y)} />
      </div>
      <div className="dock-sec-head"><span>{zh.dock.size}</span></div>
      <div className="dock-grid">
        <NumField
          label="W"
          value={Math.round(box.w)}
          min={1}
          onCommit={(v) => {
            if (box.w > 0) scaleFromRef(v / box.w, lockRatio ? v / box.w : 1);
          }}
        />
        <NumField
          label="H"
          value={Math.round(box.h)}
          min={1}
          onCommit={(v) => {
            if (box.h > 0) scaleFromRef(lockRatio ? v / box.h : 1, v / box.h);
          }}
        />
      </div>
      <div className="dock-sec-head"><span>斜切</span><span className="faint">Ctrl 拖边柄</span></div>
      <div className="panel-grid cols-2 transform-actions">
        <input
          className="field-input"
          type="number"
          min={-MAX_SKEW_ANGLE}
          max={MAX_SKEW_ANGLE}
          step={1}
          placeholder="斜切 X°"
          aria-label="斜切 X 角度"
          value={skewX}
          onChange={(e) => setSkewX(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") applySkew(); }}
        />
        <input
          className="field-input"
          type="number"
          min={-MAX_SKEW_ANGLE}
          max={MAX_SKEW_ANGLE}
          step={1}
          placeholder="斜切 Y°"
          aria-label="斜切 Y 角度"
          value={skewY}
          onChange={(e) => setSkewY(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") applySkew(); }}
        />
        <button className="panel-btn skew-apply" type="button" disabled={!canSkew} onClick={applySkew}>应用斜切</button>
      </div>
      <div className="panel-grid cols-2 transform-actions">
        <button className="panel-btn" type="button" onClick={() => store.commit((d) => rotateNodes(d, ids, -90))}>旋转 -90°</button>
        <button className="panel-btn" type="button" onClick={() => store.commit((d) => rotateNodes(d, ids, 90))}>旋转 +90°</button>
        <button className="panel-btn" type="button" onClick={() => store.commit((d) => flipNodes(d, ids, "h"))}>水平翻转</button>
        <button className="panel-btn" type="button" onClick={() => store.commit((d) => flipNodes(d, ids, "v"))}>垂直翻转</button>
      </div>
    </section>
  ) : null;

  return (
    <div className={"ed-dock" + (collapsed ? " is-collapsed" : "")}>
      <div className="dock-tabs">
        <button className={"dock-tab" + (tab === "props" ? " is-on" : "")} onClick={() => onTab("props")} title={zh.dock.properties} aria-label={zh.dock.properties}>
          <Icon name="sliders" size={15} />
        </button>
        <button className={"dock-tab" + (tab === "layers" ? " is-on" : "")} onClick={() => onTab("layers")} title={zh.dock.layers} aria-label={zh.dock.layers}>
          <Icon name="layers" size={15} />
        </button>
        <button className={"dock-tab" + (tab === "styles" ? " is-on" : "")} onClick={() => onTab("styles")} title={zh.dock.styles} aria-label={zh.dock.styles}>
          <Icon name="grid" size={15} />
        </button>
        <button className={"dock-tab" + (tab === "symbols" ? " is-on" : "")} onClick={() => onTab("symbols")} title={zh.dock.symbols} aria-label={zh.dock.symbols}>
          <Icon name="star" size={15} />
        </button>
        <button className={"dock-tab" + (tab === "patterns" ? " is-on" : "")} onClick={() => onTab("patterns")} title={zh.dock.patterns} aria-label={zh.dock.patterns}>
          <Icon name="grid" size={15} />
        </button>
        <button className={"dock-tab" + (tab === "brushes" ? " is-on" : "")} onClick={() => onTab("brushes")} title={zh.dock.brushes} aria-label={zh.dock.brushes}>
          <Icon name="pencil" size={15} />
        </button>
        <button className={"dock-tab" + (tab === "appearance" ? " is-on" : "")} onClick={() => onTab("appearance")} title={zh.dock.appearancePanel} aria-label={zh.dock.appearancePanel}>
          <Icon name="layers" size={15} />
        </button>
        <button type="button" className="dock-collapse" title="收起右侧面板" onClick={onCollapse}>
          <Icon name="chevron" size={14} />
        </button>
      </div>

      {tab === "styles" && (
        <div className="dock-body" key="styles">
          <GraphicStylesPanel doc={doc} store={store} ids={ids} onSay={onToast} />
        </div>
      )}

      {tab === "symbols" && (
        <div className="dock-body" key="symbols">
          <SymbolsPanel doc={doc} store={store} ids={ids} onSay={onToast} onSelect={onSelect} />
        </div>
      )}

      {tab === "patterns" && (
        <div className="dock-body" key="patterns">
          <PatternsPanel doc={doc} store={store} ids={ids} onSay={onToast} />
        </div>
      )}

      {tab === "brushes" && (
        <div className="dock-body" key="brushes">
          <BrushesPanel doc={doc} store={store} ids={ids} onSay={onToast} />
        </div>
      )}

      {tab === "appearance" && (
        <div className="dock-body" key="appearance">
          <AppearancePanel doc={doc} store={store} ids={ids} onSay={onToast} onSelect={onSelect} />
        </div>
      )}

      {tab === "props" ? (
        <div className="dock-body" key="props">
          {ids.length === 0 && (
            <BoardProps doc={doc} store={store} index={boardIndex} setIndex={onBoardIndex} onToast={onToast} onSelect={onSelect} onSwatches={onSwatches} settings={settings} onSettingsChange={onSettingsChange} onEditArtboards={onEditArtboards} onDocSettings={onDocSettings} onPreferences={onPreferences} />
          )}

          {ids.length > 0 && !single && (
            <>
              {transformSection}
              {layerTagSection}
              <section className="dock-sec">
                <div className="dock-sec-head">
                  <span>快速操作</span>
                  <span className="faint">{ids.length} 个对象</span>
                </div>
                <div className="panel-grid cols-2 doc-quick">
                  <button className="panel-btn" onClick={onGroup}>编组</button>
                  <button className="panel-btn" onClick={onMask}>建立剪切蒙版</button>
                  <button
                    className="panel-btn"
                    onClick={() => {
                      let res = { changed: 0, maxShift: 0 };
                      store.commit((d) => { res = alignToPixelGrid(d, ids); });
                      onToast(res.changed ? `已对齐 ${res.changed} 个对象到像素网格` : "没有可对齐的对象");
                    }}
                  >
                    对齐像素网格
                  </button>
                  <button className="panel-btn" onClick={() => onArrange("front")}>置于顶层</button>
                </div>
              </section>
              <div className="dock-multi-note faint">Ctrl 逐选、Shift 连选；X/Y 平移整组，W/H 以选区左上角缩放。</div>
            </>
          )}

          {single && (
            <>
              <section className="dock-sec">
                <div className="dock-sec-head">
                  <span>对象</span>
                  <span className="faint">{kindLabel(single)}</span>
                </div>
                <div className="field">
                  <label className="field-label">{zh.dock.layerName}</label>
                  <input
                    className="field-input"
                    value={single.name}
                    onFocus={beginLive}
                    onChange={(e) => setNodeLive((n) => { n.name = e.target.value; })}
                    onBlur={endLive}
                  />
                </div>
              </section>

              {layerTagSection}

              {transformSection}

              <section className="dock-sec">
                <div className="dock-sec-head">
                  <span>快速操作</span>
                  <span className="faint">{kindLabel(single)}</span>
                </div>
                <div className="panel-grid cols-2 doc-quick">
                  <button className="panel-btn" disabled={single.kind !== "path"} onClick={() => applyPathFx("offset")}>
                    偏移路径
                  </button>
                  <button
                    className="panel-btn"
                    disabled={single.kind !== "path" || single.stroke.kind === "none" || single.stroke.width <= 0}
                    onClick={() => applyPathFx("outline")}
                  >
                    扩展外观
                  </button>
                  <button
                    className="panel-btn"
                    onClick={() => {
                      let res = { changed: 0, maxShift: 0 };
                      store.commit((d) => { res = alignToPixelGrid(d, [single.id]); });
                      onToast(res.changed ? `已对齐像素网格（最大位移 ${res.maxShift}px）` : "没有可对齐的对象");
                    }}
                  >
                    对齐像素网格
                  </button>
                  <button className="panel-btn" disabled={single.kind !== "text"} onClick={onOutlineText}>
                    创建轮廓
                  </button>
                </div>
                <div className="doc-icons quick-arrange">
                  <button className="doc-icon" title="置于顶层（Ctrl+Shift+]）" onClick={() => onArrange("front")}>
                    <Icon name="arrange" size={14} />
                  </button>
                  <button className="doc-icon" title="上移一层（Ctrl+]）" onClick={() => onArrange("forward")}>
                    <Icon name="chevron" size={14} />
                  </button>
                  <button className="doc-icon" title="下移一层（Ctrl+[）" onClick={() => onArrange("backward")}>
                    <Icon name="chevron" size={14} />
                  </button>
                  <button className="doc-icon" title="置于底层（Ctrl+Shift+[）" onClick={() => onArrange("back")}>
                    <Icon name="arrange" size={14} />
                  </button>
                  <button className="doc-icon" title="编组（Ctrl+G）" onClick={onGroup} disabled={ids.length < 2}>
                    <Icon name="group" size={14} />
                  </button>
                  <button className="doc-icon" title="建立剪切蒙版（Ctrl+7）" onClick={onMask} disabled={ids.length < 2}>
                    <Icon name="clip-mask" size={14} />
                  </button>
                </div>
              </section>

              {single.kind === "text" && (
                <section className="dock-sec">
                  <div className="dock-sec-head">
                    <span>{zh.menu.text}</span>
                    <span className="faint">字符</span>
                  </div>
                  <textarea
                    className="dock-textarea"
                    value={single.text}
                    rows={3}
                    onFocus={() => { textBeforeRef.current = store.snapshot(); }}
                    onChange={(e) => store.live((d) => {
                      const n = d.nodes[single.id];
                      if (n && n.kind === "text") n.text = e.target.value;
                    })}
                    onBlur={() => {
                      if (textBeforeRef.current) {
                        store.finish(textBeforeRef.current);
                        textBeforeRef.current = null;
                      }
                    }}
                  />
                  <div className="char-row">
                    <span className="faint">类型</span>
                    <button
                      className={"char-btn" + ((single.textMode ?? "point") === "point" ? " is-on" : "")}
                      onClick={() => setNode((n) => { if (n.kind === "text") convertTextMode(n, "point"); })}
                      title="单点文字"
                    >单点</button>
                    <button
                      className={"char-btn" + (single.textMode === "area" ? " is-on" : "")}
                      onClick={() => setNode((n) => { if (n.kind === "text") convertTextMode(n, "area"); })}
                      title="区域文字：在框内自动换行"
                    >区域</button>
                    {single.textMode === "path" && (
                      <button className="char-btn is-on" title="路径文字" disabled>路径</button>
                    )}
                    {single.textMode === "area" && <span className="faint">自动换行</span>}
                    <span className="char-divider" />
                    <button
                      className="char-btn"
                      onClick={() => void onOutlineText()}
                      title="用本机字体轮廓替换文字，转为可编辑路径（Ctrl+Shift+O）"
                    >转路径</button>
                  </div>
                  {single.textMode !== "path" && (
                    <div className="char-row">
                      <span className="faint">方向</span>
                      <button
                        className={"char-btn" + (single.textDirection !== "vertical" ? " is-on" : "")}
                        onClick={() => setNode((n) => { if (n.kind === "text") delete n.textDirection; })}
                        title="横排文字"
                      >横排</button>
                      <button
                        className={"char-btn" + (single.textDirection === "vertical" ? " is-on" : "")}
                        onClick={() => setNode((n) => { if (n.kind === "text") n.textDirection = "vertical"; })}
                        title="直排文字：逐字向下，换列向左"
                      >直排</button>
                      <span className="faint">{single.textDirection === "vertical" ? "逐字向下 · 列向左" : "逐行向右 · 列向下"}</span>
                    </div>
                  )}
                  <div className="char-row">
                    <span className="faint">字体</span>
                    <select
                      className="field-input char-font"
                      value={single.font}
                      onChange={(e) => setNode((n) => { if (n.kind === "text") n.font = e.target.value; })}
                    >
                      {!FONTS.some(([, v]) => v === single.font) && (
                        <option value={single.font}>{single.font}</option>
                      )}
                      {FONTS.map(([label, value]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="char-grid">
                    <NumField
                      label="字号"
                      value={single.size}
                      min={1}
                      onCommit={(v) => setNode((n) => { if (n.kind === "text") n.size = v; })}
                    />
                    <NumField
                      label="行距"
                      value={Math.round(single.size * (single.lineHeight ?? 1.25))}
                      min={1}
                      unit="px"
                      onCommit={(v) => setNode((n) => { if (n.kind === "text") n.lineHeight = v / n.size; })}
                    />
                    <NumField
                      label="字距"
                      value={Math.round(single.tracking ?? 0)}
                      unit="px"
                      onCommit={(v) => setNode((n) => { if (n.kind === "text") n.tracking = v; })}
                    />
                    <NumField
                      label="水平"
                      value={Math.round(single.hScale ?? 100)}
                      min={1}
                      unit="%"
                      onCommit={(v) => setNode((n) => { if (n.kind === "text") n.hScale = v; })}
                    />
                    <NumField
                      label="垂直"
                      value={Math.round(single.vScale ?? 100)}
                      min={1}
                      unit="%"
                      onCommit={(v) => setNode((n) => { if (n.kind === "text") n.vScale = v; })}
                    />
                    <NumField
                      label="基线"
                      value={Math.round(single.baseline ?? 0)}
                      unit="px"
                      onCommit={(v) => setNode((n) => { if (n.kind === "text") n.baseline = v; })}
                    />
                  </div>
                  <div className="char-row">
                    <span className="faint">段落</span>
                    <div className="char-align-row">
                      {PARAGRAPH_ALIGNS.map((a) => (
                        <button
                          key={a.id}
                          className={"char-btn align-btn" + ((single.align ?? "left") === a.id ? " is-on" : "")}
                          title={a.title}
                          onClick={() => setNode((n) => { if (n.kind === "text") n.align = a.id; })}
                        >
                          <AlignIcon last={a.last} stretch={a.stretch} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="char-row">
                    <span className="faint">字偶距</span>
                    <input
                      className="field-input char-kern-pair"
                      id="kern-pair"
                      value={kernPairText}
                      maxLength={2}
                      title="输入相邻两个字符，例如 AV；再设定这一对的间距"
                      onChange={(e) => setKernPairText(e.target.value)}
                    />
                    <NumField
                      label=""
                      value={Math.round((single.kerning?.[Array.from(kernPairText).join("")] ?? 0) * 100) / 100}
                      unit="px"
                      onCommit={(v) => setNode((n) => {
                        const key = Array.from(kernPairText);
                        if (n.kind !== "text" || key.length !== 2) return;
                        const k = key[0] + key[1];
                        const next = { ...(n.kerning ?? {}) };
                        if (Math.abs(v) < 0.005) delete next[k];
                        else next[k] = Math.round(v * 100) / 100;
                        if (Object.keys(next).length) n.kerning = next;
                        else delete n.kerning;
                      })}
                    />
                    <button
                      className="char-btn kern-clear"
                      title="清除这一对的字偶距"
                      disabled={!single.kerning?.[Array.from(kernPairText).join("")]}
                      onClick={() => setNode((n) => {
                        if (n.kind !== "text" || !n.kerning) return;
                        const k = Array.from(kernPairText).join("");
                        const next = { ...n.kerning };
                        delete next[k];
                        if (Object.keys(next).length) n.kerning = next;
                        else delete n.kerning;
                      })}
                    >清除</button>
                  </div>
                  <div className="char-grid">
                    {single.textMode === "area" && (
                      <>
                        <NumField
                          label="框宽"
                          value={Math.round(single.boxW ?? 120)}
                          min={8}
                          unit="px"
                          onCommit={(v) => setNode((n) => { if (n.kind === "text") n.boxW = Math.max(8, v); })}
                        />
                        <NumField
                          label="框高"
                          value={Math.round(single.boxH ?? 60)}
                          min={8}
                          unit="px"
                          onCommit={(v) => setNode((n) => { if (n.kind === "text") n.boxH = Math.max(8, v); })}
                        />
                        <NumField
                          label="首行"
                          value={Math.round(single.firstIndent ?? 0)}
                          min={0}
                          unit="px"
                          onCommit={(v) => setNode((n) => { if (n.kind === "text") n.firstIndent = Math.max(0, v); })}
                        />
                        {single.textDirection !== "vertical" && (
                          <>
                            <NumField
                              label="悬挂"
                              value={Math.round(single.hangingIndent ?? 0)}
                              min={0}
                              unit="px"
                              onCommit={(v) => setNode((n) => { if (n.kind === "text") n.hangingIndent = Math.max(0, v); })}
                            />
                            <NumField
                              label="左缩进"
                              value={Math.round(single.leftIndent ?? 0)}
                              min={0}
                              unit="px"
                              onCommit={(v) => setNode((n) => { if (n.kind === "text") n.leftIndent = Math.max(0, v); })}
                            />
                            <NumField
                              label="右缩进"
                              value={Math.round(single.rightIndent ?? 0)}
                              min={0}
                              unit="px"
                              onCommit={(v) => setNode((n) => { if (n.kind === "text") n.rightIndent = Math.max(0, v); })}
                            />
                          </>
                        )}
                        <NumField
                          label="内距"
                          value={Math.round(single.textInset ?? 4)}
                          min={0}
                          unit="px"
                          onCommit={(v) => setNode((n) => { if (n.kind === "text") n.textInset = Math.max(0, Math.min(200, v)); })}
                        />
                        <NumField
                          label="段距"
                          value={Math.round(single.paraSpace ?? 0)}
                          min={0}
                          unit="px"
                          onCommit={(v) => setNode((n) => { if (n.kind === "text") n.paraSpace = Math.max(0, v); })}
                        />
                        {single.textDirection !== "vertical" && (
                          <>
                            <NumField
                              label="段前"
                              value={Math.round(single.spaceBefore ?? 0)}
                              min={0}
                              unit="px"
                              onCommit={(v) => setNode((n) => { if (n.kind === "text") n.spaceBefore = Math.max(0, v); })}
                            />
                            <NumField
                              label="段后"
                              value={Math.round(single.spaceAfter ?? 0)}
                              min={0}
                              unit="px"
                              onCommit={(v) => setNode((n) => { if (n.kind === "text") n.spaceAfter = Math.max(0, v); })}
                            />
                          </>
                        )}
                        {single.textDirection !== "vertical" && (
                          <>
                            <NumField
                              label="分栏"
                              value={Math.round(single.columns ?? 1)}
                              min={1}
                              unit="栏"
                              onCommit={(v) => setNode((n) => {
                                if (n.kind !== "text") return;
                                const c = Math.max(1, Math.min(6, Math.round(v)));
                                if (c > 1) n.columns = c;
                                else { delete n.columns; delete n.columnGutter; }
                              })}
                            />
                            <NumField
                              label="栏距"
                              value={Math.round(single.columnGutter ?? 0)}
                              min={0}
                              unit="px"
                              onCommit={(v) => setNode((n) => { if (n.kind === "text") n.columnGutter = Math.max(0, v); })}
                            />
                          </>
                        )}
                      </>
                    )}
                    {single.textMode === "path" && (
                      <NumField
                        label="起点"
                        value={Math.round(single.pathStart ?? 0)}
                        min={0}
                        unit="px"
                        onCommit={(v) => setNode((n) => { if (n.kind === "text") n.pathStart = Math.max(0, v); })}
                      />
                    )}
                  </div>
                  {single.textMode === "area" && (
                    <div className="char-row">
                      <span className="faint">垂直</span>
                      {(["top", "middle", "bottom"] as const).map((v) => (
                        <button
                          key={v}
                          className={"char-btn" + ((single.areaVAlign ?? "top") === v ? " is-on" : "")}
                          onClick={() => setNode((n) => { if (n.kind === "text") n.areaVAlign = v; })}
                          title={v === "top" ? "顶对齐" : v === "middle" ? "垂直居中" : "底对齐"}
                        >
                          {v === "top" ? "顶" : v === "middle" ? "中" : "底"}
                        </button>
                      ))}
                      <span className="faint">框内对齐</span>
                    </div>
                  )}
                  {single.textMode === "area" && (
                    <div className="char-row">
                      <span className="faint">排版</span>
                      <button
                        className={"char-btn" + (single.kinsoku ? " is-on" : "")}
                        onClick={() => setNode((n) => { if (n.kind === "text") n.kinsoku = n.kinsoku ? undefined : true; })}
                        title="避头尾：行首不落收尾标点，行末不落起首标点"
                      >避</button>
                      {single.textDirection === "vertical" && (
                        <button
                          className={"char-btn" + (single.punctCompress ? " is-on" : "")}
                          onClick={() => setNode((n) => { if (n.kind === "text") n.punctCompress = n.punctCompress ? undefined : true; })}
                          title="直排标点挤压：收尾/起首标点字格缩到 0.55em"
                        >挤</button>
                      )}
                      <span className="faint">标点处理</span>
                    </div>
                  )}
                  {single.textMode === "path" && (
                    <div className="char-row">
                      <span className="faint">路径侧</span>
                      {(["left", "right"] as const).map((v) => (
                        <button
                          key={v}
                          className={"char-btn" + ((single.pathSide ?? "left") === v ? " is-on" : "")}
                          onClick={() => setNode((n) => { if (n.kind === "text") n.pathSide = v; })}
                          title={v === "left" ? "排在路径上方" : "排在路径下方"}
                        >
                          {v === "left" ? "上" : "下"}
                        </button>
                      ))}
                      <span className="faint">基线可继续调</span>
                    </div>
                  )}
                  <div className="char-row">
                    <span className="faint">样式</span>
                    <button
                      className={"char-btn char-bold" + (single.bold ? " is-on" : "")}
                      onClick={() => setNode((n) => { if (n.kind === "text") n.bold = !n.bold; })}
                      title="粗体"
                    >B</button>
                    <button
                      className={"char-btn char-italic" + (single.italic ? " is-on" : "")}
                      onClick={() => setNode((n) => { if (n.kind === "text") n.italic = !n.italic; })}
                      title="斜体"
                    >I</button>
                    {single.textMode !== "path" && (
                      <>
                        <button
                          className={"char-btn char-underline" + (single.underline ? " is-on" : "")}
                          onClick={() => toggleDecoration("underline")}
                          title="下划线"
                        >U</button>
                        <button
                          className={"char-btn char-strike" + (single.strike ? " is-on" : "")}
                          onClick={() => toggleDecoration("strike")}
                          title="删除线"
                        >S</button>
                      </>
                    )}
                    {single.textDirection !== "vertical" && (
                      <>
                        <span className="char-divider" />
                        <span className="faint">对齐</span>
                        {(["left", "center", "right"] as const).map((a) => (
                          <button
                            key={a}
                            className={"char-btn" + ((single.align ?? "left") === a ? " is-on" : "")}
                            onClick={() => setNode((n) => { if (n.kind === "text") n.align = a; })}
                            title={a === "left" ? "左对齐" : a === "center" ? "居中" : "右对齐"}
                          >
                            {a === "left" ? "左" : a === "center" ? "中" : "右"}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                </section>
              )}

              {single.kind === "symbol" && (
                <section className="dock-sec">
                  <div className="dock-sec-head">
                    <span>链接符号</span>
                    <em className="faint">{symbolById(doc, single.symbolId)?.name ?? "缺失定义"}</em>
                  </div>
                  <p className="dock-note">
                    实例跟随定义同步：修改符号后所有实例一起换图。共 {symbolUsage(doc, single.symbolId)} 个实例。
                  </p>
                  <button
                    className="gs-btn"
                    type="button"
                    disabled={!symbolById(doc, single.symbolId)}
                    onClick={() => {
                      let gid: string | null = null;
                      store.commit((d) => { gid = expandSymbolInstance(d, single.id); });
                      if (gid) {
                        onSelect([gid]);
                        onToast(zh.dock.symbolExpand);
                      }
                    }}
                  >
                    {zh.dock.symbolUnlink}
                  </button>
                </section>
              )}

              {(single.kind === "path" || single.kind === "text") && (
                <section className="dock-sec">
                  <div className="dock-sec-head"><span>{zh.dock.fill}</span></div>
                  <div className="paint-modes">
                    {(
                      [
                        ["solid", "实色"],
                        ["linear", "线性"],
                        ["radial", "径向"],
                        ["none", "无"],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        className={"paint-mode" + (single.fill.kind === k ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (!("fill" in n)) return;
                            const hadGrad = n.fill.kind === "linear" || n.fill.kind === "radial";
                            const stops = hadGrad ? paintStops(n.fill) : [{ offset: 0, color: n.fill.color }, { offset: 1, color: "#ffffff" }];
                            const first = stops[0]?.color ?? n.fill.color;
                            if (k === "none") n.fill = noPaint();
                            else if (k === "solid") n.fill = solid(first, n.fill.opacity);
                            else n.fill = {
                              kind: k,
                              color: first,
                              opacity: n.fill.opacity,
                              grad: { angle: hadGrad ? (n.fill.grad?.angle ?? 90) : 90, stops: stops.map((s) => ({ ...s })) },
                            };
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {single.fill.kind === "solid" && (
                    <div className="paint-row">
                      <label className="paint-swatch" style={{ background: single.fill.color }}>
                        <input
                          type="color"
                          value={single.fill.color}
                          onChange={(e) => { rememberColor(e.target.value); setNode((n) => { if ("fill" in n) n.fill = { kind: "solid", color: e.target.value, opacity: n.fill.opacity }; }); }}
                        />
                      </label>
                      <input
                        className="field-input num"
                        value={single.fill.opacity}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (v >= 0 && v <= 1) setNode((n) => { if ("fill" in n) n.fill.opacity = v; });
                        }}
                      />
                      <span className="faint">不透明度</span>
                    </div>
                  )}
                  {single.fill.kind === "solid" && (
                    <ColorSwatches
                      value={single.fill.color}
                      swatchId={single.fill.swatch}
                      swatches={swatchesOf(doc)}
                      onPick={(color, swatchId) => setNode((n) => {
                        if (!("fill" in n)) return;
                        const sw = swatchId ? swatchById(doc, swatchId) : undefined;
                        if (sw) linkFill(n.fill, sw);
                        else n.fill = { kind: "solid", color, opacity: n.fill.opacity };
                      })}
                      onManage={() => onSwatches()}
                    />
                  )}
                  {single.fill.kind === "pattern" && (
                    <div className="paint-pattern">
                      <button className="paint-pattern-name" type="button" onClick={() => onTab("patterns")}>
                        <Icon name="grid" size={13} />
                        <span>{patternById(doc, single.fill.patternId)?.name ?? zh.dock.patternMissing}</span>
                      </button>
                      <label className="paint-pattern-scale">
                        <input
                          className="field-input num"
                          type="number"
                          min={25}
                          max={400}
                          step={5}
                          value={Math.round((single.fill.patternScale ?? 1) * 100)}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (!Number.isFinite(v)) return;
                            setNode((n) => {
                              if ("fill" in n) n.fill.patternScale = Math.min(20, Math.max(0.05, v / 100));
                            });
                          }}
                        />
                        <em>%</em>
                      </label>
                      <button
                        className="paint-pattern-unlink"
                        type="button"
                        onClick={() => setNode((n) => {
                          if ("fill" in n) n.fill = solid(n.fill.color || "#0f76d6", n.fill.opacity);
                        })}
                      >
                        断开
                      </button>
                    </div>
                  )}
                  {(single.fill.kind === "linear" || single.fill.kind === "radial") && (
                    <div className="paint-grad">
                      <div className="grad-bar" style={{ background: paintPreview(single.fill) }} />
                      <div className="grad-stop-list">
                        {fillStops.map((stop, i) => (
                          <div className="grad-stop" key={i}>
                            <label className="paint-swatch" style={{ background: stopCssColor(stop) }} title={`色标 ${i + 1}`}>
                              <input
                                type="color"
                                value={stop.color}
                                onChange={(e) => { rememberColor(e.target.value); updateFillStops((stops) => stops.map((s, j) => (j === i ? { ...s, color: e.target.value } : s))); }}
                              />
                            </label>
                            <div className="grad-position">
                              <input
                                className="field-input num"
                                type="number"
                                min={0}
                                max={100}
                                step={1}
                                value={Math.round(stop.offset * 1000) / 10}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  updateFillStops((stops) => stops.map((s, j) => (j === i ? { ...s, offset: Math.min(1, Math.max(0, v / 100)) } : s)));
                                }}
                              />
                              <span className="faint">%</span>
                            </div>
                            <div className="grad-alpha">
                              <input
                                className="field-input num"
                                type="number"
                                min={0}
                                max={100}
                                step={1}
                                title="色标透明度"
                                value={Math.round(stopAlpha(stop) * 100)}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  updateFillStops((stops) => stops.map((s, j) => {
                                    if (j !== i) return s;
                                    const next = { ...s };
                                    if (v >= 100) delete next.alpha;
                                    else next.alpha = Math.min(1, Math.max(0, v / 100));
                                    return next;
                                  }));
                                }}
                              />
                              <span className="faint">透明</span>
                            </div>
                            <button
                              className="grad-stop-del"
                              disabled={fillStops.length <= 2}
                              title="删除这个色标"
                              onClick={() => updateFillStops((stops) => stops.filter((_, j) => j !== i))}
                            >
                              ×
                            </button>
                            {i > 0 && (
                              <div className="grad-mid">
                                <span className="faint">中点</span>
                                <input
                                  className="field-input num"
                                  type="number"
                                  min={1}
                                  max={99}
                                  step={1}
                                  title="到上一个色标的插值中点，50% 为线性"
                                  value={Math.round((stop.midpoint ?? 0.5) * 100)}
                                  onChange={(e) => {
                                    const v = Number(e.target.value);
                                    if (!Number.isFinite(v)) return;
                                    updateFillStops((stops) => stops.map((s, j) => {
                                      if (j !== i) return s;
                                      const next = { ...s };
                                      if (v === 50) delete next.midpoint;
                                      else next.midpoint = Math.min(0.99, Math.max(0.01, v / 100));
                                      return next;
                                    }));
                                  }}
                                />
                                <span className="faint">%</span>
                              </div>
                            )}
                          </div>
                        ))}
                        <div className="grad-stop-actions">
                          <button
                            className="btn btn-ghost btn-mini"
                            onClick={() => updateFillStops((stops) => insertGradStop(single.fill, stops).stops)}
                          >
                            ＋ 添加色标
                          </button>
                          <span className="faint">{fillStops.length} 个色标</span>
                        </div>
                      </div>
                      {single.fill.kind === "linear" && (
                        <div className="grad-angle">
                          <span className="faint">角度</span>
                          <input
                            className="field-input num"
                            value={Math.round((single.fill.grad?.angle ?? 90) * 10) / 10}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (!Number.isFinite(v)) return;
                              setNode((n) => {
                                if (!("fill" in n)) return;
                                const g = n.fill.grad ?? { angle: 90, stops: paintStops(n.fill) };
                                n.fill = { ...n.fill, kind: n.fill.kind, grad: { angle: v, stops: g.stops } };
                              });
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {single.kind === "text" && (
                <section className="dock-sec">
                  <div className="dock-sec-head">
                    <span>文字描边</span>
                    <em className="faint">跟随字形轮廓</em>
                  </div>
                  <div className="paint-row">
                    <label className="paint-swatch" style={{ background: single.stroke && single.stroke.kind !== "none" ? single.stroke.color : "transparent", borderStyle: single.stroke && single.stroke.kind !== "none" ? "solid" : "dashed" }}>
                      <input
                        type="color"
                        value={single.stroke?.color ?? "#17171c"}
                        onChange={(e) => { rememberColor(e.target.value); setNode((n) => { if (n.kind === "text") n.stroke = { kind: "solid", color: e.target.value, opacity: 1, width: n.stroke?.width ?? 2, dash: n.stroke?.dash ?? [], cap: "butt", join: "miter", arrow: "none" }; }); }}
                      />
                    </label>
                    <NumField
                      label={zh.dock.width}
                      value={single.stroke?.kind === "none" ? 0 : single.stroke?.width ?? 0}
                      min={0}
                      onCommit={(v) => setNode((n) => {
                        if (n.kind !== "text") return;
                        if (v <= 0) { n.stroke = { kind: "none", color: n.stroke?.color ?? "#17171c", opacity: 1, width: 0, dash: [], cap: "butt", join: "miter", arrow: "none" }; return; }
                        n.stroke = { kind: "solid", color: n.stroke?.color ?? "#17171c", opacity: 1, width: v, dash: n.stroke?.dash ?? [], cap: "butt", join: "miter", arrow: "none" };
                      })}
                      inline
                    />
                    <button className="btn btn-ghost btn-mini" onClick={() => setNode((n) => { if (n.kind === "text") delete n.stroke; })}>
                      {zh.dock.none}
                    </button>
                  </div>
                  <ColorSwatches
                    value={single.stroke?.color ?? "#17171c"}
                    swatchId={single.stroke?.swatch}
                    swatches={swatchesOf(doc)}
                    onPick={(color, swatchId) => setNode((n) => {
                      if (n.kind !== "text") return;
                      const base = n.stroke ?? { kind: "solid" as const, color, opacity: 1, width: 2, dash: [], cap: "butt" as const, join: "miter" as const, arrow: "none" as const };
                      const sw = swatchId ? swatchById(doc, swatchId) : undefined;
                      if (sw) { n.stroke = { ...base, kind: "solid", color, swatch: sw.id }; }
                      else n.stroke = { ...base, kind: "solid", color, swatch: undefined };
                    })}
                    onManage={() => onSwatches()}
                  />
                  <p className="dock-note">文字描边只沿字形轮廓，不影响区域框与装饰线；叠加多层仍在“外观”页。</p>
                </section>
              )}

              {single.kind === "path" && (
                <section className="dock-sec">
                  <div className="dock-sec-head"><span>{zh.dock.stroke}</span></div>
                  <div className="paint-modes">
                    {(
                      [
                        ["solid", "实色"],
                        ["linear", "线性"],
                        ["radial", "径向"],
                        ["none", "无"],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        className={"paint-mode" + (single.stroke.kind === k ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind !== "path") return;
                            const hadGrad = n.stroke.kind === "linear" || n.stroke.kind === "radial";
                            const stops = hadGrad ? strokeGradStops(n.stroke) : [{ offset: 0, color: n.stroke.color }, { offset: 1, color: "#ffffff" }];
                            const first = stops[0]?.color ?? n.stroke.color;
                            if (k === "none") n.stroke = noStroke(n.stroke.color);
                            else if (k === "solid") n.stroke = { ...n.stroke, kind: "solid", color: first, grad: undefined };
                            else n.stroke = {
                              ...n.stroke,
                              kind: k,
                              color: first,
                              grad: { angle: hadGrad ? (n.stroke.grad?.angle ?? 90) : 90, stops: stops.map((s) => ({ ...s })) },
                            };
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="dash-row align-row">
                    <span className="faint">对齐</span>
                    {(
                      [
                        ["center", "居中"],
                        ["inside", "内侧"],
                        ["outside", "外侧"],
                      ] as const
                    ).map(([align, label]) => (
                      <button
                        key={align}
                        className={"dash-chip" + ((single.stroke.align ?? "center") === align ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind !== "path") return;
                            if (align === "center") delete n.stroke.align;
                            else n.stroke = { ...n.stroke, align };
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="paint-row">
                    <label className="paint-swatch" style={{ background: single.stroke.kind === "none" ? "transparent" : paintPreview(strokePaint(single.stroke)), borderStyle: single.stroke.kind === "none" ? "dashed" : "solid" }}>
                      <input
                        type="color"
                        value={single.stroke.kind === "linear" || single.stroke.kind === "radial" ? (pathStrokeStops[0]?.color ?? single.stroke.color) : single.stroke.color}
                        onChange={(e) => {
                          rememberColor(e.target.value);
                          setNode((n) => {
                            if (n.kind !== "path") return;
                            if (n.stroke.kind === "linear" || n.stroke.kind === "radial") {
                              const stops = strokeGradStops(n.stroke).map((s, i) => (i === 0 ? { ...s, color: e.target.value } : s));
                              n.stroke = { ...n.stroke, color: e.target.value, grad: { angle: n.stroke.grad?.angle ?? 90, stops } };
                            } else n.stroke = { ...n.stroke, kind: "solid", color: e.target.value };
                          });
                        }}
                      />
                    </label>
                    <NumField
                      label={zh.dock.width}
                      value={single.stroke.width}
                      min={0}
                      onCommit={(v) => setNode((n) => {
                        if (n.kind !== "path") return;
                        n.stroke = { ...n.stroke, width: v, kind: v > 0 ? (n.stroke.kind === "none" ? "solid" : n.stroke.kind) : "none" };
                      })}
                      inline
                    />
                    <button className="btn btn-ghost btn-mini" onClick={() => setNode((n) => { if (n.kind === "path") n.stroke = noStroke(n.stroke.color); })}>
                      {zh.dock.none}
                    </button>
                  </div>
                  <div className="num-inline stroke-profile">
                    <span className="faint">配置文件</span>
                    <select
                      className="doc-select"
                      value={detectProfile(single.stroke)}
                      title="宽度配置文件：按 Illustrator 的均匀与 1–4 号配置改写宽度点"
                      onChange={(e) => setNode((n) => {
                        if (n.kind !== "path") return;
                        const next = { ...n.stroke };
                        applyWidthProfile(next, e.target.value);
                        n.stroke = next;
                      })}
                    >
                      {WIDTH_PROFILES.map((p) => (
                        <option key={p.id} value={p.id} title={p.hint}>{p.label}</option>
                      ))}
                      {detectProfile(single.stroke) === "custom" && <option value="custom">自定义</option>}
                    </select>
                    <button
                      className="doc-icon"
                      title="左右翻转宽度配置文件"
                      aria-label="左右翻转宽度配置文件"
                      onClick={() => setNode((n) => {
                        if (n.kind !== "path") return;
                        const next = { ...n.stroke, widthPoints: n.stroke.widthPoints?.map((p) => ({ ...p })) };
                        if (flipProfileSides(next)) n.stroke = next;
                      })}
                    >
                      <Icon name="profile-flip-x" size={15} />
                    </button>
                    <button
                      className="doc-icon"
                      title="前后翻转宽度配置文件"
                      aria-label="前后翻转宽度配置文件"
                      onClick={() => setNode((n) => {
                        if (n.kind !== "path") return;
                        const next = { ...n.stroke, widthPoints: n.stroke.widthPoints?.map((p) => ({ ...p })) };
                        if (flipProfileEnds(next)) n.stroke = next;
                      })}
                    >
                      <Icon name="profile-flip-y" size={15} />
                    </button>
                  </div>
                  {(single.stroke.kind === "linear" || single.stroke.kind === "radial") && (
                    <div className="paint-grad">
                      <div className="grad-bar" style={{ background: paintPreview(strokePaint(single.stroke)) }} />
                      <div className="grad-stop-list">
                        {pathStrokeStops.map((stop, i) => (
                          <div className="grad-stop" key={i}>
                            <label className="paint-swatch" style={{ background: stopCssColor(stop) }} title={`色标 ${i + 1}`}>
                              <input
                                type="color"
                                value={stop.color}
                                onChange={(e) => { rememberColor(e.target.value); updateStrokeStops((stops) => stops.map((s, j) => (j === i ? { ...s, color: e.target.value } : s))); }}
                              />
                            </label>
                            <div className="grad-position">
                              <input
                                className="field-input num"
                                type="number"
                                min={0}
                                max={100}
                                step={1}
                                value={Math.round(stop.offset * 100)}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  updateStrokeStops((stops) => stops.map((s, j) => (j === i ? { ...s, offset: Math.min(1, Math.max(0, v / 100)) } : s)));
                                }}
                              />
                              <span className="faint">%</span>
                            </div>
                            <div className="grad-alpha">
                              <input
                                className="field-input num"
                                type="number"
                                min={0}
                                max={100}
                                step={1}
                                title="色标透明度"
                                value={Math.round(stopAlpha(stop) * 100)}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  updateStrokeStops((stops) => stops.map((s, j) => {
                                    if (j !== i) return s;
                                    const next = { ...s };
                                    if (v >= 100) delete next.alpha;
                                    else next.alpha = Math.min(1, Math.max(0, v / 100));
                                    return next;
                                  }));
                                }}
                              />
                              <span className="faint">透明</span>
                            </div>
                            <button
                              className="grad-stop-del"
                              disabled={pathStrokeStops.length <= 2}
                              title="删除这个色标"
                              onClick={() => updateStrokeStops((stops) => stops.filter((_, j) => j !== i))}
                            >
                              ×
                            </button>
                            {i > 0 && (
                              <div className="grad-mid">
                                <span className="faint">中点</span>
                                <input
                                  className="field-input num"
                                  type="number"
                                  min={1}
                                  max={99}
                                  step={1}
                                  value={Math.round((stop.midpoint ?? 0.5) * 100)}
                                  onChange={(e) => {
                                    const v = Number(e.target.value);
                                    if (!Number.isFinite(v)) return;
                                    updateStrokeStops((stops) => stops.map((s, j) => {
                                      if (j !== i) return s;
                                      const next = { ...s };
                                      if (v === 50) delete next.midpoint;
                                      else next.midpoint = Math.min(0.99, Math.max(0.01, v / 100));
                                      return next;
                                    }));
                                  }}
                                />
                                <span className="faint">%</span>
                              </div>
                            )}
                          </div>
                        ))}
                        <div className="grad-stop-actions">
                          <button
                            className="btn btn-ghost btn-mini"
                            onClick={() => updateStrokeStops((stops) => insertGradStop(strokePaint(single.stroke), stops).stops)}
                          >
                            ＋ 添加色标
                          </button>
                          <span className="faint">{pathStrokeStops.length} 个色标</span>
                        </div>
                      </div>
                      {single.stroke.kind === "linear" && (
                        <div className="grad-angle">
                          <span className="faint">角度</span>
                          <input
                            className="field-input num"
                            value={Math.round((single.stroke.grad?.angle ?? 90) * 10) / 10}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (!Number.isFinite(v)) return;
                              setNode((n) => {
                                if (n.kind !== "path") return;
                                const g = n.stroke.grad ?? { angle: 90, stops: strokeGradStops(n.stroke) };
                                n.stroke = { ...n.stroke, grad: { angle: v, stops: g.stops } };
                              });
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                  {single.stroke.brushId && (
                    <div className="paint-pattern">
                      <button className="paint-pattern-name" type="button" onClick={() => onTab("brushes")}>
                        <Icon name="pencil" size={13} />
                        <span>{brushById(doc, single.stroke.brushId)?.name ?? zh.dock.brushMissing}</span>
                      </button>
                      <button
                        className="paint-pattern-unlink"
                        type="button"
                        onClick={() => setNode((n) => {
                          if (n.kind === "path") delete n.stroke.brushId;
                        })}
                      >
                        断开
                      </button>
                    </div>
                  )}
                  <ColorSwatches
                    value={single.stroke.color}
                    swatchId={single.stroke.swatch}
                    swatches={swatchesOf(doc)}
                    onPick={(color, swatchId) => setNode((n) => {
                      if (n.kind !== "path") return;
                      const sw = swatchId ? swatchById(doc, swatchId) : undefined;
                      if (sw) linkStroke(n.stroke, sw);
                      else {
                        n.stroke = { ...n.stroke, kind: "solid", color };
                        delete n.stroke.swatch;
                        delete n.stroke.grad;
                      }
                    })}
                    onManage={() => onSwatches()}
                  />
                  <div className="dash-row">
                    {(
                      [
                        [[], "实线"],
                        [[6, 4], "虚线"],
                        [[2, 3], "点线"],
                        [[10, 4, 2, 4], "点划"],
                      ] as const
                    ).map(([dash, label]) => (
                      <button
                        key={label}
                        className={"dash-chip" + (single.stroke.dash.join(",") === dash.join(",") ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind === "path") n.stroke = { ...n.stroke, dash: [...dash] };
                          })
                        }
                      >
                        <span className="dash-line" style={{ backgroundImage: `repeating-linear-gradient(90deg, currentColor 0 ${dash[0] ?? 8}px, transparent ${dash[0] ?? 8}px ${(dash[0] ?? 8) + (dash[1] ?? 4)}px)` }} />
                        {label}
                      </button>
                    ))}
                  </div>
                  {single.stroke.dash.length > 0 && (
                    <div className="dash-row dash-custom">
                      <label className="dash-num">
                        <span>划</span>
                        <input
                          type="number"
                          min={0.5}
                          max={200}
                          step={0.5}
                          value={single.stroke.dash[0] ?? 6}
                          onChange={(e) => {
                            const v = Math.max(0.5, Math.min(200, Number(e.target.value) || 0.5));
                            setNode((n) => {
                              if (n.kind === "path") n.stroke = { ...n.stroke, dash: [v, n.stroke.dash[1] ?? 4] };
                            });
                          }}
                        />
                      </label>
                      <label className="dash-num">
                        <span>隙</span>
                        <input
                          type="number"
                          min={0.5}
                          max={200}
                          step={0.5}
                          value={single.stroke.dash[1] ?? 4}
                          onChange={(e) => {
                            const v = Math.max(0.5, Math.min(200, Number(e.target.value) || 0.5));
                            setNode((n) => {
                              if (n.kind === "path") n.stroke = { ...n.stroke, dash: [n.stroke.dash[0] ?? 6, v] };
                            });
                          }}
                        />
                      </label>
                      <label className="dash-num">
                        <span>移</span>
                        <input
                          type="number"
                          min={0}
                          max={200}
                          step={1}
                          value={single.stroke.dashPhase ?? 0}
                          onChange={(e) => {
                            const v = Math.max(0, Math.min(200, Number(e.target.value) || 0));
                            setNode((n) => {
                              if (n.kind !== "path") return;
                              n.stroke = { ...n.stroke };
                              if (v <= 0) delete n.stroke.dashPhase;
                              else n.stroke.dashPhase = v;
                            });
                          }}
                        />
                      </label>
                    </div>
                  )}
                  <div className="dash-row arrow-row">
                    <span className="faint">端点</span>
                    {(
                      [
                        ["butt", "平头"],
                        ["round", "圆头"],
                        ["square", "方头"],
                      ] as const
                    ).map(([cap, label]) => (
                      <button
                        key={cap}
                        className={"dash-chip" + ((single.stroke.cap ?? "butt") === cap ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind === "path") n.stroke = { ...n.stroke, cap };
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="dash-row arrow-row">
                    <span className="faint">连接</span>
                    {(
                      [
                        ["miter", "尖角"],
                        ["round", "圆角"],
                        ["bevel", "斜角"],
                      ] as const
                    ).map(([join, label]) => (
                      <button
                        key={join}
                        className={"dash-chip" + ((single.stroke.join ?? "miter") === join ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind === "path") n.stroke = { ...n.stroke, join };
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {(single.stroke.join ?? "miter") === "miter" && (
                    <div className="dash-row arrow-scale-row">
                      <span className="faint">限制</span>
                      <input
                        className="field-input num arrow-scale-input"
                        type="number"
                        min={1}
                        max={500}
                        step={1}
                        title="斜接限制：尖角超过宽度的多少倍就改画斜角"
                        value={single.stroke.miterLimit ?? 10}
                        onChange={(e) => {
                          const v = Math.round(Math.max(1, Math.min(500, Number(e.target.value) || 10)));
                          setNode((n) => {
                            if (n.kind !== "path") return;
                            n.stroke = { ...n.stroke };
                            if (v === 10) delete n.stroke.miterLimit;
                            else n.stroke.miterLimit = v;
                          });
                        }}
                      />
                      <span className="faint">×</span>
                    </div>
                  )}
                  {single.stroke.dash.length > 0 && (
                    <div className="dash-row dash-align-row">
                      <span className="faint">虚线段</span>
                      <button
                        className={"icon-chip" + (single.stroke.alignDashes ? " is-on" : "")}
                        type="button"
                        title="按拐角与路径端点对齐：等比微调划/隙长度，让整段刚好落整数个周期"
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind === "path") n.stroke = { ...n.stroke, alignDashes: true };
                          })
                        }
                      >
                        <Icon name="dash-align" size={14} />
                      </button>
                      <button
                        className={"icon-chip" + (!single.stroke.alignDashes ? " is-on" : "")}
                        type="button"
                        title="保持精确划与隙长度：不随路径长度调整（Illustrator 默认）"
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind !== "path") return;
                            n.stroke = { ...n.stroke };
                            delete n.stroke.alignDashes;
                          })
                        }
                      >
                        <Icon name="dash-exact" size={14} />
                      </button>
                    </div>
                  )}
                  <div className="dash-row arrow-scale-row">
                    <span className="faint">箭头</span>
                    <button
                      className="panel-btn arrow-swap"
                      type="button"
                      title="交换起点与终点箭头"
                      onClick={() =>
                        setNode((n) => {
                          if (n.kind !== "path") return;
                          const a = n.stroke.arrow ?? "none";
                          const b = n.stroke.arrowStart ?? "none";
                          n.stroke = { ...n.stroke, arrow: b, arrowStart: a };
                        })
                      }
                    >
                      <Icon name="swap" size={13} />
                      交换两端
                    </button>
                  </div>
                  <div className="dash-row arrow-row">
                    <span className="faint">起点</span>
                    {(
                      [
                        ["none", "无"],
                        ["triangle", "实心"],
                        ["open", "空心"],
                        ["diamond", "菱形"],
                      ] as const
                    ).map(([kind, label]) => (
                      <button
                        key={kind}
                        className={"dash-chip" + ((single.stroke.arrowStart ?? "none") === kind ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind === "path") n.stroke = { ...n.stroke, arrowStart: kind };
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="dash-row arrow-row">
                    <span className="faint">终点</span>
                    {(
                      [
                        ["none", "无"],
                        ["triangle", "实心"],
                        ["open", "空心"],
                        ["diamond", "菱形"],
                      ] as const
                    ).map(([kind, label]) => (
                      <button
                        key={kind}
                        className={"dash-chip" + ((single.stroke.arrow ?? "none") === kind ? " is-on" : "")}
                        onClick={() =>
                          setNode((n) => {
                            if (n.kind === "path") n.stroke = { ...n.stroke, arrow: kind };
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="dash-row arrow-scale-row">
                    <span className="faint">比例</span>
                    <input
                      className="field-input num arrow-scale-input"
                      type="number"
                      min={10}
                      max={1000}
                      step={5}
                      value={single.stroke.arrowScale ?? 100}
                      onChange={(e) => {
                        const v = Math.round(Math.max(10, Math.min(1000, Number(e.target.value) || 100)));
                        setNode((n) => {
                          if (n.kind !== "path") return;
                          n.stroke = { ...n.stroke };
                          if (v === 100) delete n.stroke.arrowScale;
                          else n.stroke.arrowScale = v;
                        });
                      }}
                    />
                    <span className="faint">%</span>
                  </div>
                  <div className="dash-row dash-align-row">
                    <span className="faint">箭头对齐</span>
                    <button
                      className={"icon-chip" + ((single.stroke.arrowAlign ?? "tip") === "tip" ? " is-on" : "")}
                      type="button"
                      title="尖端落在路径端点：箭头整体压在路径内侧"
                      onClick={() =>
                        setNode((n) => {
                          if (n.kind !== "path") return;
                          n.stroke = { ...n.stroke };
                          delete n.stroke.arrowAlign;
                        })
                      }
                    >
                      <Icon name="arrow-tip" size={14} />
                    </button>
                    <button
                      className={"icon-chip" + (single.stroke.arrowAlign === "extend" ? " is-on" : "")}
                      type="button"
                      title="尖端伸出路径端点：箭尾贴住端点，箭头整体向前移"
                      onClick={() =>
                        setNode((n) => {
                          if (n.kind === "path") n.stroke = { ...n.stroke, arrowAlign: "extend" };
                        })
                      }
                    >
                      <Icon name="arrow-extend" size={14} />
                    </button>
                  </div>
                </section>
              )}

              {single.kind === "path" && (
                <section className="dock-sec">
                  <div className="dock-sec-head"><span>路径效果</span><span className="faint">折线近似</span></div>
                  <div className="pathfx-row">
                    <span className="faint">偏移</span>
                    <input
                      className="field-input num"
                      value={offsetAmt}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) setOffsetAmt(v);
                      }}
                    />
                    <span className="faint">px</span>
                  </div>
                  <div className="panel-grid cols-2">
                    <button className="panel-btn" onClick={() => applyPathFx("offset")}>偏移路径</button>
                    <button className="panel-btn" onClick={() => applyPathFx("outline")}>描边转轮廓</button>
                    <button className="panel-btn" onClick={() => applyPathFx("smooth")}>平滑</button>
                    <button className="panel-btn" onClick={onInscribedCircle}>内切圆</button>
                  </div>
                </section>
              )}

              <section className="dock-sec">
                <div className="dock-sec-head"><span>{zh.dock.opacity}</span><span className="num faint">{Math.round(single.opacity * 100)}%</span></div>
                <input
                  className="dock-range"
                  type="text" inputMode="decimal" data-scrub
                  min={0}
                  max={100}
                  value={Math.round(single.opacity * 100)}
                  onFocus={beginLive}
                  onBlur={endLive}
                  onPointerDown={beginLive}
                  onPointerUp={endLive}
                  onKeyDown={beginLive}
                  onKeyUp={endLive}
                  onChange={(e) => setNodeLive((n) => { n.opacity = Number(e.target.value) / 100; })}
                />
                <div className="field">
                  <label className="field-label">混合模式</label>
                  <select
                    className="field-input"
                    value={single.blend ?? "normal"}
                    onChange={(e) => {
                      const v = e.target.value as BlendMode;
                      setNode((n) => { if (v === "normal") delete n.blend; else n.blend = v; });
                    }}
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m} value={m}>{BLEND_LABELS[m]}</option>
                    ))}
                  </select>
                </div>
              </section>

              <button className="btn btn-block" onClick={() => { store.commit((d) => removeNode(d, single.id)); onSelect([]); }}>
                删除对象
              </button>
            </>
          )}

          <section className="dock-sec">
            <div className="dock-sec-head"><span>对齐与分布</span><span className="faint num">{ids.length} 个</span></div>
            <div className="panel-grid cols-3">
              {(
                [
                  ["left", "左对齐"],
                  ["hcenter", "水平居中"],
                  ["right", "右对齐"],
                  ["top", "顶对齐"],
                  ["vcenter", "垂直居中"],
                  ["bottom", "底对齐"],
                ] as const
              ).map(([mode, label]) => (
                <button key={mode} className="panel-btn" disabled={!hasSel} onClick={() => onAlign(mode)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="panel-grid cols-2">
              <button className="panel-btn" disabled={ids.length < 3} onClick={() => onDistribute("h")}>水平分布</button>
              <button className="panel-btn" disabled={ids.length < 3} onClick={() => onDistribute("v")}>垂直分布</button>
            </div>
          </section>

          <section className="dock-sec">
            <div className="dock-sec-head"><span>排列</span></div>
            <div className="panel-grid cols-4">
              {(
                [
                  ["front", "置顶"],
                  ["forward", "上移"],
                  ["backward", "下移"],
                  ["back", "置底"],
                ] as const
              ).map(([mode, label]) => (
                <button key={mode} className="panel-btn" disabled={!hasSel} onClick={() => onArrange(mode)}>
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="dock-sec">
            <div className="dock-sec-head"><span>路径查找器</span><span className="faint">布尔 · 9 种</span></div>
            <div className="panel-grid cols-2">
              <button className="panel-btn" disabled={pathCount < 2} onClick={() => onBool("union")}>联集</button>
              <button className="panel-btn" disabled={pathCount < 2} onClick={() => onBool("intersect")}>交集</button>
              <button className="panel-btn" disabled={pathCount < 2} onClick={() => onBool("subtract")}>减去顶层</button>
              <button className="panel-btn" disabled={pathCount < 2} onClick={() => onBool("exclude")}>排除重叠</button>
            </div>
            <div className="panel-grid cols-3 pathfinder-extra">
              <button className="panel-btn" title="把叠加区域拆成互不重叠的面" disabled={pathCount < 2} onClick={() => onPathfinder("divide")}>分割</button>
              <button className="panel-btn" title="去掉重叠，只留下各自露出的部分" disabled={pathCount < 2} onClick={() => onPathfinder("trim")}>修边</button>
              <button className="panel-btn" title="相同填充的路径合并为一个" disabled={pathCount < 1} onClick={() => onPathfinder("merge")}>合并</button>
              <button className="panel-btn" title="用最上层路径裁剪下层内容" disabled={pathCount < 2} onClick={() => onPathfinder("crop")}>裁剪</button>
              <button className="panel-btn" title="去填充，只留 1px 边界线" disabled={pathCount < 1} onClick={() => onPathfinder("outline")}>轮廓</button>
            </div>
          </section>

          <section className="dock-sec dock-info">
            <div className="dock-sec-head"><span>文档信息</span><span className="faint">只读</span></div>
            <div className="info-row"><span>工程</span><span className="info-val">{doc.name}</span></div>
            <div className="info-row"><span>画板</span><span className="info-val num">{doc.artboards.length} 块 · {Math.round(doc.artboards[boardIndex]?.w ?? 0)} × {Math.round(doc.artboards[boardIndex]?.h ?? 0)}</span></div>
            <div className="info-row"><span>对象</span><span className="info-val num">{doc.root.length} 个 · {doc.unit}</span></div>
            <div className="info-row"><span>格式</span><span className="info-val">.vex · Vexa 1.6.1</span></div>
          </section>
        </div>
      ) : tab === "layers" ? (
        <div className="dock-body layers-body" key="layers">
          <div className="layers-head">
            <span>{zh.dock.objects}</span>
            <div className="layers-head-tools">
              <span className="faint num">{layerFilterActive ? `${filteredLayers.count} 匹配` : doc.root.length}</span>
              <button
                className={"layer-batch" + (selectedAllVisible ? " is-on" : "")}
                type="button"
                disabled={!ids.length}
                aria-pressed={selectedAllVisible}
                title="显隐选中图层：任一层可见时全部隐藏，全部隐藏时全部显示"
                onClick={() => applyLayerFlag("visible")}
              >
                <Icon name={selectedAllVisible ? "eye" : "eye-off"} size={13} />
                显隐
              </button>
              <button
                className={"layer-batch" + (selectedAllLocked ? " is-on" : "")}
                type="button"
                disabled={!ids.length}
                aria-pressed={selectedAllLocked}
                title="锁定选中图层：任一层解锁时全部锁定，全部锁定后点击全部解锁"
                onClick={() => applyLayerFlag("locked")}
              >
                <Icon name={selectedAllLocked ? "lock" : "unlock"} size={12} />
                锁定
              </button>
            </div>
          </div>
          <div className="layer-filter">
            <label className="layer-search">
              <Icon name="search" size={13} />
              <input
                value={layerQuery}
                onChange={(e) => setLayerQuery(e.target.value)}
                placeholder="搜索图层"
                aria-label="搜索图层"
                spellCheck={false}
              />
              {layerQuery && (
                <button type="button" className="layer-search-clear" title="清空搜索" aria-label="清空搜索" onClick={() => setLayerQuery("")}>
                  <Icon name="close" size={11} />
                </button>
              )}
            </label>
            <div className="layer-tag-filters" role="group" aria-label="按颜色标记筛选图层">
              <button
                type="button"
                className={"layer-tag-filter is-all" + (!layerTagFilter ? " is-on" : "")}
                aria-pressed={!layerTagFilter}
                aria-label="全部标记"
                onClick={() => setLayerTagFilter(null)}
              >
                全部
              </button>
              {LAYER_TAGS.map((t) => {
                const count = tagCounts[t.id] ?? 0;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={"layer-tag-filter" + (layerTagFilter === t.id ? " is-on" : "")}
                    aria-pressed={layerTagFilter === t.id}
                    aria-label={`${t.label}色标记，${count} 个图层`}
                    data-tag={t.id}
                    disabled={count === 0 && layerTagFilter !== t.id}
                    title={`${t.label}色标记 · ${count} 个图层`}
                    onClick={() => setLayerTagFilter((current) => current === t.id ? null : t.id)}
                  >
                    <span className="layer-tag-dot" style={{ background: t.color }} />
                    {count > 0 && <span className="num">{count}</span>}
                  </button>
                );
              })}
            </div>
          </div>
          {layerFilterActive && (
            <div className="layer-filter-state">
              <span className="faint">
                {layerQuery && `“${layerQuery.trim()}”`}
                {layerQuery && activeTag && " · "}
                {activeTag ? `${activeTag.label}色标记` : ""}
                {` · ${filteredLayers.count} 个直接匹配`}
              </span>
              <button type="button" className="layer-filter-clear" onClick={() => { setLayerQuery(""); setLayerTagFilter(null); }}>
                清除
              </button>
            </div>
          )}
          <ul className="layer-list">
            {[...doc.root].reverse().map((id) => renderLayerRow(id, 0))}
          </ul>
          {savedSelections.length > 0 && (
            <div className="saved-sel-row" role="group" aria-label="命名选区">
              {savedSelections.map((s) => (
                <span key={s.id} className="saved-sel">
                  <button
                    type="button"
                    className="saved-sel-name"
                    title={`选中“${s.name}”的 ${s.ids.filter((id) => doc.nodes[id]).length} 个对象`}
                    onClick={() => {
                      const live = recallSelection(doc, s.id);
                      onSelect(live);
                      onToast(live.length ? `已选中“${s.name}”` : `“${s.name}”里的对象已删除`);
                      setLocateFlash(s.id);
                    }}
                  >
                    <Icon name="bookmark" size={11} />
                    {s.name}
                  </button>
                  <button
                    type="button"
                    className="saved-sel-drop"
                    title={`删除命名选区“${s.name}”`}
                    aria-label={`删除命名选区 ${s.name}`}
                    onClick={() => {
                      store.commit((d) => { removeSelection(d, s.id); });
                      onToast(`已删除命名选区“${s.name}”`);
                    }}
                  >
                    <Icon name="close" size={9} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {doc.root.length === 0 && (
            <div className="dock-empty">
              <div className="dock-empty-title">{zh.dock.emptyHint}</div>
              <div className="dock-empty-hint">{zh.dock.emptyHint2}</div>
            </div>
          )}
          {doc.root.length > 0 && layerFilterActive && filteredLayers.count === 0 && (
            <div className="layer-filter-empty">
              <span>没有匹配的图层</span>
              <button type="button" className="btn btn-ghost btn-mini" onClick={() => { setLayerQuery(""); setLayerTagFilter(null); }}>清除筛选</button>
            </div>
          )}
          <div className="layers-foot">
            <div className="layers-foot-icons">
              <button
                className="doc-icon"
                type="button"
                title="新建图层（Ctrl+L）"
                onClick={() => {
                  let nid = "";
                  store.commit((d) => { nid = createLayer(d); });
                  if (nid) { setOpenGroups((s) => new Set(s).add(nid)); onSelect([nid]); onToast("已新建图层"); }
                }}
              >
                <Icon name="layer-add" size={14} />
              </button>
              <button
                className="doc-icon"
                type="button"
                title={groupSelId ? "在选中组内新建子图层" : "先选中一个组，再新建子图层"}
                disabled={!groupSelId}
                onClick={() => {
                  let nid: string | null = null;
                  store.commit((d) => { nid = createSublayer(d, groupSelId); });
                  if (nid) { setOpenGroups((s) => new Set(s).add(groupSelId)); onSelect([nid]); onToast("已新建子图层"); }
                }}
              >
                <Icon name="sublayer-add" size={14} />
              </button>
              <button
                className="doc-icon"
                type="button"
                title={hasSel ? "定位对象：滚到并高亮选中行" : "先选中对象再定位"}
                disabled={!hasSel}
                onClick={() => {
                  const first = ids[0];
                  setLayerQuery("");
                  setLayerTagFilter(null);
                  setOpenGroups((s) => {
                    const next = new Set(s);
                    for (const pid of ancestorsOf(doc, first)) next.add(pid);
                    return next;
                  });
                  setLocateFlash(first);
                  const row = document.querySelector(`.layer-row[data-id="${first}"]`);
                  row?.scrollIntoView({ block: "center" });
                  onToast("已在图层面板定位选中对象");
                }}
              >
                <Icon name="locate" size={14} />
              </button>
              <button
                className="doc-icon"
                type="button"
                title={hasSel ? "保存当前选区为命名选区" : "先选中对象再保存选区"}
                disabled={!hasSel}
                onClick={() => {
                  let label = "";
                  let made: string | null = null;
                  store.commit((d) => {
                    const s = saveSelection(d, ids);
                    label = s?.name ?? "";
                    made = s?.id ?? null;
                  });
                  if (made) { setLocateFlash(made); onToast(`已保存选区“${label}”`); }
                }}
              >
                <Icon name="bookmark" size={14} />
              </button>
              <button
                className="doc-icon"
                type="button"
                title="用最上层对象建立剪切蒙版（Ctrl+7）"
                disabled={ids.length < 2}
                onClick={onMask}
              >
                <Icon name="clip-mask" size={14} />
              </button>
              <button
                className="doc-icon"
                type="button"
                title="释放选中组的剪切蒙版（Ctrl+Alt+7）"
                disabled={!canRelease}
                onClick={onReleaseMask}
              >
                <Icon name="unlock" size={13} />
              </button>
              <button className="doc-icon" type="button" title={zh.dock.delete} disabled={!ids.length} onClick={() => { if (ids.length) { store.commit((d) => { for (const id of ids) removeNode(d, id); }); onSelect([]); } }}>
                <Icon name="trash" size={14} />
              </button>
              <div className="layer-menu-wrap">
                <button
                  className={"doc-icon" + (layerMenu ? " is-on" : "")}
                  type="button"
                  title="图层面板菜单"
                  aria-expanded={layerMenu}
                  onClick={() => setLayerMenu((v) => !v)}
                >
                  <Icon name="more" size={14} />
                </button>
                {layerMenu && (
                  <div className="layer-menu" role="menu">
                    {[
                      { label: "复制图层", key: "Ctrl+C / Ctrl+V", need: hasSel, run: () => {
                        let res = { count: 0, ids: [] as string[] };
                        store.commit((d) => { res = duplicateLayers(d, ids); });
                        if (res.count) { onSelect(res.ids); onToast(`已复制 ${res.count} 个图层`); }
                        else onToast("没有可复制的图层");
                      } },
                      { label: "移入新图层", key: "", need: hasSel, run: () => {
                        let made: string | null = null;
                        store.commit((d) => { made = moveToNewLayer(d, ids); });
                        if (made) { setOpenGroups((s) => new Set(s).add(made as string)); onSelect([made as string]); onToast("已把选中对象移入新图层"); }
                      } },
                      { label: "拼合选中图层", key: "", need: ids.some((id) => doc.nodes[id]?.kind === "group"), run: () => {
                        let moved = 0;
                        store.commit((d) => { moved = flattenLayers(d, ids); });
                        onSelect([]);
                        onToast(moved ? `已拼合，解开 ${moved} 个子层` : "选中层里没有可拼合的组");
                      } },
                      { label: "删除空图层", key: "", need: true, run: () => {
                        let removed = 0;
                        store.commit((d) => { removed = pruneEmptyLayers(d); });
                        onToast(removed ? `已删除 ${removed} 个空图层` : "没有空图层");
                      } },
                      { label: "展开全部子层", key: "Alt 点三角", need: true, run: () => {
                        const all = new Set<string>();
                        for (const n of Object.values(doc.nodes)) if (n.kind === "group") all.add(n.id);
                        setOpenGroups(all);
                      } },
                      { label: "全部收起", key: "", need: true, run: () => setOpenGroups(new Set()) },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        className="layer-menu-item"
                        disabled={!item.need}
                        onClick={() => { setLayerMenu(false); item.run(); }}
                      >
                        <span>{item.label}</span>
                        {item.key && <span className="faint">{item.key}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <span className="faint layer-tip" title="拖动任意行可排序；组行中间放入组内">Ctrl/Shift 多选</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function kindLabel(n: Node): string {
  if (n.kind === "path") return "路径";
  if (n.kind === "text") return "文本";
  if (n.kind === "image") return "图片";
  if (n.kind === "symbol") return "符号";
  return "组";
}

function LayerTagPicker({ value, onPick }: { value?: LayerTag; onPick: (tag?: LayerTag) => void }) {
  return (
    <div className="layer-tag-picker" role="group" aria-label="颜色标记">
      <button
        type="button"
        className={"layer-tag-choice is-clear" + (!value ? " is-on" : "")}
        aria-pressed={!value}
        title="清除颜色标记"
        onClick={() => onPick(undefined)}
      >
        无
      </button>
      {LAYER_TAGS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={"layer-tag-choice" + (value === t.id ? " is-on" : "")}
          aria-pressed={value === t.id}
          data-tag={t.id}
          title={`${t.label}色标记`}
          onClick={() => onPick(t.id)}
        >
          <span className="layer-tag-dot" style={{ background: t.color }} />
          {t.label}
        </button>
      ))}
    </div>
  );
}

function kindGlyph(n: Node): string {
  if (n.kind === "path") return "P";
  if (n.kind === "text") return "T";
  if (n.kind === "image") return "I";
  if (n.kind === "symbol") return "S";
  return "G";
}

function BoardProps({ doc, store, index, setIndex, onToast, onSelect, onSwatches, settings, onSettingsChange, onEditArtboards, onDocSettings, onPreferences }: { doc: VexaDoc; store: ReturnType<typeof useDocStore>; index: number; setIndex: (i: number) => void; onToast: (msg: string) => void; onSelect: (ids: string[]) => void; onSwatches: () => void; settings: VexaSettings; onSettingsChange: (patch: Partial<VexaSettings>) => void; onEditArtboards: () => void; onDocSettings: () => void; onPreferences: () => void }) {
  const board = doc.artboards[index] ?? doc.artboards[0];
  const customPresets = useCustomPresets();
  const [presetOpen, setPresetOpen] = useState(false);
  const setBoard = (fn: (b: Artboard) => void) => {
    store.commit((d) => {
      if (d.artboards[index]) fn(d.artboards[index]);
    });
  };
  const addBoard = () => {
    const at = doc.artboards.length;
    store.commit((d) => {
      const last = d.artboards[d.artboards.length - 1];
      const right = Math.max(...d.artboards.map((a) => a.x + a.w));
      d.artboards.push({
        id: newId(d, "ab"),
        name: `画板 ${at + 1}`,
        x: right + 48,
        y: last ? last.y : 0,
        w: last ? last.w : 1000,
        h: last ? last.h : 1000,
        bg: last ? last.bg : "#ffffff",
      });
    });
    setIndex(at);
  };
  const delBoard = () => {
    if (doc.artboards.length <= 1) return;
    store.commit((d) => {
      d.artboards.splice(index, 1);
    });
    setIndex(Math.max(0, Math.min(index, doc.artboards.length - 2)));
  };
  const moveBoard = (delta: number) => {
    let moved = false;
    store.commit((d) => { moved = moveArtboard(d, index, delta); });
    if (!moved) return;
    setIndex(index + delta);
    onToast(delta < 0 ? "画板已上移" : "画板已下移");
  };
  const fitBoard = () => {
    let fitted = false;
    store.commit((d) => { fitted = fitBoardToContent(d, index); });
    onToast(fitted ? "画板已适配内容" : "当前画板没有可适配的内容");
  };
  const copyBoard = () => {
    let result: DuplicateBoardResult | null = null;
    store.commit((d) => { result = duplicateArtboard(d, index, true); });
    const created = result as DuplicateBoardResult | null;
    if (!created) return;
    setIndex(created.index);
    onSelect([]);
    onToast(created.roots.length ? `已复制画板，含 ${created.roots.length} 个顶层对象` : "已复制空画板");
  };
  const savePreset = () => {
    const result = addPreset({ label: board.name, width: Math.round(board.w), height: Math.round(board.h) });
    if (result.error) onToast(result.error);
    else onToast(`已保存预设「${result.preset?.label}」`);
  };
  return (
    <>
      <section className="dock-sec doc-sec">
        <div className="dock-sec-head">
          <span>文档</span>
          <span className="faint doc-unit-inline num">{settings.unit}</span>
        </div>
        <div className="doc-row">
          <span className="faint">单位</span>
          <select
            className="field-input doc-select"
            value={settings.unit}
            onChange={(e) => onSettingsChange({ unit: e.target.value as VexaSettings["unit"] })}
          >
            {UNITS.map((u) => (
              <option key={u.id} value={u.id}>{u.label}（{u.id}）</option>
            ))}
          </select>
        </div>
        <div className="doc-row">
          <span className="faint">画板</span>
          <span className="doc-artboard">
            <button className="doc-step" disabled={index <= 0} onClick={() => setIndex(index - 1)} title="上一块画板">◀</button>
            <select className="field-input doc-select" value={index} onChange={(e) => setIndex(Number(e.target.value))}>
              {doc.artboards.map((b, i) => (
                <option key={b.id} value={i}>{i + 1} · {b.name}</option>
              ))}
            </select>
            <button className="doc-step" disabled={index >= doc.artboards.length - 1} onClick={() => setIndex(index + 1)} title="下一块画板">▶</button>
          </span>
        </div>
        <button type="button" className="panel-btn doc-edit-boards" onClick={onEditArtboards}>编辑画板</button>

        <div className="doc-group-label">标尺与网格</div>
        <div className="doc-icons">
          <button
            type="button"
            className={"doc-icon" + (settings.rulers ? " is-on" : "")}
            title="显示标尺（Ctrl+R）"
            aria-pressed={settings.rulers}
            onClick={() => onSettingsChange({ rulers: !settings.rulers })}
          >
            <Icon name="ruler" size={15} />
          </button>
          <button
            type="button"
            className={"doc-icon" + (settings.grid ? " is-on" : "")}
            title="显示网格"
            aria-pressed={settings.grid}
            onClick={() => onSettingsChange({ grid: !settings.grid })}
          >
            <Icon name="grid" size={15} />
          </button>
          <button
            type="button"
            className={"doc-icon" + (settings.transparentGrid ? " is-on" : "")}
            title="透明网格（画布外棋盘格）"
            aria-pressed={settings.transparentGrid}
            onClick={() => onSettingsChange({ transparentGrid: !settings.transparentGrid })}
          >
            <Icon name="checker" size={15} />
          </button>
        </div>

        <div className="doc-group-label">参考线</div>
        <div className="doc-icons">
          <button
            type="button"
            className={"doc-icon" + (settings.guidesVisible ? " is-on" : "")}
            title="显示参考线"
            aria-pressed={settings.guidesVisible}
            onClick={() => onSettingsChange({ guidesVisible: !settings.guidesVisible })}
          >
            <Icon name="guides" size={15} />
          </button>
          <button
            type="button"
            className={"doc-icon" + (settings.guidesLocked ? " is-on" : "")}
            title="锁定参考线"
            aria-pressed={settings.guidesLocked}
            onClick={() => onSettingsChange({ guidesLocked: !settings.guidesLocked })}
          >
            <Icon name="guide-lock" size={15} />
          </button>
          <button
            type="button"
            className="doc-icon"
            title="清除全部参考线"
            disabled={!(doc.guides && doc.guides.length)}
            onClick={() => {
              const n = (doc.guides ?? []).length;
              if (!n) return;
              store.commit((d) => { clearGuides(d); });
              onToast(`已清除 ${n} 条参考线`);
            }}
          >
            <Icon name="guide-clear" size={15} />
          </button>
        </div>

        <div className="doc-group-label">吸附选项</div>
        <div className="doc-icons">
          <button
            type="button"
            className={"doc-icon" + (settings.snapPoint ? " is-on" : "")}
            title="吸附到锚点与路径"
            aria-pressed={settings.snapPoint}
            onClick={() => onSettingsChange({ snapPoint: !settings.snapPoint })}
          >
            <Icon name="snap-point" size={15} />
          </button>
          <button
            type="button"
            className={"doc-icon" + (settings.snapGrid ? " is-on" : "")}
            title="吸附到网格"
            aria-pressed={settings.snapGrid}
            onClick={() => onSettingsChange({ snapGrid: !settings.snapGrid })}
          >
            <Icon name="snap-grid" size={15} />
          </button>
          <button
            type="button"
            className={"doc-icon" + (settings.snapPixel ? " is-on" : "")}
            title="吸附到像素"
            aria-pressed={settings.snapPixel}
            onClick={() => onSettingsChange({ snapPixel: !settings.snapPixel })}
          >
            <Icon name="snap-pixel" size={15} />
          </button>
        </div>

        <div className="doc-group-label">首选项</div>
        <div className="doc-row">
          <span className="faint">键盘增量</span>
          <span className="doc-num">
            <input
              type="number"
              step={0.5}
              min={0.1}
              max={1000}
              className="field-input num doc-nudge"
              value={settings.nudge}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0.1 && v <= 1000) onSettingsChange({ nudge: v });
              }}
            />
            <span className="faint num">{settings.unit}</span>
          </span>
        </div>
        <label className="doc-check">
          <input type="checkbox" checked={settings.previewBounds} onChange={(e) => onSettingsChange({ previewBounds: e.target.checked })} />
          <span>使用预览边界</span>
        </label>
        <label className="doc-check" title="Vexa 的圆角保存在路径锚点里，缩放时随几何等比变化，无法单独保留圆角半径">
          <input type="checkbox" checked={settings.scaleCorners} disabled onChange={(e) => onSettingsChange({ scaleCorners: e.target.checked })} />
          <span className="faint">缩放圆角</span>
        </label>
        <label className="doc-check">
          <input type="checkbox" checked={settings.scaleStrokes} onChange={(e) => onSettingsChange({ scaleStrokes: e.target.checked })} />
          <span>缩放描边和效果</span>
        </label>

        <div className="doc-group-label">快速操作</div>
        <div className="panel-grid cols-2 doc-quick">
          <button className="panel-btn" onClick={onDocSettings}>文档设置…</button>
          <button className="panel-btn" onClick={onPreferences}>首选项…</button>
        </div>
      </section>
      <section className="dock-sec">
        <div className="dock-sec-head">
          <span>画板</span>
          <span className="board-actions">
            <button className="mini-btn" onClick={addBoard} title="新建画板">＋</button>
            <button className="mini-btn" onClick={() => moveBoard(-1)} title="上移画板" disabled={index <= 0}>↑</button>
            <button className="mini-btn" onClick={() => moveBoard(1)} title="下移画板" disabled={index >= doc.artboards.length - 1}>↓</button>
            <button className="mini-btn" onClick={delBoard} title="删除当前画板" disabled={doc.artboards.length <= 1}>－</button>
          </span>
        </div>
        <div className="board-list">
          {doc.artboards.map((b, i) => (
            <button key={b.id} className={`board-row${i === index ? " is-on" : ""}`} onClick={() => setIndex(i)}>
              <span className="board-dot" style={{ background: b.bg }} />
              <span className="board-name">{b.name}</span>
              <span className="faint">{Math.round(b.w)}×{Math.round(b.h)}</span>
            </button>
          ))}
        </div>
        <div className="field">
          <label className="field-label">尺寸预设</label>
          <div className="board-presets">
            {BOARD_PRESETS.map((p) => {
              const on = board.w === p.w && board.h === p.h;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={"board-preset" + (on ? " is-on" : "")}
                  title={`${p.label} · ${p.note}`}
                  aria-pressed={on}
                  onClick={() => setBoard((b) => applyBoardPreset(b, p))}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          {customPresets.length > 0 && (
            <div className="board-presets custom-board-presets">
              {customPresets.map((p) => {
                const on = board.w === p.w && board.h === p.h;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={"board-preset" + (on ? " is-on" : "")}
                    title={`${p.label} · ${p.note}`}
                    aria-pressed={on}
                    onClick={() => setBoard((b) => applyBoardPreset(b, p))}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          )}
          <div className="board-preset-actions">
            <button type="button" className="btn-link board-preset-open" onClick={() => setPresetOpen(true)}>预设库…</button>
            <button type="button" className="btn-link" onClick={savePreset}>存当前尺寸</button>
          </div>
        </div>
        <div className="field">
          <label className="field-label">名称</label>
          <input className="field-input" value={board.name} onChange={(e) => setBoard((b) => { b.name = e.target.value; })} />
        </div>
        <div className="dock-grid">
          <NumField label="W" value={Math.round(board.w)} min={1} onCommit={(v) => setBoard((b) => { b.w = v; })} />
          <NumField label="H" value={Math.round(board.h)} min={1} onCommit={(v) => setBoard((b) => { b.h = v; })} />
        </div>
        <div className="panel-grid cols-2 board-tools">
          <button className="panel-btn" onClick={fitBoard} title="把画板贴到当前内容的包围盒">适配内容</button>
          <button className="panel-btn" onClick={copyBoard} title="复制当前画板，连内容一起平移">复制画板</button>
        </div>
      </section>
      <section className="dock-sec">
        <div className="dock-sec-head"><span>背景</span></div>
        <div className="paint-row">
          <label className="paint-swatch" style={{ background: board.bg }}>
            <input type="color" value={board.bg} onChange={(e) => { rememberColor(e.target.value); setBoard((b) => { b.bg = e.target.value; }); }} />
          </label>
          <span className="faint">画板底色</span>
        </div>
        <ColorSwatches value={board.bg} swatches={swatchesOf(doc)} onPick={(color) => setBoard((b) => { b.bg = color; })} onManage={() => onSwatches()} />
      </section>
      <div className="dock-note">{zh.dock.emptyHint}<br />{zh.dock.emptyHint2}</div>
      {presetOpen && (
        <BoardPresetDialog
          defaultW={Math.round(board.w)}
          defaultH={Math.round(board.h)}
          returnFocusSelector=".board-preset-open"
          onApply={(p) => {
            setBoard((b) => applyBoardPreset(b, p));
            onToast(`已应用预设「${p.label}」`);
          }}
          onClose={() => setPresetOpen(false)}
        />
      )}
    </>
  );
}

function NumField({ label, value, unit, min = -10000, max = 10000, step = 1, onCommit, inline }: { label: string; value: number; unit?: string; min?: number; max?: number; step?: number; onCommit: (v: number) => void; inline?: boolean }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const v = Number(text);
    if (!Number.isFinite(v)) {
      setText(String(value));
      return;
    }
    // 夹紧而不是原样回退：擦洗内核已经按阈值算过，这里只需保证交给模型的值合法。
    const c = Math.min(max, Math.max(min, v));
    if (c !== value) onCommit(c);
    else if (String(c) !== text) setText(String(c));
  };
  const body = (
    <div className="field-row">
      <input
        className="field-input num"
        type="number"
        min={min}
        max={max}
        step={step}
        data-scrub
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          // Enter / Esc 由擦洗内核统一处理，这里不再抢。
          if (e.key === "Enter" || e.key === "Escape") e.stopPropagation();
        }}
      />
      {unit && <span className="field-unit">{unit}</span>}
    </div>
  );
  if (inline) return <div className="num-inline"><span className="faint">{label}</span>{body}</div>;
  return (
    <div className="field">
      <label className="field-label">{label}</label>
      {body}
    </div>
  );
}

/* ================= 导出弹层 ================= */

function ExportModal({
  board,
  boardCount = 1,
  defaultFmt = "svg",
  defaultScale = 1,
  onClose,
  onRun,
}: {
  board: Artboard;
  boardCount?: number;
  defaultFmt?: "svg" | "png" | "pdf";
  defaultScale?: number;
  onClose: () => void;
  onRun: (fmt: "svg" | "png" | "pdf", scale: number, pdfAll: boolean) => void;
}) {
  const [fmt, setFmt] = useState<"svg" | "png" | "pdf">(defaultFmt);
  const [scale, setScale] = useState(defaultScale);
  const [pdfAll, setPdfAll] = useState(true);
  return (
    <FloatingWindow
      title={zh.export.title}
      subtitle={`${board.w} × ${board.h}`}
      className="export-modal"
      width={620}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>{zh.btn.cancel}</button>
          <button className="btn btn-primary" onClick={() => onRun(fmt, scale, pdfAll)}>{zh.export.save}</button>
        </>
      }
    >
        <div>
          <div className="export-cards">
            <button className={"export-card" + (fmt === "svg" ? " is-on" : "")} onClick={() => setFmt("svg")}>
              <span className="export-title">{zh.export.svg}</span>
              <span className="export-note">{zh.export.svgNote}</span>
            </button>
            <button className={"export-card" + (fmt === "png" ? " is-on" : "")} onClick={() => setFmt("png")}>
              <span className="export-title">{zh.export.png}</span>
              <span className="export-note">{zh.export.pngNote}</span>
            </button>
            <button className={"export-card" + (fmt === "pdf" ? " is-on" : "")} onClick={() => setFmt("pdf")}>
              <span className="export-title">{zh.export.pdf}</span>
              <span className="export-note">{zh.export.pdfNote}</span>
            </button>
          </div>
          {fmt === "png" && (
            <div className="export-scale">
              <span className="field-label">{zh.export.scale}</span>
              <div className="segmented">
                {[1, 2, 3, 4].map((s) => (
                  <button key={s} className={"seg-btn" + (scale === s ? " is-on" : "")} onClick={() => setScale(s)}>
                    {s}×
                  </button>
                ))}
              </div>
              <span className="faint num">
                {Math.round(board.w * scale)} × {Math.round(board.h * scale)} px
              </span>
            </div>
          )}
          {fmt === "pdf" && (
            <div className="export-scale">
              <span className="field-label">页面</span>
              <div className="segmented">
                <button className={"seg-btn" + (!pdfAll ? " is-on" : "")} onClick={() => setPdfAll(false)}>当前画板</button>
                <button className={"seg-btn" + (pdfAll ? " is-on" : "")} onClick={() => setPdfAll(true)}>全部 {boardCount} 页</button>
              </div>
              <span className="faint num">{pdfAll ? `${boardCount} 页 · 矢量` : "1 页 · 矢量"}</span>
            </div>
          )}
        </div>
    </FloatingWindow>
  );
}

/* ================= 描摹弹层 ================= */

function TraceModal({ initialPath, onClose, onRun }: { initialPath: string; onClose: () => void; onRun: (path: string, opts: TraceOptions) => Promise<boolean> }) {
  const [path, setPath] = useState(initialPath);
  const [preset, setPreset] = useState<TraceOptions["preset"]>("illustration");
  const [opts, setOpts] = useState<Omit<TraceOptions, "preset">>({ colors: 7, detail: 5, smooth: 60, speckle: 4 });
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    const p = await pickImage();
    if (p) setPath(p);
  };

  const applyPreset = (id: TraceOptions["preset"]) => {
    const meta = PRESET_OPTS.find((p) => p.id === id);
    setPreset(id);
    if (meta) setOpts(meta.def);
  };

  return (
    <FloatingWindow
      title={zh.trace.title}
      subtitle={path ? path.split(/[\\/]/).pop() : "未选择图片"}
      className="trace-modal"
      width={560}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>{zh.btn.cancel}</button>
          <button
            className="btn btn-primary"
            disabled={!path || busy}
            onClick={() => {
              if (!path) return;
              setBusy(true);
              void onRun(path, { preset, ...opts }).then((ok) => {
                if (!ok) setBusy(false);
              });
            }}
          >
            {busy ? zh.trace.running : zh.trace.run}
          </button>
        </>
      }
    >
        <div>
          <p className="muted">{zh.trace.note}</p>

          <div className="trace-source">
            <button className="btn" onClick={() => void choose()}>选择图片…</button>
            <span className="faint ellip">{path || zh.trace.source}</span>
          </div>

          <div className="field">
            <label className="field-label">{zh.trace.preset}</label>
            <div className="segmented trace-presets">
              {PRESET_OPTS.map((p) => (
                <button key={p.id} className={"seg-btn" + (preset === p.id ? " is-on" : "")} onClick={() => applyPreset(p.id)}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="trace-grid">
            <Slider label={zh.trace.colors} value={opts.colors} min={2} max={8} onChange={(v) => setOpts({ ...opts, colors: v })} />
            <Slider label={zh.trace.detail} value={opts.detail} min={0} max={10} onChange={(v) => setOpts({ ...opts, detail: v })} />
            <Slider label={zh.trace.smooth} value={opts.smooth} min={10} max={100} onChange={(v) => setOpts({ ...opts, smooth: v })} />
            <Slider label={zh.trace.speckle} value={opts.speckle} min={0} max={30} onChange={(v) => setOpts({ ...opts, speckle: v })} />
          </div>
        </div>
    </FloatingWindow>
  );
}

function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="trace-slider">
      <div className="trace-slider-head">
        <span className="field-label">{label}</span>
        <span className="num faint">{value}</span>
      </div>
      <input className="dock-range" type="text" inputMode="decimal" data-scrub min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** 从根到目标的祖先组 id（不含自身）。 */
function ancestorsOf(doc: VexaDoc, id: string): string[] {
  const out: string[] = [];
  const walk = (ids: string[], path: string[]): boolean => {
    for (const cur of ids) {
      if (cur === id) { out.push(...path); return true; }
      const n = doc.nodes[cur];
      if (n && n.kind === "group" && walk(n.children, [...path, cur])) return true;
    }
    return false;
  };
  walk(doc.root, []);
  return out;
}
