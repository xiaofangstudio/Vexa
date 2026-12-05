import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * 独立浮动窗口：没有灰屏遮罩，标题栏可拖动，点哪层哪层到最前。
 * 跟 Illustrator 的调板一样，窗口可以开着继续操作画布。
 */

type Props = {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  width?: number;
  minWidth?: number;
  className?: string;
  /** 内容自己管内边距与滚动（设置这类整块面板） */
  bare?: boolean;
  children: ReactNode;
  footer?: ReactNode;
};

// 谁在最前：id → z-index，Esc 只关 z 最大的那个
const registry = new Map<number, number>();
let zTop = 500;
let spawnSeq = 0;
let idSeq = 0;

const STEP = 26;

export default function FloatingWindow({
  title,
  subtitle,
  onClose,
  width = 520,
  minWidth = 320,
  className = "",
  bare = false,
  children,
  footer,
}: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  // 组件身份写在 ref 里，StrictMode 重跑 effect 也不会换号
  const idRef = useRef<number>(0);
  if (idRef.current === 0) idRef.current = ++idSeq;
  const id = idRef.current;
  const dragRef = useRef<{ dx: number; dy: number; pointer: number } | null>(null);
  const [z, setZ] = useState(500);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [size, setSize] = useState({ w: width, h: 0 });

  const clampPos = (x: number, y: number) => {
    const w = rootRef.current?.offsetWidth ?? width;
    const h = rootRef.current?.offsetHeight ?? 240;
    const maxX = Math.max(8, window.innerWidth - Math.min(140, w));
    const maxY = Math.max(8, window.innerHeight - Math.min(120, h));
    return { x: Math.min(Math.max(x, -(w - 140)), maxX), y: Math.min(Math.max(y, 0), maxY) };
  };

  // 第一次出现：落在窗口中间偏上，后面每个窗口往右下错开一点，避免完全叠住
  useLayoutEffect(() => {
    const w = rootRef.current?.offsetWidth ?? width;
    const h = rootRef.current?.offsetHeight ?? 240;
    const offset = (spawnSeq++ % 6) * STEP;
    setSize({ w, h });
    setPos(
      clampPos(
        Math.round((window.innerWidth - w) / 2) + offset - 60,
        Math.round((window.innerHeight - h) / 2) - 40 + offset,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 后来的在最前
  useEffect(() => {
    setZ(++zTop);
    return () => {
      registry.delete(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 层级一变就登记，Esc 靠它判断谁是顶层
  useEffect(() => {
    registry.set(id, z);
    return () => {
      if (registry.get(id) === z) registry.delete(id);
    };
  }, [id, z]);

  // Esc 只关最上面那层
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.keyCode !== 27) return;
      if (e.isComposing) return;
      let top = -Infinity;
      for (const v of registry.values()) top = Math.max(top, v);
      if (registry.get(id) !== top) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      onClose();
    };
    // 捕获阶段先拿，别让输入框、工具轨的 Esc 处理抢在前面
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [id, onClose]);

  const bringFront = () => setZ(++zTop);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, input, select, textarea, a")) return;
    if (e.button !== 0) return;
    bringFront();
    dragRef.current = { dx: e.clientX - (pos?.x ?? 0), dy: e.clientY - (pos?.y ?? 0), pointer: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成事件没有真实指针，忽略 */ }
    setDragging(true);
    e.preventDefault();
  };

  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    setPos(clampPos(e.clientX - d.dx, e.clientY - d.dy));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* 指针已经抬起时忽略 */
    }
  };

  return createPortal(
    <div
      ref={rootRef}
      className={`win ${className}${dragging ? " is-drag" : ""}`}
      data-win={title}
      role="dialog"
      aria-label={title}
      aria-modal={false}
      style={{
        left: pos ? pos.x : -9999,
        top: pos ? pos.y : -9999,
        width,
        minWidth,
        zIndex: z,
        maxWidth: "calc(100vw - 16px)",
      }}
      onPointerDownCapture={bringFront}
    >
      <div
        className="win-head"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => setPos(clampPos(Math.round((window.innerWidth - size.w) / 2), 56))}
        title="拖动窗口"
      >
        <span className="win-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="win-title">{title}</span>
        {subtitle ? <span className="win-sub">{subtitle}</span> : null}
        <button className="win-close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} aria-label="关闭">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <path d="M1 1 L9 9 M9 1 L1 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div className={"win-body" + (bare ? " is-bare" : "")}>{children}</div>
      {footer ? <div className="win-foot">{footer}</div> : null}
    </div>,
    document.body,
  );
}
