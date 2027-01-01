/**
 * Thao tác bảng cho trình soạn thảo (DOM thuần, có kiểm thử bằng jsdom): thêm/xóa hàng và cột, gộp/tách ô, canh lề, đổi hàng tiêu đề.
 * Mọi hàm hiểu colspan/rowspan thông qua "lưới" (ô nào phủ vị trí nào).
 */
type Cell = HTMLTableCellElement;
export interface Grid { grid: (Cell | null)[][]; rows: HTMLTableRowElement[]; origin: Map<Cell, { r: number; c: number }> }

export function buildGrid(table: HTMLTableElement): Grid {
  const rows = Array.from(table.rows);
  const grid: (Cell | null)[][] = rows.map(() => []);
  const origin = new Map<Cell, { r: number; c: number }>();
  rows.forEach((tr, r) => {
    let c = 0;
    for (const cell of Array.from(tr.cells)) {
      while (grid[r][c]) c++;
      origin.set(cell, { r, c });
      for (let dr = 0; dr < cell.rowSpan; dr++) for (let dc = 0; dc < cell.colSpan; dc++) { if (grid[r + dr]) grid[r + dr][c + dc] = cell; }
      c += cell.colSpan;
    }
  });
  return { grid, rows, origin };
}
const tableOf = (cell: Cell) => cell.closest("table") as HTMLTableElement;
const BLANK = "&#8203;"; // ký tự rộng 0: để con trỏ đặt được vào ô trống
const pairHtml = (txt = "") => `<span class="en">${txt || BLANK}</span><span class="vi vi-inline">${BLANK}</span>`;
function makeCell(doc: Document, header: boolean, like?: Cell): Cell {
  const c = doc.createElement(header ? "th" : "td");
  c.innerHTML = like && /class="[^"]*\ben\b/.test(like.innerHTML) ? pairHtml() : BLANK;
  const a = like?.style.textAlign; if (a) c.style.textAlign = a;
  return c;
}
const width = (g: Grid) => Math.max(0, ...g.grid.map((r) => r.length));

export function insertRow(cell: Cell, after: boolean): boolean {
  const table = tableOf(cell); if (!table) return false;
  const g = buildGrid(table), pos = g.origin.get(cell)!;
  const at = after ? pos.r + cell.rowSpan : pos.r;                      // chỉ số hàng mới
  const ref = g.rows[at] ?? null, parent = (g.rows[at - 1] ?? g.rows[at]).parentElement!;
  const tr = table.ownerDocument.createElement("tr");
  const seen = new Set<Cell>();
  for (let c = 0; c < width(g); c++) {
    const above = g.grid[at - 1]?.[c] ?? null, below = g.grid[at]?.[c] ?? null;
    if (above && above === below) { if (!seen.has(above)) { above.rowSpan += 1; seen.add(above); } continue; }   // ô gộp dọc đi qua ranh giới
    const tpl = (after ? above : below) ?? above ?? below ?? undefined;
    tr.appendChild(makeCell(table.ownerDocument, false, tpl ?? undefined));   // hàng mới luôn là hàng dữ liệu
  }
  if (ref && ref.parentElement === parent) parent.insertBefore(tr, ref); else parent.appendChild(tr);
  return true;
}

export function deleteRow(cell: Cell): boolean {
  const table = tableOf(cell); if (!table) return false;
  const g = buildGrid(table); if (g.rows.length <= 1) return false;
  const r = g.origin.get(cell)!.r, tr = g.rows[r];
  const moved: { cell: Cell; c: number }[] = [];
  const seen = new Set<Cell>();
  for (let c = 0; c < width(g); c++) {
    const x = g.grid[r][c]; if (!x || seen.has(x)) continue; seen.add(x);
    const o = g.origin.get(x)!;
    if (o.r < r) x.rowSpan -= 1;                                        // ô từ hàng trên phủ xuống: co lại
    else if (x.rowSpan > 1) { x.rowSpan -= 1; moved.push({ cell: x, c: o.c }); }   // ô bắt đầu ở hàng này, phủ xuống: dời xuống hàng sau
  }
  const next = g.rows[r + 1];
  for (const m of moved.sort((a, b) => a.c - b.c)) {
    const ref = Array.from(next.cells).find((x) => (g.origin.get(x)?.c ?? 1e9) > m.c) ?? null;
    next.insertBefore(m.cell, ref);
  }
  tr.remove();
  return true;
}

export function insertCol(cell: Cell, after: boolean): boolean {
  const table = tableOf(cell); if (!table) return false;
  const g = buildGrid(table), pos = g.origin.get(cell)!;
  const at = after ? pos.c + cell.colSpan : pos.c;
  const seen = new Set<Cell>();
  g.rows.forEach((tr, r) => {
    const left = g.grid[r][at - 1] ?? null, right = g.grid[r][at] ?? null;
    if (left && left === right) { if (!seen.has(left)) { left.colSpan += 1; seen.add(left); } return; }
    const tpl = (after ? left : right) ?? left ?? right ?? undefined;
    const isHead = !!tpl && tpl.tagName === "TH";
    const nc = makeCell(table.ownerDocument, isHead, tpl ?? undefined);
    // Chèn trước ô bắt đầu (ở hàng này) có cột >= at; không có thì cuối hàng.
    const ref = Array.from(tr.cells).find((x) => (g.origin.get(x)?.c ?? -1) >= at) ?? null;
    tr.insertBefore(nc, ref);
  });
  return true;
}

