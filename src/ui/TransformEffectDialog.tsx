/** 效果 > 扭曲和变换 > 变换：按缩放 / 移动 / 旋转逐步复制，非破坏。 */
import { useRef, useState } from "react";
import { DEFAULT_TRANSFORM_EFFECT, describeTransformEffect, normalizeTransformEffect, type TransformEffectOptions } from "../core/transformEffect";
import FloatingWindow from "./FloatingWindow";
import "./TransformEachDialog.css";

interface Props {
  count: number;
  initial?: Partial<TransformEffectOptions> | null;
  onApply: (opts: TransformEffectOptions) => void;
  onClose: () => void;
}

export default function TransformEffectDialog({ count, initial, onApply, onClose }: Props) {
  const start = normalizeTransformEffect({ ...DEFAULT_TRANSFORM_EFFECT, ...(initial ?? {}) });
  const [scale, setScale] = useState(start.scale);
  const [dx, setDx] = useState(start.dx);
  const [dy, setDy] = useState(start.dy);
  const [rotate, setRotate] = useState(start.rotate);
  const [copies, setCopies] = useState(start.copies);
  const opts = normalizeTransformEffect({ scale, dx, dy, rotate, copies });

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
    extra: { min?: number; max?: number; suffix?: string } = {},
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
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => set(Number(e.target.value))}
        />
        {extra.suffix ? <em>{extra.suffix}</em> : null}
      </span>
    </label>
  );

  return (
    <FloatingWindow
      title="变换"
      subtitle={`效果 > 扭曲和变换 · ${count} 个对象`}
      className="xform-modal"
      width={470}
      onClose={onClose}
      footer={
        <>
          <span className="xform-summary">{describeTransformEffect(opts)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={() => submitRef.current()}>确定</button>
        </>
      }
    >
      <div className="xform-body">
        <fieldset className="xform-group">
          <legend>缩放</legend>
          <div className="xform-row">
            {field("tf-scale", "比例", scale, setScale, { min: -1000, max: 1000, suffix: "%" })}
          </div>
        </fieldset>

        <fieldset className="xform-group">
          <legend>移动</legend>
          <div className="xform-row">
            {field("tf-dx", "水平", dx, setDx, { suffix: "px" })}
            {field("tf-dy", "垂直", dy, setDy, { suffix: "px" })}
          </div>
        </fieldset>

        <fieldset className="xform-group">
          <legend>旋转与副本</legend>
          <div className="xform-row">
            {field("tf-rot", "角度", rotate, setRotate, { min: -1080, max: 1080, suffix: "°" })}
            {field("tf-copies", "副本", copies, setCopies, { min: 0, max: 50 })}
          </div>
        </fieldset>

        <p className="xform-note">
          以对象包围盒中心为轴，按设定缩放与旋转后再整体位移；副本是从上一份再叠一步，所以位移成串、缩放层层内收、旋转成扇面。效果非破坏，原锚点不改。
        </p>
      </div>
    </FloatingWindow>
  );
}
