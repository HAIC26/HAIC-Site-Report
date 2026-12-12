import { EQUIPMENT_CATALOG } from "./catalog";
import type { CheckinItem, CheckinRow, Consumable, DraftItem, EquipmentLog, LogItem, MaterialLite, TsLike } from "./types";

export type Lang = "vi" | "en";

/** Làm tròn 1e-6 để tránh sai số số thực khi cộng/trừ (giống app cũ). */
export const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;
export const toNum = (v: unknown): number => Number(v) || 0;
/** Số lượng nhập tay: rỗng/không hợp lệ -> 0, không âm. */
export const parseQty = (v: unknown): number => Math.max(0, toNum(v));

// ---------- Tên / nhãn thiết bị ----------
/** Tên hiển thị. Tương thích ngược: phiếu cũ chỉ có itemId/customName (tra danh mục cũ). */
export function itemName(it: Pick<LogItem, "name" | "customName" | "itemId"> | null | undefined, lang: Lang): string {
  if (!it) return "";
  if (it.name) return it.name;
  if (it.customName) return it.customName;
  const cat = EQUIPMENT_CATALOG.find((e) => e.id === it.itemId);
  return cat ? cat[lang] : it.itemId || "—";
}
/** "Tên — quy cách". */
export function itemLabel(it: LogItem | null | undefined, lang: Lang): string {
  if (!it) return "";
  const name = itemName(it, lang);
  return it.spec ? `${name} — ${it.spec}` : name;
}
/** Nhãn không phụ thuộc ngôn ngữ/danh mục — dùng khi đồng bộ "Đã xuất" cho vật tư tiêu hao (giống app cũ). */
export function plainLabel(it: LogItem): string {
  const name = it.name || it.customName || "—";
  return it.spec ? `${name} — ${it.spec}` : name;
}

export function tsToDate(ts: TsLike | Date | string | number | null | undefined): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts === "string" || typeof ts === "number") return new Date(ts);
  if (typeof ts.toDate === "function") return ts.toDate();
  if (typeof ts.seconds === "number") return new Date(ts.seconds * 1000);
  return null;
}
export function timeLabel(ts: TsLike | Date | null | undefined, lang: Lang): string {
  const d = tsToDate(ts);
  if (!d) return "—";
  const loc = lang === "vi" ? "vi-VN" : "en-US";
  return `${d.toLocaleDateString(loc)} ${d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })}`;
}

export const norm = (s: string | null | undefined): string => (s || "").toLowerCase();
export const includesQ = (hay: string | null | undefined, q: string): boolean => !q || norm(hay).includes(q.trim().toLowerCase());

// ---------- Chọn thiết bị từ Bảng giá vật tư ----------
export const materialLabel = (m: MaterialLite): string => (m.spec ? `${m.name || ""} — ${m.spec}` : m.name || "");
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
export const sortByName = <T extends { name?: string }>(list: T[]): T[] => [...list].sort((a, b) => collator.compare(a.name || "", b.name || ""));

/**
 * Lọc danh sách chọn: vật tư CHƯA có nhóm (thêm trước khi có tính năng Nhóm) không bị ẩn khi lọc theo nhóm —
 * chỉ loại những vật tư ĐÃ có nhóm khác nhóm đang lọc (giống app cũ).
 */
/** Bỏ dấu + chữ thường để tìm "ong" ra "ống". */
export const fold = (s: string | null | undefined): string => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
export function filterMaterialsForPicker(list: MaterialLite[], category: string, q: string): MaterialLite[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return sortByName(list.filter((m) => {
    if (category && m.category && m.category !== category) return false;
    if (!words.length) return true;
    const hay = `${fold(m.name)} ${fold(m.spec)}`;
    return words.every((w) => hay.includes(w)); // gõ nhiều từ: phải khớp tất cả, không cần đúng thứ tự
  }));
}

// ---------- Phiếu nháp ----------
export interface NewItemInput { materialId?: string | null; name: string; spec?: string | null; imageUrl?: string | null; qty: number }
/** Thêm dòng; trùng (tên + quy cách) thì cộng dồn số lượng. Số lượng <= 0 hoặc tên rỗng: bỏ qua. */
export function addDraftItem(draft: DraftItem[], input: NewItemInput): DraftItem[] {
  const qty = toNum(input.qty);
  const name = input.name.trim();
  if (qty <= 0 || !name) return draft;
  const spec = input.spec || null;
  const i = draft.findIndex((d) => d.name === name && (d.spec || null) === spec);
  if (i >= 0) return draft.map((d, k) => (k === i ? { ...d, qty: d.qty + qty } : d));
  return [...draft, { materialId: input.materialId || null, name, spec, imageUrl: input.imageUrl || null, qty }];
}
export function filterDraft(draft: DraftItem[], q: string, lang: Lang): { it: DraftItem; i: number }[] {
  return draft.map((it, i) => ({ it, i })).filter(({ it }) => includesQ(itemName(it, lang), q) || includesQ(it.spec, q));
}
/** Chỉ lưu các dòng có số lượng > 0; không để `undefined` (Firestore không nhận). */
export function cleanDraftForSave(draft: DraftItem[]): LogItem[] {
  return draft.filter((d) => d.qty > 0).map((d) => {
    const out: LogItem = { ...d, spec: d.spec ?? null, materialId: d.materialId ?? null, imageUrl: d.imageUrl ?? null };
    for (const k of Object.keys(out) as (keyof LogItem)[]) if (out[k] === undefined) delete out[k];
    return out;
  });
}
export const draftFromLog = (items: LogItem[], lang: Lang): DraftItem[] => items.map((it) => ({ ...it, name: itemName(it, lang), qty: toNum(it.qty) }));
/** "Lặp lại dự án trước": sao chép danh sách thiết bị; KHÔNG mang theo tồn kho `remainingQty` của dự án cũ. */
export function repeatItems(items: LogItem[], lang: Lang): DraftItem[] {
  return draftFromLog(items, lang).map((d) => { const { remainingQty: _r, ...rest } = d; return rest as DraftItem; });
}

