
import type { AlignMode } from "../core/vectorOps";
import { describeAlignTarget, type AlignTargetMode, type SpreadAxis } from "../core/alignPanel";
import FloatingWindow from "./FloatingWindow";
import "./AlignPanel.css";

interface Props {
  count: number;
  target: AlignTargetMode;
  keyName: string | null;
  onTarget: (mode: AlignTargetMode) => void;
  onSetKey: () => void;
  onClearKey: () => void;
  onAlign: (mode: AlignMode) => void;
  onDistribute: (axis: SpreadAxis) => void;
  onSpacing: (axis: SpreadAxis, gap: number) => void;
  gap: number;
  onGap: (gap: number) => void;
  onClose: () => void;
}

const ALIGN_TOP: [AlignMode, string][] = [
  ["left", "左对齐"],
  ["hcenter", "水平居中"],
  ["right", "右对齐"],
];
const ALIGN_BOTTOM: [AlignMode, string][] = [
  ["top", "顶对齐"],
  ["vcenter", "垂直居中"],
  ["bottom", "底对齐"],
];

/** 自绘矢量图：竖线 + 两根长短不同的条。 */
function AlignIcon({ mode }: { mode: AlignMode }) {
  const bars =
    mode === "left" || mode === "right" || mode === "hcenter" ? (
      <>
        <rect x={mode === "left" ? 6 : mode === "right" ? 1 : 3.5} y="4" width="9" height="3.4" rx="0.8" />
        <rect x={mode === "left" ? 1 : mode === "right" ? 6 : 5} y="9.4" width="5" height="2.6" rx="0.8" />
      </>
    ) : (
      <>
        <rect x="4" y={mode === "top" ? 6 : mode === "bottom" ? 1 : 3.5} width="9" height="3.4" rx="0.8" />
        <rect x="5.5" y={mode === "top" ? 1 : mode === "bottom" ? 6 : 5} width="5" height="2.6" rx="0.8" />
      </>
    );
  const line =
    mode === "left" ? <line x1="3" y1="1.5" x2="3" y2="14.5" />
    : mode === "right" ? <line x1="13" y1="1.5" x2="13" y2="14.5" />
    : mode === "hcenter" ? <line x1="8" y1="1.5" x2="8" y2="14.5" />
    : mode === "top" ? <line x1="1.5" y1="3" x2="14.5" y2="3" />
    : mode === "bottom" ? <line x1="1.5" y1="13" x2="14.5" y2="13" />
    : <line x1="1.5" y1="8" x2="14.5" y2="8" />;
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
      <g fill="currentColor" opacity="0.9">{bars}</g>
      <g stroke="currentColor" strokeWidth="1.1" opacity="0.55">{line}</g>
    </svg>
  );
}

/** 自绘矢量图：三根条 + 两条等距虚线。 */
function SpreadIcon({ axis }: { axis: SpreadAxis }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
      <g fill="currentColor" opacity="0.9">
        {axis === "h" ? (
          <>
            <rect x="1" y="4" width="2.6" height="8" rx="0.8" />
            <rect x="6.7" y="4" width="2.6" height="8" rx="0.8" />
            <rect x="12.4" y="4" width="2.6" height="8" rx="0.8" />
          </>
        ) : (
          <>
            <rect x="4" y="1" width="8" height="2.6" rx="0.8" />
            <rect x="4" y="6.7" width="8" height="2.6" rx="0.8" />
            <rect x="4" y="12.4" width="8" height="2.6" rx="0.8" />
          </>
        )}
      </g>
    </svg>
  );
}

export default function AlignPanel(props: Props) {
  const { count, target, keyName, onTarget, onSetKey, onClearKey, onAlign, onDistribute, onSpacing, gap, onGap, onClose } = props;
  const empty = count === 0;

  return (
    <FloatingWindow
      title="对齐"
      subtitle={describeAlignTarget(target, count, keyName)}
      className="align-modal"
      width={268}
      minWidth={268}
      onClose={onClose}
      footer={
        <>
          <span className="align-note">{empty ? "先选中对象" : `已选 ${count} 个对象`}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>关闭</button>
        </>
      }
    >
      <div className="align-body">
        <div className="align-target">
          <button
            type="button"
            id="align-target-selection"
            className={"chip" + (target === "selection" ? " is-on" : "")}
            onClick={() => onTarget("selection")}
          >选区</button>
          <button
            type="button"
            id="align-target-board"
            className={"chip" + (target === "artboard" ? " is-on" : "")}
            onClick={() => onTarget("artboard")}
          >画板</button>
          <button
            type="button"
            id="align-target-key"
            className={"chip" + (target === "key" ? " is-on" : "")}
            onClick={() => onTarget("key")}
            disabled={!keyName}
          >关键对象</button>
        </div>

        <div className="align-row">
          {ALIGN_TOP.map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              id={`align-${mode}`}
              className="align-btn"
              title={label}
              disabled={empty}
              onClick={() => onAlign(mode)}
            ><AlignIcon mode={mode} /></button>
          ))}
        </div>
        <div className="align-row">
          {ALIGN_BOTTOM.map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              id={`align-${mode}`}
              className="align-btn"
              title={label}
              disabled={empty}
              onClick={() => onAlign(mode)}
            ><AlignIcon mode={mode} /></button>
          ))}
        </div>

        <div className="align-sep" />

        <div className="align-row">
          <button
            type="button"
            id="align-dist-h"
            className="align-btn"
            title="水平分布（中心等距）"
            disabled={count < 3}
            onClick={() => onDistribute("h")}
          ><SpreadIcon axis="h" /></button>
          <button
            type="button"
            id="align-dist-v"
            className="align-btn"
            title="垂直分布（中心等距）"
            disabled={count < 3}
            onClick={() => onDistribute("v")}
          ><SpreadIcon axis="v" /></button>
        </div>

        <div className="align-gap">
          <span className="align-gap-label">间距</span>
          <input
            id="align-gap"
            className="num"
            type="number"
            min={-2000}
            max={2000}
            value={gap}
            onChange={(e) => onGap(Number(e.target.value))}
          />
          <button
            type="button"
            id="align-gap-h"
            className="align-btn"
            title="按间距横向分布"
            disabled={count < 2}
            onClick={() => onSpacing("h", gap)}
          ><SpreadIcon axis="h" /></button>
          <button
            type="button"
            id="align-gap-v"
            className="align-btn"
            title="按间距纵向分布"
            disabled={count < 2}
            onClick={() => onSpacing("v", gap)}
          ><SpreadIcon axis="v" /></button>
        </div>

        <div className="align-sep" />

        <div className="align-key">
          <span className="align-key-label">关键对象</span>
          <span className="align-key-name" title={keyName ?? ""}>{keyName ?? "未设置"}</span>
          <button type="button" id="align-key-set" className="btn btn-mini" disabled={count < 2} onClick={onSetKey}>设为首个</button>
          <button type="button" id="align-key-clear" className="btn btn-mini" disabled={!keyName} onClick={onClearKey}>清除</button>
        </div>
        <p className="align-tip">关键对象是其余对象对齐的基准，自己不动；不设时以整个选区为准。</p>
      </div>
    </FloatingWindow>
  );
}
