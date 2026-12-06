/** 视图 > 新建视图 / 编辑视图 > 重命名：一个小浮窗，输入名字即存。 */
import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { NAME_MAX, normalizeViewName } from "../core/views";
import "./ViewDialog.css";

interface Props {
  mode: "new" | "rename";
  initial?: string;
  /** 新建时的默认序号，用于空名回退 */
  seq: number;
  /** 副标题，如「33% · 画板 1」 */
  subtitle?: string;
  onApply: (name: string) => void;
  onClose: () => void;
}

export default function ViewDialog({ mode, initial, seq, subtitle, onApply, onClose }: Props) {
  const [name, setName] = useState(() => normalizeViewName(initial ?? "", seq));
  const inputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const submit = () => {
    onApply(normalizeViewName(name, seq));
    onClose();
  };

  return (
    <FloatingWindow
      title={mode === "new" ? "新建视图" : "重命名视图"}
      subtitle={subtitle}
      className="view-dlg"
      width={360}
      onClose={onClose}
      footer={
        <>
          <span className="view-dlg-hint">最多 20 个视图，保存在本机</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" onClick={submit}>
            {mode === "new" ? "保存视图" : "确定"}
          </button>
        </>
      }
    >
      <label className="view-dlg-row">
        <span>名称</span>
        <input
          ref={inputRef}
          id="view-name"
          className="view-dlg-input"
          value={name}
          maxLength={NAME_MAX}
          placeholder={`视图 ${seq}`}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
        />
      </label>
      <p className="view-dlg-note">视图会记住当前缩放、平移和所在画板，之后在「视图」菜单里一键跳回。</p>
    </FloatingWindow>
  );
}
