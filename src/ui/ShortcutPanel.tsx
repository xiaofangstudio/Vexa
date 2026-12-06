import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  SHORTCUTS,
  conflictIdSet,
  emptyHint,
  filterShortcuts,
  formatKeys,
  groupShortcuts,
  normalizeQuery,
  resultLabel,
  type ShortcutRow,
} from "../core/shortcuts";
import "./ShortcutPanel.css";

interface Props {
  onClose: () => void;
}

/**
 * 键盘快捷键面板（编辑 > 键盘快捷键…，Ctrl+Alt+K）。
 * 只读清单：搜动作名 / 按键 / 分组，按 Illustrator 的分组顺序排列。
 */
export default function ShortcutPanel({ onClose }: Props) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const queryRef = useRef("");

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  // Esc 先清搜索，再关窗：FloatingWindow 的 Esc 是 passive effect（比这里晚注册），
  // 所以用 layout effect + 捕获阶段抢在前面，阻止它把整窗关掉。
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.keyCode !== 27) return;
      if (!queryRef.current) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      queryRef.current = "";
      setQuery("");
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  const shown = useMemo(() => filterShortcuts(SHORTCUTS, query), [query]);
  const groups = useMemo(() => groupShortcuts(shown), [shown]);
  const conflicts = useMemo(() => conflictIdSet(SHORTCUTS), []);
  const total = SHORTCUTS.length;

  const renderKeys = (row: ShortcutRow) => (
    <span className="sc-keys" id={`sc-keys-${row.id}`}>
      {row.keys.map((k, i) => (
        <span key={`${row.id}-${i}`}>
          {i > 0 && <i className="sc-plus">+</i>}
          <kbd className="sc-key">{k}</kbd>
        </span>
      ))}
    </span>
  );

  return (
    <FloatingWindow
      title="键盘快捷键"
      subtitle={resultLabel(total, shown.length)}
      width={520}
      minWidth={420}
      className="shortcut-win"
      onClose={onClose}
    >
      <div className="sc-body">
        <div className="sc-search">
          <input
            ref={inputRef}
            id="sc-search"
            className="sc-input"
            type="text"
            value={query}
            placeholder="搜索动作、按键或分组，例如「编组」「Ctrl+Shift」"
            aria-label="搜索快捷键"
            onChange={(e) => {
              queryRef.current = e.target.value;
              setQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && normalizeQuery(query)) {
                e.stopPropagation();
                e.preventDefault();
                setQuery("");
              }
            }}
          />
          {query ? (
            <button className="sc-clear" onClick={() => setQuery("")} aria-label="清空搜索">
              清空
            </button>
          ) : null}
        </div>

        <div className="sc-list" id="sc-list">
          {groups.length === 0 ? (
            <div className="sc-empty" id="sc-empty">
              {emptyHint(query)}
            </div>
          ) : (
            groups.map((g) => (
              <div className="sc-group" key={g.scope} data-scope={g.scope}>
                <div className="sc-group-head">
                  {g.scope}
                  <span className="sc-group-count">{g.rows.length}</span>
                </div>
                {g.rows.map((row) => (
                  <div className="sc-row" key={row.id} data-id={row.id} id={`sc-row-${row.id}`}>
                    <span className="sc-label" title={row.note || formatKeys(row.keys)}>
                      {row.label}
                      {row.note ? <span className="sc-note">{row.note}</span> : null}
                    </span>
                    {conflicts.has(row.id) ? <span className="sc-badge">冲突</span> : null}
                    {renderKeys(row)}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="sc-foot">
          <span>共 {total} 条，两侧按键与菜单里显示的保持一致</span>
          <span className="sc-foot-tip">Esc 关闭</span>
        </div>
      </div>
    </FloatingWindow>
  );
}
