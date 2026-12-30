import { Fragment, useMemo } from "react";
import type { ActivityPhoto, CompanySettings, Project, ReportConfig, ReportMeta, ReportSectionId, WorkRow } from "@/types";
import type { TranslationKey } from "@/i18n";
import { companyDisplayName, type ReportLang } from "./reportLang";
import { displayDate } from "@/core/dates";
import { geoColWidths } from "./geoCols";
import { BH_COL_WIDTHS, BH_LABEL_MAX_LINES, BH_NOTE_MAX_LINES, bhRowUnits } from "./bhRows";
import { resolveCaption } from "./layoutCaption";
import { footerLabel } from "@/core/brand";
import { normalizeOrder, PHOTO_CELL_MM, PHOTO_IMG_MM, PHOTO_ROW_UNITS, cleanRows, locationSpans, nextDayKey, rowMinutes, totalMinutes, workRowUnits } from "./activity";
import { averagePct, statusOf, type ProgressRow } from "@/modules/projects/progress";
import { HEADER_UNITS, OVERALL_UNITS, LAYOUT_MIN_MM, LAYOUT_OVERHEAD_MM, MM_PER_UNIT, SIGNATURE_MM, paginate, textUnits, type FlowItem, type PageItem } from "./paginate";

type T = (k: TranslationKey, p?: Record<string, string | number>) => string;

export interface ReportData {
  project: Project; dKey: string; rows: ProgressRow[]; meta: ReportMeta; config: ReportConfig;
  company: CompanySettings; plan: string; lang: ReportLang; t: T;
  photos?: ActivityPhoto[];
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));
const pctColor = (p: number) => (p >= 100 ? "#0a7a4b" : p > 0 ? "#b45f06" : "#6b7280");
const dash = (n: number) => (n ? fmt(n) : "-");
// Ô văn bản luôn nằm trên MỘT dòng (cắt bằng dấu …) để chiều cao dòng cố định -> chia trang chính xác.
const clip = (mm: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: `${mm}mm`, ...extra });

/** Ô văn bản được xuống dòng, tối đa `lines` dòng (quá thì cắt bằng …); ký tự dài không có khoảng trắng vẫn bẻ dòng. */
const wrapCell = (lines: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  overflowWrap: "anywhere", wordBreak: "break-word", overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines,
  maxHeight: `${lines * 1.25 * 9 * 0.3528 + 1.3}mm`, lineHeight: 1.25, ...extra,
});

export interface FlowData { flow: FlowItem[]; geo: ProgressRow[]; topo: ProgressRow[]; bh: ProgressRow[]; work: WorkRow[]; next: WorkRow[]; photos: ActivityPhoto[] }
export function buildFlow(d: ReportData): FlowData {
  const geo = d.rows.filter((r) => r.kind === "soil");
  const topo = d.rows.filter((r) => r.kind === "survey");
  const bh = d.config.showBoreholeSummary ? geo : [];
  const work = d.config.showTodayWork ? cleanRows(d.meta.workToday) : [];
  const next = d.config.showNextWork ? cleanRows(d.meta.workNext) : [];
  const photos = d.config.showPhotos ? (d.photos ?? []) : [];
  const table = (name: "geo" | "bh" | "topo" | "work" | "next", n: number, units?: (i: number) => number): FlowItem[] => {
    if (!n) return [];
    const f: FlowItem[] = [{ t: "head", table: name }];
    for (let index = 0; index < n; index++) f.push({ t: "row", table: name, index, ...(units ? { units: units(index) } : {}) });
    f.push({ t: "groupAvg", table: name });
    return f;
  };
  const sections: Record<ReportSectionId, FlowItem[]> = {
    progress: [...table("geo", geo.length), ...table("bh", bh.length, (i) => bhRowUnits(bh[i])), ...table("topo", topo.length)],
    plan: d.config.showPlan === false ? [] : [{ t: "block", name: "plan", units: textUnits(d.plan || d.t("rp.noNextPlan")) }],
    layout: d.config.layoutImage ? [{ t: "block", name: "layout", units: (LAYOUT_OVERHEAD_MM + (d.config.layoutHeightMm ?? 150)) / MM_PER_UNIT, minUnits: (LAYOUT_OVERHEAD_MM + LAYOUT_MIN_MM) / MM_PER_UNIT }] : [],
    work: table("work", work.length, (i) => workRowUnits(work[i])),
    next: table("next", next.length, (i) => workRowUnits(next[i])),
    photos: photos.length ? [{ t: "head", table: "photo" }, ...Array.from({ length: Math.ceil(photos.length / 2) }, (_, index): FlowItem => ({ t: "row", table: "photo", index, units: PHOTO_ROW_UNITS }))] : [],
  };
  const flow: FlowItem[] = [];
  if (d.rows.length) flow.push({ t: "block", name: "overall", units: OVERALL_UNITS });
  for (const k of normalizeOrder(d.config.sectionOrder)) flow.push(...sections[k]);
  flow.push({ t: "block", name: "signature", units: SIGNATURE_MM / MM_PER_UNIT + 1 });
  return { flow, geo, topo, bh, work, next, photos };
}

