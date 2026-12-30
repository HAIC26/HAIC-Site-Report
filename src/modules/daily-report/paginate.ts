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

/**
 * Hiệu chỉnh lại theo số đo thực (dev harness, A4 210×297mm, lề 10mm, 1 đơn vị = 1 dòng bảng cao 5.2mm):
 * vùng nội dung 10→287mm = 277mm; trừ ~4mm an toàn cho sai khác font giữa trình duyệt -> 273mm ≈ 52 đơn vị.
 * (Trước đây 47 đơn vị + 5.8mm/đơn vị nên dư ~25mm mỗi trang: bảng 29 hố khoan bị đẩy sang trang 2 dù còn vừa trang 1.)
 */
export const PAGE_CAPACITY = 52;   // tổng đơn vị dòng khả dụng trên một trang A4
export const HEADER_UNITS = 9.3;   // khối đầu báo cáo (logo + thông tin dự án, kể cả khoảng cách dưới) chỉ ở trang 1
export const OVERALL_UNITS = 2.6;  // thanh tiến độ chung
export const HEAD_UNITS = 2.6;     // thanh mục + hàng tiêu đề cột
export const CONT_UNITS = 2;       // hàng tiêu đề cột lặp lại khi bảng sang trang mới
export const ROW_UNITS = 1;
/** Bảng địa chất có tiêu đề 3 hàng (Tọa độ → Thiết kế/Thực tế → N/E) nên cao hơn. */
export const GEO_HEAD_EXTRA = 2.2;
/** Bảng ảnh chỉ có thanh tiêu đề mục (không có hàng tiêu đề cột). */
export const PHOTO_HEAD_UNITS = 1.8;
/** Bảng 2 (theo hố khoan): tiêu đề cột 3 dòng chữ (11 cột hẹp) nên cao hơn bảng thường — đo thực: 13.6mm (2.6 đơn vị) so với ~8mm. */
export const BH_HEAD_EXTRA = 1.4;
export const BH_CONT_EXTRA = 0.6;
export const headUnits = (table: TableKind) => table === "photo" ? PHOTO_HEAD_UNITS : HEAD_UNITS + (table === "geo" ? GEO_HEAD_EXTRA : table === "bh" ? BH_HEAD_EXTRA : 0);
export const contUnits = (table: TableKind) => table === "photo" ? 0.2 : CONT_UNITS + (table === "geo" ? GEO_HEAD_EXTRA : table === "bh" ? BH_CONT_EXTRA : 0);

/** fitUnits: khối "layout" bị thu nhỏ để lọt vào chỗ còn trống của trang (đơn vị dòng). */
export interface PageItem { item: FlowItem; continued?: boolean; fitUnits?: number }

/** own: phần ảnh hoạt động luôn mở trang mới và độc chiếm trang (cùng chữ ký ở cuối) để bộ ảnh nằm trọn một trang. */
interface Seg { items: FlowItem[]; fixed: boolean; own?: boolean }

/** Tách luồng thành các đoạn nguyên khối: mỗi bảng (tiêu đề + dòng + tổng) hoặc mỗi khối. */
function toSegments(flow: FlowItem[]): Seg[] {
  const segs: Seg[] = [];
  for (const it of flow) {
    if (it.t === "block") segs.push({ items: [it], fixed: it.name === "overall" || it.name === "signature" });
    else if (it.t === "head" || !segs.length || segs[segs.length - 1].items[0].t === "block") segs.push({ items: [it], fixed: false, own: it.t === "head" && it.table === "photo" });
    else segs[segs.length - 1].items.push(it);
  }
  return segs;
}

const unitsOfItem = (it: FlowItem) => it.t === "head" ? headUnits(it.table) : it.t === "block" ? it.units : it.t === "row" ? it.units ?? ROW_UNITS : ROW_UNITS;
const segUnits = (s: Seg) => s.items.reduce((a, it) => a + unitsOfItem(it), 0);
/** Chỗ tối thiểu một đoạn cần để đặt nguyên khối (khối layout có thể thu nhỏ). */
const segMin = (s: Seg) => { const f = s.items[0]; return f.t === "block" && f.minUnits ? f.minUnits : segUnits(s); };

/**
 * Chia trang. Quy tắc: mỗi bảng/khối nằm trọn trong MỘT trang (nếu vừa một trang); bảng dài hơn một trang mới được cắt,
 * khi đó lặp lại tiêu đề cột. autoFill: khi đoạn kế tiếp không vừa chỗ trống, kéo đoạn nhỏ phía sau lên lấp chỗ trống.
 */
