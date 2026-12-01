/** 编辑 > 重新着色图稿 弹窗：色轮 / 和谐规则 / 逐色改色。 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  HARMONY_LABELS,
  buildRecolorMap,
  collectColorUsage,
  hexToHsv,
  hsvToWheel,
  recolorOne,
  wheelToHsv,
  type HsvOverride,
  type RecolorAdjust,
  type RecolorResult,
} from "../core/recolor";
import type { VexaDoc } from "../core/types";
import "./RecolorDialog.css";

interface Props {
  doc: VexaDoc;
  ids: string[];
  onApply: (map: Record<string, string>) => RecolorResult;
  onClose: () => void;
}

const WHEEL = 236;
const RADIUS = WHEEL / 2 - 15;

export default function RecolorDialog({ doc, ids, onApply, onClose }: Props) {
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uses = useMemo(() => collectColorUsage(doc, ids), [doc, ids]);
  const colors = useMemo(() => uses.map((u) => u.color), [uses]);

  const [adjust, setAdjust] = useState<RecolorAdjust>(() => ({
    hue: 0,
    sat: 0,
    bright: 0,
    harmony: "none",
    base: colors[0],
  }));
  const [overrides, setOverrides] = useState<Record<string, HsvOverride>>({});
  const [selected, setSelected] = useState<string>(colors[0] ?? "#000000");

  const map = useMemo(
    () => buildRecolorMap(colors, { ...adjust, base: adjust.base ?? selected }, overrides),
    [colors, adjust, overrides, selected],
  );

  useEffect(() => {
    restoreRef.current = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const restore = restoreRef.current;
      const target = restore && restore !== document.body && document.contains(restore)
        ? restore
        : document.querySelector<HTMLElement>(".menubtn");
      target?.focus();
    };
  }, []);

  /* ---- 色轮绘制 ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = WHEEL * dpr;
    canvas.height = WHEEL * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WHEEL, WHEEL);
    const cx = WHEEL / 2;
    const cy = WHEEL / 2;
    const grad = ctx.createConicGradient ? ctx.createConicGradient(-Math.PI / 2, cx, cy) : null;
    if (grad) {
      for (let i = 0; i <= 12; i++) {
        grad.addColorStop(i / 12, `hsl(${i * 30} 100% 50%)`);
      }
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = "#888";
    }
    ctx.beginPath();
    ctx.arc(cx, cy, RADIUS, 0, Math.PI * 2);
    ctx.fill();
    // 白心表示饱和度递减
    const white = ctx.createRadialGradient(cx, cy, 0, cx, cy, RADIUS);
    white.addColorStop(0, "rgba(255,255,255,1)");
    white.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.arc(cx, cy, RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    // 每个颜色的位置点（用最终色，便于看整体效果）
    for (const c of colors) {
      const finalHex = map[c] ?? c;
      const hsv = hexToHsv(finalHex);
      if (!hsv) continue;
      const p = hsvToWheel(hsv, RADIUS);
      const isSel = c === selected;
      ctx.beginPath();
      ctx.arc(cx + p.x, cy + p.y, isSel ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = finalHex;
      ctx.fill();
      ctx.lineWidth = isSel ? 2.5 : 1.2;
      ctx.strokeStyle = isSel ? "#111" : "rgba(255,255,255,.9)";
      ctx.stroke();
    }
  }, [colors, map, selected]);

  /** 色轮交互：按下时若命中某个色点就选中它，随后拖动改该色的色相 / 饱和度。 */
  const pickAt = (clientX: number, clientY: number, moving: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const k = rect.width / WHEEL;
    const dx = clientX - rect.left - rect.width / 2;
    const dy = clientY - rect.top - rect.height / 2;

    let target = selected;
    let bestD = Infinity;
    for (const c of colors) {
      const hsv = hexToHsv(map[c] ?? c);
      if (!hsv) continue;
      const p = hsvToWheel(hsv, RADIUS);
      const d = Math.hypot(p.x * k - dx, p.y * k - dy);
      if (d < bestD) {
        bestD = d;
        target = c;
      }
    }
    if (!moving && bestD <= Math.max(10, 12 * k)) setSelected(target);
    const rCss = RADIUS * k;
    const hsv = wheelToHsv(dx, dy, rCss, 100);
    setOverrides((prev) => ({ ...prev, [target]: { ...prev[target], h: hsv.h, s: hsv.s } }));
  };

  const resetAll = () => {
    setOverrides({});
    setAdjust({ hue: 0, sat: 0, bright: 0, harmony: "none", base: colors[0] });
  };

  const submit = () => {
    onApply(map);
    onClose();
  };

  return (
    <div className="modal-mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal recolor-modal" role="dialog" aria-modal aria-labelledby="recolor-title">
        <div className="modal-head">
          <h3 id="recolor-title">重新着色图稿</h3>
          <span className="recolor-sub">{colors.length} 种颜色 · {uses.reduce((n, u) => n + u.count, 0)} 处使用</span>
        </div>
        <div className="modal-body recolor-body">
          <div className="recolor-left">
            <canvas
              ref={canvasRef}
              id="recolor-wheel"
              className="recolor-wheel"
              style={{ width: WHEEL, height: WHEEL }}
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                pickAt(e.clientX, e.clientY, false);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) pickAt(e.clientX, e.clientY, true);
              }}
            />
            <div className="recolor-hint">拖色轮上的点改色相与饱和度；点哪个点就选中哪种颜色。</div>
            <div className="recolor-sliders">
              {([
                ["hue", "色相", -180, 180],
                ["sat", "饱和度", -100, 100],
                ["bright", "明度", -100, 100],
              ] as const).map(([key, label, min, max]) => (
                <label className="recolor-slider" key={key}>
                  <span className="recolor-slider-label">{label}</span>
                  <input
                    id={`recolor-${key}`}
                    type="range"
                    min={min}
                    max={max}
                    step={1}
                    value={adjust[key]}
                    onChange={(e) => setAdjust((a) => ({ ...a, [key]: Number(e.target.value) }))}
                  />
                  <span className="recolor-slider-value num">{adjust[key]}</span>
                </label>
              ))}
            </div>
            <div className="recolor-harmony">
              <span className="recolor-label">和谐</span>
              <div className="recolor-harmony-row">
                {HARMONY_LABELS.map(([id, label]) => (
                  <button
                    key={id}
                    className={"chip" + (adjust.harmony === id ? " is-on" : "")}
                    onClick={() => setAdjust((a) => ({ ...a, harmony: id }))}
                    title={id === "none" ? "不对齐，各色按原色相调整" : `以基色为起点按${label}规则吸附色相`}
                  >{label}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="recolor-right">
            <div className="recolor-list-head">
              <span>颜色</span>
              <span className="faint">原色 → 新色</span>
              <span className="faint">使用</span>
            </div>
            <div className="recolor-list">
              {uses.map((u) => {
                const next = map[u.color] ?? u.color;
                const isSel = u.color === selected;
                const isBase = u.color === (adjust.base ?? colors[0]);
                return (
                  <button
                    key={u.color}
                    className={"recolor-row" + (isSel ? " is-sel" : "")}
                    onClick={() => setSelected(u.color)}
                    title="选中这一色（点“设为基色”可换和谐起点）"
                  >
                    <span className="recolor-swatch" style={{ background: u.color }} />
                    <span className="recolor-arrow">→</span>
                    <span className="recolor-swatch" style={{ background: next }} />
                    <span className="recolor-code num">{next.toUpperCase()}</span>
                    <span className="recolor-count faint">×{u.count}</span>
                    {isBase && <span className="recolor-badge">基色</span>}
                  </button>
                );
              })}
              {!uses.length && <div className="recolor-empty">选区内没有可重新着色的实色或渐变色标。</div>}
            </div>
            <div className="recolor-right-foot">
              <button className="btn btn-ghost recolor-reset" onClick={resetAll}>全部重置</button>
              <button
                className="btn btn-ghost"
                disabled={!selected}
                onClick={() => setAdjust((a) => ({ ...a, base: selected }))}
                title="和谐规则以这一色为起点"
              >设为基色</button>
              <button
                className="btn btn-ghost"
                disabled={!selected || !overrides[selected]}
                onClick={() => setOverrides((prev) => {
                  const next = { ...prev };
                  delete next[selected];
                  return next;
                })}
              >还原这一色</button>
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <span className="recolor-preview-note">
            预览：{colors.slice(0, 3).map((c) => recolorOne(c, { ...adjust, base: adjust.base ?? selected }, overrides[c])).map((c) => c.toUpperCase()).join(" / ")}
            {colors.length > 3 ? " …" : ""}
          </span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" disabled={!colors.length} onClick={submit}>重新着色</button>
        </div>
      </div>
    </div>
  );
}
