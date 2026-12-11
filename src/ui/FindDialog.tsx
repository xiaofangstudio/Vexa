import { useMemo, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  FIND_EFFECTS,
  FIND_KINDS,
  FIND_LOCKS,
  FIND_SORTS,
  FIND_TAGS,
  collectFindItems,
  defaultFind,
  effectsLabel,
  findFonts,
  findListText,
  findMatches,
  findResultLabel,
  findSummary,
  normalizeFind,
  type FindFilter,
  type FindItem,
} from "../core/findObjects";
import { LAYER_TAGS, type VexaDoc } from "../core/types";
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
  const [copied, setCopied] = useState("");

  // version 进依赖：文档改了要重新算盒和颜色
  const items = useMemo(() => collectFindItems(doc), [doc, version]);
  const matches = useMemo(() => findMatches(items, filter), [items, filter]);
  const fonts = useMemo(() => findFonts(items), [items]);

  const patch = (p: Partial<FindFilter>) => setRaw((f) => ({ ...f, ...p }));

  const row = (it: FindItem) => (
    <button
      type="button"
      key={it.id}
      className="fd-row"
      data-id={it.id}
      onClick={() => onPick(it.id)}
      title={`${it.name} · ${Math.round(it.box.w)} × ${Math.round(it.box.h)}${it.layer ? ` · 图层 ${it.layer}` : ""}${it.symbol ? ` · 符号 ${it.symbol}` : ""}${it.link ? ` · 链接 ${it.link}` : ""}${it.tag ? ` · 标记 ${LAYER_TAGS.find((t) => t.id === it.tag)?.label ?? it.tag}` : ""}${it.kind === "text" ? ` · ${it.font} ${it.size}px` : ""} · 不透明度 ${it.opacityPct}% · 效果 ${effectsLabel(it)}`}
    >
      <span className="fd-kind">{KIND_ICON[it.kind] ?? it.kind}</span>
      <span className="fd-name" style={{ paddingLeft: it.depth * 10 }}>
        {it.name}
      </span>
      {it.tag ? <span className="fd-tag" style={{ background: LAYER_TAGS.find((t) => t.id === it.tag)?.color ?? "#999" }} title="图层标记" /> : null}
      {it.symbol ? <span className="fd-meta">{it.symbol}</span> : null}
      {it.link ? <span className="fd-meta">{it.link}</span> : null}
      {it.kind === "text" ? <span className="fd-meta">{it.size}px</span> : null}
      {it.effects.length ? <span className="fd-fx">{effectsLabel(it)}</span> : null}
      <span className="fd-dim">
        {Math.round(it.box.w)} × {Math.round(it.box.h)}
      </span>
      {it.hidden ? <span className="fd-flag">隐藏</span> : null}
      {it.locked ? <span className="fd-flag">锁定</span> : null}
    </button>
  );

  const copyList = async () => {
    const text = findListText(matches, filter);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`已复制 ${matches.length} 行`);
    } catch {
      setCopied("复制失败，请检查剪贴板权限");
    }
    window.setTimeout(() => setCopied(""), 1800);
  };

  const visValue = filter.hiddenOnly ? "only" : filter.skipHidden ? "skip" : "all";
  const setVis = (v: string) => patch({ hiddenOnly: v === "only", skipHidden: v === "skip" });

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
          <span>{copied || findSummary(filter)}</span>
          <span className="fd-foot-btns">
            <button className="btn" id="fd-copy" disabled={!matches.length} onClick={copyList} title="把结果按一行一个对象复制成纯文本">
              复制清单
            </button>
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
            <span>图层</span>
            <input
              id="fd-layer"
              type="text"
              value={raw.layer}
              placeholder="所属组名包含"
              onChange={(e) => patch({ layer: e.target.value })}
            />
          </label>
          <label className="fd-field">
            <span>符号</span>
            <input
              id="fd-symbol"
              type="text"
              value={raw.symbol}
              placeholder="符号名包含"
              onChange={(e) => patch({ symbol: e.target.value })}
            />
          </label>
          <label className="fd-field">
            <span>链接源</span>
            <input
              id="fd-link"
              type="text"
              value={raw.link}
              placeholder="文件名 / 嵌入位图"
              onChange={(e) => patch({ link: e.target.value })}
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
              max={100000}
              value={raw.minW || ""}
              placeholder="≥"
              onChange={(e) => patch({ minW: Number(e.target.value) })}
            />
            <i>–</i>
            <input
              id="fd-maxw"
              type="number"
              min={0}
              max={100000}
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
              max={100000}
              value={raw.minH || ""}
              placeholder="≥"
              onChange={(e) => patch({ minH: Number(e.target.value) })}
            />
            <i>–</i>
            <input
              id="fd-maxh"
              type="number"
              min={0}
              max={100000}
              value={raw.maxH || ""}
              placeholder="≤"
              onChange={(e) => patch({ maxH: Number(e.target.value) })}
            />
          </div>
          <label className="fd-field">
            <span>字体</span>
            <select id="fd-font" value={filter.font} onChange={(e) => patch({ font: e.target.value })}>
              <option value="">任意字体</option>
              {fonts.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          <div className="fd-field fd-size">
            <span>字号</span>
            <input
              id="fd-minsize"
              type="number"
              min={0}
              max={100000}
              value={raw.minSize || ""}
              placeholder="≥"
              onChange={(e) => patch({ minSize: Number(e.target.value) })}
            />
            <i>–</i>
            <input
              id="fd-maxsize"
              type="number"
              min={0}
              max={100000}
              value={raw.maxSize || ""}
              placeholder="≤"
              onChange={(e) => patch({ maxSize: Number(e.target.value) })}
            />
          </div>
          <label className="fd-field">
            <span>效果</span>
            <select id="fd-effect" value={filter.effect} onChange={(e) => patch({ effect: e.target.value })}>
              {FIND_EFFECTS.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="fd-field fd-size">
            <span>描边宽</span>
            <input
              id="fd-minstroke"
              type="number"
              min={0}
              max={100000}
              step={0.5}
              value={raw.minStroke || ""}
              placeholder="≥"
              onChange={(e) => patch({ minStroke: Number(e.target.value) })}
            />
            <i>–</i>
            <input
              id="fd-maxstroke"
              type="number"
              min={0}
              max={100000}
              step={0.5}
              value={raw.maxStroke || ""}
              placeholder="≤"
              onChange={(e) => patch({ maxStroke: Number(e.target.value) })}
            />
          </div>
          <div className="fd-field fd-size">
            <span>不透明</span>
            <input
              id="fd-minopacity"
              type="number"
              min={0}
              max={100}
              value={raw.minOpacity || ""}
              placeholder="≥%"
              onChange={(e) => patch({ minOpacity: Number(e.target.value) })}
            />
            <i>–</i>
            <input
              id="fd-maxopacity"
              type="number"
              min={0}
              max={100}
              value={raw.maxOpacity || ""}
              placeholder="≤%"
              onChange={(e) => patch({ maxOpacity: Number(e.target.value) })}
            />
          </div>
          <label className="fd-field">
            <span>标记</span>
            <select id="fd-tag" value={filter.tag} onChange={(e) => patch({ tag: e.target.value as FindFilter["tag"] })}>
              {FIND_TAGS.map(([k, label]) => (
                <option key={k} value={k}>
                  {k === "any" || k === "none" ? label : `● ${label}`}
                </option>
              ))}
            </select>
          </label>
          <label className="fd-field">
            <span>锁定</span>
            <select id="fd-lock" value={filter.lock} onChange={(e) => patch({ lock: e.target.value as FindFilter["lock"] })}>
              {FIND_LOCKS.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="fd-field">
            <span>可见性</span>
            <select id="fd-vis" value={visValue} onChange={(e) => setVis(e.target.value)}>
              <option value="skip">跳过隐藏</option>
              <option value="all">全部</option>
              <option value="only">只看隐藏</option>
            </select>
          </label>
          <label className="fd-field">
            <span>排序</span>
            <select id="fd-sort" value={filter.sort} onChange={(e) => patch({ sort: e.target.value as FindFilter["sort"] })}>
              {FIND_SORTS.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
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
