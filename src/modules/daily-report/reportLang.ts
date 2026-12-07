import { translate, type Lang, type TranslationKey } from "@/i18n";

/** Ngôn ngữ của BÁO CÁO: độc lập với ngôn ngữ giao diện. "auto" = theo giao diện, "both" = song ngữ VI/EN. */
export type ReportLangSetting = "auto" | Lang | "both";
export type ReportLang = Lang | "both";
export type ReportT = (k: TranslationKey, p?: Record<string, string | number>) => string;

export function resolveReportLang(setting: ReportLangSetting | undefined, ui: Lang): ReportLang {
  return !setting || setting === "auto" ? ui : setting;
}

// Nhãn ngắn ở tiêu đề cột/tiêu đề báo cáo: VI ở dòng trên, EN ở dòng dưới (CSS white-space: pre-line).
const STACKED = (k: string) => k.startsWith("rp.col.") || k === "rp.reportTitleDefault" || k === "rp.avgNote";

/**
 * Hàm dịch dùng riêng cho báo cáo.
 *  - "vi" / "en": cố định ngôn ngữ đó, không đổi theo giao diện.
 *  - "both": "Tiếng Việt / English" (hoặc xuống dòng với nhãn cột); chuỗi chỉ khác nhau về chữ số thì giữ một bản.
 */
export function makeReportT(lang: ReportLang): ReportT {
  if (lang !== "both") return (k, p) => translate(lang, k, p);
  return (k, p) => {
    if (k === "rp.completedOf" && p) return `${p.done}/${p.total} · ${p.pct}%`; // dòng dài, dùng dạng gọn dùng chung hai ngôn ngữ
    const vi = translate("vi", k, p), en = translate("en", k, p);
    if (vi === en) return vi;
    return STACKED(k) ? `${vi}\n${en}` : `${vi} / ${en}`;
  };
}

/** Tên công ty: song ngữ thì ghép cả hai. */
export function companyDisplayName(lang: ReportLang, nameVi?: string, nameEn?: string): string {
  if (lang === "both") return [nameVi, nameEn].filter(Boolean).join(" / ");
  return (lang === "en" ? nameEn : nameVi) || nameEn || nameVi || "";
}
