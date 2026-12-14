import type { ReactNode } from "react";
import type { Lang, TranslationKey } from "@/i18n";
import { displayDate } from "@/core/dates";
import type { Project } from "@/types";
import {
  DRILL_LOG_FIELDS, buildRepairRows, formatBreakdownPeriods, getMachineDayLog, localizeRepairItem, paginateUnits, taskText, textLines,
} from "./logic";
import type { ChecklistDraft, DrillMachine } from "./types";
import { clStats } from "./logic";

type T = (k: TranslationKey, p?: Record<string, string | number>) => string;

export interface PrintCtx { t: T; lang: Lang; project: Project; companyName: string; tagline?: string; logo?: string; preparedBy: string; signRole?: string; signName?: string; signature?: string }

const FIELD_LABEL: Record<string, TranslationKey> = {
  operator: "drillLog.f.operator", engineer: "drillLog.f.engineer", morningStart: "drillLog.f.morningStart", lunchBreak: "drillLog.f.lunchBreak",
  afternoonStart: "drillLog.f.afternoonStart", endOfDay: "drillLog.f.endOfDay", breakdownPeriods: "drillLog.f.breakdownPeriods",
  repairItem: "drillLog.f.repairItem", suspensionTime: "drillLog.f.suspensionTime", suspensionReason: "drillLog.f.suspensionReason",
};

const cell = { border: "1px solid var(--p-line)", padding: "2px 6px", verticalAlign: "top" } as const;

