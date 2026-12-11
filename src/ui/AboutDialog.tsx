/** 关于：一句话讲清定位与红线。 */
import { zh } from "../i18n/zh";
import BrandMark from "./BrandMark";
import FloatingWindow from "./FloatingWindow";
import "./AboutDialog.css";

export default function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <FloatingWindow
      title={zh.about.title}
      subtitle="1.5.1 · 规格 v1.0 · MIT License"
      className="about-modal"
      width={440}
      onClose={onClose}
      footer={
        <button className="btn btn-primary" onClick={onClose}>
          {zh.about.close}
        </button>
      }
    >
      <div className="about-head">
        <div className="about-mark">
          <BrandMark size={40} />
        </div>
        <div>
          <h3 className="about-title">{zh.about.title}</h3>
          <div className="about-ver num">1.5.1 · 规格 v1.0 · MIT License</div>
        </div>
      </div>
      <p className="about-body">{zh.about.body}</p>
      <div className="about-facts">
        <span className="tag">全中文</span>
        <span className="tag">Windows 优先</span>
        <span className="tag">零联网</span>
        <span className="tag">零 AI</span>
        <span className="tag">不上传数据</span>
      </div>
    </FloatingWindow>
  );
}
