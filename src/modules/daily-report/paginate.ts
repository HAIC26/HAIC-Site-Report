/**
 * Chia nội dung báo cáo thành các trang A4 theo "đơn vị dòng" (1 đơn vị ≈ chiều cao 1 dòng bảng).
 * Hàm thuần, có test. Hằng số được hiệu chỉnh bằng ảnh chụp thực tế (xem docs/DESIGN_SYSTEM.md, mục Báo cáo A4).
 */
export type TableKind = "geo" | "topo";

export type FlowItem =
  | { t: "head"; table: TableKind }                       // thanh tiêu đề mục + tiêu đề cột
  | { t: "row"; table: TableKind; index: number }          // 1 dòng dữ liệu (index trong bảng của nó)
  | { t: "groupAvg"; table: TableKind }                    // dòng "tiến độ trung bình nhóm"
  | { t: "block"; name: "overall" | "summary" | "plan" | "activity" | "signature"; units: number };

export const PAGE_CAPACITY = 47;   // tổng đơn vị dòng khả dụng trên một trang A4
export const HEADER_UNITS = 11;    // khối đầu báo cáo (logo + thông tin dự án) chỉ ở trang 1
export const HEAD_UNITS = 3.4;     // thanh mục + hàng tiêu đề cột
export const CONT_UNITS = 2;       // hàng tiêu đề cột lặp lại khi bảng sang trang mới
export const ROW_UNITS = 1;

export interface PageItem { item: FlowItem; continued?: boolean }

export function paginate(flow: FlowItem[], headerUnits = HEADER_UNITS): PageItem[][] {
  const pages: PageItem[][] = [[]];
  let used = headerUnits;
  let openTable: TableKind | null = null; // bảng đang mở ở trang hiện tại

  const newPage = () => { pages.push([]); used = 0; openTable = null; };
  const cur = () => pages[pages.length - 1];
  const unitsOf = (it: FlowItem) => it.t === "head" ? HEAD_UNITS : it.t === "block" ? it.units : ROW_UNITS;

  for (let i = 0; i < flow.length; i++) {
    const it = flow[i];
    if (it.t === "head") {
      // Giữ tiêu đề cùng ít nhất 1 dòng dữ liệu
      if (used + HEAD_UNITS + ROW_UNITS > PAGE_CAPACITY) newPage();
      cur().push({ item: it }); used += HEAD_UNITS; openTable = it.table;
    } else if (it.t === "row" || it.t === "groupAvg") {
      const need = unitsOf(it) + (it.t === "groupAvg" ? 0 : 0);
      if (used + need > PAGE_CAPACITY) {
        newPage();
        cur().push({ item: { t: "head", table: it.table }, continued: true }); used += CONT_UNITS; openTable = it.table;
      }
      cur().push({ item: it }); used += need;
    } else {
      if (used + it.units > PAGE_CAPACITY) newPage();
      cur().push({ item: it }); used += it.units; openTable = null;
    }
  }
  void openTable;
  return pages;
}

/** Số đơn vị ước tính cho đoạn văn bản nhiều dòng (≈ 105 ký tự/dòng ở cỡ chữ báo cáo). */
export function textUnits(text: string, base = 2.2): number {
  const lines = text.split(/\r?\n/).reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 105)), 0);
  return base + lines;
}