function Head({ c, title, dKey }: { c: PrintCtx; title: ReactNode; dKey?: string }) {
  const { t } = c;
  return (
    <div style={{ marginBottom: "3mm" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid var(--p-accent)", paddingBottom: "2mm" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "3mm" }}>
          {c.logo && <img src={c.logo} alt="" style={{ maxHeight: "12mm", maxWidth: "36mm", objectFit: "contain" }} />}
          <div>
            <div style={{ fontWeight: 700, fontSize: "12pt", color: "var(--p-title)" }}>{c.companyName}</div>
            <div style={{ fontSize: "8pt", color: "#555" }}>{c.tagline ?? t("drillLog.p.tag")}</div>
          </div>
        </div>
        <div style={{ fontSize: "8.5pt", textAlign: "right" }}>
          {dKey && <div><b>{t("drillLog.p.date")}:</b> {displayDate(dKey)}</div>}
          <div><b>{t("drillLog.p.exportedAt")}:</b> {new Date().toLocaleString(c.lang === "vi" ? "vi-VN" : "en-US")}</div>
        </div>
      </div>
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14pt", margin: "4mm 0 3mm", letterSpacing: ".3px" }}>{title}</div>
    </div>
  );
}

/** Chữ ký một người (giống báo cáo ngày): ngày, chức danh, ảnh chữ ký, họ tên. */
function Sign({ c, dKey }: { c: PrintCtx; dKey?: string }) {
  const { t } = c;
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "8mm", breakInside: "avoid" }}>
      <div style={{ width: "62mm", textAlign: "center", fontSize: "9pt" }}>
        <div style={{ fontStyle: "italic" }}>{displayDate(dKey || new Date().toISOString().slice(0, 10))}</div>
        <div style={{ fontWeight: 700, marginTop: "1mm" }}>{c.signRole || t("rp.signRoleDefault")}</div>
        <div style={{ fontStyle: "italic", fontSize: "8pt", color: "#555" }}>{t("rp.signAndName")}</div>
        <div style={{ height: "20mm", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {c.signature && <img src={c.signature} alt="" style={{ maxHeight: "20mm", maxWidth: "60mm" }} />}
        </div>
        <div style={{ fontWeight: 700 }}>{c.signName || c.preparedBy}</div>
      </div>
    </div>
  );
}

function InfoTable({ rows }: { rows: [string, string][] }) {
  return (
    <table className="rpt-tbl" style={{ marginBottom: "3mm" }}>
      <tbody>{rows.map(([k, v]) => <tr key={k}><td style={{ ...cell, width: "38%", fontWeight: 600, background: "var(--p-tint)" }}>{k}</td><td style={cell}>{v}</td></tr>)}</tbody>
    </table>
  );
}

function Pages({ c, children, total }: { c: PrintCtx; total: number; children: (pi: number) => ReactNode }) {
  return <>{Array.from({ length: total }, (_, pi) => (
    <section key={pi} className="a4-page" data-page={pi + 1}>
      {children(pi)}
      <div style={{ position: "absolute", bottom: "5mm", right: "10mm", fontSize: "8pt", color: "#666" }}>{c.t("common.page", { n: pi + 1 })}/{total}</div>
    </section>
  ))}</>;
}

/** Nhật ký máy khoan của MỘT ngày cho các máy đã chọn (mỗi máy một bảng 2 cột). */
export function DrillLogDocument({ c, machines, dKey }: { c: PrintCtx; machines: DrillMachine[]; dKey: string }) {
  const { t } = c;
  const blocks = machines.map((m) => {
    const data = getMachineDayLog(m, dKey).data;
    const rows = DRILL_LOG_FIELDS.map((f) => {
      const raw = f.key === "breakdownPeriods" ? formatBreakdownPeriods(data.breakdownPeriods) : f.key === "repairItem" ? (localizeRepairItem(data.repairItem, c.lang) || "—") : String(data[f.key] || "—");
      return { key: f.key, label: t(FIELD_LABEL[f.key]), value: raw };
    });
    const units = 1.8 + rows.reduce((a, r) => a + Math.max(textLines(r.value, 60), textLines(r.label, 38)), 0) + 0.8;
    return { m, rows, units };
  });
  const pages = paginateUnits(blocks.map((b) => b.units), 11, 8);
  return (
    <Pages c={c} total={pages.length}>{(pi) => (
      <>
        {pi === 0 && (
          <>
            <Head c={c} title={t("drillLog.printTitle")} dKey={dKey} />
            <InfoTable rows={[[t("drillLog.p.project"), c.project.name || "—"], [t("drillLog.p.location"), c.project.location || "—"]]} />
          </>
        )}
        {pages[pi].map((bi) => (
          <div key={blocks[bi].m.id} style={{ marginBottom: "3mm", breakInside: "avoid" }}>
            <div className="rpt-sec">{blocks[bi].m.name || "—"}</div>
            <table className="rpt-tbl">
              <tbody>{blocks[bi].rows.map((r) => (
                <tr key={r.key}><td style={{ ...cell, width: "38%", fontWeight: 600 }}>{r.label}</td><td style={{ ...cell, wordBreak: "break-word" }}>{r.value}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ))}
        {pi === pages.length - 1 && <Sign c={c} dKey={dKey} />}
      </>
    )}</Pages>
  );
}

/** Báo cáo tổng hợp lịch sử sửa chữa của 1 máy hoặc tất cả máy. */
export function RepairHistoryDocument({ c, machines, machineLabel }: { c: PrintCtx; machines: DrillMachine[]; machineLabel: string }) {
  const { t } = c;
  const rows = buildRepairRows(machines);
  const units = rows.map((r) => Math.max(textLines(localizeRepairItem(r.repairItem, c.lang) || "—", 34), textLines(r.suspensionReason || "—", 24), textLines(r.periods, 24), textLines(r.machine, 14)));
  const pages = paginateUnits(units, 14, 8);
  const th = (w: string, k: TranslationKey) => <th style={{ ...cell, width: w }}>{t(k)}</th>;
  return (
    <Pages c={c} total={pages.length}>{(pi) => (
      <>
        {pi === 0 && (
          <>
            <Head c={c} title={t("drillLog.p.repairTitle")} />
            <InfoTable rows={[[t("drillLog.p.project"), c.project.name || "—"], [t("drillLog.machine"), machineLabel]]} />
          </>
        )}
        <table className="rpt-tbl">
          <thead><tr>
            {th("11%", "drillLog.p.date")}{th("13%", "drillLog.machine")}{th("14%", "drillLog.f.operator")}{th("17%", "drillLog.f.breakdownPeriods")}{th("27%", "drillLog.f.repairItem")}{th("18%", "drillLog.f.suspensionReason")}
          </tr></thead>
          <tbody>
            {rows.length === 0 && pi === 0 && <tr><td colSpan={6} style={{ ...cell, textAlign: "center", color: "#888" }}>{t("drillLog.p.noRepair")}</td></tr>}
            {pages[pi].map((ri) => { const r = rows[ri]; return (
              <tr key={ri}>
                <td style={{ ...cell, whiteSpace: "nowrap" }}>{displayDate(r.dKey)}</td><td style={cell}>{r.machine}</td><td style={cell}>{r.operator || "—"}</td>
                <td style={cell}>{r.periods}</td><td style={{ ...cell, wordBreak: "break-word" }}>{localizeRepairItem(r.repairItem, c.lang) || "—"}</td><td style={{ ...cell, wordBreak: "break-word" }}>{r.suspensionReason || "—"}</td>
              </tr>
            ); })}
          </tbody>
        </table>
        {pi === pages.length - 1 && <Sign c={c} />}
      </>
    )}</Pages>
  );
}

/** Check list công việc của 1 máy/team trong 1 ngày (chỉ hiện đúng ngôn ngữ đang chọn). */
export function ChecklistDocument({ c, machine, dKey, operator, engineer, draft }: {
  c: PrintCtx; machine: DrillMachine; dKey: string; operator: string; engineer: string; draft: ChecklistDraft;
}) {
  const { t } = c;
  const rows = draft.tasks.map((x) => ({ text: taskText(x, t as never), done: !!x.done })).filter((r) => r.text);
  const s = clStats(draft);
  const pages = paginateUnits(rows.map((r) => textLines(r.text, 70)), 20, 8);
  return (
    <Pages c={c} total={pages.length}>{(pi) => (
      <>
        {pi === 0 && (
          <>
            <Head c={c} title={t("drillLog.p.checklistTitle")} />
            <InfoTable rows={[
              [t("drillLog.p.project"), c.project.name || "—"], [t("drillLog.cl.team"), machine.name || "—"], [t("drillLog.p.date"), displayDate(dKey)],
              [t("drillLog.f.operator"), operator || "—"], [t("drillLog.cl.engineer"), engineer || "—"], [t("drillLog.cl.preparedBy"), c.preparedBy || "—"],
              [t("drillLog.cl.progress"), `${s.done}/${s.total} ${t("drillLog.cl.done")} — ${s.pct}%`],
            ]} />
          </>
        )}
        <table className="rpt-tbl">
          <thead><tr><th style={{ ...cell, width: "8%" }}>{t("drillLog.p.no")}</th><th style={cell}>{t("drillLog.p.task")}</th><th style={{ ...cell, width: "24%" }}>{t("drillLog.p.status")}</th></tr></thead>
          <tbody>{pages[pi].map((ri) => (
            <tr key={ri}>
              <td style={{ ...cell, textAlign: "center" }}>{ri + 1}</td>
              <td style={{ ...cell, fontWeight: 600, wordBreak: "break-word" }}>{rows[ri].text}</td>
              <td style={{ ...cell, whiteSpace: "nowrap" }}>{rows[ri].done ? `✓ ${t("drillLog.cl.done")}` : `☐ ${t("drillLog.cl.pending")}`}</td>
            </tr>
          ))}</tbody>
        </table>
        {pi === pages.length - 1 && <Sign c={c} dKey={dKey} />}
      </>
    )}</Pages>
  );
}
