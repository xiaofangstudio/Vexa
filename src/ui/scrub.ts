import { commitScrub, evalExpr, formatScrub, parseScrub, scrubPerPx, scrubValue, scrubWheel } from "../core/scrubValue";
/** 全局数值擦洗：单击输入、按住左右拖动改值；带 min/max/step 阈值夹紧。
 *
 * 页面里所有 `input[data-scrub]`、以及任何同时带 min/max 的原生数字框都自动具备该行为，
 * 不需要逐个组件包一层。指针移动 3px 后才进入拖动，避免“想点一下输入”被误判成擦洗。
 * 键入落值统一走 `commitScrub`：量化 + 夹紧；解析不出来就回退到最后一次有效值。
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
  // 编辑期 number 框会临时切成 text，这里用标记记住它仍是擦洗框。
  if (el.dataset.scrubType === "number") return el;
  if (el.type === "number" && numberAttr(el, "min") != null && numberAttr(el, "max") != null) return el;
  return null;
};

/** React 受控输入必须走原型 setter，直接赋 value 不会触发 onChange。 */
const setNativeValue = (el: HTMLInputElement, value: string) => {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  if (desc?.set) desc.set.call(el, value);
  else el.value = value;
};

/** 写值：`change` 可关。擦洗过程中只发 input 做实时预览，松手才补一次 change，
 *  这样一次拖动在撤销栈里只留一步，不会滚出几十条历史。 */
const writeValue = (el: HTMLInputElement, value: number, step: number, withChange = true) => {
  const text = formatScrub(value, step);
  if (el.value === text) return;
  setNativeValue(el, text);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  if (withChange) el.dispatchEvent(new Event("change", { bubbles: true }));
};

const rangeOf = (el: HTMLInputElement) => ({
  min: numberAttr(el, "min") ?? -Infinity,
  max: numberAttr(el, "max") ?? Infinity,
  step: numberAttr(el, "step") ?? 1,
});

/** 同组数值框：先找到最近一节，再顺着往上爬到「再加一层也不会多出别的区块」为止。
 *  这样 X/Y 这种一行两格不会互相弹回来，Tab 会从 X 走到 Y 再走到下一行的 W、H，
 *  但爬到弹窗 / 面板边界就停住，不会窜到画布另一边去。 */
const CHAIN_SELECTOR = 'input[data-scrub], input[type="number"][min][max]';
const collectChain = (node: HTMLElement) =>
  Array.from(node.querySelectorAll<HTMLInputElement>(CHAIN_SELECTOR)).filter(
    (f) => !f.disabled && !f.readOnly && f.offsetParent !== null,
  );
const chainOf = (el: HTMLInputElement): HTMLInputElement[] => {
  let node: HTMLElement | null = el.parentElement;
  let list: HTMLInputElement[] = [];
  while (node) {
    list = collectChain(node);
    if (list.length > 1) break;
    node = node.parentElement;
  }
  if (!node) return [];
  while (node.parentElement && node.parentElement !== document.body) {
    const up = collectChain(node.parentElement);
    if (up.length <= list.length) break;
    node = node.parentElement;
    list = up;
  }
  return list;
};

let installed = false;

// 键盘长按连发的节流状态：同一方向的连击越久，单次步进越大。
let keyStreak = 0;
let keyAt = 0;
let keyDir = 0;
/** 低配机 / 远程桌面里系统可能不发 key repeat，这里自己补一个长按连发。 */
let holdTimer: number | null = null;
let holdIv: number | null = null;

