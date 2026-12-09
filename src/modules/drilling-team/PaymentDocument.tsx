import type { ReactNode } from "react";
import type { CompanySettings, Project } from "@/types";
import type { TranslationKey } from "@/i18n";
import { displayDate } from "@/core/dates";
import { buildCombinedModel, buildTeamBody, formatMoney as M, formatTotals, round2, sumRock, sumSoil, type CombinedTeam, type TeamBodyInput } from "./calc";
import type { Totals } from "./types";

type T = (k: TranslationKey, p?: Record<string, string | number>) => string;
const k = (s: string) => `drillTeam.${s}` as TranslationKey;
const NAVY = "var(--p-th)";
const th: React.CSSProperties = { background: NAVY, color: "var(--p-th-text)", textAlign: "center", fontWeight: 600, border: "1px solid var(--p-line)", padding: "2px 5px" };
const td: React.CSSProperties = { border: "1px solid var(--p-line)", padding: "2px 5px" };
const num: React.CSSProperties = { ...td, textAlign: "right", fontVariantNumeric: "tabular-nums" };
const foot: React.CSSProperties = { ...num, fontWeight: 700, background: "var(--p-tint)" };
const label: React.CSSProperties = { ...td, fontWeight: 700, width: "30%" };
const tbl: React.CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: "9pt" };
const sec: React.CSSProperties = { marginBottom: "4mm" };
const dmy = (s: string) => (s ? displayDate(s) : "—");
const lines = (o: Totals) => (Object.keys(o).length ? Object.entries(o).map(([c, v]) => M(v, c)).join("; ") : M(0, "VND"));

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return <div style={sec}>{title && <div style={{ background: "var(--p-sec)", color: "var(--p-sec-text)", fontWeight: 700, padding: "3px 6px", fontSize: "9.5pt" }}>{title}</div>}{children}</div>;
}
function FinalBox({ title, totals }: { title: string; totals: Totals }) {
  return (
    <div data-keep style={{ border: "2px solid var(--p-line)", padding: "3mm", textAlign: "center", marginTop: "3mm" }}>
      <div style={{ fontWeight: 700, fontSize: "10pt" }}>{title}</div>
      {formatTotals(totals).map((l, i) => <div key={i} style={{ fontWeight: 800, fontSize: "14pt" }}>{l}</div>)}
    </div>
  );
}

function Head({ company, lang, exportedAt, t, title }: { company: CompanySettings; lang: string; exportedAt: string; t: T; title: string }) {
  const name = (lang === "en" ? company.nameEn : company.nameVi) || company.nameEn || company.nameVi || "";
  return (
    <div data-keep style={{ marginBottom: "4mm" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3mm" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "3mm" }}>
          {company.logo && <img src={company.logo} alt="" style={{ maxHeight: "14mm", maxWidth: "45mm", objectFit: "contain" }} />}
          <b style={{ fontSize: "9pt" }}>{name}</b>
        </div>
        <div style={{ fontSize: "8pt" }}><b>{t(k("exportedAt"))}:</b> {exportedAt}</div>
      </div>
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "13pt", color: "var(--p-title)" }}>{title}</div>
    </div>
  );
}

function InfoTable({ rows }: { rows: [string, string][] }) {
  return <Section><table style={tbl}><tbody>{rows.map(([a, b], i) => <tr key={i}><td style={label}>{a}</td><td style={td}>{b}</td></tr>)}</tbody></table></Section>;
}

