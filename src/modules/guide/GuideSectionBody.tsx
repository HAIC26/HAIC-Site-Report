import type { ReactNode } from "react";
import { useT } from "@/app/providers/LanguageProvider";
import { GuideDoc } from "./GuideDoc";
import type { GuideMode, TocItem } from "./types";

export function Notice({ children }: { children: ReactNode }) {
  return <div className="rounded-md border border-line bg-bg-2 px-3 py-2 text-sm text-muted">{children}</div>;
}

/** Tiêu đề mục (số + EN/VI) rồi nội dung; cảnh báo rõ khi thiếu nội dung của ngôn ngữ đang xem. */
export function GuideSectionBody({ toc, html, mode, project, pid, term, missing, t }: { toc: TocItem; html: string; mode: GuideMode; project: { name: string }; pid?: string; term: string; missing: string[]; t: ReturnType<typeof useT>["t"] }) {
  const titleLangs: ("en" | "vi")[] = mode === "both" ? ["en", "vi"] : [mode];
  return (
    <div className={`guide-doc mode-${mode}`}>
      <div className="step-head">
        <span className="badge">{toc.num}</span>
        <div>
          <h2>{titleLangs.map((l) => (toc.title[l] ? <span key={l} style={{ display: "block", fontStyle: l === "vi" && mode === "both" ? "italic" : "normal", fontSize: l === "vi" && mode === "both" ? ".85em" : undefined, opacity: l === "vi" && mode === "both" ? 0.8 : 1 }}>{toc.title[l]}</span> : <span key={l} className="text-muted" style={{ display: "block", fontSize: ".8em" }}>{t("guide.missingTitle", { lang: l.toUpperCase() })}</span>))}</h2>
        </div>
      </div>
      {missing.length > 0 && <Notice>{t("guide.missingLang", { lang: missing.join(", ") })}</Notice>}
      <GuideDoc html={html} mode={mode} project={project} term={term} pid={pid} />
    </div>
  );
}
