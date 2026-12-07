// Logic thuần của module Nhật ký máy khoan + Check list (có test trong logic.test.ts).
import type { BreakdownPeriod, ChecklistDraft, CustomTask, DayLog, DayLogField, DrillChecklist, DrillMachine } from "./types";

/**
 * Hạng mục sửa máy khoan có sẵn. Đây là GIÁ TRỊ LƯU TRONG DB (song ngữ trong cùng một chuỗi) nên
 * KHÔNG dịch và KHÔNG đổi chữ — giữ nguyên như app cũ để dữ liệu cũ vẫn khớp.
 */
export const REPAIR_ITEM_OPTIONS = [
  "Hỏng búa SPT / SPT Hammer broken",
  "Hỏng côn / Clutch broken",
  "Hỏng bơm / Pump broken",
  "Hỏng hộp số phụ / Auxiliary gearbox broken",
  "Hỏng đầu rồng / Main drilling rod broken",
  "Hỏng bạc đạn / Bearing broken",
  "Hỏng máy nổ / Diesel machine broken",
  "Hỏng co nối / Valve broken",
  "Hỏng tời / Winch broken",
  "Hỏng ống khoan / Drilling tube broken",
  "Hỏng đầu bò / Machine Front broken",
  "Hỏng hộp số chính / Main gear box broken",
  "Hỏng hệ thống thủy lực / Hydraulic system broken",
  "Hỏng tháp khoan / Tower broken",
  "Hỏng ống SPT / SPT tube broken",
  "Hết nhớt thủy lực / Out of hydraulic oil",
  "Hết nhớt máy / Out of machine oil",
  "Hết nhớt hộp số / Out of gear box oil",
] as const;

export type FieldType = "text" | "time" | "periods" | "multiselect";
/** Thứ tự và kiểu các trường nhật ký ngày (giống DRILL_LOG_FIELDS của app cũ). */
export const DRILL_LOG_FIELDS: { key: DayLogField; type: FieldType }[] = [
  { key: "operator", type: "text" },
  { key: "engineer", type: "text" },
  { key: "morningStart", type: "time" },
  { key: "lunchBreak", type: "time" },
  { key: "afternoonStart", type: "time" },
  { key: "endOfDay", type: "time" },
  { key: "breakdownPeriods", type: "periods" },
  { key: "repairItem", type: "multiselect" },
  { key: "suspensionTime", type: "time" },
  { key: "suspensionReason", type: "text" },
];

/**
 * Nhật ký của một máy trong một ngày. Nếu ngày đó chưa có thì kế thừa ngày gần nhất TRƯỚC đó
 * (carried = true) — người dùng chỉ sửa những gì thay đổi.
 */
export function getMachineDayLog(m: Pick<DrillMachine, "dailyLogs">, dKey: string): { data: DayLog; carried: boolean } {
  const logs = m.dailyLogs || {};
  if (logs[dKey]) return { data: logs[dKey], carried: false };
  const prev = Object.keys(logs).filter((d) => d < dKey).sort();
  if (prev.length) return { data: { ...logs[prev[prev.length - 1]] }, carried: true };
  return { data: {}, carried: false };
}

// ---------- Hạng mục sửa (chuỗi "a; b; tự nhập") ----------
export function parseRepairItem(value?: string): { parts: string[]; selected: Set<string>; manual: string } {
  const parts = (value || "").split(";").map((s) => s.trim()).filter(Boolean);
  const known = new Set<string>(REPAIR_ITEM_OPTIONS);
  return {
    parts,
    selected: new Set(parts.filter((p) => known.has(p))),
    manual: parts.filter((p) => !known.has(p)).join("; "),
  };
}
/** Ghép lại: các hạng mục có sẵn theo thứ tự danh sách + phần tự nhập (đã trim) ở cuối. */
export function composeRepairItem(selected: Set<string>, manualEnabled: boolean, manualText: string): string {
  const checked = REPAIR_ITEM_OPTIONS.filter((o) => selected.has(o)) as string[];
  const manual = manualEnabled ? manualText.trim() : "";
  return (manual ? [...checked, manual] : checked).join("; ");
}

export function formatBreakdownPeriods(periods: unknown): string {
  if (!Array.isArray(periods) || !periods.length) return "—";
  return (periods as BreakdownPeriod[]).map((p) => `${p.start || "?"} → ${p.end || "?"}`).join("; ");
}

// ---------- Báo cáo lịch sử sửa chữa ----------
export interface RepairRow { dKey: string; machine: string; operator: string; periods: string; repairItem: string; suspensionReason: string }

