import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";

const KEY = (id: string) => `haic.collapsed.${id}`;
const read = (id: string) => { try { return localStorage.getItem(KEY(id)) === "1"; } catch { return false; } };
const write = (id: string, v: boolean) => { try { v ? localStorage.setItem(KEY(id), "1") : localStorage.removeItem(KEY(id)); } catch { /* bỏ qua */ } };

/** Khung có thể thu gọn. Tiêu đề (và `extra`, ví dụ nút bật/tắt) luôn hiện; nội dung ẩn khi thu gọn. Trạng thái nhớ theo trình duyệt. */
export function Collapsible({ id, title, summary, extra, children, className = "" }: { id: string; title: ReactNode; summary?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  const { t } = useT();
  const [closed, setClosed] = useState(() => read(id));
  const toggle = () => setClosed((c) => { write(id, !c); return !c; });
  return (
    <section className={`rounded-lg border border-line p-3 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <button type="button" onClick={toggle} aria-expanded={!closed} title={closed ? t("ui.expand") : t("ui.collapse")}
          className="flex min-w-[12rem] flex-1 items-center gap-1.5 rounded text-left font-semibold text-fg">
          <ChevronDown size={18} className={`shrink-0 text-muted transition-transform ${closed ? "-rotate-90" : ""}`} />
          <span className="min-w-0">{title}</span>
          {closed && summary != null && <span className="ml-1 truncate text-xs font-normal text-muted">· {summary}</span>}
        </button>
        {extra}
      </div>
      {!closed && <div className="mt-2">{children}</div>}
    </section>
  );
}
