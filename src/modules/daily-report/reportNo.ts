/** Số báo cáo: mặc định DR-01, các ngày sau tự tăng (DR-02, DR-03...). */
export const REPORT_NO_PREFIX = "DR";

export const formatReportNo = (n: number): string => `${REPORT_NO_PREFIX}-${String(Math.max(1, Math.floor(n))).padStart(2, "0")}`;

/** Mẫu số báo cáo mặc định cũ của app (BCN-01...) — được đổi sang DR-xx. */
export const isLegacyReportNo = (s?: string): boolean => /^BCN-\d+$/i.test((s ?? "").trim());

const trailingNumber = (s?: string): number | null => {
  const m = /(\d+)\s*$/.exec(s ?? "");
  return m ? Number(m[1]) : null;
};

/**
 * Số báo cáo mặc định cho một ngày chưa có báo cáo.
 * @param earlier số báo cáo (có thể trống) của TẤT CẢ các báo cáo đã lưu ở những ngày TRƯỚC ngày này.
 * Số thứ tự = số báo cáo đã có + 1; nếu người dùng tự đặt số cao hơn (vd DR-10) thì tiếp tục từ số đó.
 * Số kiểu cũ BCN-xx không được dùng để tính (vì trước đây mọi ngày đều mặc định BCN-01).
 */
export function nextReportNo(earlier: (string | undefined)[]): string {
  let n = earlier.length + 1;
  for (const s of earlier) {
    if (isLegacyReportNo(s)) continue;
    const v = trailingNumber(s);
    if (v != null && v + 1 > n) n = v + 1;
  }
  return formatReportNo(n);
}
