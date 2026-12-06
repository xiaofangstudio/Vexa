import { useMemo, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  FIND_KINDS,
  collectFindItems,
  defaultFind,
  findMatches,
  findResultLabel,
  findSummary,
  normalizeFind,
  type FindFilter,
  type FindItem,
} from "../core/findObjects";
import type { VexaDoc } from "../core/types";
import "./FindDialog.css";

interface Props {
  doc: VexaDoc;
  version: number;
  onClose: () => void;
  /** 选中一条结果 */
  onPick: (id: string) => void;
  /** 选中全部结果 */
  onPickAll: (ids: string[]) => void;
}

const KIND_ICON: Record<string, string> = {
  path: "路径",
  text: "文字",
  image: "图片",
  group: "组",
  symbol: "符号",
};

/**
 * 对象 > 查找…：按类型 / 名称 / 颜色 / 尺寸筛对象，点结果直接选中。
 * 只读文档，选中动作走壳层，撤销栈不受影响。
 */
export default function FindDialog({ doc, version, onClose, onPick, onPickAll }: Props) {
  const [raw, setRaw] = useState<FindFilter>(() => defaultFind());
  const filter = useMemo(() => normalizeFind(raw), [raw]);

  // version 进依赖：文档改了要重新算盒和颜色
  const items = useMemo(() => collectFindItems(doc), [doc, version]);
  const matches = useMemo(() => findMatches(items, filter), [items, filter]);

  const patch = (p: Partial<FindFilter>) => setRaw((f) => ({ ...f, ...p }));

  const row = (it: FindItem) => (
    <button
      type="button"
      key={it.id}
      className="fd-row"
      data-id={it.id}
      onClick={() => onPick(it.id)}
      title={`${it.name} · ${Math.round(it.box.w)} × ${Math.round(it.box.h)}`}
    >
      <span className="fd-kind">{KIND_ICON[it.kind] ?? it.kind}</span>
      <span className="fd-name" style={{ paddingLeft: it.depth * 10 }}>
        {it.name}
      </span>
      <span className="fd-dim">
        {Math.round(it.box.w)} × {Math.round(it.box.h)}
      </span>
      {it.hidden ? <span className="fd-flag">隐藏</span> : null}
      {it.locked ? <span className="fd-flag">锁定</span> : null}
    </button>
  );

  return (
    <FloatingWindow
      title="查找对象"
      subtitle={findResultLabel(items.length, matches.length)}
      width={440}
      minWidth={400}
      className="find-win"
      onClose={onClose}
      footer={
        <div className="fd-foot">
          <span>{findSummary(filter)}</span>
          <span className="fd-foot-btns">
            <button className="btn" onClick={() => setRaw(defaultFind())}>
              重置
            </button>
            <button
              className="btn btn-primary"
              disabled={matches.length === 0}
              onClick={() => onPickAll(matches.map((m) => m.id))}
            >
              全部选中（{matches.length}）
            </button>
          </span>
        </div>
      }
    >
      <div className="fd-body">
        <div className="fd-form">
          <label className="fd-field">
            <span>类型</span>
            <select
              id="fd-kind"
              value={filter.kind}
              onChange={(e) => patch({ kind: e.target.value as FindFilter["kind"] })}
            >
              {FIND_KINDS.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="fd-field">
            <span>名称</span>
            <input
              id="fd-name"
              type="text"
              value={raw.name}
              placeholder="包含这些字"
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          <label className="fd-field">
            <span>填充</span>
            <input
              id="fd-fill"
              type="text"
              value={raw.fill}
              placeholder="#RRGGBB"
              onChange={(e) => patch({ fill: e.target.value })}
            />
          </label>
          <label className="fd-field">
            <span>描边</span>
            <input
              id="fd-stroke"
              type="text"
              value={raw.stroke}
              placeholder="#RRGGBB"
              onChange={(e) => patch({ stroke: e.target.value })}
            />
          </label>
          <div className="fd-field fd-size">
            <span>宽</span>
            <input
              id="fd-minw"
              type="number"
              min={0}
              value={raw.minW || ""}
              placeholder="≥"
              onChange={(e) => patch({ minW: Number(e.target.value) })}
            />
            <i>–</i>
            <input
              id="fd-maxw"
              type="number"
              min={0}
              value={raw.maxW || ""}
              placeholder="≤"
              onChange={(e) => patch({ maxW: Number(e.target.value) })}
            />
          </div>
          <div className="fd-field fd-size">
            <span>高</span>
            <input
              id="fd-minh"
              type="number"
              min={0}
              value={raw.minH || ""}
              placeholder="≥"
              onChange={(e) => patch({ minH: Number(e.target.value) })}
            />
            <i>–</i>
            <input
              id="fd-maxh"
              type="number"
              min={0}
              value={raw.maxH || ""}
              placeholder="≤"
              onChange={(e) => patch({ maxH: Number(e.target.value) })}
            />
          </div>
          <label className="fd-check">
            <input
              id="fd-skip"
              type="checkbox"
              checked={filter.skipHidden}
              onChange={(e) => patch({ skipHidden: e.target.checked })}
            />
            跳过隐藏对象
          </label>
        </div>

        <div className="fd-list" id="fd-list">
          {matches.length ? (
            matches.slice(0, 200).map(row)
          ) : (
            <div className="fd-empty" id="fd-empty">
              {items.length ? "没有符合条件的对象" : "文档里还没有对象"}
            </div>
          )}
          {matches.length > 200 ? <div className="fd-more">只列出前 200 个，全部选中仍按 {matches.length} 个算</div> : null}
        </div>
      </div>
    </FloatingWindow>
  );
}