/** Thân phiếu 1 đội: bảng khối lượng/ngày công, phụ cấp, ứng, tổng (dtpTeamBodyHtml). */
function TeamBody({ i, totals, t }: { i: Omit<TeamBodyInput, "totals">; totals: Totals; t: T }) {
  const m = buildTeamBody({ ...i, totals });
  const contract = i.method === "contract";
  const sameC = (a: string, b: string, x: number, y: number) => (a === b ? M(x + y, a) : `${M(x, a)} + ${M(y, b)}`);
  return (
    <>
      {contract ? (
        <Section>
          <table style={tbl}>
            <thead><tr>{(["boreholeName", "soilM", "soilRate", "soilMoney", "rockM", "rockRate", "rockMoney", "total"] as const).map((c) => <th key={c} style={th}>{t(k(c))}</th>)}</tr></thead>
            <tbody>
              {m.contractRows.length ? m.contractRows.map((r, n) => (
                <tr key={n}><td style={td}>{r.name}</td><td style={num}>{r.soilM}</td><td style={num}>{M(i.soilRate, i.soilCurrency)}</td><td style={num}>{M(r.soilMoney, i.soilCurrency)}</td>
                  <td style={num}>{r.rockM}</td><td style={num}>{M(i.rockRate, i.rockCurrency)}</td><td style={num}>{M(r.rockMoney, i.rockCurrency)}</td>
                  <td style={num}>{sameC(i.soilCurrency, i.rockCurrency, r.soilMoney, r.rockMoney)}</td></tr>
              )) : <tr><td colSpan={8} style={{ ...td, textAlign: "center", color: "#888" }}>{t(k("noCompleted"))}</td></tr>}
            </tbody>
            <tfoot><tr><td style={foot}>{t(k("total"))}</td><td style={foot}>{m.totalSoilM}</td><td style={foot} /><td style={foot}>{M(m.totalSoilMoney, i.soilCurrency)}</td>
              <td style={foot}>{m.totalRockM}</td><td style={foot} /><td style={foot}>{M(m.totalRockMoney, i.rockCurrency)}</td><td style={foot}>{sameC(i.soilCurrency, i.rockCurrency, m.totalSoilMoney, m.totalRockMoney)}</td></tr></tfoot>
          </table>
        </Section>
      ) : (
        <>
          <Section><table style={tbl}><tbody>
            {(i.ranges && i.ranges.length > 1 ? i.ranges : null)?.map((r, n) => (
              <tr key={n}><td style={label}>{t(k("period"))} {n + 1}</td><td style={td}>{dmy(r.startDate)}</td><td style={label}>{t(k("endDate"))}</td><td style={td}>{dmy(r.endDate)}</td></tr>
            )) ?? <tr><td style={label}>{t(k("startDate"))}</td><td style={td}>{dmy(i.startDate)}</td><td style={label}>{t(k("endDate"))}</td><td style={td}>{dmy(i.endDate)}</td></tr>}
            <tr><td style={label}>{t(k("totalDays"))}</td><td style={td} colSpan={3}>{i.days.length} {t(k("days"))}</td></tr>
          </tbody></table></Section>
          <Section>
            <table style={tbl}>
              <thead><tr>{(["dateCol", "workerCount", "workerRate", "workerMoney", "laborCount", "laborRate", "laborMoney", "dayTotal"] as const).map((c) => <th key={c} style={th}>{t(k(c))}</th>)}</tr></thead>
              <tbody>
                {m.dailyRows.length ? m.dailyRows.map((d) => (
                  <tr key={d.dKey}><td style={td}>{displayDate(d.dKey)}</td><td style={num}>{d.workerCount}</td><td style={num}>{M(d.workerRate, i.workerCurrency)}</td><td style={num}>{M(d.workerMoney, i.workerCurrency)}</td>
                    <td style={num}>{d.laborCount}</td><td style={num}>{M(d.laborRate, i.laborCurrency)}</td><td style={num}>{M(d.laborMoney, i.laborCurrency)}</td>
                    <td style={num}>{sameC(i.workerCurrency, i.laborCurrency, d.workerMoney, d.laborMoney)}</td></tr>
                )) : <tr><td colSpan={8} style={{ ...td, textAlign: "center", color: "#888" }}>{t(k("selectDateRange"))}</td></tr>}
              </tbody>
              <tfoot><tr><td style={foot}>{t(k("total"))}</td><td style={foot} /><td style={foot} /><td style={foot}>{M(m.totalWorkerMoney, i.workerCurrency)}</td>
                <td style={foot} /><td style={foot} /><td style={foot}>{M(m.totalLaborMoney, i.laborCurrency)}</td><td style={foot}>{sameC(i.workerCurrency, i.laborCurrency, m.totalWorkerMoney, m.totalLaborMoney)}</td></tr></tfoot>
            </table>
          </Section>
        </>
      )}
      {m.sortedAllowances.length > 0 && <MoneyTable title={t(k("allowanceTitle"))} dateH={t(k("dateCol"))} amountH={t(k("allowanceAmount"))} noteH={t("common.note")} items={m.sortedAllowances} />}
      {m.sortedAdvances.length > 0 && <MoneyTable title={t(k("advancesTitle"))} dateH={t(k("advanceDate"))} amountH={t(k("advanceAmount"))} noteH={t("common.note")} items={m.sortedAdvances} />}
      <div data-keep style={sec}>
        <table style={tbl}><tbody>
          <tr><td style={label}>{t(k("volumeTotalLabel"))}</td><td style={td}>{m.volumeTotalsLine.join("; ")}</td></tr>
          <tr><td style={label}>+ {t(k("allowanceTitle"))}</td><td style={td}>{lines(m.totalAllowance)}</td></tr>
          <tr><td style={label}>− {t(k("totalAdvanceLabel"))}</td><td style={td}>{lines(m.totalAdvance)}</td></tr>
        </tbody></table>
        <FinalBox title={t(k("grandFinal"))} totals={totals} />
      </div>
    </>
  );
}

