// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { buildGrid, buildTableHtml, deleteCol, deleteRow, insertCol, insertRow, mergeDown, mergeRight, setAlign, splitCell, toggleHeaderRow } from "./tableOps";

const mk = (html: string) => { document.body.innerHTML = html; return document.querySelector("table") as HTMLTableElement; };
const txt = (t: HTMLTableElement) => Array.from(t.rows).map((r) => Array.from(r.cells).map((c) => c.textContent!.replace(/\u200b/g, "")).join("|"));
const cellAt = (t: HTMLTableElement, r: number, c: number) => buildGrid(t).grid[r][c]!;
const T3 = () => mk("<table><tr><th>A</th><th>B</th><th>C</th></tr><tr><td>1</td><td>2</td><td>3</td></tr><tr><td>4</td><td>5</td><td>6</td></tr></table>");

describe("thao tác bảng", () => {
  it("tạo bảng mới có tiêu đề và cặp EN/VI", () => {
    const t = mk(buildTableHtml(3, 2)); expect(t.rows.length).toBe(3); expect(t.rows[0].cells[0].tagName).toBe("TH"); expect(t.querySelectorAll(".en").length).toBe(6); expect(t.querySelectorAll(".vi").length).toBe(6);
    expect(mk(buildTableHtml(99, 99)).rows.length).toBe(40);
  });
  it("thêm hàng trước/sau", () => {
    const t = T3(); insertRow(cellAt(t, 1, 1), true); expect(txt(t)).toEqual(["A|B|C", "1|2|3", "||", "4|5|6"]);
    insertRow(cellAt(t, 0, 0), false); expect(t.rows.length).toBe(5); expect(t.rows[0].cells.length).toBe(3);
  });
  it("thêm cột trái/phải", () => {
    const t = T3(); insertCol(cellAt(t, 0, 1), true); expect(txt(t)).toEqual(["A|B||C", "1|2||3", "4|5||6"]); expect(t.rows[0].cells[2].tagName).toBe("TH");
    insertCol(cellAt(t, 1, 0), false); expect(txt(t)[1]).toBe("|1|2||3");
  });
  it("xóa hàng và cột; không xóa ô cuối cùng", () => {
    const t = T3(); deleteRow(cellAt(t, 1, 0)); expect(txt(t)).toEqual(["A|B|C", "4|5|6"]);
    deleteCol(cellAt(t, 0, 1)); expect(txt(t)).toEqual(["A|C", "4|6"]);
    const one = mk("<table><tr><td>x</td></tr></table>"); expect(deleteRow(one.rows[0].cells[0])).toBe(false); expect(deleteCol(one.rows[0].cells[0])).toBe(false);
  });
  it("gộp ô sang phải và xuống dưới, gộp nội dung", () => {
    const t = T3(); expect(mergeRight(cellAt(t, 1, 0))).toBe(true); expect(txt(t)[1]).toBe("1 2|3"); expect(cellAt(t, 1, 0).colSpan).toBe(2);
    expect(mergeDown(cellAt(t, 1, 0))).toBe(false);                    // ô dưới không cùng colspan
    const u = T3(); mergeDown(cellAt(u, 1, 2)); expect(txt(u)).toEqual(["A|B|C", "1|2|3 6", "4|5"]); expect(cellAt(u, 1, 2).rowSpan).toBe(2);
    expect(mergeRight(cellAt(u, 1, 2))).toBe(false);                   // hết bảng
  });
  it("tách ô đã gộp trả lại đủ ô", () => {
    const t = T3(); mergeRight(cellAt(t, 1, 0)); splitCell(cellAt(t, 1, 0)); expect(t.rows[1].cells.length).toBe(3);
    const u = T3(); mergeDown(cellAt(u, 1, 1)); splitCell(cellAt(u, 1, 1)); expect(u.rows[2].cells.length).toBe(3); expect(buildGrid(u).grid[2][1]!.textContent!.replace(/\u200b/g, "")).toBe("");
    expect(splitCell(cellAt(T3(), 0, 0))).toBe(false);
  });
  it("xóa hàng/cột đi qua ô gộp không làm vỡ lưới", () => {
    const t = T3(); mergeDown(cellAt(t, 1, 0));   // ô "1 4" phủ hàng 1-2
    deleteRow(cellAt(t, 1, 1)); expect(t.rows.length).toBe(2); expect(cellAt(t, 1, 0).textContent!.replace(/\u200b/g, "")).toContain("1");
    const g = buildGrid(t); expect(g.grid.every((r) => r.every(Boolean))).toBe(true);
    const u = T3(); mergeRight(cellAt(u, 1, 0)); deleteCol(cellAt(u, 1, 1)); expect(buildGrid(u).grid.every((r) => r.length === 2 && r.every(Boolean))).toBe(true);
  });
  it("thêm hàng/cột qua ô gộp thì kéo dài ô gộp", () => {
    const t = T3(); mergeDown(cellAt(t, 1, 0)); insertRow(cellAt(t, 1, 1), true); expect(cellAt(t, 1, 0).rowSpan).toBe(3);
    const u = T3(); mergeRight(cellAt(u, 1, 0)); insertCol(cellAt(u, 0, 0), true); expect(cellAt(u, 1, 0).colSpan).toBe(3);
  });
  it("canh lề ô / cột và đổi hàng tiêu đề", () => {
    const t = T3(); setAlign(cellAt(t, 1, 1), "col", "right"); expect(t.rows[2].cells[1].style.textAlign).toBe("right"); expect(t.rows[0].cells[1].style.textAlign).toBe("right"); expect(t.rows[1].cells[0].style.textAlign).toBe("");
    setAlign(cellAt(t, 1, 0), "cell", "center"); expect(t.rows[1].cells[0].style.textAlign).toBe("center");
    toggleHeaderRow(cellAt(t, 1, 0)); expect(Array.from(t.rows[1].cells).every((c) => c.tagName === "TH")).toBe(true); toggleHeaderRow(cellAt(t, 1, 0)); expect(t.rows[1].cells[0].tagName).toBe("TD");
  });
});
