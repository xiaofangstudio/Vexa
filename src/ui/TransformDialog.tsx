/** 对象 > 变换：移动… / 旋转… / 镜像…（浮窗，九宫格参考点）。 */
import { useRef, useState } from "react";
import {
  describeMove,
  describeReflect,
  describeRotate,
  normalizeMove,
  normalizeReflect,
  normalizeRotate,
  type MoveOptions,
  type ReflectOptions,
  type RotateOptions,
} from "../core/transformOps";
import type { ScaleRef } from "../core/scaleSelection";
import FloatingWindow from "./FloatingWindow";
import "./TransformEachDialog.css";
import "./ScaleDialog.css";

const REF_ROWS: ScaleRef[][] = [
  ["nw", "n", "ne"],
  ["w", "center", "e"],
  ["sw", "s", "se"],
];

function RefGrid({ value, onPick }: { value: ScaleRef; onPick: (r: ScaleRef) => void }) {
  return (
    <div className="scale-grid" role="group" aria-label="参考点">
      {REF_ROWS.flat().map((k) => (
        <button key={k} id={`xref-${k}`} type="button" aria-pressed={value === k} aria-label={k} onClick={() => onPick(k)} />
      ))}
    </div>
  );
}

const numField = (id: string, label: string, value: number, set: (v: number) => void, suffix: string, min?: number, max?: number) => (
  <label className="xform-field" key={id}>
    <span>{label}</span>
    <span className="xform-input">
      <input
        id={id}
        className="num"
        type="number"
        min={min}
        max={max}
        step={1}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => set(Number(e.target.value))}
      />
      <em>{suffix}</em>
    </span>
  </label>
);

/* ---------------- 移动 ---------------- */

