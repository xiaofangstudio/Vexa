import { formatScrub, scrubPerPx, scrubValue, scrubWheel } from "../core/scrubValue";
/** 全局数值擦洗：单击输入、按住左右拖动改值；带 min/max/step 阈值夹紧。
 *
 * 页面里所有 `input[data-scrub]` 都自动具备该行为，不需要逐个组件包一层。
 * 指针移动 3px 后才进入拖动，避免“想点一下输入”被误判成擦洗。
 */

const numberAttr = (el: HTMLInputElement, name: "min" | "max" | "step"): number | null => {
  const raw = el.getAttribute(name);
  if (raw == null || raw === "" || raw === "any") return null;
  const v = Number(raw);
  return Number.isFinite(v) ? v : null;
};

/** 命中擦洗框：显式 data-scrub，或任何同时带 min/max 的原生数字框。
 *  后者让属性面板里既有的有界数值框无需改标记就获得擦洗手感。 */
const scrubInput = (target: EventTarget | null): HTMLInputElement | null => {
  const el = (target as HTMLElement | null)?.closest?.("input") as HTMLInputElement | null;
  if (!el) return null;
  if (el.hasAttribute("data-scrub")) return el;
  if (el.type === "number" && numberAttr(el, "min") != null && numberAttr(el, "max") != null) return el;
  return null;
};

/** React 受控输入必须走原型 setter，直接赋 value 不会触发 onChange。 */
const setNativeValue = (el: HTMLInputElement, value: string) => {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  if (desc?.set) desc.set.call(el, value);
  else el.value = value;
};



let installed = false;