/** Gom mọi ngày có ghi nhận hỏng máy / hạng mục sửa của các máy, sắp theo ngày rồi tên máy. */
export function buildRepairRows(machines: DrillMachine[]): RepairRow[] {
  const rows: RepairRow[] = [];
  machines.forEach((m) => {
    const logs = m.dailyLogs || {};
    Object.keys(logs).sort().forEach((dKey) => {
      const d = logs[dKey] || {};
      const periods = Array.isArray(d.breakdownPeriods) ? d.breakdownPeriods : [];
      const has = (d.repairItem && String(d.repairItem).trim()) || periods.length > 0;
      if (!has) return;
      rows.push({
        dKey, machine: m.name || "—", operator: d.operator || "", periods: formatBreakdownPeriods(periods),
        repairItem: d.repairItem || "", suspensionReason: d.suspensionReason || "",
      });
    });
  });
  rows.sort((a, b) => a.dKey === b.dKey
    ? a.machine.localeCompare(b.machine, undefined, { numeric: true, sensitivity: "base" })
    : a.dKey.localeCompare(b.dKey));
  return rows;
}

// ---------- Check list công việc ----------
/** Mã công việc cố định (lưu trong DB theo mã). Nội dung hiển thị lấy từ bảng dịch `drillLog.cl.item.{id}`. */
export const CHECKLIST_ITEM_IDS = ["toolbox", "housekeeping", "progress_photos", "drill_log", "boring_log", "report_rock", "update_supplies"] as const;
export type ChecklistItemId = (typeof CHECKLIST_ITEM_IDS)[number];

export const emptyChecklist = (): ChecklistDraft => ({ items: {}, otherEnabled: false, custom: [] });

export function clStats(c: ChecklistDraft) {
  const customValid = c.otherEnabled ? c.custom.filter((x) => (x.text || "").trim()) : [];
  const total = CHECKLIST_ITEM_IDS.length + customValid.length;
  const done = CHECKLIST_ITEM_IDS.filter((id) => c.items[id]).length + customValid.filter((x) => x.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const otherDone = customValid.length > 0 && customValid.every((x) => x.done);
  return { total, done, pct, otherDone };
}

/** Từ tài liệu đã lưu (hoặc null) -> bản nháp; bật "công việc khác" mà chưa có dòng nào thì thêm 1 dòng trống. */
export function checklistFromSaved(saved: DrillChecklist | null): ChecklistDraft {
  const custom: CustomTask[] = (saved?.customTasks || []).map((c) => ({ text: c.text || "", done: !!c.done }));
  const otherEnabled = !!saved?.otherEnabled;
  if (otherEnabled && !custom.length) custom.push({ text: "", done: false });
  return { items: { ...(saved?.items || {}) }, otherEnabled, custom };
}

/** Bản nháp -> dữ liệu lưu: đủ mọi mã công việc (true/false), công việc tự nhập đã trim và bỏ dòng rỗng. */
export function checklistToPayload(c: ChecklistDraft) {
  const items: Record<string, boolean> = {};
  CHECKLIST_ITEM_IDS.forEach((id) => { items[id] = !!c.items[id]; });
  const customTasks = c.otherEnabled
    ? c.custom.map((x) => ({ text: (x.text || "").trim(), done: !!x.done })).filter((x) => x.text)
    : [];
  return { items, otherEnabled: c.otherEnabled, customTasks };
}

/** Id tài liệu cố định: mỗi máy + ngày chỉ có đúng 1 checklist. */
export const checklistDocId = (machineId: string, dKey: string) => `${machineId}_${dKey}`;

// ---------- Tên file ----------
export function slugify(str?: string): string {
  return String(str || "").replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "report";
}
/** Tên file an toàn: bỏ dấu và ký tự không hợp lệ, GIỮ khoảng trắng. */
export function safeFileName(str?: string): string {
  return String(str || "").replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/[̀-ͯ]/g, "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) || "user";
}

// ---------- Chia trang A4 (đơn vị = chiều cao 1 dòng bảng) ----------
export const PAGE_UNITS = 46;
/** Số dòng văn bản ước tính khi ô chỉ rộng `chars` ký tự. */
export function textLines(text: string, chars: number): number {
  return Math.max(1, text.split(/\r?\n/).reduce((a, l) => a + Math.max(1, Math.ceil(l.length / chars)), 0));
}
/**
 * Xếp các khối (có đơn vị cao) vào các trang: trang 1 chừa `firstReserved` cho phần đầu,
 * trang cuối chừa `lastReserved` cho khối ký tên. Trả về danh sách chỉ số khối theo trang (luôn ≥ 1 trang).
 */
export function paginateUnits(units: number[], firstReserved: number, lastReserved: number, capacity = PAGE_UNITS): number[][] {
  const pages: number[][] = [[]];
  let used = firstReserved;
  units.forEach((u, i) => {
    if (used + u > capacity && pages[pages.length - 1].length) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(i); used += u;
  });
  if (lastReserved > 0 && used + lastReserved > capacity && pages[pages.length - 1].length) pages.push([]);
  return pages;
}
