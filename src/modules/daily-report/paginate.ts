/**
 * Chia nội dung báo cáo thành các trang A4 theo "đơn vị dòng" (1 đơn vị ≈ chiều cao 1 dòng bảng).
 * Hàm thuần, có test. Hằng số được hiệu chỉnh bằng ảnh chụp thực tế (xem docs/DESIGN_SYSTEM.md, mục Báo cáo A4).
 */
export type TableKind = "geo" | "topo" | "bh" | "photo" | "work" | "next";

export type FlowItem =
  | { t: "head"; table: TableKind }                       // thanh tiêu đề mục + tiêu đề cột
  | { t: "row"; table: TableKind; index: number; units?: number }          // 1 dòng dữ liệu (index trong bảng của nó)
  | { t: "groupAvg"; table: TableKind }                    // dòng "tiến độ trung bình nhóm"
  | { t: "block"; name: "overall" | "plan" | "signature" | "layout"; units: number; minUnits?: number };

export const PAGE_CAPACITY = 47;   // tổng đơn vị dòng khả dụng trên một trang A4
export const HEADER_UNITS = 11;    // khối đầu báo cáo (logo + thông tin dự án) chỉ ở trang 1
export const HEAD_UNITS = 3.4;     // thanh mục + hàng tiêu đề cột
export const CONT_UNITS = 2;       // hàng tiêu đề cột lặp lại khi bảng sang trang mới
export const ROW_UNITS = 1;
/** Bảng địa chất có tiêu đề 3 hàng (Tọa độ → Thiết kế/Thực tế → N/E) nên cao hơn. */
export const GEO_HEAD_EXTRA = 2.2;
/** Bảng ảnh chỉ có thanh tiêu đề mục (không có hàng tiêu đề cột). */
export const PHOTO_HEAD_UNITS = 1.8;
export const headUnits = (table: TableKind) => table === "photo" ? PHOTO_HEAD_UNITS : HEAD_UNITS + (table === "geo" ? GEO_HEAD_EXTRA : 0);
export const contUnits = (table: TableKind) => table === "photo" ? 0.2 : CONT_UNITS + (table === "geo" ? GEO_HEAD_EXTRA : 0);

/** fitUnits: khối "layout" bị thu nhỏ để lọt vào chỗ còn trống của trang (đơn vị dòng). */
export interface PageItem { item: FlowItem; continued?: boolean; fitUnits?: number }

export function paginate(flow: FlowItem[], headerUnits = HEADER_UNITS): PageItem[][] {
  const pages: PageItem[][] = [[]];
  let used = headerUnits;
  let openTable: TableKind | null = null; // bảng đang mở ở trang hiện tại

  const newPage = () => { pages.push([]); used = 0; openTable = null; };
  const cur = () => pages[pages.length - 1];
  const unitsOf = (it: FlowItem) => it.t === "head" ? headUnits(it.table) : it.t === "block" ? it.units : it.t === "row" ? it.units ?? ROW_UNITS : ROW_UNITS;

  for (let i = 0; i < flow.length; i++) {
    const it = flow[i];
    if (it.t === "head") {
      // Giữ tiêu đề cùng ít nhất 1 dòng dữ liệu
      const nx = flow[i + 1];
      const firstRow = nx && nx.t === "row" ? nx.units ?? ROW_UNITS : ROW_UNITS;
      if (used + headUnits(it.table) + firstRow > PAGE_CAPACITY) newPage();
      cur().push({ item: it }); used += headUnits(it.table); openTable = it.table;
    } else if (it.t === "row" || it.t === "groupAvg") {
      const need = unitsOf(it) + (it.t === "groupAvg" ? 0 : 0);
      if (used + need > PAGE_CAPACITY) {
        newPage();
        cur().push({ item: { t: "head", table: it.table }, continued: true }); used += contUnits(it.table); openTable = it.table;
      }
      cur().push({ item: it }); used += need;
    } else {
      if (used + it.units <= PAGE_CAPACITY) {
        cur().push({ item: it }); used += it.units;
      } else if (it.minUnits && used + it.minUnits <= PAGE_CAPACITY) {
        // Còn chỗ cho bản thu nhỏ -> dồn lên trang hiện tại thay vì bỏ trống
        const fit = PAGE_CAPACITY - used;
        cur().push({ item: it, fitUnits: fit }); used += fit;
      } else {
        newPage();
        cur().push({ item: it }); used += Math.min(it.units, PAGE_CAPACITY);
      }
      openTable = null;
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

/** ~mm trên 1 đơn vị dòng (vùng nội dung A4 ≈ 269mm / 47 đơn vị, lấy dư để an toàn). */
export const MM_PER_UNIT = 5.8;
export const LAYOUT_OVERHEAD_MM = 12;   // thanh tiêu đề mục + chú thích ảnh
export const SIGNATURE_MM = 44;         // khối chữ ký
export const LAYOUT_MIN_MM = 70;        // chiều cao ảnh tối thiểu khi thu nhỏ
