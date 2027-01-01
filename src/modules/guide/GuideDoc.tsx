import { useEffect, useMemo, useRef } from "react";
import "./guide.css";
import { sanitizeGuideHtml } from "./sanitize";
import { fillTokens, fold } from "./logic";
import { hydrateAssets } from "./assets";
import type { GuideMode } from "./types";

/** Tô sáng mọi chỗ khớp (không phân biệt hoa/thường/dấu) trong các nút văn bản; bỏ qua SVG. */
function highlight(root: HTMLElement, term: string) {
  root.querySelectorAll("mark.g-hit").forEach((m) => m.replaceWith(document.createTextNode(m.textContent ?? "")));
  root.normalize();
  const q = fold(term.trim());
  if (q.length < 2) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("svg, script, style") ? NodeFilter.FILTER_REJECT : fold(n.nodeValue ?? "").includes(q) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    const text = node.nodeValue ?? "", f = fold(text);
    const frag = document.createDocumentFragment();
    let last = 0;
    for (let i = f.indexOf(q); i >= 0; i = f.indexOf(q, last)) {
      if (i > last) frag.append(text.slice(last, i));
      const m = document.createElement("mark"); m.className = "g-hit"; m.textContent = text.slice(i, i + q.length); frag.append(m);
      last = i + q.length;
    }
    frag.append(text.slice(last));
    node.replaceWith(frag);
  }
  root.querySelector("mark.g-hit")?.scrollIntoView({ block: "center", behavior: "smooth" });
}

/** Hiển thị HTML hướng dẫn đã làm sạch; `mode` điều khiển ẩn/hiện khối EN / VI bằng CSS (không cần tải lại). */
export function GuideDoc({ html, mode, project, term, className = "", pid, eager = false, onReady }: { html: string; mode: GuideMode; project: { name: string }; term?: string; className?: string; pid?: string; eager?: boolean; onReady?: () => void }) {
  const safe = useMemo(() => sanitizeGuideHtml(fillTokens(html, project)), [html, project.name]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current) highlight(ref.current, term ?? ""); }, [safe, term, mode]);
  // Ảnh tải chậm theo vị trí cuộn (hoặc tải hết khi in)
  useEffect(() => {
    if (!ref.current || !pid) { onReady?.(); return; }
    const h = hydrateAssets(ref.current, pid, eager);
    void h.done.then(() => onReady?.());
    return h.stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safe, pid, eager]);
  return <div className={`guide-doc mode-${mode} ${className}`}><div ref={ref} dangerouslySetInnerHTML={{ __html: safe }} /></div>;
}
