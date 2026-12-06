/** Phân tích dữ liệu dán từ Excel (các cột cách nhau bằng Tab). */
export interface PastedBorehole { name: string; contractVolume: number; coordN: string; coordE: string; elevation: string; team: string }

const num = (s: string) => { const n = Number(String(s ?? "").trim().replace(",", ".")); return Number.isFinite(n) ? n : 0; };

/** Thứ tự cột: Tên | Khối lượng HĐ (m) | X | Y | Z | Đội khoan. Bỏ dòng tiêu đề nếu cột 2 không phải số. */
export function parseBoreholePaste(text: string): PastedBorehole[] {
  const rows = text.split(/\r?\n/).map((l) => l.split("\t")).filter((c) => c.some((x) => x.trim() !== ""));
  const out: PastedBorehole[] = [];
  rows.forEach((c, i) => {
    const name = (c[0] ?? "").trim();
    if (!name) return;
    if (i === 0 && c[1] !== undefined && c[1].trim() !== "" && !Number.isFinite(Number(c[1].trim().replace(",", ".")))) return; // dòng tiêu đề
    out.push({ name, contractVolume: num(c[1] ?? ""), coordN: (c[2] ?? "").trim(), coordE: (c[3] ?? "").trim(), elevation: (c[4] ?? "").trim(), team: (c[5] ?? "").trim() });
  });
  return out;
}
