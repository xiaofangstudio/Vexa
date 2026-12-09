import { useMemo, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  MAX_ANGLE,
  countsLabel,
  defaultSimplify,
  describeSimplify,
  precisionToTolerance,
  simplifyCounts,
  toleranceToPrecision,
  type SimplifyOptions,
} from "../core/simplify";
import type { PathNode } from "../core/types";
import "./SimplifyDialog.css";

interface Props {
  nodes: PathNode[];
  onApply: (opt: SimplifyOptions) => void;
  onClose: () => void;
}

/**
 * 对象 > 路径 > 简化…：曲线精度 + 角度阈值两个滑杆，实时给出「锚点 N → M」。
 * 只是预览：真正写回文档要点「简化」。
 */
export default function SimplifyDialog({ nodes, onApply, onClose }: Props) {
  const [opt, setOpt] = useState<SimplifyOptions>(() => defaultSimplify());

  const totals = useMemo(
    () =>
      nodes.reduce(
        (acc, n) => {
          const c = simplifyCounts(n, opt);
          return { before: acc.before + c.before, after: acc.after + c.after };
        },
        { before: 0, after: 0 },
      ),
    [nodes, opt],
  );

  const setTolerance = (pct: number) => setOpt((o) => ({ ...o, tolerance: precisionToTolerance(pct) }));
  const precision = toleranceToPrecision(opt.tolerance);
  const removed = totals.before - totals.after;

  return (
    <FloatingWindow
      title="简化路径"
      subtitle={`${nodes.length} 条路径`}
      width={380}
      minWidth={340}
      className="simplify-win"
      onClose={onClose}
      footer={
        <div className="sd-foot">
          <span id="sd-count" className={removed > 0 ? "is-hit" : ""}>
            {countsLabel(totals)}
            {removed > 0 ? `，省 ${removed} 个` : "，已经很精简"}
          </span>
          <span className="sd-foot-btns">
            <button className="btn" onClick={onClose}>
              取消
            </button>
            <button className="btn btn-primary" disabled={!removed} onClick={() => onApply(opt)}>
              简化
            </button>
          </span>
        </div>
      }
    >
      <div className="sd-body">
        <div className="sd-row">
          <label className="sd-label" htmlFor="sd-precision">
            曲线精度
          </label>
          <input
            id="sd-precision"
            className="sd-range"
            type="text" inputMode="decimal" data-scrub
            min={0}
            max={100}
            step={1}
            value={precision}
            onChange={(e) => setTolerance(Number(e.target.value))}
          />
          <span className="sd-val" id="sd-precision-val">
            {precision}%
          </span>
        </div>
        <div className="sd-hint">数值越大越省锚点，形状偏差也越大（对应最大偏差 {opt.tolerance} px）</div>

        <div className="sd-row">
          <label className="sd-label" htmlFor="sd-angle">
            角度阈值
          </label>
          <input
            id="sd-angle"
            className="sd-range"
            type="text" inputMode="decimal" data-scrub
            min={0}
            max={MAX_ANGLE}
            step={1}
            value={opt.angle}
            onChange={(e) => setOpt((o) => ({ ...o, angle: Number(e.target.value) }))}
          />
          <span className="sd-val" id="sd-angle-val">
            {opt.angle}°
          </span>
        </div>
        <div className="sd-hint">转折小于这个角度的锚点会被去掉；0° 表示不按角度筛</div>

        <div className="sd-note" id="sd-note">
          {describeSimplify(opt)} · 只处理选中的路径，可撤销
        </div>
      </div>
    </FloatingWindow>
  );
}