function MoneyTable({ title, dateH, amountH, noteH, items }: { title: string; dateH: string; amountH: string; noteH: string; items: { date: string; amount: number; currency: string; note: string }[] }) {
  return (
    <Section title={title}>
      <table style={tbl}>
        <thead><tr><th style={th}>{dateH}</th><th style={th}>{amountH}</th><th style={th}>{noteH}</th></tr></thead>
        <tbody>{items.map((a, n) => <tr key={n}><td style={td}>{dmy(a.date)}</td><td style={num}>{M(a.amount, a.currency)}</td><td style={td}>{a.note || "—"}</td></tr>)}</tbody>
      </table>
    </Section>
  );
}

interface Common { project: Project; company: CompanySettings; userName: string; lang: string; t: T; exportedAt: string }
const wrap: React.CSSProperties = { width: "210mm", boxSizing: "border-box", padding: "10mm", background: "#fff", color: "#111", fontSize: "10pt", lineHeight: 1.35 };

function SignRow({ c, reps }: { c: Common; reps: { team?: string; name: string }[] }) {
  const cell: React.CSSProperties = { textAlign: "center", flex: 1, minWidth: "40mm" };
  return (
    <div data-keep style={{ display: "flex", gap: "6mm", marginTop: "8mm", flexWrap: "wrap" }}>
      <div style={cell}><div style={{ fontWeight: 700 }}>{c.t(k("preparedBy"))}</div><div style={{ height: "18mm" }} /><div style={{ fontWeight: 600 }}>{c.userName}</div></div>
      {reps.map((r, n) => (
        <div key={n} style={cell}><div style={{ fontWeight: 700 }}>{c.t(k("repLabel"))}{r.team && <><br /><span style={{ fontSize: "9pt" }}>{r.team}</span></>}</div><div style={{ height: "18mm" }} /><div style={{ fontWeight: 600 }}>{r.name}</div></div>
      ))}
    </div>
  );
}

export function SinglePayment({ c, team, rep, input, totals }: { c: Common; team: string; rep: string; input: Omit<TeamBodyInput, "totals">; totals: Totals }) {
  const { t } = c;
  return (
    <div id="drillPayPrintArea" style={wrap}>
      <Head company={c.company} lang={c.lang} exportedAt={c.exportedAt} t={t} title={input.method === "contract" ? t(k("pdfContractTitle")) : t(k("pdfDailyTitle"))} />
      <InfoTable rows={[[t(k("project")), c.project.name || "—"], [t(k("fieldEngineer")), c.project.siteEngineer || "—"], [t(k("teamLabel")), team || "—"]]} />
      <TeamBody i={input} totals={totals} t={t} />
      <SignRow c={c} reps={[{ name: rep }]} />
    </div>
  );
}

