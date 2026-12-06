/** Khóa ngày dạng yyyy-mm-dd theo GIỜ ĐỊA PHƯƠNG (giống app cũ). */
export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** yyyy-mm-dd -> dd/mm/yyyy */
export function displayDate(key?: string): string {
  if (!key) return "";
  const [y, m, d] = key.split("-");
  return y && m && d ? `${d}/${m}/${y}` : key;
}

/** Số ngày giữa hai khóa ngày (b - a), tính theo lịch, không bị lệch múi giờ. */
export function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

export function startEndOfDay(key: string): [Date, Date] {
  const [y, m, d] = key.split("-").map(Number);
  return [new Date(y, m - 1, d, 0, 0, 0, 0), new Date(y, m - 1, d + 1, 0, 0, 0, 0)];
}
