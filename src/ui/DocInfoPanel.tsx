import { useMemo } from "react";
import FloatingWindow from "./FloatingWindow";
import { docStats } from "../core/docInfo";
import type { VexaDoc } from "../core/types";
import "./DocInfoPanel.css";

interface Props {
  doc: VexaDoc;
  version: number;
  onClose: () => void;
}

function Row({ k, v, id }: { k: string; v: string | number; id?: string }) {
  return (
    <div className="di-row">
      <span className="di-k">{k}</span>
      <span className="di-v" id={id}>
        {v}
      </span>
    </div>
  );
}

/**
 * 文档信息面板（窗口 > 文档信息面板）：对象构成、锚点、字体、颜色与效果统计。
 * 只读快照，随文档版本刷新；不参与编辑，也不写入 .vex。
 */
export default function DocInfoPanel({ doc, version, onClose }: Props) {
  // version 进依赖，store 改了才重算；doc 本身不是不可变对象
  const s = useMemo(() => docStats(doc), [doc, version]);

  return (
    <FloatingWindow
      title="文档信息"
      subtitle={`画板 ${s.artboards} · 对象 ${s.total} · 颜色 ${s.colors.length}`}
      width={300}
      minWidth={300}
      className="docinfo-win"
      onClose={onClose}
    >
      <div className="docinfo-body">
        <div className="di-sec">
          <div className="di-head">文档</div>
          <Row k="名称" v={doc.name || "未命名"} id="di-name" />
          <Row k="画板" v={s.artboards} id="di-artboards" />
          <Row k="对象合计" v={s.total} id="di-total" />
          <Row k="隐藏 / 锁定" v={`${s.hidden} / ${s.locked}`} id="di-hidden" />
        </div>

        <div className="di-sec">
          <div className="di-head">对象</div>
          <div className="di-grid2">
            <Row k="路径" v={s.paths} id="di-paths" />
            <Row k="文字" v={s.texts} id="di-texts" />
            <Row k="图片" v={s.images} id="di-images" />
            <Row k="组" v={s.groups} id="di-groups" />
            <Row k="符号实例" v={s.symbols} id="di-symbols" />
            <span />
          </div>
        </div>

        <div className="di-sec">
          <div className="di-head">路径与外观</div>
          <div className="di-grid2">
            <Row k="锚点" v={s.anchors} id="di-anchors" />
            <Row k="闭合子路径" v={s.closedPaths} id="di-closed" />
            <Row k="渐变" v={s.gradients} id="di-gradients" />
            <Row k="图案" v={s.patterns} id="di-patterns" />
            <Row k="虚线描边" v={s.dashed} id="di-dashed" />
            <Row
              k="描边宽度"
              v={s.strokeWidths.length ? s.strokeWidths.map((w) => `${Math.round(w * 100) / 100}`).join(" / ") : "—"}
              id="di-widths"
            />
          </div>
        </div>

        <div className="di-sec">
          <div className="di-head">效果</div>
          <div className="di-grid2">
            <Row k="带效果对象" v={s.effectNodes} id="di-effect-nodes" />
            <Row k="效果条目" v={s.effectItems} id="di-effect-items" />
          </div>
        </div>

        <div className="di-sec">
          <div className="di-head">
            字体 <span className="di-count">{s.fonts.length}</span>
          </div>
          {s.fonts.length ? (
            <div className="di-list" id="di-fonts">
              {s.fonts.slice(0, 8).map((f) => (
                <span className="di-chip" key={f} title={f}>
                  {f}
                </span>
              ))}
              {s.fonts.length > 8 && <span className="di-more">+{s.fonts.length - 8}</span>}
            </div>
          ) : (
            <div className="di-empty">没有文字对象</div>
          )}
        </div>

        <div className="di-sec">
          <div className="di-head">
            颜色 <span className="di-count">{s.colors.length}</span>
          </div>
          {s.colors.length ? (
            <div className="di-colors" id="di-colors">
              {s.colors.slice(0, 24).map((c) => (
                <span className="di-swatch" key={c} style={{ background: c }} title={c} />
              ))}
              {s.colors.length > 24 && <span className="di-more">+{s.colors.length - 24}</span>}
            </div>
          ) : (
            <div className="di-empty">没有实色或渐变色</div>
          )}
        </div>

        <div className="di-foot">统计包含隐藏与锁定对象，随文档改动实时刷新</div>
      </div>
    </FloatingWindow>
  );
}
