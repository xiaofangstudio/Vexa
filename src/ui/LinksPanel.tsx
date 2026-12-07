import { useMemo, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  collectLinks,
  filterLinks,
  linkEmptyText,
  linkKindLabel,
  linkResultLabel,
  linkRowText,
  linkStatusLabel,
  linkSummary,
  type LinkItem,
} from "../core/links";
import type { VexaDoc } from "../core/types";
import "./LinksPanel.css";

interface Props {
  doc: VexaDoc;
  version: number;
  selected: string[];
  onClose: () => void;
  /** 点一行：选中该对象 */
  onPick: (id: string) => void;
  /** 定位：选中并缩放到该对象 */
  onLocate: (id: string) => void;
}

/** 窗口 > 链接：文档里所有位图 / 符号实例的清单，可直接选中与定位。 */
export default function LinksPanel({ doc, version, selected, onClose, onPick, onLocate }: Props) {
  const [q, setQ] = useState("");

  const items = useMemo(() => collectLinks(doc), [doc, version]);
  const shown = useMemo(() => filterLinks(items, q), [items, q]);

  const row = (it: LinkItem) => (
    <div
      key={it.id}
      className={"lk-row" + (selected.includes(it.id) ? " is-on" : "")}
      data-id={it.id}
      role="button"
      tabIndex={0}
      title={linkRowText(it)}
      onClick={() => onPick(it.id)}
      onDoubleClick={() => onLocate(it.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onLocate(it.id);
      }}
    >
      <span className={"lk-kind is-" + it.kind}>{linkKindLabel(it.kind)}</span>
      <span className="lk-name">{it.name}</span>
      <span className="lk-dim">
        {Math.round(it.box.w)} × {Math.round(it.box.h)}
      </span>
      <span className={"lk-status is-" + it.status}>{linkStatusLabel(it)}</span>
      <button
        type="button"
        className="lk-locate"
        title="选中并定位到该对象"
        onClick={(e) => {
          e.stopPropagation();
          onLocate(it.id);
        }}
      >
        定位
      </button>
    </div>
  );

  return (
    <FloatingWindow
      title="链接"
      subtitle={linkResultLabel(items.length, shown.length)}
      width={520}
      minWidth={460}
      className="links-win"
      onClose={onClose}
      footer={
        <div className="lk-foot">
          <span>{linkSummary(items)}</span>
          <span className="lk-foot-hint">单击选中 · 双击定位 · Esc 关闭</span>
        </div>
      }
    >
      <div className="lk-body">
        <label className="lk-search">
          <input
            id="lk-search"
            type="text"
            value={q}
            placeholder="按名称 / 类型 / 状态搜索"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="lk-head">
          <span>类型</span>
          <span>名称</span>
          <span>尺寸</span>
          <span>状态</span>
          <span />
        </div>
        <div className="lk-list" id="lk-list">
          {shown.length ? (
            shown.slice(0, 300).map(row)
          ) : (
            <div className="lk-empty" id="lk-empty">
              {linkEmptyText(items.length)}
            </div>
          )}
        </div>
      </div>
    </FloatingWindow>
  );
}