export function MoveDialog({
  count,
  initial,
  onApply,
  onClose,
}: {
  count: number;
  initial?: Partial<MoveOptions>;
  onApply: (o: MoveOptions) => void;
  onClose: () => void;
}) {
  const start = normalizeMove(initial);
  const [mode, setMode] = useState(start.mode);
  const [dx, setDx] = useState(start.dx);
  const [dy, setDy] = useState(start.dy);
  const [distance, setDistance] = useState(start.distance);
  const [angle, setAngle] = useState(start.angle);
  const [copies, setCopies] = useState(start.copies);
  const opts = normalizeMove({ mode, dx, dy, distance, angle, copies });
  const submitRef = useRef(() => {});
  submitRef.current = () => {
    onApply(opts);
    onClose();
  };
  return (
    <FloatingWindow
      title="移动"
      subtitle={`${count} 个对象`}
      className="scale-modal"
      width={440}
      onClose={onClose}
      footer={
        <>
          <span className="xform-summary">{describeMove(opts)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={() => submitRef.current()}>确定</button>
        </>
      }
    >
      <div className="scale-body">
        <fieldset className="xform-group">
          <legend>位移</legend>
          <div className="xform-row">
            {mode === "offset"
              ? [
                  numField("move-dx", "水平", dx, setDx, "px", -10000, 10000),
                  numField("move-dy", "垂直", dy, setDy, "px", -10000, 10000),
                ]
              : [
                  numField("move-dist", "距离", distance, setDistance, "px", -10000, 10000),
                  numField("move-angle", "角度", angle, setAngle, "°", -360, 360),
                ]}
          </div>
          <div className="xform-row" style={{ marginTop: 8 }}>
            <label className="scale-check">
              <input id="move-mode" type="checkbox" checked={mode === "polar"} onChange={(e) => setMode(e.target.checked ? "polar" : "offset")} />
              用距离与角度
            </label>
          </div>
        </fieldset>
        <fieldset className="xform-group">
          <legend>选项</legend>
          <div className="xform-row">{numField("move-copies", "副本", copies, setCopies, "", 0, 50)}</div>
        </fieldset>
        <p className="xform-note">副本按同一段位移层层排开，就是等距阵列；锁定对象跳过。</p>
      </div>
    </FloatingWindow>
  );
}

/* ---------------- 旋转 ---------------- */

export function RotateDialog({
  count,
  initial,
  onApply,
  onClose,
}: {
  count: number;
  initial?: Partial<RotateOptions>;
  onApply: (o: RotateOptions) => void;
  onClose: () => void;
}) {
  const start = normalizeRotate(initial);
  const [angle, setAngle] = useState(start.angle);
  const [ref, setRef] = useState<ScaleRef>(start.ref);
  const [copies, setCopies] = useState(start.copies);
  const opts = normalizeRotate({ angle, ref, copies });
  const submitRef = useRef(() => {});
  submitRef.current = () => {
    onApply(opts);
    onClose();
  };
  return (
    <FloatingWindow
      title="旋转"
      subtitle={`${count} 个对象`}
      className="scale-modal"
      width={440}
      onClose={onClose}
      footer={
        <>
          <span className="xform-summary">{describeRotate(opts)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={() => submitRef.current()}>确定</button>
        </>
      }
    >
      <div className="scale-body">
        <fieldset className="xform-group">
          <legend>角度</legend>
          <div className="xform-row">{numField("rot-angle", "角度", angle, setAngle, "°", -3600, 3600)}</div>
        </fieldset>
        <fieldset className="xform-group">
          <legend>参考点</legend>
          <div className="scale-ref">
            <RefGrid value={ref} onPick={setRef} />
            <p className="scale-ref-note">对象绕这个点转；九宫格九个位置对应包围盒的角、边中点和中心。</p>
          </div>
        </fieldset>
        <fieldset className="xform-group">
          <legend>选项</legend>
          <div className="xform-row">{numField("rot-copies", "副本", copies, setCopies, "", 0, 50)}</div>
        </fieldset>
        <p className="xform-note">顺时针为正；副本从上一份再转一次，排成一圈扇面。</p>
      </div>
    </FloatingWindow>
  );
}

/* ---------------- 镜像 ---------------- */

export function ReflectDialog({
  count,
  initial,
  onApply,
  onClose,
}: {
  count: number;
  initial?: Partial<ReflectOptions>;
  onApply: (o: ReflectOptions) => void;
  onClose: () => void;
}) {
  const start = normalizeReflect(initial);
  const [axis, setAxis] = useState(start.axis);
  const [angle, setAngle] = useState(start.angle);
  const [ref, setRef] = useState<ScaleRef>(start.ref);
  const opts = normalizeReflect({ axis, angle, ref });
  const submitRef = useRef(() => {});
  submitRef.current = () => {
    onApply(opts);
    onClose();
  };
  return (
    <FloatingWindow
      title="镜像"
      subtitle={`${count} 个对象`}
      className="scale-modal"
      width={440}
      onClose={onClose}
      footer={
        <>
          <span className="xform-summary">{describeReflect(opts)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={() => submitRef.current()}>确定</button>
        </>
      }
    >
      <div className="scale-body">
        <fieldset className="xform-group">
          <legend>轴</legend>
          <div className="xform-row">
            <label className="scale-check">
              <input id="reflect-v" type="radio" name="reflect-axis" checked={axis === "v"} onChange={() => setAxis("v")} />
              竖轴（左右翻）
            </label>
            <label className="scale-check">
              <input id="reflect-h" type="radio" name="reflect-axis" checked={axis === "h"} onChange={() => setAxis("h")} />
              横轴（上下翻）
            </label>
          </div>
          <div className="xform-row" style={{ marginTop: 8 }}>{numField("reflect-angle", "轴角度", angle, setAngle, "°", -180, 180)}</div>
        </fieldset>
        <fieldset className="xform-group">
          <legend>参考点</legend>
          <div className="scale-ref">
            <RefGrid value={ref} onPick={setRef} />
            <p className="scale-ref-note">镜像轴穿过这个点；轴角度在此基础上再转。</p>
          </div>
        </fieldset>
      </div>
    </FloatingWindow>
  );
}