export function installScrub(): () => void {
  if (installed) return () => {};
  installed = true;

  /** 每个框最后一次有效文本；Esc 与非法输入的兜底。 */
  const lastValid = new WeakMap<HTMLInputElement, string>();
  /** 上一格的值：Alt+单击用它回退（比撤销栈更近、更准）。 */
  const prevValid = new WeakMap<HTMLInputElement, string>();

  const remember = (el: HTMLInputElement) => {
    const r = rangeOf(el);
    const rawText = el.value;
    const v = commitScrub(rawText, r);
    if (v != null) lastValid.set(el, formatScrub(v, r.step));
  };

  const revert = (el: HTMLInputElement) => {
    const r = rangeOf(el);
    const prev = lastValid.get(el);
    const fallback = prev ?? formatScrub(commitScrub(el.value, r) ?? r.min, r.step);
    setNativeValue(el, fallback);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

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
    focused: boolean;
    /** 已累计的「等效像素」行程：速度倍率变化时不跳值。 */
    accPx: number;
    /** 上一次移动的原始 dx 与时间戳，用来算拖动速度。 */
    lastDx: number;
    lastT: number;
  } | null = null;

  let tip: HTMLDivElement | null = null;
  const hideTip = () => {
    if (tip) tip.classList.remove("is-on");
  };
  /** 数值单位：优先 `data-unit`，其次 aria-label，再按字段名关键词推断；都没有就不写。
   *  角度类显示 °，不透明度 / 缩放 / 强度类显示 %，长度类一律不带（px 是隐含单位）。 */
  const UNIT_RULES: Array<[RegExp, string]> = [
    [/角度|旋转|倾斜|斜切|方向/, "°"],
    [/不透明|透明度|强度|缩放|百分比|比例/, "%"],
  ];
  const unitOf = (el: HTMLInputElement) => {
    const explicit = el.getAttribute("data-unit");
    if (explicit != null) return explicit;
    const label = el.getAttribute("aria-label") ?? "";
    if (label) {
      const hit = label.match(/(°|%|px)\s*$/);
      if (hit) return hit[1];
    }
    const fieldLabel =
      el.closest("label")?.querySelector("span")?.textContent?.trim() ?? label;
    if (!fieldLabel) return "";
    for (const [re, unit] of UNIT_RULES) if (re.test(fieldLabel)) return unit;
    return "";
  };

  const showTip = (
    el: HTMLInputElement,
    value: string,
    min: number,
    max: number,
    step: number,
    mods?: { shift: boolean; fine: boolean; snap?: boolean },
    limit?: "min" | "max",
    at?: { x: number; y: number },
  ) => {
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "scrub-tip";
      tip.innerHTML = "<b></b><i></i>";
      document.body.appendChild(tip);
    }
    const b = tip.querySelector("b")!;
    const i = tip.querySelector("i")!;
    const unit = unitOf(el);
    b.textContent = unit ? `${value}${unit}` : value;
    // 第二行给「范围 + 步长 + 当前倍率」，拖的时候心里有数，不用去猜一像素走多少。
    const stepText = formatScrub(step, step);
    const boost = mods?.shift ? " · Shift ×10" : mods?.fine ? " · Alt ÷10" : mods?.snap ? " · Ctrl 吸附整十" : "";
    i.textContent = `范围 ${formatScrub(min, step)} – ${formatScrub(max, step)} · 步长 ${stepText}${boost}`;
    const r = el.getBoundingClientRect();
    tip.classList.add("is-on");
    // 拖动时气泡跟着指针走（右下 14/18），不再压住字段上方的标签；其余情况居中在字段上方。
    const half = (tip.offsetWidth || 110) / 2;
    const hh = tip.offsetHeight || 48;
    const left = Math.min(
      Math.max(at ? at.x + 14 + half : r.left + r.width / 2, half + 8),
      window.innerWidth - half - 8,
    );
    const below = at ? true : r.top < hh + 16;
    const top = at ? Math.min(at.y + 18, window.innerHeight - hh - 8) : below ? r.bottom + 12 : r.top - 10;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    tip.classList.toggle("is-below", below);
    // 顶到阈值时把气泡点一下，明说「已经到头了」，免得用户以为还能再拖。
    tip.classList.toggle("is-limit", !!limit);
    if (limit) i.textContent += limit === "max" ? " · 已到上限" : " · 已到下限";
  };

  const focusAndSelect = (el: HTMLInputElement) => {
    setTimeout(() => {
      if (el.isConnected) {
        el.focus();
        el.select();
      }
    }, 0);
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
      remember(a.el);
      // 拖动期间只发过 input，这里补一次 change：撤销栈里这一步才成立。
      if (a.el.value !== formatScrub(a.startVal, a.step)) {
        a.el.dispatchEvent(new Event("change", { bubbles: true }));
        prevValid.set(a.el, formatScrub(a.startVal, a.step));
      }
      focusAndSelect(a.el);
      return;
    }
    // 等到本轮 click 默认动作之后再聚焦并全选，否则光标会被 click 重新落到点击点。
    if (commitFocus && !a.focused) focusAndSelect(a.el);
  };

  const onDown = (e: PointerEvent) => {
    const el = scrubInput(e.target);
    if (!el || e.button !== 0 || el.disabled || el.readOnly) return;
    // Alt+单击：把这一格退回上一次的有效值，改崩了不用去按 Ctrl+Z。
    if (e.altKey) {
      const prev = prevValid.get(el);
      if (prev != null && prev !== el.value) {
        e.preventDefault();
        const r = rangeOf(el);
        const v = commitScrub(prev, r);
        if (v != null) writeValue(el, v, r.step);
        remember(el);
        showTip(el, formatScrub(v ?? 0, r.step), r.min, r.max, r.step);
        if (tipHide != null) window.clearTimeout(tipHide);
        tipHide = window.setTimeout(() => { tipHide = null; hideTip(); }, 1000);
        return;
      }
      if (prev != null) {
        e.preventDefault();
        return;
      }
    }
    const min = numberAttr(el, "min");
    const max = numberAttr(el, "max");
    const step = numberAttr(el, "step") ?? 1;
    const lo = min ?? -Infinity;
    const hi = max ?? Infinity;
    // 320px 走完整条阈值；手感按步长兜底，避免 0–1 的小数被拖飞。
    const perPx = scrubPerPx(lo, hi, step);
    const start = commitScrub(el.value, { min: lo, max: hi, step });
    active = {
      el,
      pointerId: e.pointerId,
      startX: e.clientX,
      startVal: start ?? (lo === -Infinity ? 0 : lo),
      min: lo,
      max: hi,
      step,
      perPx,
      dragging: false,
      focused: el === document.activeElement,
      accPx: 0,
      lastDx: 0,
      lastT: e.timeStamp,
    };
    remember(el);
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
    // 速度自适应：快拖放大行程、慢拖自动变细，避免长距离要反复回手。
    // 用「等效像素」累加，倍率切换那一刻不会跳值。
    const dPx = dx - a.lastDx;
    const dt = Math.max(8, e.timeStamp - a.lastT);
    a.lastDx = dx;
    a.lastT = e.timeStamp;
    const speed = Math.abs(dPx) / dt; // px/ms
    const gain = speed >= 1.2 ? 2.5 : speed >= 0.5 ? 1.5 : speed <= 0.08 ? 0.4 : 1;
    a.accPx += dPx * gain;
    const raw = scrubValue(a.startVal, a.accPx, { min: a.min, max: a.max, step: a.step }, a.perPx, {
      shift: e.shiftKey,
      fine: e.altKey,
      snap: e.ctrlKey || e.metaKey,
    });
    // 磁吸零点：擦过 0 时吸附到正 0，避免停在 0.7 这种脏值；Alt 精调时关掉磁吸。
    const v = !e.altKey && a.min <= 0 && a.max >= 0 && raw !== 0 && Math.abs(raw) <= a.step * 1.5 ? 0 : raw;
    writeValue(a.el, v, a.step, false);
    const limit = v <= a.min ? "min" : v >= a.max ? "max" : undefined;
    showTip(a.el, formatScrub(v, a.step), a.min, a.max, a.step, { shift: e.shiftKey, fine: e.altKey, snap: e.ctrlKey || e.metaKey }, limit, { x: e.clientX, y: e.clientY });
  };

  /** 按步长走 n 个：键按与自补连发共用同一条路径，量化/夹紧只走一处。 */
  const nudge = (
    el: HTMLInputElement,
    r: { min: number; max: number; step: number },
    dir: 1 | -1,
    mult: number,
    mods: { shift: boolean; fine: boolean },
  ) => {
    let v = commitScrub(el.value, r) ?? r.min;
    for (let i = 0; i < mult; i++) v = scrubWheel(v, dir, r, mods);
    writeValue(el, v, r.step);
    remember(el);
  };
  const stopHold = () => {
    if (holdTimer != null) { window.clearTimeout(holdTimer); holdTimer = null; }
    if (holdIv != null) { window.clearInterval(holdIv); holdIv = null; }
  };
  /** 550ms 后自己接管连发：系统不发 key repeat 也能一直走，速度随按住时长分档。 */
  const armHold = (
    el: HTMLInputElement,
    r: { min: number; max: number; step: number },
    dir: 1 | -1,
    page: boolean,
    mods: { shift: boolean; fine: boolean },
  ) => {
    stopHold();
    const start = Date.now();
    holdTimer = window.setTimeout(() => {
      holdTimer = null;
      holdIv = window.setInterval(() => {
        if (document.activeElement !== el) { stopHold(); return; }
        const ticks = Math.floor((Date.now() - start - 550) / 55);
        const accel = ticks >= 40 ? 20 : ticks >= 24 ? 10 : ticks >= 12 ? 4 : ticks >= 6 ? 2 : 1;
        nudge(el, r, dir, (page ? 10 : 1) * accel, mods);
      }, 55);
    }, 550);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key.startsWith("Arrow") || e.key.startsWith("Page")) stopHold();
  };

  /** 键盘：上下键按步长走（Shift ×10 / Alt ÷10），Enter 落值并退出，Esc 回退。 */
  const onKeyDown = (e: KeyboardEvent) => {
    // 中文输入法组合中完全不接管按键：否则选词的 ↑↓、上屏的空格会被当成步进/落值。
    if (e.isComposing || e.keyCode === 229) return;
    // 拖动中按 Esc 直接放弃这一把，值回到按下那一刻。
    if (active?.dragging && (e.key === "Escape" || e.keyCode === 27)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const a = active;
      writeValue(a.el, a.startVal, a.step);
      a.el.classList.remove("is-scrubbing");
      document.body.classList.remove("scrub-dragging");
      hideTip();
      active = null;
      remember(a.el);
      a.el.releasePointerCapture?.(a.pointerId);
      focusAndSelect(a.el);
      return;
    }
    const el = scrubInput(e.target);
    if (!el) return;
    if (e.key === "Enter") {
      // 先落值：blur 会走 onBlur 的解析与夹紧；能留在同组里就接着选下一格的手指位（全选当前值）。
      e.preventDefault();
      el.blur();
      focusAndSelect(el);
      return;
    }
    // Tab / Shift+Tab 在同组数值框之间推动，并把当前格的键入当离焦落值处理。
    if (e.key === "Tab") {
      const list = chainOf(el);
      const i = list.indexOf(el);
      if (i < 0 || list.length < 2) return;
      e.preventDefault();
      el.blur();
      const next = e.shiftKey ? list[(i - 1 + list.length) % list.length] : list[(i + 1) % list.length];
      remember(next);
      next.focus();
      next.select();
      // 长面板里 Tab 过去可能还在视口外：滚到最近边并闪一下，眼睛能跟上。
      next.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      next.classList.remove("is-flash");
      void next.offsetWidth;
      next.classList.add("is-flash");
      window.setTimeout(() => next.classList.remove("is-flash"), 460);
      return;
    }
    if (e.key === "Escape") {
      // 只有这一格真的被改动过才吃掉 Esc：先撤销键入，不关弹窗；没改过就放行给弹窗关窗。
      const base = lastValid.get(el);
      if (base == null || el.value === base) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      revert(el);
      el.blur();
      return;
    }
    // 删除到空：保留空态，不让受控组件把 "" 变成 0；失焦时再回退到最后一次有效值。
    if (e.key === "Backspace" || e.key === "Delete") {
      const len = el.value.length;
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? len;
      const all = el.type === "number" ? len <= 1 : start === 0 && end >= len;
      if (all && len > 0) {
        e.preventDefault();
        setNativeValue(el, "");
      }
      return;
    }
    // Home / End 直接跳阈值两端：改大范围时不用一路拖。
    if (e.key === "Home" || e.key === "End") {
      const r = rangeOf(el);
      if (!Number.isFinite(r.min) || !Number.isFinite(r.max)) return;
      e.preventDefault();
      writeValue(el, e.key === "Home" ? r.min : r.max, r.step);
      remember(el);
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const r = rangeOf(el);
      const dir: 1 | -1 = e.key === "ArrowUp" || e.key === "PageUp" ? 1 : -1;
      const page = e.key === "PageUp" || e.key === "PageDown";
      // 连按加速：按住不放时 6/12/24 次后逐级 ×2 / ×4 / ×10，一次长按能从 0 跑到 1000。
      const now = Date.now();
      if (e.repeat && keyDir === dir && now - keyAt < 600) keyStreak += 1;
      else keyStreak = 0;
      keyAt = now;
      keyDir = dir;
      if (e.repeat) stopHold();
      const accel = keyStreak >= 40 ? 20 : keyStreak >= 24 ? 10 : keyStreak >= 12 ? 4 : keyStreak >= 6 ? 2 : 1;
      nudge(el, r, dir, (page ? 10 : 1) * accel, { shift: e.shiftKey, fine: e.altKey });
      // 系统不发 repeat 时（部分远程桌面 / 低配环境）550ms 后自己接管连发。
      if (!e.repeat) armHold(el, r, dir, page, { shift: e.shiftKey, fine: e.altKey });
      return;
    }
    // 单字符输入只放行数字、负号、小数点与科学计数；导航/删除键长度为 1 的也放行。
    if (e.key.length === 1 && !/[0-9eE+\-.]/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
    }
  };

  /** 粘贴/输入法落字时清洗：全角数字与符号先转半角，余下非法字符剔除。
   *  number 类型不支持 setRangeText（会抛 InvalidStateError），交给原生过滤。 */
  const onBeforeInput = (e: InputEvent) => {
    // 组合输入（拼音/五笔的候选串）先放行，等 compositionend 再统一清洗。
    if (e.isComposing) return;
    const el = scrubInput(e.target);
    if (!el || typeof e.data !== "string" || e.data === "") return;
    if (el.type !== "text" && el.type !== "search" && el.type !== "tel") return;
    const normalized = e.data
      .replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/[\uFF0D\u2212]/g, "-")
      .replace(/[\uFF0E\u3002]/g, ".")
      .replace(/[×✕✖]/g, "*")
      .replace(/[÷／]/g, "/");
    // 放行 + - * / ( )：数值框现在支持四则表达式，键入期先原样留着。
    const clean = normalized.replace(/[^0-9eE+\-.*/()]/g, "");
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const nextText = el.value.slice(0, start) + clean + el.value.slice(end);
    // 表达式（含 * / 括号）不能交给受控组件：Number("60*2") 是 NaN，会把整格清空。
    // 这类键入先只写进 DOM，等离焦/Enter 时由 commitScrub 求值后一次性回写。
    const isExpr = /[*/()]/.test(clean) || /[*/()]/.test(nextText);
    if (isExpr) {
      e.preventDefault();
      if (!clean) return;
      el.setRangeText(clean, start, end, "end");
      return;
    }
    if (clean === e.data) return;
    e.preventDefault();
    if (!clean) return;
    el.setRangeText(clean, start, end, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  /** 组合输入结束：把全角数字、中文减号、句号统一成半角，再交给受控组件。 */
  const onCompositionEnd = (e: CompositionEvent) => {
    const el = scrubInput(e.target);
    if (!el || el.type === "number") return;
    const raw = el.value;
    const clean = raw
      .replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/[\uFF0D\u2212]/g, "-")
      .replace(/[\uFF0E\u3002]/g, ".")
      .replace(/[^0-9eE+\-.]/g, "");
    if (clean === raw) return;
    el.setRangeText(clean, 0, raw.length, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  /** 失焦落值：清空或乱码回退旧值，合法值量化夹紧；值有变化才回写，避免打成无谓改动。 */
  const onBlur = (e: FocusEvent) => {
    const el = scrubInput(e.target);
    if (!el) return;
    const r = rangeOf(el);
    const rawText = el.value;
    const before = lastValid.get(el);
    const v = commitScrub(rawText, r);
    if (v == null) {
      revert(el);
      restoreType(el);
      return;
    }
    const text = formatScrub(v, r.step);
    if (text !== el.value) writeValue(el, v, r.step);
    // 键入超界：夹紧后立刻说一声「已到上限/下限」，别让人以为是输入没生效。
    const typed = evalExpr(rawText) ?? parseScrub(rawText);
    if (typed != null && (typed < r.min || typed > r.max)) {
      const side = typed < r.min ? "min" : "max";
      showTip(el, formatScrub(v, r.step), r.min, r.max, r.step, undefined, side);
      if (tipHide != null) window.clearTimeout(tipHide);
      tipHide = window.setTimeout(() => { tipHide = null; hideTip(); }, 1100);
    }
    if (before != null && before !== text) prevValid.set(el, before);
    lastValid.set(el, text);
    restoreType(el);
  };

  let menu: HTMLDivElement | null = null;
  const closeMenu = (focusBack?: HTMLInputElement) => {
    if (menu) {
      menu.remove();
      menu = null;
    }
    if (focusBack?.isConnected) focusBack.focus();
  };
  /** 右键菜单：把「归零 / 到最小 / 到最大 / 复制」这些常用动作放到手边。 */
  const openMenu = (el: HTMLInputElement, x: number, y: number) => {
    closeMenu();
    const r = rangeOf(el);
    const items: Array<[string, string, () => void]> = [];
    if (Number.isFinite(r.min) && Number.isFinite(r.max)) {
      items.push(["min", `设为最小 ${formatScrub(r.min, r.step)}`, () => writeValue(el, r.min, r.step)]);
      items.push(["max", `设为最大 ${formatScrub(r.max, r.step)}`, () => writeValue(el, r.max, r.step)]);
    }
    if (r.min <= 0 && r.max >= 0) items.push(["zero", "归零", () => writeValue(el, 0, r.step)]);
    items.push(["copy", "复制数值", () => void navigator.clipboard?.writeText(el.value)]);
    items.push(["paste", "粘贴数值", () => void navigator.clipboard?.readText().then((t) => {
      const v = commitScrub(t, r);
      if (v != null) writeValue(el, v, r.step);
    }).catch(() => {})]);
    menu = document.createElement("div");
    menu.className = "scrub-menu";
    menu.setAttribute("role", "menu");
    menu.tabIndex = -1;
    for (const [act, label, run] of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scrub-menu-item";
      btn.dataset.act = act;
      btn.setAttribute("role", "menuitem");
      btn.tabIndex = -1;
      btn.textContent = label;
      btn.addEventListener("click", () => {
        run();
        remember(el);
        closeMenu(el);
      });
      menu.appendChild(btn);
    }
    document.body.appendChild(menu);
    const w = menu.offsetWidth || 132;
    const h = menu.offsetHeight || 120;
    menu.style.left = `${Math.round(Math.min(x, window.innerWidth - w - 8))}px`;
    menu.style.top = `${Math.round(Math.min(y, window.innerHeight - h - 8))}px`;
    // 键盘也能用：↑↓ 选、Enter 执行、Esc 关掉并把焦点还给字段。
    const rows = Array.from(menu.querySelectorAll<HTMLButtonElement>(".scrub-menu-item"));
    const focusAt = (i: number) => {
      if (!rows.length) return;
      rows[(i + rows.length) % rows.length].focus();
    };
    menu.addEventListener("keydown", (ev) => {
      const cur = rows.indexOf(document.activeElement as HTMLButtonElement);
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        ev.stopPropagation();
        if (cur < 0) focusAt(ev.key === "ArrowDown" ? 0 : rows.length - 1);
        else focusAt(ev.key === "ArrowDown" ? cur + 1 : cur - 1);
        return;
      }
      if (ev.key === "Home" || ev.key === "End") {
        ev.preventDefault();
        ev.stopPropagation();
        focusAt(ev.key === "Home" ? 0 : rows.length - 1);
        return;
      }
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        closeMenu(el);
        return;
      }
      // 自己接管 Enter / 空格：远程桌面里原生按钮的键盘激活偶尔不触发 click。
      if ((ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") && cur >= 0) {
        ev.preventDefault();
        ev.stopPropagation();
        rows[cur].click();
        return;
      }
      if (ev.key === "Tab") closeMenu(el);
    });
    menu.focus();
  };

  const onContextMenu = (e: MouseEvent) => {
    const el = scrubInput(e.target);
    if (!el || el.disabled || el.readOnly) return;
    e.preventDefault();
    e.stopPropagation();
    openMenu(el, e.clientX, e.clientY);
  };

  const onDocDown = (e: PointerEvent) => {
    if (menu && !(e.target as HTMLElement)?.closest?.(".scrub-menu")) closeMenu();
  };

  /** 聚焦时把 number 框临切成 text：number 框塞不进 "60*2" 这种表达式，切完就能算。 */
  const useTextWhileEditing = (el: HTMLInputElement) => {
    if (el.type !== "number") return;
    el.dataset.scrubType = "number";
    el.type = "text";
    el.inputMode = "decimal";
  };
  const restoreType = (el: HTMLInputElement) => {
    if (el.dataset.scrubType !== "number") return;
    delete el.dataset.scrubType;
    el.removeAttribute("inputMode");
    el.type = "number";
  };

  // 悬停 480ms 给一条静态提示：这个格子能拖、能输、还能算，不用先试错。
  let hoverTimer = 0;
  const onHoverIn = (e: PointerEvent) => {
    const el = scrubInput(e.target);
    if (!el || active || el === document.activeElement) return;
    window.clearTimeout(hoverTimer);
    hoverTimer = window.setTimeout(() => {
      if (!el.isConnected || active || el === document.activeElement) return;
      const r = rangeOf(el);
      showTip(el, el.value, r.min, r.max, r.step);
      const i = tip?.querySelector("i");
      if (i) i.textContent = "拖动改值 · 单击输入 · 支持 60*2 这类算式";
    }, 480);
  };
  const onHoverOut = () => {
    window.clearTimeout(hoverTimer);
    if (!active) hideTip();
  };

  const onFocusIn = (e: FocusEvent) => {
    const el = scrubInput(e.target);
    if (!el) return;
    remember(el);
    useTextWhileEditing(el);
  };

  // 触控板的小增量先攒着，攒过一个格才走一步；鼠标滚轮一格照旧一步。
  let wheelAcc = 0;
  let wheelEl: HTMLInputElement | null = null;
  let wheelHide: number | null = null;
  let tipHide: number | null = null;
  const onWheel = (e: WheelEvent) => {
    const el = scrubInput(e.target);
    if (!el || el.disabled || el.readOnly) return;
    if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    if (el !== wheelEl) {
      wheelEl = el;
      wheelAcc = 0;
    }
    wheelAcc += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    const threshold = e.deltaMode === 1 ? 40 : 40;
    if (Math.abs(wheelAcc) < threshold) {
      e.preventDefault();
      return;
    }
    const dir = wheelAcc < 0 ? 1 : -1;
    wheelAcc = 0;
    const r = rangeOf(el);
    const cur = commitScrub(el.value, r) ?? r.min;
    const v = scrubWheel(cur, dir, r, { shift: e.shiftKey, fine: e.altKey });
    if (Math.abs(cur - v) > 1e-9) {
      e.preventDefault();
      writeValue(el, v, r.step);
      remember(el);
    } else {
      e.preventDefault();
    }
    // 滚轮也给自己一句反馈：值、范围、步长，900ms 后自动收。
    const limit = v <= r.min ? "min" : v >= r.max ? "max" : undefined;
    showTip(el, formatScrub(v, r.step), r.min, r.max, r.step, { shift: e.shiftKey, fine: e.altKey }, limit);
    if (wheelHide != null) window.clearTimeout(wheelHide);
    wheelHide = window.setTimeout(() => { wheelHide = null; hideTip(); }, 900);
  };

  const onUp = (e: PointerEvent) => {
    const a = active;
    if (!a || e.pointerId !== a.pointerId) return;
    a.el.releasePointerCapture?.(e.pointerId);
    end(true);
  };

  /** 切走窗口 / 指针被系统取消：拖动中把这一步提交掉，键入中先按当前文本落值再退出。
   *  否则拖到一半 Alt+Tab 会留下 `scrub-dragging` 的死状态，全窗口卡在左右箭头光标上。 */
  const onAbort = () => {
    stopHold();
    const a = active;
    if (!a) return;
    if (a.dragging) {
      end(true);
      return;
    }
    const v = commitScrub(a.el.value, { min: a.min, max: a.max, step: a.step });
    writeValue(a.el, v ?? a.startVal, a.step);
    end(false);
  };

  // 挂在 window 捕获阶段：比弹窗自己的 Esc 关窗更早拿到，撤销键入后 stopImmediatePropagation 才拦得住。
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  document.addEventListener("beforeinput", onBeforeInput as EventListener, true);
  document.addEventListener("wheel", onWheel, { capture: true, passive: false });
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", onUp, true);
  document.addEventListener("pointercancel", onAbort, true);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("pointerover", onHoverIn, true);
  document.addEventListener("pointerout", onHoverOut, true);
  document.addEventListener("blur", onBlur, true);
  document.addEventListener("compositionend", onCompositionEnd as EventListener, true);
  document.addEventListener("contextmenu", onContextMenu, true);
  window.addEventListener("pointerdown", onDocDown, true);
  window.addEventListener("blur", onAbort);

  return () => {
    installed = false;
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    stopHold();
    document.removeEventListener("beforeinput", onBeforeInput as EventListener, true);
    document.removeEventListener("wheel", onWheel, true);
    document.removeEventListener("pointerdown", onDown, true);
    document.removeEventListener("pointermove", onMove, true);
    document.removeEventListener("pointerup", onUp, true);
    document.removeEventListener("pointercancel", onAbort, true);
    document.removeEventListener("focusin", onFocusIn, true);
    document.removeEventListener("pointerover", onHoverIn, true);
    document.removeEventListener("pointerout", onHoverOut, true);
    document.removeEventListener("blur", onBlur, true);
    document.removeEventListener("compositionend", onCompositionEnd as EventListener, true);
    document.removeEventListener("contextmenu", onContextMenu, true);
    window.removeEventListener("pointerdown", onDocDown, true);
    window.removeEventListener("blur", onAbort);
    closeMenu();
  };
}
