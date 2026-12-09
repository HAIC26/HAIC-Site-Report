import type { CompanySettings } from "@/types";
import type { Lang, TranslationKey } from "@/i18n";
import type { Material } from "./types";
import { buyLocationDisplay, categoryText, formatMaterialPrice, formatMaterialTime, paginateRows } from "./logic";

type T = (k: TranslationKey, p?: Record<string, string | number>) => string;

const ROW_MM = 7;
const clip = (mm: number): React.CSSProperties => ({ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: `${mm}mm` });

/** Bản A4 của bảng giá vật tư (xuất PDF). Mỗi ô một dòng để chiều cao dòng cố định -> chia trang chính xác. */
export function MaterialsPdf({ items, company, lang, t, userName }: { items: Material[]; company: CompanySettings; lang: Lang; t: T; userName: string }) {
  const companyName = (lang === "en" ? company.nameEn : company.nameVi) || company.nameEn || company.nameVi || "";
  const exportedAt = t("materials.exportedAt", { time: formatMaterialTime(new Date(), lang) });
  const sizes = paginateRows(items.length, 29, 35, 7);
  let offset = 0;
  return (
    <>
      {sizes.map((n, pi) => {
        const slice = items.slice(offset, offset + n);
        const start = offset;
        offset += n;
        const last = pi === sizes.length - 1;
        return (
          <section key={pi} className="a4-page" data-page={pi + 1}>
            {pi === 0 && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4mm" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "3mm" }}>
                  {company.logo && <img src={company.logo} alt="" style={{ maxHeight: "14mm", maxWidth: "40mm", objectFit: "contain" }} />}
                  <div style={{ fontWeight: 700, fontSize: "9pt" }}>{companyName}</div>
                </div>
                <div style={{ fontSize: "8pt", color: "#555" }}>{exportedAt}</div>
              </div>
            )}
            {pi === 0 && <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14pt", color: "var(--p-title)", marginBottom: "4mm" }}>{t("materials.reportTitle")}</div>}
            <table className="rpt-tbl">
              <thead><tr>
                {([["materials.colNo", 10], ["materials.name", 44], ["materials.category", 26], ["materials.spec", 26], ["materials.price", 24], ["materials.buyLocation", 30], ["materials.lastUpdated", 26]] as [TranslationKey, number][]).map(([k, w]) => (
                  <th key={k} style={{ width: `${w}mm` }}>{t(k)}</th>
                ))}
              </tr></thead>
              <tbody>
                {slice.length === 0 && <tr><td colSpan={7} className="ctr" style={{ color: "#888" }}>{t("materials.empty")}</td></tr>}
                {slice.map((m, i) => {
                  const loc = buyLocationDisplay(m);
                  return (
                    <tr key={m.id} style={{ height: `${ROW_MM}mm` }}>
                      <td className="ctr">{start + i + 1}</td>
                      <td style={clip(44)}>{m.name || "—"}</td>
                      <td style={clip(26)}>{m.category ? categoryText(m.category, t) : "—"}</td>
                      <td style={clip(26)}>{m.spec || "—"}</td>
                      <td className="num" style={clip(24)}>{formatMaterialPrice(m)}</td>
                      <td style={clip(30)}>{loc ? loc.text : "—"}</td>
                      <td style={{ ...clip(26), fontSize: "8pt" }}>{formatMaterialTime(m.updatedAt, lang)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {last && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6mm" }}>
                <div style={{ width: "62mm", textAlign: "center", fontSize: "9pt" }}>
                  <div style={{ fontWeight: 700 }}>{t("materials.signer")}</div>
                  <div style={{ fontStyle: "italic", fontSize: "8pt", color: "#555" }}>{t("materials.signHint")}</div>
                  <div style={{ height: "18mm" }} />
                  <div style={{ fontWeight: 700 }}>{userName}</div>
                </div>
              </div>
            )}
            <div style={{ position: "absolute", left: "10mm", right: "10mm", bottom: "5mm", display: "flex", justifyContent: "space-between", fontSize: "7.5pt", color: "#666" }}>
              <span>{t("app.name")}</span><span>{t("materials.pageOf", { p: pi + 1, n: sizes.length })}</span>
            </div>
          </section>
        );
      })}
    </>
  );
}
