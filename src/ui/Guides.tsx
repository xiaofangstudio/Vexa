import type { Guide } from "../core/types";
import type { View } from "../engine/view";

interface Props {
  guides: Guide[];
  view: View;
  /** 正在拖动的那条，高亮显示。 */
  activeId?: string | null;
}

/** 参考线覆盖层：只画线，不接收指针事件；拖动由 CanvasView 命中后接管。 */
export default function Guides({ guides, view, activeId }: Props) {
  if (!guides.length) return null;
  return (
    <svg className="cv-guides" aria-hidden focusable="false">
      {guides.map((g) => {
        const on = g.id === activeId;
        if (g.axis === "x") {
          const x = g.pos * view.zoom + view.panX;
          return <line key={g.id} className={"cv-guide" + (on ? " is-active" : "")} x1={x} y1={0} x2={x} y2="100%" />;
        }
        const y = g.pos * view.zoom + view.panY;
        return <line key={g.id} className={"cv-guide" + (on ? " is-active" : "")} x1={0} y1={y} x2="100%" y2={y} />;
      })}
    </svg>
  );
}