export function paginate(flow: FlowItem[], headerUnits = HEADER_UNITS, autoFill = false): PageItem[][] {
  const pages: PageItem[][] = [[]];
  let used = headerUnits;
  const newPage = () => { pages.push([]); used = 0; };
  const cur = () => pages[pages.length - 1];
  const queue = toSegments(flow);

  const placeWhole = (seg: Seg) => {
    const f = seg.items[0];
    if (f.t === "block") {
      if (used + f.units <= PAGE_CAPACITY) { cur().push({ item: f }); used += f.units; }
      else if (f.minUnits && used + f.minUnits <= PAGE_CAPACITY) { const fit = PAGE_CAPACITY - used; cur().push({ item: f, fitUnits: fit }); used += fit; }
      else { cur().push({ item: f }); used += Math.min(f.units, PAGE_CAPACITY); }
      return;
    }
    for (const it of seg.items) { cur().push({ item: it }); used += unitsOfItem(it); }
  };

  /** Bảng cao hơn một trang: cắt theo dòng, lặp tiêu đề cột, không để tiêu đề mồ côi. */
  const placeSplit = (seg: Seg) => {
    seg.items.forEach((it, i) => {
      if (it.t === "head") {
        const nx = seg.items[i + 1];
        const firstRow = nx && nx.t === "row" ? nx.units ?? ROW_UNITS : ROW_UNITS;
        if (used + headUnits(it.table) + firstRow > PAGE_CAPACITY) newPage();
        cur().push({ item: it }); used += headUnits(it.table);
      } else if (it.t === "row" || it.t === "groupAvg") {
        const need = unitsOfItem(it);
        if (used + need > PAGE_CAPACITY) {
          newPage();
          cur().push({ item: { t: "head", table: it.table }, continued: true }); used += contUnits(it.table);
        }
        cur().push({ item: it }); used += need;
      }
    });
  };

  while (queue.length) {
    const seg = queue.shift()!;
    const f = seg.items[0];
    // Phần ảnh: luôn bắt đầu ở trang riêng (nếu trang hiện tại đã có nội dung ngoài khối đầu trang 1)
    if (seg.own && (used > 0 && cur().length > 0)) newPage();
    const tooTall = f.t !== "block" && segUnits(seg) > PAGE_CAPACITY;
    if (tooTall) {
      // Bảng dài: nếu trang hiện tại còn quá ít chỗ thì mở trang mới cho gọn
      const nx = seg.items[1];
      const need = headUnits((f as { table: TableKind }).table) + (nx && nx.t === "row" ? nx.units ?? ROW_UNITS : ROW_UNITS);
      if (used + need > PAGE_CAPACITY) newPage();
      placeSplit(seg);
      continue;
    }
    // Chưa đủ chỗ trên trang hiện tại -> (tuỳ chọn) kéo đoạn nhỏ phía sau lên lấp, sau cùng mới sang trang mới
    while (used + segMin(seg) > PAGE_CAPACITY && used > 0) {
      const room = PAGE_CAPACITY - used;
      const k = autoFill ? queue.findIndex((q) => !q.fixed && !q.own && segUnits(q) <= room && !(q.items[0].t !== "block" && segUnits(q) > PAGE_CAPACITY)) : -1;
      if (k < 0) { newPage(); break; }
      placeWhole(queue.splice(k, 1)[0]);
    }
    placeWhole(seg);
    // Sau phần ảnh: nội dung còn lại (trừ chữ ký đi kèm) sang trang mới, không chèn vào trang ảnh
    if (seg.own && queue.length && !queue.every((q) => q.fixed)) newPage();
  }
  return pages;
}

/** Số đơn vị ước tính cho đoạn văn bản nhiều dòng (≈ 105 ký tự/dòng ở cỡ chữ báo cáo). */
export function textUnits(text: string, base = 2.2): number {
  const lines = text.split(/\r?\n/).reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 105)), 0);
  return base + lines;
}

/** mm trên 1 đơn vị dòng (= chiều cao dòng bảng cố định 5.2mm; vùng nội dung ≈ 273mm / 52 đơn vị). */
export const MM_PER_UNIT = 5.2;
export const LAYOUT_OVERHEAD_MM = 12;   // thanh tiêu đề mục + chú thích ảnh
export const SIGNATURE_MM = 44;         // khối chữ ký
export const LAYOUT_MIN_MM = 70;        // chiều cao ảnh tối thiểu khi thu nhỏ