export function installScrub(): () => void {
  if (installed) return () => {};
  installed = true;

  let active: {
    el: HTMLInputElement;
    pointerId: number;
    startX: number;
    startVal: number;
    min: number;
    max: number;
    step: number;
    perPx: number;
    dragging: boolean;
    moved: boolean;
    focused: boolean;
  } | null = null;

  let tip: HTMLDivElement | null = null;
  const hideTip = () => {
    if (tip) tip.classList.remove("is-on");
  };
  const showTip = (el: HTMLInputElement, value: string, min: number, max: number, step: number) => {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "scrub-tip";
      tip.innerHTML = '<b></b><i></i>';
      document.body.appendChild(tip);
    }
    const b = tip.querySelector("b")!;
    const i = tip.querySelector("i")!;
    b.textContent = value;
    i.textContent = `范围 ${formatScrub(min, step)} – ${formatScrub(max, step)}`;
    const r = el.getBoundingClientRect();
    tip.style.left = `${Math.round(r.left + r.width / 2)}px`;
    tip.style.top = `${Math.round(r.top - 10)}px`;
    tip.classList.add("is-on");
  };

  const end = (commitFocus: boolean) => {
    const a = active;
    active = null;
    document.body.classList.remove("scrub-dragging");
    hideTip();
    if (!a) return;
    a.el.classList.remove("is-scrubbing");
    if (a.dragging) {
      // 擦洗完把焦点留在框内，紧接着按上下键就能继续步进；再点一下即可改成键入。
      const el = a.el;
      setTimeout(() => {
        if (el.isConnected) {
          el.focus();
          el.select();
        }
      }, 0);
      return;
    }
    // 等到本轮 click 默认动作之后再聚焦并全选，否则光标会被 click 重新落到点击点。
    if (commitFocus && !a.focused) {
      const el = a.el;
      setTimeout(() => {
        if (el.isConnected) {
          el.focus();
          el.select();
        }
      }, 0);
    }
  };

  const onDown = (e: PointerEvent) => {
    const el = scrubInput(e.target);
    if (!el || e.button !== 0 || el.disabled || el.readOnly) return;
    const min = numberAttr(el, "min");
    const max = numberAttr(el, "max");
    const step = numberAttr(el, "step") ?? 1;
    const lo = min ?? -Infinity;
    const hi = max ?? Infinity;
    // 320px 走完整条阈值；手感按步长兜底，避免 0–1 的小数被拖飞。
    const perPx = scrubPerPx(lo, hi, step);
    active = {
      el,
      pointerId: e.pointerId,
      startX: e.clientX,
      startVal: Number(el.value) || 0,
      min: lo,
      max: hi,
      step,
      perPx,
      dragging: false,
      moved: false,
      focused: el === document.activeElement,
    };
    // 已经聚焦的框保留原生点击行为（定位光标、双击选词）；
    // 未聚焦时拦截默认聚焦，等抬起且没拖动再聚焦并全选，保证“单击=输入”。
    if (el !== document.activeElement) e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
  };

  const onMove = (e: PointerEvent) => {
    const a = active;
    if (!a || e.pointerId !== a.pointerId) return;
    const dx = e.clientX - a.startX;
    if (!a.dragging && Math.abs(dx) >= 3) {
      a.dragging = true;
      a.el.classList.add("is-scrubbing");
      document.body.classList.add("scrub-dragging");
      a.el.blur();
      showTip(a.el, a.el.value, a.min, a.max, a.step);
    }
    if (!a.dragging) return;
    e.preventDefault();
    const v = scrubValue(a.startVal, dx, { min: a.min, max: a.max, step: a.step }, a.perPx, e.shiftKey);
    if (Math.abs((Number(a.el.value) || 0) - v) < 1e-9) return;
    setNativeValue(a.el, formatScrub(v, a.step));
    a.el.dispatchEvent(new Event("input", { bubbles: true }));
    a.el.dispatchEvent(new Event("change", { bubbles: true }));
    showTip(a.el, formatScrub(v, a.step), a.min, a.max, a.step);
  };

  /** 文本态擦洗框的键盘：上下键按步长走，Esc/Enter 结束输入；过滤非数字字符。 */
  const onKeyDown = (e: KeyboardEvent) => {
    const el = scrubInput(e.target);
    if (!el) return;
    if (e.key === "Escape" || e.key === "Enter") {
      e.preventDefault();
      el.blur();
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const min = numberAttr(el, "min") ?? -Infinity;
      const max = numberAttr(el, "max") ?? Infinity;
      const step = numberAttr(el, "step") ?? 1;
      const dir = e.key === "ArrowUp" ? 1 : -1;
      const v = scrubWheel(Number(el.value) || 0, dir, { min, max, step }, e.shiftKey);
      setNativeValue(el, formatScrub(v, step));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    // 单字符输入只放行数字、负号、小数点与科学计数；导航/删除键长度为 1 的也放行。
    if (e.key.length === 1 && !/[0-9eE+\-.]/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
    }
  };

  /** 粘贴/输入法落字时清洗掉非数字字符，避免受控输入拿到 NaN。 */
  const onBeforeInput = (e: InputEvent) => {
    const el = scrubInput(e.target);
    if (!el || typeof e.data !== "string") return;
    if (!/[^0-9eE+\-.]/.test(e.data)) return;
    e.preventDefault();
    const clean = e.data.replace(/[^0-9eE+\-.]/g, "");
    if (!clean) return;
    el.setRangeText(clean, el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };


  const onWheel = (e: WheelEvent) => {
    const el = scrubInput(e.target);
    if (!el || el.disabled || el.readOnly) return;
    if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const min = numberAttr(el, "min") ?? 0;
    const max = numberAttr(el, "max") ?? Infinity;
    const step = numberAttr(el, "step") ?? 1;
    const dir = e.deltaY < 0 ? 1 : -1;
    const v = scrubWheel(Number(el.value) || 0, dir, { min, max, step }, e.shiftKey);
    if (Math.abs((Number(el.value) || 0) - v) > 1e-9) {
      e.preventDefault();
      setNativeValue(el, formatScrub(v, step));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };

  const onUp = (e: PointerEvent) => {
    const a = active;
    if (!a || e.pointerId !== a.pointerId) return;
    a.el.releasePointerCapture?.(e.pointerId);
    end(true);
  };

  const onCancel = () => end(false);

  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("beforeinput", onBeforeInput as EventListener, true);
  document.addEventListener("wheel", onWheel, { capture: true, passive: false });
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", onUp, true);
  document.addEventListener("pointercancel", onCancel, true);
  window.addEventListener("blur", onCancel);

  return () => {
    installed = false;
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("beforeinput", onBeforeInput as EventListener, true);
    document.removeEventListener("wheel", onWheel, true);
    document.removeEventListener("pointerdown", onDown, true);
    document.removeEventListener("pointermove", onMove, true);
    document.removeEventListener("pointerup", onUp, true);
    document.removeEventListener("pointercancel", onCancel, true);
    window.removeEventListener("blur", onCancel);
  };
}
