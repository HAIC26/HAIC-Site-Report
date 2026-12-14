import type { CompanySettings, ReportConfig } from "@/types";

type Lang = "vi" | "en";
const clean = (s?: string) => (s ?? "").trim();

/** Gộp thông tin công ty chung với phần ghi đè riêng của dự án (ghi đè có chữ thì thắng). */
export function mergeCompany(company: CompanySettings | undefined, cfg: ReportConfig | undefined): CompanySettings {
  return {
    ...company,
    nameVi: clean(cfg?.brandNameVi) || company?.nameVi,
    nameEn: clean(cfg?.brandNameEn) || company?.nameEn,
    logo: cfg?.brandLogo || company?.logo,
  };
}

/** Tiêu đề (tên + khẩu hiệu + logo) cho PDF theo ngôn ngữ; `fallbackName`/`fallbackTag` là mặc định của app. */
export function resolveBrand(lang: Lang, company: CompanySettings | undefined, cfg: ReportConfig | undefined, fallbackName: string, fallbackTag: string) {
  const c = mergeCompany(company, cfg);
  const pick = (vi?: string, en?: string) => (lang === "en" ? clean(en) || clean(vi) : clean(vi) || clean(en));
  return {
    name: pick(c.nameVi, c.nameEn) || fallbackName,
    tagline: pick(cfg?.brandTagVi, cfg?.brandTagEn) || fallbackTag,
    logo: c.logo || "",
  };
}
