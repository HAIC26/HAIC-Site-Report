import type { Material } from "./types";

/** Nhóm có sẵn (giống EQUIPMENT_CATEGORIES của app cũ). Nhóm tự nhập được lưu nguyên chữ. */
export const MATERIAL_CATEGORIES = ["main", "spare", "tools", "general", "sampling", "ppe", "other"] as const;
export type KnownCategory = (typeof MATERIAL_CATEGORIES)[number];
export const isKnownCategory = (c: string | undefined | null): c is KnownCategory => !!c && (MATERIAL_CATEGORIES as readonly string[]).includes(c);

export function isUrlLike(str: unknown): boolean {
  return /^https?:\/\//i.test(String(str ?? "").trim());
}

/** Dữ liệu cũ lưu chung "Tên - link" trong một ô "Nơi mua"; tách ra để điền sẵn khi sửa và hiển thị đẹp. */
export function splitLegacyBuyLocation(str: unknown): { name: string; url: string } {
  const s = String(str ?? "").trim();
  if (!s) return { name: "", url: "" };
  const m = s.match(/(https?:\/\/\S+)/i);
  if (!m) return { name: s, url: "" };
  const url = m[1];
  const name = s.replace(url, "").trim().replace(/[\s\-–—:|]+$/, "").replace(/^[\s\-–—:|]+/, "").trim();
  return { name, url };
}

/** Nơi mua để hiển thị: ưu tiên trường mới, không có thì tách từ trường cũ. */
export function buyLocationDisplay(m: Pick<Material, "buyLocation" | "buyLocationName" | "buyLocationUrl">): { text: string; url: string | null } | null {
  const name = (m.buyLocationName || "").trim();
  const url = (m.buyLocationUrl || "").trim();
  if (name || url) return { text: name || url, url: url || null };
  const legacy = splitLegacyBuyLocation(m.buyLocation);
  if (!legacy.name && !legacy.url) return null;
  return { text: legacy.name || legacy.url, url: legacy.url || null };
}

/** Giá trị điền sẵn vào form (vật tư cũ chỉ có `buyLocation`). */
export function buyLocationPrefill(m: Pick<Material, "buyLocation" | "buyLocationName" | "buyLocationUrl"> | null | undefined): { name: string; url: string } {
  if (!m) return { name: "", url: "" };
  if (!m.buyLocationName && !m.buyLocationUrl && m.buyLocation) return splitLegacyBuyLocation(m.buyLocation);
  return { name: m.buyLocationName || "", url: m.buyLocationUrl || "" };
}

/** Chỉ cho phép liên kết http(s) (tránh javascript:). Thiếu scheme mà giống tên miền thì thêm https://. */
export function safeHref(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (/^https?:\/\/\S+$/i.test(s)) return s;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s)) return "https://" + s;
  return null;
}

/** Giống app cũ: USD theo en-US ($1,234.5), còn lại VND theo vi-VN (1.234.000 ₫). */
export function formatMaterialPrice(m: Pick<Material, "price" | "currency">): string {
  const val = Number(m.price) || 0;
  if (m.currency === "USD") return "$" + val.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return val.toLocaleString("vi-VN") + " ₫";
}

type TsLike = { toDate?: () => Date; seconds?: number } | Date | number | string | null | undefined;

export function tsToDate(ts: TsLike): Date | null {
  if (ts == null || ts === "") return null;
  let d: Date;
  if (ts instanceof Date) d = ts;
  else if (typeof ts === "object") d = typeof ts.toDate === "function" ? ts.toDate() : typeof ts.seconds === "number" ? new Date(ts.seconds * 1000) : new Date(NaN);
  else d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatMaterialTime(ts: TsLike, lang: "vi" | "en"): string {
  const d = tsToDate(ts);
  if (!d) return "—";
  const loc = lang === "vi" ? "vi-VN" : "en-US";
  return d.toLocaleDateString(loc) + " " + d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
}

export function matchesFilter(m: Material, search: string, category: string): boolean {
  if (category && (m.category || "") !== category) return false;
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return [m.name, m.spec, m.buyLocation, m.buyLocationName, m.buyLocationUrl].some((v) => (v || "").toLowerCase().includes(q));
}

export function sortMaterials(list: Material[]): Material[] {
  return [...list].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true, sensitivity: "base" }));
}

export function filterMaterials(list: Material[], search: string, category: string): Material[] {
  return sortMaterials(list.filter((m) => matchesFilter(m, search, category)));
}

/** Nhóm tự nhập có trong dữ liệu (không thuộc nhóm có sẵn), đã bỏ trùng và sắp xếp. */
export function customCategories(list: Material[]): string[] {
  const set = new Set<string>();
  for (const m of list) { const c = (m.category || "").trim(); if (c && !isKnownCategory(c)) set.add(c); }
  return [...set].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

export const PAGE_SIZE = 25;

export function pageCount(total: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

export function pageSlice<T>(list: T[], page: number, size = PAGE_SIZE): { items: T[]; page: number; pages: number; from: number; to: number } {
  const pages = pageCount(list.length, size);
  const p = Math.min(Math.max(1, page), pages);
  const start = (p - 1) * size;
  const items = list.slice(start, start + size);
  return { items, page: p, pages, from: items.length ? start + 1 : 0, to: start + items.length };
}

/** Kiểm tra form. Trả về khóa lỗi (hoặc null nếu hợp lệ). */
export function validateMaterial(name: string, priceText: string): "name" | "price" | null {
  if (!name.trim()) return "name";
  const s = priceText.trim().replace(",", ".");
  if (s === "") return "price";
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? null : "price";
}

/** Chia dòng cho các trang A4 của bản PDF. `reserve` = số dòng chừa chỗ cho khối chữ ký ở trang cuối. */
export function paginateRows(total: number, firstCap: number, nextCap: number, reserve: number): number[] {
  const pages: number[] = [];
  let remaining = total;
  let first = true;
  for (;;) {
    const cap = first ? firstCap : nextCap;
    if (remaining <= cap - reserve) { pages.push(remaining); break; }
    const take = remaining <= cap ? Math.max(1, cap - reserve) : cap;
    pages.push(take);
    remaining -= take;
    first = false;
  }
  return pages;
}

type TFn = (k: any, p?: Record<string, string | number>) => string;
/** Tên nhóm hiển thị: nhóm có sẵn được dịch, nhóm tự nhập giữ nguyên chữ. */
export function categoryText(cat: string | undefined | null, t: TFn): string {
  const c = (cat || "").trim();
  if (!c) return "";
  return isKnownCategory(c) ? t(`materials.cat.${c}`) : c;
}

/** Hàng cho file Excel (cột giống app cũ: STT, tên, nhóm, quy cách, giá, tiền tệ, nơi mua, link, link ảnh, cập nhật). Giá là số thật để Excel tính được. */
export function excelRows(list: Material[], t: TFn, lang: "vi" | "en"): (string | number)[][] {
  const head = ["materials.colNo", "materials.name", "materials.category", "materials.spec", "materials.price", "materials.currency", "materials.buyName", "materials.buyUrl", "materials.imageUrl", "materials.lastUpdated"].map((k) => t(k));
  const body = list.map((m, i) => {
    const loc = buyLocationDisplay(m);
    return [i + 1, m.name || "", categoryText(m.category, t), m.spec || "", m.price ?? "", m.currency || "", loc?.text || "", loc?.url || "", m.imageUrl || "", formatMaterialTime(m.updatedAt, lang)];
  });
  return [head, ...body] as (string | number)[][];
}
