import { useEffect, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { currentCursor, subscribeCursor, type CursorPt } from "../core/infoBus";
import { cursorOnBoard, fmtIn, selectionInfo } from "../core/infoPanel";
import type { Artboard, VexaDoc } from "../core/types";
import type { VexaSettings } from "../stores/settings";
import "./InfoPanel.css";

interface Props {
  doc: VexaDoc;
  selected: string[];
  board: Artboard;
  unit: VexaSettings["unit"];
  zoomPct: number;
  onClose: () => void;
}

function Swatch({ color }: { color: string }) {
  if (color === "transparent") return <span className="info-swatch is-none" aria-hidden />;
  return <span className="info-swatch" style={{ background: color }} aria-hidden />;
}

/**
 * 信息面板（窗口 > 信息面板）：光标坐标、选框位置与尺寸、填充/描边读数。
 * 坐标一律相对当前画板左上角，跟 Illustrator 的读数习惯一致。
 */
export default function InfoPanel({ doc, selected, board, unit, zoomPct, onClose }: Props) {
  const [cursor, setCursor] = useState<CursorPt | null>(() => currentCursor());

  useEffect(() => {
    setCursor(currentCursor());
    return subscribeCursor(setCursor);
  }, []);

  const info = selectionInfo(doc, selected, board);
  const cur = cursorOnBoard(cursor, board);
  const box = info.box;
  const boxRel = info.rel;
  const unitLabel = unit === "px" ? "px" : unit;

  return (
    <FloatingWindow
      title="信息"
      subtitle={info.count ? `${info.count} 个对象${info.name ? ` · ${info.name}` : ""}` : "未选择"}
      width={252}
      minWidth={252}
      className="info-win"
      onClose={onClose}
    >
      <div className="info-body">
        <div className="info-sec">
          <div className="info-sec-head">光标</div>
          <div className="info-grid">
            <span className="info-k">X</span>
            <span className="info-v" id="info-cur-x">
              {cur ? fmtIn(cur.x, unit) : "—"}
            </span>
            <span className="info-k">Y</span>
            <span className="info-v" id="info-cur-y">
              {cur ? fmtIn(cur.y, unit) : "—"}
            </span>
          </div>
        </div>

        <div className="info-sec">
          <div className="info-sec-head">选区</div>
          {box && boxRel ? (
            <>
              <div className="info-grid">
                <span className="info-k">X</span>
                <span className="info-v" id="info-sel-x">{fmtIn(boxRel.x, unit)}</span>
                <span className="info-k">Y</span>
                <span className="info-v" id="info-sel-y">{fmtIn(boxRel.y, unit)}</span>
              </div>
              <div className="info-grid">
                <span className="info-k">宽</span>
                <span className="info-v" id="info-sel-w">{fmtIn(box.w, unit)}</span>
                <span className="info-k">高</span>
                <span className="info-v" id="info-sel-h">{fmtIn(box.h, unit)}</span>
              </div>
            </>
          ) : (
            <div className="info-empty">未选择对象</div>
          )}
        </div>

        <div className="info-sec">
          <div className="info-sec-head">外观</div>
          <div className="info-line" id="info-fill-line">
            <span className="info-k">填充</span>
            {info.count && info.fill ? (
              <>
                <Swatch color={info.fillMixed ? "#8a8f98" : info.fill.swatch} />
                <span className="info-v info-fill-label">
                  {info.fillMixed ? "多种填充" : info.fill.label}
                </span>
                <span className="info-v info-dim">
                  {info.fillMixed ? "—" : `${Math.round(info.fill.alpha * 100)}%`}
                </span>
              </>
            ) : (
              <span className="info-v info-dim">—</span>
            )}
          </div>
          <div className="info-line" id="info-stroke-line">
            <span className="info-k">描边</span>
            {info.count && info.stroke ? (
              <>
                <Swatch color={info.strokeMixed ? "#8a8f98" : info.stroke.swatch} />
                <span className="info-v info-stroke-label">
                  {info.strokeMixed ? "多种描边" : info.stroke.label}
                </span>
                <span className="info-v info-dim">
                  {info.strokeMixed || info.stroke.label === "无"
                    ? "—"
                    : `${fmtIn(info.stroke.width, unit)} ${unitLabel}`}
                </span>
              </>
            ) : (
              <span className="info-v info-dim">—</span>
            )}
          </div>
          <div className="info-line">
            <span className="info-k">不透明</span>
            <span className="info-v" id="info-opacity">
              {info.count && info.opacity !== null ? `${Math.round(info.opacity * 100)}%` : "—"}
            </span>
          </div>
        </div>

        <div className="info-sec">
          <div className="info-sec-head">文档</div>
          <div className="info-line">
            <span className="info-k">画板</span>
            <span className="info-v info-board" id="info-board-size">
              {fmtIn(board.w, unit)} × {fmtIn(board.h, unit)} {unitLabel}
            </span>
          </div>
          <div className="info-line">
            <span className="info-k">缩放</span>
            <span className="info-v" id="info-zoom">{zoomPct}%</span>
          </div>
        </div>

        <div className="info-foot">坐标相对当前画板左上角</div>
      </div>
    </FloatingWindow>
  );
}
