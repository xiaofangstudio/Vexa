/** 分别变换：每个对象各自绕自己中心缩放 / 旋转，再统一位移，可带副本。 */
import { useRef, useState } from "react";
import { describeTransformEach, normalizeTransformEach, type TransformEachOptions } from "../core/transformEach";
import FloatingWindow from "./FloatingWindow";
import "./TransformEachDialog.css";

interface Props {
  count: number;
  initial?: Partial<TransformEachOptions>;
  onApply: (opts: TransformEachOptions) => void;
  onClose: () => void;
}

export default function TransformEachDialog({ count, initial, onApply, onClose }: Props) {
  const start = normalizeTransformEach(initial);
  const [scaleX, setScaleX] = useState(start.scaleX);
  const [scaleY, setScaleY] = useState(start.scaleY);
  const [moveX, setMoveX] = useState(start.moveX);
  const [moveY, setMoveY] = useState(start.moveY);
  const [rotate, setRotate] = useState(start.rotate);
  const [copies, setCopies] = useState(start.copies);

  const opts = normalizeTransformEach({ scaleX, scaleY, moveX, moveY, rotate, copies });
  const submitRef = useRef(() => {});
  submitRef.current = () => {
    onApply(opts);
    onClose();
  };

  const field = (
    id: string,
    label: string,
    value: number,
    set: (v: number) => void,
    extra: { min?: number; max?: number; step?: number; suffix?: string } = {},
  ) => (
    <label className="xform-field">
      <span>{label}</span>
      <span className="xform-input">
        <input
          id={id}
          className="num"
          type="number"
          min={extra.min}
          max={extra.max}
          step={extra.step ?? 1}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => set(Number(e.target.value))}
        />
        {extra.suffix ? <em>{extra.suffix}</em> : null}
      </span>
    </label>
  );

  return (
    <FloatingWindow
      title="分别变换"
      subtitle={`${count} 个对象各自变换`}
      className="xform-modal"
      width={470}
      onClose={onClose}
      footer={
        <>
          <span className="xform-summary">{describeTransformEach(opts)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={() => submitRef.current()}>确定</button>
        </>
      }
    >
      <div className="xform-body">
        <fieldset className="xform-group">
          <legend>缩放</legend>
          <div className="xform-row">
            {field("xform-sx", "宽", scaleX, setScaleX, { min: 1, max: 1000, suffix: "%" })}
            {field("xform-sy", "高", scaleY, setScaleY, { min: 1, max: 1000, suffix: "%" })}
            <button
              type="button"
              className="btn btn-ghost xform-link"
              title="宽高同比"
              onClick={() => {
                const v = scaleX || 100;
                setScaleY(v);
              }}
            >等比</button>
          </div>
        </fieldset>

        <fieldset className="xform-group">
          <legend>移动</legend>
          <div className="xform-row">
            {field("xform-mx", "水平", moveX, setMoveX, { suffix: "px" })}
            {field("xform-my", "垂直", moveY, setMoveY, { suffix: "px" })}
          </div>
        </fieldset>

        <fieldset className="xform-group">
          <legend>旋转与副本</legend>
          <div className="xform-row">
            {field("xform-rot", "角度", rotate, setRotate, { min: -1080, max: 1080, suffix: "°" })}
            {field("xform-copies", "副本", copies, setCopies, { min: 0, max: 50 })}
          </div>
        </fieldset>

        <p className="xform-note">
          每个对象各自绕自己的中心缩放与旋转，再按同一段距离位移；副本是从上一份再叠一次，所以会排成等距的一串。锁定对象会跳过。
        </p>
      </div>
    </FloatingWindow>
  );
}