export function deleteCol(cell: Cell): boolean {
  const table = tableOf(cell); if (!table) return false;
  const g = buildGrid(table); if (width(g) <= 1) return false;
  const c = g.origin.get(cell)!.c, seen = new Set<Cell>();
  g.rows.forEach((_, r) => {
    const x = g.grid[r][c]; if (!x || seen.has(x)) return; seen.add(x);
    if (x.colSpan > 1) x.colSpan -= 1; else x.remove();
  });
  Array.from(table.rows).forEach((tr) => { if (!tr.cells.length) tr.remove(); });
  return true;
}

const hasText = (c: Cell) => (c.textContent ?? "").replace(/\u200b/g, "").trim() !== "";
function absorb(into: Cell, from: Cell) {
  if (hasText(from)) { if (hasText(into)) into.append(" "); else into.innerHTML = ""; into.insertAdjacentHTML("beforeend", from.innerHTML); }
}
export function mergeRight(cell: Cell): boolean {
  const table = tableOf(cell); if (!table) return false;
  const g = buildGrid(table), p = g.origin.get(cell)!;
  const n = g.grid[p.r][p.c + cell.colSpan] ?? null;
  if (!n || g.origin.get(n)!.r !== p.r || n.rowSpan !== cell.rowSpan) return false;
  absorb(cell, n); cell.colSpan += n.colSpan; n.remove(); return true;
}
export function mergeDown(cell: Cell): boolean {
  const table = tableOf(cell); if (!table) return false;
  const g = buildGrid(table), p = g.origin.get(cell)!;
  const n = g.grid[p.r + cell.rowSpan]?.[p.c] ?? null;
  if (!n || g.origin.get(n)!.c !== p.c || n.colSpan !== cell.colSpan) return false;
  absorb(cell, n); cell.rowSpan += n.rowSpan; n.remove(); return true;
}
export function splitCell(cell: Cell): boolean {
  const table = tableOf(cell); if (!table) return false;
  if (cell.colSpan === 1 && cell.rowSpan === 1) return false;
  const g = buildGrid(table), p = g.origin.get(cell)!;
  const cs = cell.colSpan, rs = cell.rowSpan;
  cell.colSpan = 1; cell.rowSpan = 1;
  const cols = new Map<Cell, number>(); g.origin.forEach((v, k) => cols.set(k, v.c));
  for (let dr = 0; dr < rs; dr++) for (let dc = 0; dc < cs; dc++) {
    if (!dr && !dc) continue;
    const tr = g.rows[p.r + dr], nc = makeCell(table.ownerDocument, cell.tagName === "TH", cell);
    const ref = Array.from(tr.cells).find((x) => x !== cell && (cols.get(x) ?? -1) > p.c + dc) ?? null;
    tr.insertBefore(nc, ref); cols.set(nc, p.c + dc);
  }
  return true;
}

export function setAlign(cell: Cell, scope: "cell" | "col", align: "left" | "center" | "right"): boolean {
  const table = tableOf(cell); if (!table) return false;
  if (scope === "cell") { cell.style.textAlign = align; return true; }
  const g = buildGrid(table), c = g.origin.get(cell)!.c, seen = new Set<Cell>();
  g.rows.forEach((_, r) => { const x = g.grid[r][c]; if (x && !seen.has(x)) { seen.add(x); x.style.textAlign = align; } });
  return true;
}

/** Đổi cả hàng của ô giữa hàng tiêu đề (th) và hàng dữ liệu (td). */
export function toggleHeaderRow(cell: Cell): boolean {
  const tr = cell.parentElement as HTMLTableRowElement | null; if (!tr) return false;
  const toTh = Array.from(tr.cells).some((c) => c.tagName === "TD");
  for (const c of Array.from(tr.cells)) {
    const want = toTh ? "TH" : "TD"; if (c.tagName === want) continue;
    const n = c.ownerDocument.createElement(want.toLowerCase()) as Cell;
    for (const a of Array.from(c.attributes)) n.setAttribute(a.name, a.value);
    n.innerHTML = c.innerHTML; c.replaceWith(n);
  }
  return true;
}

/** HTML bảng mới: hàng đầu là tiêu đề (tùy chọn), ô có sẵn cặp EN/VI để nhập từng ngôn ngữ. */
export function buildTableHtml(rows: number, cols: number, header = true): string {
  const r = Math.min(40, Math.max(1, rows)), c = Math.min(12, Math.max(1, cols));
  const row = (tag: "th" | "td") => `<tr>${Array.from({ length: c }, () => `<${tag}>${pairHtml()}</${tag}>`).join("")}</tr>`;
  return `<table>${header ? row("th") : ""}${Array.from({ length: header ? r - 1 : r }, () => row("td")).join("")}</table>`;
}