export function CombinedPayment({ c, teams }: { c: Common; teams: (CombinedTeam & { totals: Totals })[] }) {
  const { t } = c;
  const model = buildCombinedModel(teams);
  const mt = (o: Totals) => (Object.keys(o).length ? Object.entries(o).map(([cur, v]) => M(v, cur)).join("\n") : "—");
  const methodName = (m: string) => (m === "daily" ? t(k("methodDaily")) : t(k("methodContract")));
  const multi: React.CSSProperties = { whiteSpace: "pre-line" };
  return (
    <div id="drillPayCombinedPrintArea" style={wrap}>
      <Head company={c.company} lang={c.lang} exportedAt={c.exportedAt} t={t} title={t(k("combinedPdfTitle"))} />
      <InfoTable rows={[[t(k("project")), c.project.name || "—"], [t(k("fieldEngineer")), c.project.siteEngineer || "—"], [t(k("teamLabel")), teams.map((x) => x.team).join(", ")]]} />
      {model.volRows.length > 0 && (
        <Section title={t(k("combinedVolumeTitle"))}>
          <table style={tbl}>
            <thead><tr>{(["no", "teamLabel", "boreholeName", "soilM", "soilRate", "soilMoney", "rockM", "rockRate", "rockMoney", "total"] as const).map((c2) => <th key={c2} style={th}>{t(k(c2))}</th>)}</tr></thead>
            <tbody>{model.volRows.map((r, n) => r.isContract ? (
              <tr key={n}><td style={num}>{n + 1}</td><td style={td}>{r.team}</td><td style={td}>{r.name}</td><td style={num}>{r.soilM}</td><td style={num}>{M(r.soilRate, r.soilCurrency)}</td><td style={num}>{M(r.soilMoney, r.soilCurrency)}</td>
                <td style={num}>{r.rockM}</td><td style={num}>{M(r.rockRate, r.rockCurrency)}</td><td style={num}>{M(r.rockMoney, r.rockCurrency)}</td>
                <td style={num}>{r.soilCurrency === r.rockCurrency ? M(r.soilMoney + r.rockMoney, r.soilCurrency) : `${M(r.soilMoney, r.soilCurrency)} + ${M(r.rockMoney, r.rockCurrency)}`}</td></tr>
            ) : (
              <tr key={n}><td style={num}>{n + 1}</td><td style={td}>{r.team}</td><td style={td}>{r.name}</td><td style={num}>{r.soilM}</td><td style={num}>—</td><td style={num}>—</td><td style={num}>{r.rockM}</td><td style={num}>—</td><td style={num}>—</td><td style={num}>—</td></tr>
            ))}</tbody>
            <tfoot><tr><td style={foot} colSpan={3}>{t(k("total"))}</td><td style={foot}>{model.sumSoilM}</td><td style={foot} /><td style={{ ...foot, ...multi }}>{mt(model.soilMoneyTot)}</td>
              <td style={foot}>{model.sumRockM}</td><td style={foot} /><td style={{ ...foot, ...multi }}>{mt(model.rockMoneyTot)}</td><td style={{ ...foot, ...multi }}>{mt(model.allMoneyTot)}</td></tr></tfoot>
          </table>
        </Section>
      )}
      <Section>
        <table style={tbl}>
          <thead><tr>{(["no", "teamLabel", "paymentMethod", "soilM", "rockM", "totalQty", "grandTotalTitle"] as const).map((c2) => <th key={c2} style={th}>{t(k(c2))}</th>)}</tr></thead>
          <tbody>{model.summaryRows.map((r, n) => (
            <tr key={n}><td style={num}>{n + 1}</td><td style={td}>{r.team}</td><td style={td}>{methodName(r.method)}</td><td style={num}>{r.soilTotal}</td><td style={num}>{r.rockTotal}</td>
              <td style={num}>{r.vol.days != null ? `${r.vol.days} ${t(k("days"))}` : `${r.vol.m} m`}</td><td style={num}>{formatTotals(r.totals).join("; ")}</td></tr>
          ))}</tbody>
          <tfoot><tr><td style={foot} colSpan={3}>{t(k("total"))}</td>
            <td style={foot}>{round2(teams.reduce((s, x) => s + sumSoil(x.boreholes), 0))}</td><td style={foot}>{round2(teams.reduce((s, x) => s + sumRock(x.boreholes), 0))}</td><td style={foot} /><td style={foot}>{formatTotals(model.grand).join("; ")}</td></tr></tfoot>
        </table>
      </Section>
      {teams.map((tm, n) => (
        <div key={n}>
          <div data-keep style={{ background: "var(--p-tint)", fontWeight: 700, padding: "3px 6px", marginBottom: "2mm" }}>{n + 1}. {t(k("teamLabel"))}: {tm.team} · {methodName(String(tm.method))}</div>
          {!tm.hasSheet && <div style={{ fontSize: "9pt", fontStyle: "italic", marginBottom: "2mm" }}>{t(k("combinedNoSheetNote"))}</div>}
          <TeamBody i={tm} totals={tm.totals} t={t} />
        </div>
      ))}
      <FinalBox title={t(k("combinedGrand"))} totals={model.grand} />
      <SignRow c={c} reps={teams.map((x) => ({ team: x.team, name: x.drillTeamRep }))} />
    </div>
  );
}
