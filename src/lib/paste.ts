/** Phân tích dữ liệu dán từ Excel. Các cột cách nhau bằng Tab (Excel), dấu ";" hoặc dấu cách. */
export interface PastedBorehole { name: string; contractVolume: number; coordN: string; coordE: string; elevation: string; team: string }

const COLS = 6;
const toNum = (s: string) => Number(String(s ?? "").trim().replace(",", "."));
const num = (s: string) => { const n = toNum(s); return Number.isFinite(n) ? n : 0; };

/**
 * Tách một dòng thành các ô.
 * - Có Tab (copy từ Excel) -> tách theo Tab, giữ nguyên tên có dấu cách.
 * - Có ";" -> tách theo ";".
 * - Còn lại (gõ tay, cách nhau bằng dấu cách) -> tách theo khoảng trắng: 5 ô đầu là Tên, Khối lượng, X, Y, Z;
 *   phần còn lại gộp thành Đội khoan (tên đội có thể có dấu cách).
 */
function splitLine(line: string): string[] {
  if (line.includes("\t")) return line.split("\t");
  if (line.includes(";")) return line.split(";");
  const t = line.trim().split(/\s+/).filter(Boolean);
  if (t.length <= COLS) return t;
  return [...t.slice(0, COLS - 1), t.slice(COLS - 1).join(" ")];
}

/** Thứ tự cột: Tên | Khối lượng HĐ (m) | X | Y | Z | Đội khoan. Bỏ dòng tiêu đề nếu cột 2 không phải số. */
export function parseBoreholePaste(text: string): PastedBorehole[] {
  const rows = text.split(/\r?\n/).map(splitLine).filter((c) => c.some((x) => x.trim() !== ""));
  const out: PastedBorehole[] = [];
  rows.forEach((c, i) => {
    const name = (c[0] ?? "").trim();
    if (!name) return;
    if (i === 0 && c[1] !== undefined && c[1].trim() !== "" && !Number.isFinite(toNum(c[1]))) return; // dòng tiêu đề
    out.push({ name, contractVolume: num(c[1] ?? ""), coordN: (c[2] ?? "").trim(), coordE: (c[3] ?? "").trim(), elevation: (c[4] ?? "").trim(), team: (c[5] ?? "").trim() });
  });
  return out;
}
