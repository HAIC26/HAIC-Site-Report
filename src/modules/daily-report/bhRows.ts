/**
 * Bảng 2 (tổng hợp theo hố khoan): tên hố khoan và ghi chú dài thì xuống dòng, nhưng giới hạn số dòng để bảng không phình to
 * (tên và ghi chú tối đa 3 dòng, quá thì cắt bằng "…"). Số dòng ước tính theo số ký tự/dòng đã hiệu chỉnh.
 */
export const BH_COL_WIDTHS = [3.5, 11, 12, 6.5, 6, 6, 7, 10.5, 10.5, 7, 20];
export const BH_LABEL_MAX_LINES = 3;
export const BH_NOTE_MAX_LINES = 3;
const LABEL_CPL = 10;  // ký tự đậm / dòng ở cột Hố khoan (an toàn: ước thừa dòng còn hơn thiếu)
const NOTE_CPL = 20;   // ký tự / dòng ở cột Ghi chú
/** Một dòng chữ 9pt cao ≈ 4mm (line-height 1.25), ô có đệm ≈ 1.1mm; dòng bảng chuẩn 5.2mm = 1 đơn vị. */
const LINE_MM = 4, PAD_MM = 1.2, UNIT_MM = 5.2;

const lines = (text: string, cpl: number, max: number) =>
  Math.min(max, (text ?? "").split(/\r?\n/).reduce((a, l) => a + Math.max(1, Math.ceil(l.trim().length / cpl)), 0) || 1);

export const bhLabelLines = (label: string) => lines(label, LABEL_CPL, BH_LABEL_MAX_LINES);
export const bhNoteLines = (note: string) => lines(note, NOTE_CPL, BH_NOTE_MAX_LINES);
/** Số đơn vị dòng của một hàng bảng 2 (>= 1). */
export function bhRowUnits(r: { label: string; assignee?: string; note?: string }): number {
  const n = Math.max(bhLabelLines(r.label), bhLabelLines(r.assignee ?? ""), bhNoteLines(r.note ?? ""));
  return n <= 1 ? 1 : Math.round(((n * LINE_MM + PAD_MM) / UNIT_MM) * 100) / 100;
}