// ---------- Nhập kho ----------
export const checkinKey = (name: string, spec?: string | null): string => `${name}|${spec || ""}`;

export function defaultCheckinRows(log: EquipmentLog, lang: Lang): CheckinRow[] {
  const prev = new Map<string, CheckinItem>();
  (log.checkin?.items || []).forEach((it) => prev.set(checkinKey(it.name, it.spec), it));
  return (log.items || []).map((it) => {
    const p = prev.get(checkinKey(itemName(it, lang), it.spec));
    return p
      ? { returned: String(p.returnedQty ?? 0), damaged: String(p.damagedQty ?? 0), lost: String(p.lostQty ?? 0), note: p.note || "" }
      : { returned: String(it.qty), damaged: "0", lost: "0", note: "" };
  });
}
export function buildCheckinItems(log: EquipmentLog, rows: CheckinRow[], lang: Lang): CheckinItem[] {
  return (log.items || []).map((it, i) => {
    const r = rows[i];
    return {
      name: itemName(it, lang), spec: it.spec || null, issuedQty: it.qty,
      returnedQty: parseQty(r?.returned), damagedQty: parseQty(r?.damaged), lostQty: parseQty(r?.lost), note: (r?.note || "").trim(),
    };
  });
}
export function checkinTotals(items: Pick<CheckinItem, "issuedQty" | "returnedQty" | "damagedQty" | "lostQty">[]) {
  return items.reduce((a, it) => ({
    issued: a.issued + toNum(it.issuedQty), returned: a.returned + toNum(it.returnedQty),
    damaged: a.damaged + toNum(it.damagedQty), lost: a.lost + toNum(it.lostQty),
  }), { issued: 0, returned: 0, damaged: 0, lost: 0 });
}
/** Cảnh báo mềm (không chặn lưu): trả + hỏng + mất vượt quá số đã xuất. */
export const checkinOverflow = (issued: number, r: CheckinRow): boolean => parseQty(r.returned) + parseQty(r.damaged) + parseQty(r.lost) > toNum(issued) + 1e-9;

// ---------- Vật tư tiêu hao ----------
export const consumedTotal = (dailyLog?: Record<string, number> | null): number =>
  round6(Object.values(dailyLog || {}).reduce((s, v) => s + toNum(v), 0));
/** "Còn lại" = Đã xuất − tổng tiêu hao; null nếu không có mốc "Đã xuất". */
export function remainingOf(c: Pick<Consumable, "issuedQty" | "dailyLog">): number | null {
  return c.issuedQty != null ? round6(toNum(c.issuedQty) - consumedTotal(c.dailyLog)) : null;
}
export const remainingClamped = (c: Pick<Consumable, "issuedQty" | "dailyLog">): number | null => {
  const r = remainingOf(c);
  return r == null ? null : Math.max(0, r);
};

export interface AvailableFromCheckout { logId: string; itemIndex: number; name: string; unit: string; issuedQty: number }
/** Mục đã xuất kho nhưng CHƯA theo dõi tiêu hao. Nhận diện theo (phiếu + nhãn), không theo vị trí vì vị trí đổi khi sửa phiếu. */
export function availableFromCheckout(logs: EquipmentLog[], consumables: Consumable[], lang: Lang, q = ""): AvailableFromCheckout[] {
  const tracked = new Set(consumables.filter((c) => c.sourceLogId).map((c) => `${c.sourceLogId}|${c.name}`));
  const out: AvailableFromCheckout[] = [];
  for (const log of logs) {
    (log.items || []).forEach((it, idx) => {
      const name = itemLabel(it, lang);
      if (tracked.has(`${log.id}|${name}`)) return;
      out.push({ logId: log.id, itemIndex: idx, name, unit: it.spec || "", issuedQty: toNum(it.qty) });
    });
  }
  return q.trim() ? out.filter((a) => includesQ(a.name, q)) : out;
}

