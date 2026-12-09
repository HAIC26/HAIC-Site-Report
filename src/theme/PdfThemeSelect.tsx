import { useT } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { THEMES, type PdfThemeId } from "./themes";

/** Chọn màu PDF cho lần xuất (không đổi theme đã lưu). Dùng chung cho mọi nơi có nút Xuất PDF. */
export function PdfThemeSelect({ className = "" }: { className?: string }) {
  const { t, lang } = useT();
  const { pdfTheme, setPdfTheme } = useTheme();
  return (
    <label className={`inline-flex items-center gap-1.5 text-xs text-muted ${className}`} title={t("pz.pdfHint")}>
      <span className="whitespace-nowrap">{t("pz.pdfTheme")}</span>
      <select className="ctl !h-8 !w-auto !px-2 text-xs" value={pdfTheme} onChange={(e) => setPdfTheme(e.target.value as PdfThemeId)} aria-label={t("pz.pdfTheme")}>
        <option value="follow">{t("pz.pdfFollow")}</option>
        <option value="professional-blue">{t("pz.pdfPro")}</option>
        {THEMES.map((x) => <option key={x.id} value={x.id}>{x.name[lang]}</option>)}
      </select>
    </label>
  );
}
