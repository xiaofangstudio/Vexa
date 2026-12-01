/** 对象 > 路径 > 分割为网格 弹窗：行数 / 列数 / 间距 / 保留原路径。 */
import { useEffect, useRef, useState } from "react";
import type { GridOptions } from "../core/pathGrid";
import "./PathGridDialog.css";

interface Props {
  count: number;
  onApply: (opts: GridOptions) => string | null;
  onClose: () => void;
}

export default function PathGridDialog({ count, onApply, onClose }: Props) {
  const restoreRef = useRef<HTMLElement | null>(null);
  const rowsRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState("2");
  const [cols, setCols] = useState("2");
  const [gutter, setGutter] = useState("0");
  const [keep, setKeep] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    restoreRef.current = document.activeElement as HTMLElement | null;
    rowsRef.current?.focus();
    rowsRef.current?.select();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const restore = restoreRef.current;
      const target = restore && restore !== document.body && document.documentElement !== restore && document.contains(restore)
        ? restore
        : document.querySelector<HTMLElement>(".menubtn");
      target?.focus();
    };
  }, [onClose]);

  const submit = () => {
    const r = Number(rows);
    const c = Number(cols);
    const g = Number(gutter);
    if (!Number.isFinite(r) || r < 1 || r > 200 || !Number.isInteger(r)) { setError("行数需为 1–200 的整数"); return; }
    if (!Number.isFinite(c) || c < 1 || c > 200 || !Number.isInteger(c)) { setError("列数需为 1–200 的整数"); return; }
    if (!Number.isFinite(g) || g < 0) { setError("间距不能为负"); return; }
    const issue = onApply({ rows: r, cols: c, gutter: g, keepOriginal: keep });
    if (issue) setError(issue);
    else onClose();
  };

  return (
    <div className="modal-mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form
        className="modal grid-modal"
        role="dialog"
        aria-modal
        aria-labelledby="grid-title"
        noValidate
        onSubmit={(e) => { e.preventDefault(); submit(); }}
      >
        <div className="modal-head">
          <h3 id="grid-title">分割为网格</h3>
        </div>
        <div className="modal-body">
          <p className="grid-note">按选中路径的外框切成 {rows || "?"} × {cols || "?"} 块，共 <b className="num">{(Number(rows) || 0) * (Number(cols) || 0)}</b> 块；当前选中 {count} 条路径。</p>
          <div className="grid-row">
            <div className="field">
              <label className="field-label" htmlFor="grid-rows">行数</label>
              <input
                id="grid-rows"
                ref={rowsRef}
                className="field-input num"
                type="number"
                min={1}
                max={200}
                step={1}
                value={rows}
                onChange={(e) => { setRows(e.target.value); setError(null); }}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="grid-cols">列数</label>
              <input
                id="grid-cols"
                className="field-input num"
                type="number"
                min={1}
                max={200}
                step={1}
                value={cols}
                onChange={(e) => { setCols(e.target.value); setError(null); }}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="grid-gutter">间距</label>
              <div className="grid-unit">
                <input
                  id="grid-gutter"
                  className="field-input num"
                  type="number"
                  min={0}
                  step={1}
                  value={gutter}
                  onChange={(e) => { setGutter(e.target.value); setError(null); }}
                />
                <span className="field-unit">px</span>
              </div>
            </div>
          </div>
          <label className="grid-keep" htmlFor="grid-keep">
            <input
              id="grid-keep"
              type="checkbox"
              checked={keep}
              onChange={(e) => { setKeep(e.target.checked); setError(null); }}
            />
            <span>保留原路径（只清掉填色，当参考框）</span>
          </label>
          {error && <div className="grid-error" role="alert">{error}</div>}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="submit" className="btn btn-primary">分割</button>
        </div>
      </form>
    </div>
  );
}