/** Khi sửa số lượng phiếu xuất: các vật tư tiêu hao theo dõi phiếu này cần cập nhật "Đã xuất" + vị trí dòng. */
export function planConsumableSync(consumables: Consumable[], items: LogItem[]): { id: string; patch: { issuedQty?: number; sourceItemIndex?: number } }[] {
  const out: { id: string; patch: { issuedQty?: number; sourceItemIndex?: number } }[] = [];
  for (const c of consumables) {
    // Khớp theo tên hiển thị (ổn định hơn theo index); không có thì thử theo index cũ.
    let match = items.find((it) => plainLabel(it) === c.name);
    if (!match && c.sourceItemIndex != null && items[c.sourceItemIndex]) match = items[c.sourceItemIndex];
    if (!match) continue;
    const newIndex = items.indexOf(match);
    const patch: { issuedQty?: number; sourceItemIndex?: number } = {};
    if (Number(match.qty) !== Number(c.issuedQty)) patch.issuedQty = Number(match.qty) || 0;
    if (c.sourceItemIndex !== newIndex) patch.sourceItemIndex = newIndex;
    if (Object.keys(patch).length) out.push({ id: c.id, patch });
  }
  return out;
}

/** Trước khi xuất báo cáo tiêu hao: tồn còn lại cần ghi ngược vào phiếu xuất gốc (bỏ qua mục không đổi). */
export function remainingUpdates(consumables: Consumable[], logs: EquipmentLog[]): { logId: string; itemIndex: number; remaining: number; label: string }[] {
  const out: { logId: string; itemIndex: number; remaining: number; label: string }[] = [];
  for (const c of consumables) {
    if (!c.sourceLogId) continue;
    const remaining = Math.max(0, toNum(c.issuedQty) - consumedTotal(c.dailyLog));
    const log = logs.find((l) => l.id === c.sourceLogId);
    const item = log?.items?.[c.sourceItemIndex ?? -1];
    if (log && !item) continue; // dòng không còn tồn tại
    if (item && item.remainingQty != null && round6(Number(item.remainingQty)) === round6(remaining)) continue;
    out.push({ logId: c.sourceLogId, itemIndex: c.sourceItemIndex ?? -1, remaining, label: c.name });
  }
  return out;
}

export interface ConsumableDailyRow { dKey: string; name: string; unit: string; qty: number }
export function consumableDailyRows(items: Consumable[]): ConsumableDailyRow[] {
  const rows: ConsumableDailyRow[] = [];
  for (const it of items) {
    const log = it.dailyLog || {};
    for (const dKey of Object.keys(log).sort()) {
      const qty = toNum(log[dKey]);
      if (qty > 0) rows.push({ dKey, name: it.name, unit: it.unit || "", qty });
    }
  }
  return rows.sort((a, b) => (a.dKey === b.dKey ? a.name.localeCompare(b.name) : a.dKey.localeCompare(b.dKey)));
}
export interface ConsumableTotalRow { name: string; unit: string; issued: number | null; total: number; remaining: number | null }
export function consumableTotalRows(items: Consumable[]): ConsumableTotalRow[] {
  return items.map((it) => ({ name: it.name, unit: it.unit || "", issued: it.issuedQty != null ? Number(it.issuedQty) : null, total: consumedTotal(it.dailyLog), remaining: remainingClamped(it) }));
}

// ---------- Chia trang PDF ----------
export type FlowEntry<R> =
  | { t: "title"; key: string; u: number }
  | { t: "head"; table: string; u: number }
  | { t: "row"; table: string; row: R; u: number };
export interface PageSlice<R> { entries: FlowEntry<R>[]; tail: boolean }

/**
 * Chia dòng vào các trang A4 theo "đơn vị dòng". Bảng bị ngắt giữa chừng sẽ lặp lại hàng tiêu đề ở trang sau;
 * tiêu đề mục không bị mồ côi cuối trang; khối cuối (tổng + chữ ký) luôn nằm ở trang cuối, thêm trang nếu không đủ chỗ.
 */
export function paginateFlow<R>(entries: FlowEntry<R>[], cap: { first: number; rest: number; tail: number }): PageSlice<R>[] {
  const pages: PageSlice<R>[] = [];
  let cur: FlowEntry<R>[] = [];
  let used = 0;
  let limit = cap.first;
  const heads = new Map<string, FlowEntry<R>>();
  const flush = () => { pages.push({ entries: cur, tail: false }); cur = []; used = 0; limit = cap.rest; };
  for (const e of entries) {
    if (e.t === "head") heads.set(e.table, e);
    const need = e.u + (e.t === "title" ? 3 : 0);
    if (cur.length && used + need > limit) {
      flush();
      if (e.t === "row") { const h = heads.get(e.table); if (h) { cur.push(h); used += h.u; } }
    }
    cur.push(e); used += e.u;
  }
  if (cur.length && used + cap.tail > limit) flush();
  pages.push({ entries: cur, tail: true });
  return pages;
}
