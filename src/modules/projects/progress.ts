import type { Borehole, DailyLog, ProjectSummary, SurveyItem } from "@/types";

/**
 * Logic tính tiến độ — port NGUYÊN VĂN từ app cũ (js/report.js buildReportRows, js/store.js sumDailyLog):
 *  - Lũy kế = tổng mọi ngày trong dailyLog, làm tròn 1e-6 để loại sai số số thực (66.79999999999998 -> 66.8).
 *  - % của từng hạng mục = lũy kế / hợp đồng, KHÔNG chặn trần (có thể > 100%, đúng thực tế như app cũ).
 *  - Thứ tự: đang thực hiện -> đã hoàn thành -> chưa bắt đầu; trong mỗi nhóm sắp A-Z tự nhiên.
 *
 * THAY ĐỔI DUY NHẤT so với app cũ (cần anh duyệt): "tiến độ trung bình" của dự án/nhóm tính mỗi hạng mục tối đa 100%
 * (giống GEO-REPORT PRO). App cũ không chặn nên có thể hiện "121%". Đổi CAP_AVERAGE_AT_100 = false để quay lại hành vi cũ.
 */
export const CAP_AVERAGE_AT_100 = true;

export function sumDailyLog(log?: DailyLog | null): number {
  if (!log) return 0;
  const sum = Object.values(log).reduce((a, b) => a + (Number(b) || 0), 0);
  return Math.round(sum * 1e6) / 1e6;
}

export type ItemStatus = "done" | "inProgress" | "notStarted";
export function statusOf(pct: number): ItemStatus {
  return pct >= 100 ? "done" : pct > 0 ? "inProgress" : "notStarted";
}

export interface ProgressRow {
  id: string;
  kind: "soil" | "survey";
  label: string;
  unit: string;
  assignee: string;
  contract: number;
  today: number;
  total: number;
  remaining: number;
  /** KL phát sinh = phần vượt hợp đồng (tự tính). */
  extra: number;
  pct: number;
  // Chỉ có ở hố khoan (dùng cho bảng báo cáo):
  coordN?: string; coordE?: string; actualN?: string; actualE?: string; startDate?: string; endDate?: string; elevation?: string; waterLevel?: string; soilM?: number; rockM?: number; note?: string;
}

export function buildRows(
  boreholes: Borehole[],
  surveyItems: SurveyItem[],
  dKey: string,
  surveyLabel: (s: SurveyItem) => string,
  unitLabel: (u: string) => string = (u) => u,
): ProgressRow[] {
  const rows: ProgressRow[] = [];
  for (const b of boreholes) {
    const total = sumDailyLog(b.dailyLog);
    const contract = Number(b.contractVolume) || 0;
    rows.push({
      id: b.id, kind: "soil", label: b.name || "—", unit: "m", assignee: b.team || "—",
      contract, today: Number(b.dailyLog?.[dKey]) || 0, total,
      remaining: Math.max(0, Math.round((contract - total) * 1e6) / 1e6),
      extra: Math.max(0, Math.round((total - contract) * 1e6) / 1e6),
      pct: contract > 0 ? (total / contract) * 100 : 0,
      coordN: b.coordN, coordE: b.coordE, actualN: b.actualN, actualE: b.actualE, startDate: b.startDate, endDate: b.endDate, elevation: b.elevation, waterLevel: b.waterLevel, soilM: b.soilM, rockM: b.rockM, note: b.note,
    });
  }
  for (const s of surveyItems) {
    const total = sumDailyLog(s.dailyLog);
    const contract = Number(s.contractQty) || 0;
    rows.push({
      id: s.id, kind: "survey", label: surveyLabel(s), unit: unitLabel(s.unit ?? ""), assignee: s.assignee || "—",
      contract, today: Number(s.dailyLog?.[dKey]) || 0, total,
      remaining: Math.max(0, Math.round((contract - total) * 1e6) / 1e6),
      extra: Math.max(0, Math.round((total - contract) * 1e6) / 1e6),
      pct: contract > 0 ? (total / contract) * 100 : 0,
    });
  }
  const rank = (r: ProgressRow) => (r.pct > 0 && r.pct < 100 ? 0 : r.pct >= 100 ? 1 : 2);
  rows.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" }));
  return rows;
}

export function averagePct(rows: { pct: number }[]): number {
  if (!rows.length) return 0;
  const sum = rows.reduce((a, r) => a + (CAP_AVERAGE_AT_100 ? Math.min(100, r.pct) : r.pct), 0);
  return sum / rows.length;
}

export function computeSummary(rows: ProgressRow[]): ProjectSummary {
  return {
    itemsTotal: rows.length,
    itemsDone: rows.filter((r) => r.pct >= 100).length,
    pctAvg: Math.round(averagePct(rows) * 10) / 10,
  };
}

export function groupStats(rows: ProgressRow[]) {
  return {
    count: rows.length,
    done: rows.filter((r) => statusOf(r.pct) === "done").length,
    inProgress: rows.filter((r) => statusOf(r.pct) === "inProgress").length,
    notStarted: rows.filter((r) => statusOf(r.pct) === "notStarted").length,
    avg: averagePct(rows),
  };
}

/** Phân loại dự án theo số liệu tổng hợp (dùng cho Dashboard). */
export function projectState(s?: ProjectSummary): ItemStatus {
  if (!s || s.itemsTotal === 0) return "notStarted";
  if (s.pctAvg >= 100) return "done";
  return s.pctAvg > 0 ? "inProgress" : "notStarted";
}

export function sameSummary(a?: ProjectSummary, b?: ProjectSummary): boolean {
  return !!a && !!b && a.itemsTotal === b.itemsTotal && a.itemsDone === b.itemsDone && Math.abs(a.pctAvg - b.pctAvg) < 0.05;
}
