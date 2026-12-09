import { Fragment, type ReactNode } from "react";
import type { CompanySettings, Project } from "@/types";
import type { Lang, TranslationKey } from "@/i18n";
import { displayDate } from "@/core/dates";
import type { Consumable, EquipmentLog } from "./types";
import {
  checkinTotals, consumableDailyRows, consumableTotalRows, itemName, paginateFlow, toNum, type FlowEntry, type PageSlice,
} from "./logic";

type T = (k: TranslationKey, p?: Record<string, string | number>) => string;
export type PdfKind = "checkout" | "checkin" | "consumables";

export interface PdfData {
  kind: PdfKind; project: Project; log?: EquipmentLog; consumables?: Consumable[];
  company: CompanySettings; preparedBy: string; lang: Lang; t: T;
}

interface Cell { v: ReactNode; cls?: "num" | "ctr" }
type Row = Cell[] | null; // null = dòng "không có dữ liệu"
interface TableDef { heads: string[]; widths: string[] }

const PAGE_UNITS = 46; // đơn vị dòng khả dụng trên 1 trang (1 đơn vị ≈ 5.2 mm)
const HEAD_U = 1.6;
const SIGN_U = 8;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 1e6) / 1e6));
const no = (n: number): Cell => ({ v: n, cls: "ctr" });
const num = (n: number | string): Cell => ({ v: n, cls: "num" });

function build(d: PdfData): { tables: Record<string, TableDef>; entries: FlowEntry<Row>[]; titles: Record<string, string>; headerUnits: number; tailUnits: number; docTitle: string; info: [string, string][]; totals?: [string, number][] } {
  const { t, lang, project } = d;
  const info: [string, string][] = [[t("equipment.pdf.project"), project.name || "—"]];
  const tables: Record<string, TableDef> = {};
  const entries: FlowEntry<Row>[] = [];
  const titles: Record<string, string> = {};
  const addTable = (key: string, def: TableDef, rows: Row[]) => {
    tables[key] = def;
    entries.push({ t: "head", table: key, u: HEAD_U });
    (rows.length ? rows : [null]).forEach((row) => entries.push({ t: "row", table: key, row, u: 1 }));
  };
  const dash = (s?: string | null) => s || "—";

  if (d.kind === "consumables") {
    const items = d.consumables || [];
    const totals = consumableTotalRows(items);
    entries.push({ t: "title", key: "total", u: 1.4 }); titles.total = t("equipment.pdf.consumablesTotal");
    addTable("total", { heads: [t("equipment.materialName"), t("equipment.unit"), t("equipment.issued"), t("equipment.pdf.totalQty"), t("equipment.remaining")], widths: ["78mm", "26mm", "26mm", "30mm", "30mm"] },
      totals.map((r) => [{ v: r.name }, { v: dash(r.unit) }, num(r.issued != null ? fmt(r.issued) : "—"), num(fmt(r.total)), num(r.remaining != null ? fmt(r.remaining) : "—")]));
    const daily = consumableDailyRows(items);
    entries.push({ t: "title", key: "daily", u: 1.4 }); titles.daily = t("equipment.pdf.consumablesDaily");
    addTable("daily", { heads: [t("equipment.date"), t("equipment.materialName"), t("equipment.unit"), t("equipment.quantity")], widths: ["28mm", "96mm", "30mm", "36mm"] },
      daily.map((r) => [{ v: displayDate(r.dKey), cls: "ctr" }, { v: r.name }, { v: dash(r.unit) }, num(fmt(r.qty))]));
    return { tables, entries, titles, headerUnits: 10, tailUnits: SIGN_U, docTitle: t("equipment.pdf.consumablesTitle"), info };
  }

  info.push([t("equipment.pdf.location"), dash(project.location)], [t("equipment.pdf.engineer"), dash(project.siteEngineer)], [t("equipment.pdf.manager"), dash(project.manager)]);
  if (d.kind === "checkout") {
    const items = d.log?.items || [];
    addTable("main", { heads: [t("equipment.pdf.no"), t("equipment.colName"), t("equipment.colSpec"), t("equipment.colQty"), t("equipment.pdf.viewImage"), t("equipment.note")], widths: ["12mm", "70mm", "34mm", "20mm", "24mm", "30mm"] },
      items.map((it, i) => [no(i + 1), { v: itemName(it, lang) }, { v: dash(it.spec) }, num(fmt(toNum(it.qty))),
        { v: it.imageUrl ? <a href={it.imageUrl} style={{ color: "var(--p-title)" }}>{t("equipment.pdf.viewImage")}</a> : "—", cls: "ctr" }, { v: "" }]));
    return { tables, entries, titles, headerUnits: 14, tailUnits: SIGN_U, docTitle: t("equipment.pdf.checkoutTitle"), info };
  }
  const items = d.log?.checkin?.items || [];
  addTable("main", { heads: [t("equipment.pdf.no"), t("equipment.colName"), t("equipment.colSpec"), t("equipment.issued"), t("equipment.returned"), t("equipment.damaged"), t("equipment.lost"), t("equipment.note")], widths: ["10mm", "56mm", "28mm", "17mm", "17mm", "17mm", "17mm", "28mm"] },
    items.map((it, i) => [no(i + 1), { v: it.name }, { v: dash(it.spec) }, num(fmt(toNum(it.issuedQty))), num(fmt(toNum(it.returnedQty))), num(fmt(toNum(it.damagedQty))), num(fmt(toNum(it.lostQty))), { v: it.note || "" }]));
  const s = checkinTotals(items);
  return { tables, entries, titles, headerUnits: 14, tailUnits: SIGN_U + 4.5, docTitle: t("equipment.pdf.checkinTitle"), info,
    totals: [[t("equipment.totalIssued"), s.issued], [t("equipment.totalReturned"), s.returned], [t("equipment.totalDamaged"), s.damaged], [t("equipment.totalLost"), s.lost]] };
}

