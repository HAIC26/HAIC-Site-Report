import { Collapsible } from "@/components/ui/Collapsible";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReportConfig, ReportSectionId } from "@/types";
import { useT } from "@/app/providers/LanguageProvider";
import type { TranslationKey } from "@/i18n";
import { normalizeOrder } from "./activity";

const LABEL: Record<ReportSectionId, TranslationKey> = {
  progress: "ord.progress", plan: "ord.plan", layout: "ord.layout", work: "ord.work", next: "ord.next", photos: "ord.photos",
};

/** Thứ tự các mục trong báo cáo (mũi tên lên/xuống) + tuỳ chọn tự lấp chỗ trống. Logo/thông tin dự án và thanh tiến độ luôn ở đầu. */
export function SectionOrder({ cfg, setCfg, ro }: { cfg: ReportConfig; setCfg: (p: Partial<ReportConfig>) => void; ro?: boolean }) {
  const { t } = useT();
  const order = normalizeOrder(cfg.sectionOrder);
  const on = (k: ReportSectionId) => k === "progress" ? true : k === "plan" ? cfg.showPlan !== false : k === "layout" ? !!cfg.layoutImage
    : k === "work" ? !!cfg.showTodayWork : k === "next" ? !!cfg.showNextWork : !!cfg.showPhotos;
  const move = (i: number, dir: -1 | 1) => {
    const o = [...order]; const j = i + dir; if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]]; setCfg({ sectionOrder: o });
  };
  return (
    <Collapsible id="report-order" className="sm:col-span-2" title={t("ord.title")} summary={t("ord.summary", { n: order.length })}>
      <p className="mb-2 text-xs text-fg-muted">{t("ord.hint")}</p>
      <ol className="space-y-1">
        <li className="flex items-center gap-2 rounded-md bg-surface-2 px-2 py-1.5 text-sm text-fg-muted"><span className="w-5 text-center">1</span>{t("ord.header")}</li>
        <li className="flex items-center gap-2 rounded-md bg-surface-2 px-2 py-1.5 text-sm text-fg-muted"><span className="w-5 text-center">2</span>{t("ord.bar")}</li>
        {order.map((k, i) => (
          <li key={k} className="flex items-center gap-2 rounded-md border border-line px-2 py-1.5 text-sm">
            <span className="w-5 text-center text-fg-muted">{i + 3}</span>
            <span className={`min-w-0 flex-1 ${on(k) ? "font-medium text-fg" : "text-fg-muted line-through"}`}>{t(LABEL[k])}</span>
            {!on(k) && <span className="text-xs text-fg-muted">{t("ord.off")}</span>}
            <button type="button" className="icon-btn" disabled={ro || i === 0} aria-label={t("act.moveUp")} onClick={() => move(i, -1)}><ArrowUp size={16} /></button>
            <button type="button" className="icon-btn" disabled={ro || i === order.length - 1} aria-label={t("act.moveDown")} onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
          </li>
        ))}
      </ol>
      <label className="mt-3 flex cursor-pointer items-start gap-2">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--c-accent)]" checked={!!cfg.autoFill} disabled={ro} onChange={(e) => setCfg({ autoFill: e.target.checked })} />
        <span><span className="font-semibold text-fg">{t("ord.autoFill")}</span><span className="block text-xs text-fg-muted">{t("ord.autoFillHint")}</span></span>
      </label>
    </Collapsible>
  );
}
