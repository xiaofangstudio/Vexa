import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { renderScene } from "../engine/render";
import type { View } from "../engine/view";
import type { Artboard, VexaDoc } from "../core/types";
import {
  centerView,
  nearestPreset,
  sliderToZoom,
  stepZoom,
  thumbToDoc,
  thumbView,
  viewportBoxOnThumb,
  zoomTo,
  zoomToSlider,
} from "../core/navigator";
import "./NavigatorPanel.css";

interface Props {
  doc: VexaDoc;
  version: number;
  board: Artboard;
  view: View;
  vp: { w: number; h: number };
  onView: (v: View) => void;
  onFit: () => void;
  onClose: () => void;
}

const TW = 236;
const TH = 170;

/**
 * 导航器（窗口 > 导航器面板）：画板缩略图 + 红框视口，点或拖缩略图平移，滑杆与 ± 改缩放。
 * 缩略图走与主画布同一个 renderScene，只是换成铺满画板的视图。
 */
export default function NavigatorPanel({ doc, version, board, view, vp, onView, onFit, onClose }: Props) {
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const tv = thumbView(board, { w: TW, h: TH });

  // 缩略图只在文档变化时重画；视口框是 DOM，跟着 view 走不用重画
  useEffect(() => {
    const cv = baseRef.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    // renderScene 按 size*dpr 布置像素，这里同步把位图放大，否则缩略图会整体放大约 1.5 倍并右侧被裁
    cv.width = Math.round(TW * dpr);
    cv.height = Math.round(TH * dpr);
    renderScene(
      cv,
      doc,
      tv,
      {
        selected: [],
        tool: "select",
        pen: null,
        marquee: null,
        hoverId: null,
        snapGuides: [],
        showGrid: false,
        cacheBackground: false,
        hideOutsideBoards: true,
        cull: true,
        emptyHint: null,
        activeBoardId: board.id,
      },
      dpr,
      { w: TW, h: TH },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, version, board.id, board.x, board.y, board.w, board.h]);

  const box = viewportBoxOnThumb(view, vp, board, { w: TW, h: TH });
  const pct = Math.round(view.zoom * 100);

  const toDoc = (clientX: number, clientY: number) => {
    const host = baseRef.current?.parentElement?.getBoundingClientRect();
    if (!host) return null;
    return thumbToDoc({ x: clientX - host.left, y: clientY - host.top }, tv);
  };

  const centerAt = (clientX: number, clientY: number) => {
    const p = toDoc(clientX, clientY);
    if (p && vp.w > 0) onView(centerView(view, vp, p));
  };

  const zoomBy = (z: number) => onView(zoomTo(view, vp, z));

  return (
    <FloatingWindow
      title="导航器"
      subtitle={`${pct}%`}
      width={260}
      minWidth={260}
      className="nav-win"
      onClose={onClose}
    >
      <div className="nav-body">
        <div
          className={"nav-thumb" + (dragging ? " is-drag" : "")}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
            centerAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (dragging) centerAt(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            e.currentTarget.releasePointerCapture(e.pointerId);
            setDragging(false);
          }}
          onPointerCancel={() => setDragging(false)}
        >
          <canvas ref={baseRef} className="nav-canvas" width={TW} height={TH} style={{ width: TW, height: TH }} />
          {box && (
            <div
              className="nav-box"
              id="nav-box"
              style={{
                left: `${box.x}px`,
                top: `${box.y}px`,
                width: `${Math.max(4, box.w)}px`,
                height: `${Math.max(4, box.h)}px`,
              }}
            />
          )}
        </div>

        <div className="nav-zoom">
          <button type="button" className="nav-step" id="nav-out" title="缩小" onClick={() => zoomBy(stepZoom(view.zoom, -1))}>
            −
          </button>
          <input
            type="range"
            id="nav-slider"
            className="nav-slider"
            min={0}
            max={1000}
            step={1}
            value={zoomToSlider(view.zoom)}
            aria-label="导航器缩放"
            onChange={(e) => zoomBy(sliderToZoom(Number(e.target.value)))}
          />
          <button type="button" className="nav-step" id="nav-in" title="放大" onClick={() => zoomBy(stepZoom(view.zoom, 1))}>
            ＋
          </button>
          <button
            type="button"
            className="nav-fit"
            id="nav-fit"
            title="适合画板（双击滑杆也可）"
            onClick={() => onFit()}
            onDoubleClick={() => onFit()}
          >
            适合
          </button>
        </div>

        <div className="nav-foot">
          <span className="nav-hint">点按或拖动缩略图平移</span>
          <span className="nav-preset" id="nav-pct">
            {pct}%
          </span>
          <button
            type="button"
            className="nav-preset-btn"
            title="跳到最近的常用档位"
            onClick={() => zoomBy(nearestPreset(view.zoom))}
          >
            档位
          </button>
        </div>
      </div>
    </FloatingWindow>
  );
}