const clip = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;
const cellBorder = "1px solid var(--p-line)";

function Header({ d, docTitle, info }: { d: PdfData; docTitle: string; info: [string, string][] }) {
  const { company, lang, t } = d;
  const name = (lang === "en" ? company.nameEn : company.nameVi) || company.nameEn || company.nameVi || "";
  return (
    <div style={{ marginBottom: "3mm" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4mm", minHeight: "14mm" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "3mm" }}>
          {company.logo && <img src={company.logo} alt="" style={{ maxHeight: "14mm", maxWidth: "40mm" }} />}
          <div style={{ fontWeight: 700, fontSize: "10pt" }}>{name}</div>
        </div>
        <div style={{ fontSize: "8pt", textAlign: "right" }}><b>{t("equipment.pdf.exportedAt")}:</b> {new Date().toLocaleString(lang === "vi" ? "vi-VN" : "en-US")}</div>
      </div>
      <div style={{ textAlign: "center", fontWeight: 700, fontSize: "14pt", margin: "3mm 0" }}>{docTitle}</div>
      <table className="rpt-tbl" style={{ tableLayout: "fixed" }}>
        <colgroup><col style={{ width: "48mm" }} /><col /></colgroup>
        <tbody>{info.map(([k, v]) => (
          <tr key={k}><td style={{ ...clip, fontWeight: 700, background: "var(--p-tint)" }}>{k}</td><td style={clip}>{v}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Tail({ d, totals }: { d: PdfData; totals?: [string, number][] }) {
  const { t } = d;
  return (
    <div style={{ breakInside: "avoid" }}>
      {totals && (
        <table className="rpt-tbl" style={{ tableLayout: "fixed", marginTop: "3mm" }}>
          <tbody>
            {[0, 2].map((i) => (
              <tr key={i}>{[totals[i], totals[i + 1]].map(([k, v]) => (<Fragment key={k}><td style={{ fontWeight: 700, background: "var(--p-tint)" }}>{k}</td><td className="num">{fmt(v)}</td></Fragment>))}</tr>
            ))}
          </tbody>
        </table>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6mm", fontSize: "9pt", textAlign: "center" }}>
        {[[t("equipment.pdf.preparedBy"), d.preparedBy], [t("equipment.pdf.checkedBy"), ""], [t("equipment.pdf.headOfDept"), ""]].map(([role, nm]) => (
          <div key={role} style={{ width: "56mm" }}>
            <div style={{ fontWeight: 700 }}>{role}</div>
            <div style={{ fontStyle: "italic", fontSize: "8pt", color: "#555" }}>{d.lang === "vi" ? "(Ký, ghi rõ họ tên)" : "(Sign & full name)"}</div>
            <div style={{ height: "18mm" }} />
            <div style={{ fontWeight: 700 }}>{nm || " "}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PageBody({ slice, tables, titles, d }: { slice: PageSlice<Row>; tables: Record<string, TableDef>; titles: Record<string, string>; d: PdfData }) {
  // Gom các mục liên tiếp thuộc cùng một bảng thành một <table>.
  const blocks: ReactNode[] = [];
  let cur: { table: string; rows: FlowEntry<Row>[] } | null = null;
  const flush = () => {
    if (!cur) return;
    const def = tables[cur.table];
    const body = cur.rows.filter((e) => e.t === "row") as Extract<FlowEntry<Row>, { t: "row" }>[];
    blocks.push(
      <table key={`t${blocks.length}`} className="rpt-tbl" style={{ tableLayout: "fixed", marginBottom: "2mm" }}>
        <colgroup>{def.widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
        <thead><tr>{def.heads.map((h, i) => <th key={i} style={clip}>{h}</th>)}</tr></thead>
        <tbody>
          {body.map((e, i) => e.row
            ? <tr key={i}>{e.row.map((c, j) => <td key={j} className={c.cls} style={clip}>{c.v}</td>)}</tr>
            : <tr key={i}><td colSpan={def.heads.length} style={{ textAlign: "center", color: "#666" }}>{d.t(d.kind === "consumables" ? "equipment.pdf.noConsumables" : "equipment.pdf.noItems")}</td></tr>)}
        </tbody>
      </table>,
    );
    cur = null;
  };
  for (const e of slice.entries) {
    if (e.t === "title") { flush(); blocks.push(<div key={`s${blocks.length}`} className="rpt-sec" style={{ marginBottom: "1mm" }}>{titles[e.key]}</div>); }
    else if (e.t === "head") { flush(); cur = { table: e.table, rows: [] }; }
    else {
      if (!cur) cur = { table: e.table, rows: [] }; // trang tiếp theo: lặp lại hàng tiêu đề do paginateFlow đã thêm head
      cur.rows.push(e);
    }
  }
  flush();
  return <>{blocks}</>;
}

/** Phiếu A4 (xuất kho / nhập kho / báo cáo tiêu hao). Nhiều trang `.a4-page` — exportPdf() chụp từng trang. */
export function EquipmentPdf({ data }: { data: PdfData }) {
  const b = build(data);
  const pages = paginateFlow(b.entries, { first: PAGE_UNITS - b.headerUnits, rest: PAGE_UNITS, tail: b.tailUnits });
  return (
    <>
      {pages.map((p, i) => (
        <div key={i} className="a4-page">
          {i === 0 && <Header d={data} docTitle={b.docTitle} info={b.info} />}
          <PageBody slice={p} tables={b.tables} titles={b.titles} d={data} />
          {p.tail && <Tail d={data} totals={b.totals} />}
          <div style={{ position: "absolute", bottom: "6mm", right: "10mm", fontSize: "8pt", color: "#555" }}>{data.t("equipment.pdf.page", { n: i + 1, total: pages.length })}</div>
        </div>
      ))}
    </>
  );
}
