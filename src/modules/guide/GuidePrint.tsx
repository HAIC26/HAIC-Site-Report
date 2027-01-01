import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/app/providers/LanguageProvider";
import { translate, type Lang, type TranslationKey } from "@/i18n";
import { hydrateAssets } from "./assets";
import { loadAllSections } from "./data";
import { GuideDoc } from "./GuideDoc";
import { GuideSectionBody } from "./GuideSectionBody";
import { readThemeColors, uniquifyIds } from "./svgIds";
import { titleFor } from "./logic";
import type { Guide, GuideMode, GuideSection, GuideVersion, TocItem } from "./types";
import "./guide-print.css";

/** Chuỗi an toàn để đặt trong content:"..." của CSS */
export const cssString = (v: string) => v.replace(/[\\"]/g, "\\$&").replace(/[\r\n]+/g, " ").replace(/</g, "\\3C ");
export interface PrintJob { scope: "all" | "section"; sectionId?: string }
interface Props { pid: string; project: { name: string }; guide: Guide; version: GuideVersion; mode: GuideMode; isAdmin: boolean; job: PrintJob; onDone: () => void; onError: () => void; /** chỉ dùng khi kiểm thử: nội dung có sẵn, không gọi in */ test?: Record<string, GuideSection> }

/** Tên tệp PDF mặc định (trình duyệt lấy từ document.title): chỉ chữ/số/khoảng trắng/-._ */
export const pdfFileName = (project: string, guideTitle: string, v: string, section?: string) =>
  [project, guideTitle, `v${v}`, section].filter(Boolean).join(" - ").replace(/[^\p{L}\p{N} ._-]+/gu, "").replace(/\s+/g, " ").trim().slice(0, 120);

/**
 * In / lưu PDF bằng trình duyệt (vector, chữ chọn được). Dựng bản in trong #guide-print-root, tải MỌI ảnh và đợi giải mã xong
 * rồi mới gọi window.print(). Mỗi mục bắt đầu một trang mới; số trang nằm ở chân trang (@page có tên "guide").
 */
export function GuidePrint({ pid, project, guide, version, mode, isAdmin, job, onDone, onError, test }: Props) {
  const { lang: appLang } = useT();
  // Ngôn ngữ nhãn trong bản in theo chế độ đang chọn của hướng dẫn (EN → tiếng Anh, VI → tiếng Việt, EN+VI → ngôn ngữ của app)
  const lang: Lang = mode === "en" ? "en" : mode === "vi" ? "vi" : appLang;
  const t = useMemo(() => (k: TranslationKey, p?: Record<string, string | number>) => translate(lang, k, p), [lang]);
  const [secs, setSecs] = useState<Record<string, GuideSection> | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<ReturnType<typeof readThemeColors> | null>(null);   // đọc màu theme lúc bắt đầu in (sau khi theme đã áp dụng)
  useEffect(() => {
    if (!secs) return;
    if (host.current && !host.current.dataset.ids) { uniquifyIds(host.current, "-p"); host.current.dataset.ids = "1"; }   // id riêng cho bản in (ký hiệu đất đá dùng pattern)
    const id = window.setTimeout(() => setTheme(readThemeColors()), test ? 300 : 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secs]);
  const items: TocItem[] = version.toc.filter((i) => i.visible && (job.scope === "all" || i.id === job.sectionId));
  const fmt = (d?: Date | null) => (d ? d.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB", { day: "2-digit", month: "long", year: "numeric" }) : "—");
  const pubDate = version.publishedAt?.toDate?.() ?? null;
  const today = new Date();

  useEffect(() => { if (test) { setSecs(test); return; } let live = true; loadAllSections(pid, version.id, isAdmin).then((s) => live && setSecs(s)).catch((e) => { console.warn(e); if (live) onError(); }); return () => { live = false; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pid, version.id]);

  useEffect(() => {
    if (!secs || !theme || !host.current || test) return;
    let live = true;
    const prevTitle = document.title;
    const one = job.scope === "section" ? items[0] : undefined;
    const cleanup = () => { document.body.classList.remove("guide-printing"); document.title = prevTitle; window.removeEventListener("afterprint", cleanup); if (live) onDone(); };
    (async () => {
      await hydrateAssets(host.current!, pid, true).done;
      try { await document.fonts?.ready; } catch { /* bỏ qua */ }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (!live) return;
      document.title = pdfFileName(project.name, titleFor(guide.title, "en") || titleFor(guide.title, "vi"), version.versionNumber, one ? `${one.num} ${titleFor(one.title, "en") || titleFor(one.title, "vi")}` : undefined);
      document.body.classList.add("guide-printing");
      window.addEventListener("afterprint", cleanup);
      window.print();                                  // Chromium chặn tại đây tới khi đóng hộp thoại; trình duyệt khác gọi afterprint sau
    })();
    return () => { live = false; document.body.classList.remove("guide-printing"); document.title = prevTitle; window.removeEventListener("afterprint", cleanup); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secs, theme]);

  const ttl = (i: { title: { en: string; vi: string } }) => (mode === "both" ? [i.title.en, i.title.vi].filter(Boolean) : [titleFor(i.title as never, mode) || i.title.en || i.title.vi]);
  const gTitle = mode === "both" ? [guide.title.en, guide.title.vi] : [titleFor(guide.title, mode)];
  const runHead = `${project.name} · ${titleFor(guide.title, mode === "vi" ? "vi" : "en")} · v${version.versionNumber}`;

  return createPortal(
    <div id="guide-print-root" ref={host} className={`gp ${theme?.dark ? "gp-dark" : ""}`} style={theme?.dark ? (theme.vars as React.CSSProperties) : undefined} aria-hidden>
      <style>{`@page guide { @top-left { content: "${cssString(runHead)}"; font: 8pt/1.2 Arial, Helvetica, sans-serif; color: ${theme?.dark ? "#aaa" : "#555"}; vertical-align: bottom; padding-bottom: 3mm; } @bottom-center { color: ${theme?.dark ? "#aaa" : "#555"}; } ${theme?.dark ? `background: ${theme.vars["--gp-bg"]};` : ""} }`}</style>
      {job.scope === "all" && (
        <>
          <section className="gp-cover">
            <div className="gp-cover-kicker">{project.name}</div>
            <h1>{gTitle.map((x, k) => <span key={k} className={k ? "gp-sub" : ""}>{x}</span>)}</h1>
            <dl>
              <div><dt>{t("guide.version")}</dt><dd>{version.versionNumber}{version.status !== "published" ? ` (${t(`guide.status.${version.status}` as never)})` : ""}</dd></div>
              <div><dt>{t("guide.published")}</dt><dd>{fmt(pubDate)}</dd></div>
              <div><dt>{t("guide.print.printedOn")}</dt><dd>{fmt(today)}</dd></div>
            </dl>
          </section>
          <section className="gp-toc">
            <h2>{t("guide.toc")}</h2>
            <ol>
              {items.map((i) => (
                <li key={i.id} className={i.parent ? "gp-child" : ""}><span className="gp-num">{i.num}</span><span>{ttl(i).map((x, k) => <span key={k} className={k ? "gp-sub" : "gp-main"}>{x}</span>)}</span></li>
              ))}
            </ol>
            <p className="gp-note">{t("guide.print.tocNote")}</p>
          </section>
        </>
      )}
      {secs && job.scope === "all" && version.intro && (
        <section className="gp-sec"><GuideDoc html={version.intro} mode={mode} project={project} /></section>
      )}
      {secs && items.map((i, n) => (
        <section key={i.id} className={`gp-sec ${job.scope === "all" && i.kind === "appendix" && items[n - 1]?.kind !== "appendix" ? "gp-break" : ""}`} id={`gp-${i.id}`}>
          <GuideSectionBody toc={i} html={secs[i.id]?.html ?? ""} mode={mode} project={project} term="" missing={[]} t={t} />
        </section>
      ))}
      {secs && version.footer && <div className="gp-foot"><GuideDoc html={version.footer} mode={mode} project={project} /></div>}
    </div>,
    document.body,
  );
}