const timeRange = (r: WorkRow) => (r.from || r.to ? `${r.from || "…"} – ${r.to || "…"}` : "");

/** Bảng nhật trình công việc (hôm nay / dự kiến ngày mai): Hố khoan | STT | Thời gian | Số phút | Nội dung | Ghi chú. */
function WorkTable({ d, rows, items, cont, title }: { d: ReportData; rows: WorkRow[]; items: PageItem[]; cont: boolean; title: string }) {
  const { t } = d;
  const ids = items.filter((p) => p.item.t === "row").map((p) => (p.item as { index: number }).index);
  const spans = locationSpans(ids.map((i) => rows[i]));
  let seen = -1;
  return (
    <>
      {!cont && <div className="rpt-sec">{title}</div>}
      <table className="rpt-tbl">
        <thead><tr>
          <th style={{ width: "14%" }}>{t("rp.col.location")}</th><th style={{ width: "5%" }}>{t("rp.col.no")}</th><th style={{ width: "16%" }}>{t("rp.col.timeRange")}</th>
          <th style={{ width: "9%" }}>{t("rp.col.minutes")}</th><th>{t("rp.col.operation")}</th><th style={{ width: "22%" }}>{t("rp.col.note")}</th>
        </tr></thead>
        <tbody>{items.map((p, k) => {
          if (p.item.t === "groupAvg") return (
            <tr key={k} className="rpt-sub"><td colSpan={3} className="num">{t("rp.col.totalMinutes")}</td><td className="num">{totalMinutes(rows)}</td><td /><td /></tr>);
          if (p.item.t !== "row") return null;
          const r = rows[p.item.index];
          seen++;
          return (
            <tr key={k}>
              {spans[seen] > 0 && <td rowSpan={spans[seen]} style={{ fontWeight: 700 }}>{r.loc}</td>}
              <td className="ctr">{p.item.index + 1}</td><td className="nw">{timeRange(r)}</td><td className="num">{rowMinutes(r) || ""}</td>
              <td style={{ overflowWrap: "anywhere" }}>{r.content}</td><td style={{ overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{r.note}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </>
  );
}

/** Bảng ảnh hoạt động: 2 ảnh mỗi hàng, chú thích in đậm nghiêng dưới ảnh. */
function PhotoTable({ d, photos, items, cont }: { d: ReportData; photos: ActivityPhoto[]; items: PageItem[]; cont: boolean }) {
  const { t } = d;
  const cell = (ph?: ActivityPhoto) => (
    <td style={{ width: "50%", height: `${PHOTO_CELL_MM}mm`, padding: "1.5mm", verticalAlign: "middle" }}>
      {ph && <>
        <div style={{ height: `${PHOTO_IMG_MM}mm`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img src={ph.image} alt="" style={{ maxWidth: "100%", maxHeight: `${PHOTO_IMG_MM}mm`, objectFit: "contain" }} />
        </div>
        <div style={{ marginTop: "1mm", fontWeight: 700, fontStyle: "italic", fontSize: "8.5pt", lineHeight: 1.2, overflow: "hidden", maxHeight: "8mm" }}>{ph.caption}</div>
      </>}
    </td>
  );
  return (
    <>
      {!cont && <div className="rpt-sec">{t("rp.sectionPhotos")} — {displayDate(d.dKey)}</div>}
      <table className="rpt-tbl"><tbody>{items.map((p, k) => {
        if (p.item.t !== "row") return null;
        const i = p.item.index * 2;
        return <tr key={k} style={{ breakInside: "avoid" }}>{cell(photos[i])}{cell(photos[i + 1])}</tr>;
      })}</tbody></table>
    </>
  );
}

function Signature({ d }: { d: ReportData }) {
  const { t, config, meta } = d;
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6mm", breakInside: "avoid" }}>
      <div style={{ width: "62mm", textAlign: "center", fontSize: "9pt" }}>
        <div style={{ fontStyle: "italic" }}>{displayDate(meta.signDate || d.dKey)}</div>
        <div style={{ fontWeight: 700, marginTop: "1mm" }}>{config.signRole || t("rp.signRoleDefault")}</div>
        <div style={{ fontStyle: "italic", fontSize: "8pt", color: "#555" }}>{t("rp.signAndName")}</div>
        <div style={{ height: "20mm", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {config.signature && <img src={config.signature} alt="" style={{ maxHeight: "20mm", maxWidth: "60mm" }} />}
        </div>
        <div style={{ fontWeight: 700 }}>{config.signName || meta.engineer || ""}</div>
      </div>
    </div>
  );
}

function ReportHeader({ d }: { d: ReportData }) {
  const { t, meta, project, company, lang } = d;
  const companyName = companyDisplayName(lang, company.nameVi, company.nameEn);
  const cell = { border: "1px solid var(--p-line)", padding: "2px 6px" } as const;
  return (
    <div style={{ marginBottom: "3mm" }}>
      <table className="rpt-tbl" style={{ marginBottom: 0 }}>
        <tbody>
          <tr>
            <td style={{ width: "30%", textAlign: "center", padding: "4px" }}>
              {company.logo && <img src={company.logo} alt="" style={{ maxHeight: "16mm", maxWidth: "52mm", objectFit: "contain" }} />}
              <div style={{ fontSize: "7pt", fontWeight: 700, marginTop: "1mm" }}>{companyName}</div>
            </td>
            <td style={{ textAlign: "center", fontStyle: "italic", fontWeight: 700, color: "var(--p-title)", fontSize: "11pt", whiteSpace: "pre-line" }}>
              {(meta.title || t("rp.reportTitleDefault")).toUpperCase()}
            </td>
            <td style={{ width: "26%", padding: 0 }}>
              <div style={{ padding: "3px 6px", textAlign: "center", borderBottom: "1px solid var(--p-line)" }}>
                <div style={{ fontSize: "7pt", color: "#555", fontWeight: 700 }}>{t("rp.reportNoLabel")}</div>
                <div style={{ fontWeight: 700, fontSize: "11pt" }}>{meta.reportNo || ""}</div>
              </div>
              <div style={{ padding: "3px 6px", textAlign: "center" }}>
                <div style={{ fontSize: "7pt", color: "#555", fontWeight: 700 }}>{t("rp.dateLabel")}</div>
                <div style={{ fontWeight: 700, fontSize: "11pt" }}>{displayDate(d.dKey)}</div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <table className="rpt-tbl" style={{ marginTop: "-2px" }}>
        <tbody>
          <tr><td style={{ ...cell, width: "22%", fontWeight: 700 }}>{t("rp.projectLabel")}:</td><td colSpan={3} style={{ fontStyle: "italic", fontWeight: 700 }}>{project.name}</td></tr>
          <tr><td style={{ ...cell, fontWeight: 700 }}>{t("rp.locationLabel")}:</td><td colSpan={3} style={{ fontStyle: "italic", fontWeight: 700 }}>{project.location || ""}</td></tr>
          <tr>
            <td style={{ ...cell, fontWeight: 700 }}>{t("rp.engineerLabel")}:</td><td style={{ width: "30%", fontWeight: 600 }}>{meta.engineer || ""}</td>
            <td style={{ ...cell, width: "14%", fontWeight: 700 }}>{t("rp.weatherLabel")}:</td><td>{meta.weather || ""}</td>
          </tr>
          <tr><td style={{ ...cell, fontWeight: 700 }}>{t("rp.equipmentLabel")}:</td><td colSpan={3}>{meta.equipment || ""}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

function GeoTable({ d, rows, items, cont }: { d: ReportData; rows: ProgressRow[]; items: PageItem[]; cont: boolean }) {
  const { t } = d;
  const actual = d.config.showActualCoord !== false;
  return (
    <>
      {!cont && <div className="rpt-sec" style={{ display: "flex", justifyContent: "space-between" }}>
        <span>{t("rp.sectionGeo")}</span>
        <span style={{ fontWeight: 600 }}>{t("rp.completedOf", { done: rows.filter((r) => r.pct >= 100).length, total: rows.length, pct: averagePct(rows).toFixed(1) })}</span>
      </div>}
      <table className="rpt-tbl rpt-fixed">
        <colgroup>{geoColWidths(actual).map((w, i) => <col key={i} style={{ width: `${w}%` }} />)}</colgroup>
        <thead>
          <tr>
            <th rowSpan={3}>{t("rp.col.no")}</th><th rowSpan={3}>{t("rp.col.borehole")}</th>
            <th colSpan={actual ? 4 : 2}>{t("rp.col.coord")}</th><th rowSpan={3}>{t("rp.col.elev")}</th>
            <th rowSpan={3}>{t("rp.col.unit")}</th><th rowSpan={3}>{t("rp.col.contractQty")}</th><th rowSpan={3}>{t("rp.col.completed")}</th>
            <th rowSpan={3}>{t("rp.col.extra")}</th><th rowSpan={3}>{t("rp.col.pctDone")}</th>
          </tr>
          <tr><th colSpan={2}>{t("rp.col.design")}</th>{actual && <th colSpan={2}>{t("rp.col.actual")}</th>}</tr>
          <tr><th>N</th><th>E</th>{actual && <><th>N</th><th>E</th></>}</tr>
        </thead>
        <tbody>{items.map((p, k) => {
          if (p.item.t === "groupAvg") return <tr key={k} className="rpt-sub"><td colSpan={actual ? 11 : 9} className="num">{t("rp.groupGeo")} — {t("rp.col.avg")}</td><td className="num" style={{ color: pctColor(averagePct(rows)) }}>{averagePct(rows).toFixed(1)}%</td></tr>;
          if (p.item.t !== "row") return null;
          const r = rows[p.item.index];
          return (
            <tr key={k}>
              <td className="ctr">{p.item.index + 1}</td><td style={clip(30, { fontWeight: 700 })}>{r.label}</td>
              <td className="num coord">{r.coordN || ""}</td><td className="num coord">{r.coordE || ""}</td>{actual && <><td className="num coord">{r.actualN || ""}</td><td className="num coord">{r.actualE || ""}</td></>}
              <td className="num">{r.elevation || ""}</td>
              <td className="ctr nw">{r.unit}</td><td className="num">{fmt(r.contract)}</td><td className="num" style={{ fontWeight: 700 }}>{dash(r.total)}</td>
              <td className="num">{dash(r.extra)}</td>
              <td className="num" style={{ fontWeight: 700, color: pctColor(r.pct) }}>{r.pct > 0 ? `${r.pct.toFixed(1)}%` : "-"}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </>
  );
}

function BhTable({ d, rows, items, cont }: { d: ReportData; rows: ProgressRow[]; items: PageItem[]; cont: boolean }) {
  const { t } = d;
  const sum = (f: (r: ProgressRow) => number) => Math.round(rows.reduce((a, r) => a + f(r), 0) * 100) / 100;
  return (
    <>
      {!cont && <div className="rpt-sec">{t("rp.sectionBh")}</div>}
      <table className="rpt-tbl rpt-fixed rpt-bh">
        <colgroup>{BH_COL_WIDTHS.map((w, i) => <col key={i} style={{ width: `${w}%` }} />)}</colgroup>
        <thead><tr>
          <th>{t("rp.col.no")}</th><th>{t("rp.col.borehole")}</th><th>{t("rp.col.team")}</th><th>{t("rp.col.totalM")}</th>
          <th>{t("rp.col.soilM")}</th><th>{t("rp.col.rockM")}</th><th>{t("rp.col.extraM")}</th><th>{t("rp.col.startDate")}</th><th>{t("rp.col.endDate")}</th><th>{t("rp.col.waterM")}</th><th>{t("rp.col.note")}</th>
        </tr></thead>
        <tbody>{items.map((p, k) => {
          if (p.item.t === "groupAvg") return (
            <tr key={k} className="rpt-sub"><td colSpan={3} className="num">{t("rp.col.count")}: {rows.length}</td>
              <td className="num">{dash(sum((r) => r.total))}</td><td className="num">{dash(sum((r) => r.soilM ?? 0))}</td><td className="num">{dash(sum((r) => r.rockM ?? 0))}</td><td className="num">{dash(sum((r) => r.extra))}</td><td colSpan={4} />
            </tr>);
          if (p.item.t !== "row") return null;
          const r = rows[p.item.index];
          return (
            <tr key={k}>
              <td className="ctr">{p.item.index + 1}</td><td><div style={wrapCell(BH_LABEL_MAX_LINES, { fontWeight: 700 })}>{r.label}</div></td><td><div style={wrapCell(BH_LABEL_MAX_LINES)}>{r.assignee}</div></td>
              <td className="num" style={{ fontWeight: 700 }}>{dash(r.total)}</td>
              <td className="num">{r.soilM != null ? fmt(r.soilM) : ""}</td><td className="num">{r.rockM != null ? fmt(r.rockM) : ""}</td>
              <td className="num">{dash(r.extra)}</td>
              <td className="num dt">{r.startDate ? displayDate(r.startDate) : ""}</td><td className="num dt">{r.endDate ? displayDate(r.endDate) : ""}</td><td className="num">{r.waterLevel || ""}</td>
              <td><div style={wrapCell(BH_NOTE_MAX_LINES)}>{r.note || ""}</div></td>
            </tr>
          );
        })}</tbody>
      </table>
    </>
  );
}

function TopoTable({ d, rows, items, cont }: { d: ReportData; rows: ProgressRow[]; items: PageItem[]; cont: boolean }) {
  const { t } = d;
  return (
    <>
      {!cont && <div className="rpt-sec" style={{ display: "flex", justifyContent: "space-between" }}>
        <span>{t("rp.sectionTopo")}</span>
        <span style={{ fontWeight: 600 }}>{t("rp.completedOf", { done: rows.filter((r) => r.pct >= 100).length, total: rows.length, pct: averagePct(rows).toFixed(1) })}</span>
      </div>}
      <table className="rpt-tbl">
        <thead><tr>
          <th style={{ width: "5%" }}>{t("rp.col.no")}</th><th>{t("rp.col.item")}</th><th>{t("rp.col.team")}</th><th>{t("rp.col.unit")}</th>
          <th>{t("rp.col.contract")}</th><th>{t("rp.col.today")}</th><th>{t("rp.col.total")}</th><th>{t("rp.col.remaining")}</th><th>{t("rp.col.progress")}</th>
        </tr></thead>
        <tbody>{items.map((p, k) => {
          if (p.item.t === "groupAvg") return <tr key={k} className="rpt-sub"><td colSpan={8} className="num">{t("rp.groupTopo")} — {t("rp.col.avg")}</td><td className="num" style={{ color: pctColor(averagePct(rows)) }}>{averagePct(rows).toFixed(1)}%</td></tr>;
          if (p.item.t !== "row") return null;
          const r = rows[p.item.index];
          return (
            <tr key={k}>
              <td className="ctr">{p.item.index + 1}</td><td style={clip(70, { fontWeight: 600 })}>{r.label}</td><td style={clip(34)}>{r.assignee}</td><td className="ctr nw">{r.unit}</td>
              <td className="num">{fmt(r.contract)}</td><td className="num" style={{ fontWeight: 700 }}>{dash(r.today)}</td><td className="num">{dash(r.total)}</td><td className="num">{dash(r.remaining)}</td>
              <td className="num" style={{ fontWeight: 700, color: pctColor(r.pct) }}>{r.pct > 0 ? `${r.pct.toFixed(1)}%` : "-"}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </>
  );
}

function Block({ d, name, fitUnits }: { d: ReportData; name: "overall" | "plan" | "signature" | "layout"; fitUnits?: number }) {
  const { t } = d;
  if (name === "overall") {
    const avg = averagePct(d.rows);
    return (
      <div style={{ margin: "1mm 0 3mm", breakInside: "avoid" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "9.5pt", marginBottom: "1mm" }}>
          <span>{t("rp.overallProgress")}</span><span>{avg.toFixed(1)}%</span>
        </div>
        <div style={{ position: "relative", height: "4.5mm", borderRadius: "2.25mm", background: "var(--p-track)", overflow: "hidden", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}>
          {/* Gradient thật (nền CSS) trải trên phần đã đầy, luôn thấy đủ các màu */}
          <div style={{ width: `${Math.min(100, Math.max(0, avg))}%`, height: "100%", borderRadius: "2.25mm", backgroundImage: "var(--p-grad)", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }} />
        </div>
        </div>
    );
  }
  if (name === "signature") return <Signature d={d} />;
  if (name === "layout") {
    const want = d.config.layoutHeightMm ?? 150;
    const h = fitUnits ? Math.max(LAYOUT_MIN_MM, Math.min(want, Math.floor(fitUnits * MM_PER_UNIT - LAYOUT_OVERHEAD_MM))) : want;
    return (
      <div style={{ marginTop: "3mm", breakInside: "avoid" }}>
        <div className="rpt-sec">{t("rp.sectionLayout")}</div>
        <div className="rpt-box" style={{ height: `${h}mm`, background: "#f3f6fa", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <img src={d.config.layoutImage} alt="" style={{ width: "100%", height: "100%", objectFit: d.config.layoutFit ?? "contain" }} />
        </div>
        <div style={{ textAlign: "center", fontStyle: "italic", fontSize: "8.5pt", marginTop: "1.5mm" }}>{resolveCaption(d.config, d.t)}</div>
        </div>
    );
  }
  if (name === "plan") return (
    <div style={{ marginTop: "3mm", breakInside: "avoid" }}>
      <div className="rpt-sec">{t("rp.sectionNext")}</div>
      <div className="rpt-box" style={{ padding: "3px 6px", whiteSpace: "pre-wrap", fontStyle: "italic", fontSize: "9pt", textAlign: "center" }}>{d.plan || t("rp.noNextPlan")}</div>
    </div>
  );
  return null;
}

/** Toàn bộ báo cáo: các trang A4 nền trắng (không phụ thuộc theme). */
export function ReportDocument({ data: d }: { data: ReportData }) {
  const { flow, geo, topo, bh, work, next, photos } = useMemo(() => buildFlow(d), [d]);
  const pages = useMemo(() => paginate(flow, HEADER_UNITS + (d.lang === "both" ? 1 : 0), !!d.config.autoFill), [flow, d.lang, d.config.autoFill]);
  const total = pages.length;

  const renderPage = (items: PageItem[]) => {
    // Gom các dòng liên tiếp của cùng một bảng vào một <table>
    const out: React.ReactNode[] = [];
    let i = 0;
    while (i < items.length) {
      const first = items[i];
      if (first.item.t === "block") { out.push(<Block key={i} d={d} name={first.item.name} fitUnits={first.fitUnits} />); i++; continue; }
      const table = first.item.table;
      const cont = first.item.t === "head" ? !!first.continued : true;
      const group: PageItem[] = [];
      let j = i + (first.item.t === "head" ? 1 : 0);
      while (j < items.length && items[j].item.t !== "head" && items[j].item.t !== "block") { group.push(items[j]); j++; }
      out.push(<Fragment key={i}>{table === "geo" ? <GeoTable d={d} rows={geo} items={group} cont={cont} /> : table === "photo" ? <PhotoTable d={d} photos={photos} items={group} cont={cont} /> : table === "work" ? <WorkTable d={d} rows={work} items={group} cont={cont} title={`${d.t("rp.sectionWork")} — ${displayDate(d.dKey)}`} /> : table === "next" ? <WorkTable d={d} rows={next} items={group} cont={cont} title={`${d.t("rp.sectionWorkNext")} — ${displayDate(nextDayKey(d.dKey))}`} /> : table === "bh" ? <BhTable d={d} rows={bh} items={group} cont={cont} /> : <TopoTable d={d} rows={topo} items={group} cont={cont} />}</Fragment>);
      i = j;
    }
    return out;
  };

  const footer = (n: number) => (
    <div style={{ position: "absolute", left: "10mm", right: "10mm", bottom: "5mm", display: "flex", justifyContent: "space-between", fontSize: "7.5pt", color: "#666" }}>
      <span>{[footerLabel(d.config, companyDisplayName(d.lang, d.company.nameVi, d.company.nameEn), d.t("app.name")), d.config.footerShowDate === false ? "" : displayDate(d.dKey)].filter(Boolean).join(" · ")}</span>
      <span>{d.config.footerShowPage === false ? "" : `${d.t("common.page", { n })} / ${total}`}</span>
    </div>
  );

  return (
    <>
      {pages.map((items, pi) => (
        <section key={pi} className={`a4-page${d.lang === "both" ? " rpt-bi" : ""}`} data-page={pi + 1}>
          {pi === 0 ? <ReportHeader d={d} /> : null}
          {renderPage(items)}
          {footer(pi + 1)}
        </section>
      ))}
    </>
  );
}

/** Tóm tắt dạng chữ để dán vào Zalo/email. */
export function buildSummaryText(d: ReportData): string {
  const { t } = d;
  const L: string[] = [];
  L.push(`${(d.meta.title || t("rp.reportTitleDefault")).toUpperCase()} — ${displayDate(d.dKey)}${d.meta.reportNo ? ` (${d.meta.reportNo})` : ""}`);
  L.push(`${t("rp.projectLabel")}: ${d.project.name}`);
  if (d.project.location) L.push(`${t("rp.locationLabel")}: ${d.project.location}`);
  if (d.meta.weather) L.push(`${t("rp.weatherLabel")}: ${d.meta.weather}`);
  L.push("");
  const worked = d.rows.filter((r) => r.today > 0);
  if (worked.length === 0) L.push(`• ${t("rp.noActivity")}`);
  worked.forEach((r) => L.push(`• ${r.label}: +${fmt(r.today)} ${r.unit} (${t("rp.col.total").toLowerCase()} ${fmt(r.total)}/${fmt(r.contract)}, ${r.pct.toFixed(1)}%)`));
  L.push("");
  L.push(`${t("rp.col.avg")}: ${averagePct(d.rows).toFixed(1)}% — ${d.rows.filter((r) => statusOf(r.pct) === "done").length}/${d.rows.length} ${t("rp.col.count").toLowerCase()}`);
  if (d.plan) { L.push(""); L.push(`${t("rp.nextPlan")}: ${d.plan}`); }
  return L.join("\n");
}
