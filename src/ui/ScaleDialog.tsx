/** 对象 > 变换 > 缩放…：整选区绕九宫格参考点等比 / 非等比缩放，可带副本与描边缩放。 */
import { useRef, useState } from "react";
import { describeScale, normalizeScale, type ScaleOptions, type ScaleRef } from "../core/scaleSelection";
import FloatingWindow from "./FloatingWindow";
import "./TransformEachDialog.css";
import "./ScaleDialog.css";

interface Props {
  count: number;
  initial?: Partial<ScaleOptions>;
  onApply: (opts: ScaleOptions) => void;
  onClose: () => void;
}

const REF_ROWS: ScaleRef[][] = [
  ["nw", "n", "ne"],
  ["w", "center", "e"],
  ["sw", "s", "se"],
];

export default function ScaleDialog({ count, initial, onApply, onClose }: Props) {
  const start = normalizeScale(initial);
  const [percentX, setPercentX] = useState(start.percentX);
  const [percentY, setPercentY] = useState(start.percentY);
  const [uniform, setUniform] = useState(start.uniform);
  const [ref, setRef] = useState<ScaleRef>(start.ref);
  const [strokeScale, setStrokeScale] = useState(start.strokeScale);
  const [copies, setCopies] = useState(start.copies);

  const opts = normalizeScale({ percentX, percentY, uniform, ref, strokeScale, copies });
  const submitRef = useRef(() => {});
  submitRef.current = () => {
    onApply(opts);
    onClose();
  };

  const field = (id: string, label: string, value: number, set: (v: number) => void, disabled = false) => (
    <label className="xform-field">
      <span>{label}</span>
      <span className="xform-input">
        <input
          id={id}
          className="num"
          type="number"
          min={-1000}
          max={3200}
          step={1}
          data-unit="%"
          disabled={disabled}
          value={Number.isFinite(value) ? value : 100}
          onChange={(e) => set(Number(e.target.value))}
        />
        <em>%</em>
      </span>
    </label>
  );

  return (
    <FloatingWindow
      title="缩放"
      subtitle={`${count} 个对象`}
      className="scale-modal"
      width={460}
      onClose={onClose}
      footer={
        <>
          <span className="xform-summary">{describeScale(opts)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={() => submitRef.current()}>确定</button>
        </>
      }
    >
      <div className="scale-body">
        <fieldset className="xform-group">
          <legend>缩放</legend>
          <div className="xform-row">
            {field("scale-x", uniform ? "等比" : "宽度", percentX, (v) => {
              setPercentX(v);
              if (uniform) setPercentY(v);
            })}
            {field("scale-y", "高度", uniform ? percentX : percentY, setPercentY, uniform)}
            <label className="scale-check">
              <input
                id="scale-uniform"
                type="checkbox"
                checked={uniform}
                onChange={(e) => {
                  setUniform(e.target.checked);
                  if (e.target.checked) setPercentY(percentX);
                }}
              />
              等比
            </label>
          </div>
        </fieldset>

        <fieldset className="xform-group">
          <legend>参考点</legend>
          <div className="scale-ref">
            <div className="scale-grid" role="group" aria-label="参考点">
              {REF_ROWS.flat().map((k) => (
                <button
                  key={k}
                  id={`scale-ref-${k}`}
                  type="button"
                  aria-pressed={ref === k}
                  aria-label={k}
                  onClick={() => setRef(k)}
                />
              ))}
            </div>
            <p className="scale-ref-note">
              对象绕这个点长大或收小；九宫格九个位置对应包围盒的角、边中点和中心。
            </p>
          </div>
        </fieldset>

        <fieldset className="xform-group">
          <legend>选项</legend>
          <div className="xform-row">
            <label className="scale-check">
              <input
                id="scale-stroke"
                type="checkbox"
                checked={strokeScale}
                onChange={(e) => setStrokeScale(e.target.checked)}
              />
              缩放描边与效果
            </label>
            <label className="xform-field scale-copies">
              <span>副本</span>
              <span className="xform-input">
                <input
                  id="scale-copies"
                  className="num"
                  type="number"
                  min={0}
                  max={50}
                  step={1}
                  value={copies}
                  onChange={(e) => setCopies(Number(e.target.value))}
                />
              </span>
            </label>
          </div>
        </fieldset>

        <p className="xform-note">
          副本从上一份再缩一次，所以会按同一个参考点层层外扩或内收。锁定对象跳过。
        </p>
      </div>
    </FloatingWindow>
  );
}
