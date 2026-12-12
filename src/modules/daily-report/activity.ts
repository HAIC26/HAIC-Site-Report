import type { WorkRow } from "@/types";

/** "08:30" -> phút trong ngày; sai định dạng -> null. */
export function toMin(hhmm: string | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  return h > 23 || mi > 59 ? null : h * 60 + mi;
}
/** Số phút từ giờ bắt đầu đến giờ kết thúc (qua nửa đêm thì cộng 24h). */
export function rowMinutes(r: Pick<WorkRow, "from" | "to">): number {
  const a = toMin(r.from), b = toMin(r.to);
  if (a == null || b == null) return 0;
  return b >= a ? b - a : b + 1440 - a;
}
export const totalMinutes = (rows: WorkRow[]) => rows.reduce((s, r) => s + rowMinutes(r), 0);
export const isBlankRow = (r: WorkRow) => !(r.loc?.trim() || r.content?.trim() || r.note?.trim() || r.from || r.to);
export const cleanRows = (rows: WorkRow[] | undefined) => (rows ?? []).filter((r) => !isBlankRow(r));
/** Với mỗi dòng: số dòng gộp ô "Hố khoan" nếu là dòng đầu của nhóm liên tiếp cùng hố khoan, ngược lại 0. */
export function locationSpans(rows: Pick<WorkRow, "loc">[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const loc = rows[i].loc.trim();
    if (i > 0 && loc && rows[i - 1].loc.trim() === loc) { out.push(0); continue; }
    let n = 1;
    while (loc && i + n < rows.length && rows[i + n].loc.trim() === loc) n++;
    out.push(n);
  }
  return out;
}
/** Số "đơn vị dòng" của một dòng công việc (nội dung/ghi chú dài sẽ xuống dòng). */
export function workRowUnits(r: WorkRow): number {
  const noteLines = r.note.split(/\r?\n/).reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 24)), 0);
  return Math.max(1, Math.ceil(r.content.length / 46), noteLines);
}
export const hhmm = (min: number) => `${String(Math.floor((min % 1440) / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export function nextDayKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}
/** Mỗi hàng ảnh (2 ảnh): ô 58mm / 5.8mm mỗi đơn vị. */
export const PHOTO_CELL_MM = 58;
export const PHOTO_IMG_MM = 46;
export const PHOTO_ROW_UNITS = 10.4;
export const MAX_PHOTOS = 24;

export const PHOTO_PRESETS = ["Toolbox meeting", "Install casing", "UD Sample", "D Sample", "SPT Sample", "SPT Test", "VST Test", "Borehole Termination", "Borehole coordinate"] as const;
export const newId = () => Math.random().toString(36).slice(2, 10);

import type { ReportSectionId } from "@/types";
export const DEFAULT_ORDER: ReportSectionId[] = ["progress", "plan", "layout", "work", "next", "photos"];
/** Thứ tự mục hợp lệ: giữ thứ tự đã lưu, bỏ mục lạ/trùng, thêm mục còn thiếu vào cuối. */
export function normalizeOrder(o?: ReportSectionId[]): ReportSectionId[] {
  const out: ReportSectionId[] = [];
  for (const k of o ?? []) if (DEFAULT_ORDER.includes(k) && !out.includes(k)) out.push(k);
  for (const k of DEFAULT_ORDER) if (!out.includes(k)) out.push(k);
  return out;
}
