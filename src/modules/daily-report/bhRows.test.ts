import { describe, expect, it } from "vitest";
import { BH_COL_WIDTHS, bhLabelLines, bhNoteLines, bhRowUnits } from "./bhRows";

describe("bảng 2: xuống dòng có giới hạn", () => {
  it("tổng độ rộng cột = 100%", () => { expect(Math.round(BH_COL_WIDTHS.reduce((a, b) => a + b, 0) * 100) / 100).toBe(100); });
  it("tên/ghi chú ngắn: 1 dòng = 1 đơn vị", () => { expect(bhRowUnits({ label: "BH-1A", note: "ND" })).toBe(1); });
  it("tên và ghi chú dài đều tối đa 3 dòng", () => {
    expect(bhLabelLines("BH-5B NCT2-01")).toBe(2);
    expect(bhLabelLines("x".repeat(200))).toBe(3);
    expect(bhNoteLines("y".repeat(300))).toBe(3);
    expect(bhNoteLines("a\nb")).toBe(2);
  });
  it("hàng cao hơn khi xuống dòng nhưng không phình quá 3 dòng", () => {
    const two = bhRowUnits({ label: "x".repeat(15) }), three = bhRowUnits({ label: "A", note: "z".repeat(500) });
    expect(two).toBeGreaterThan(1.5); expect(three).toBeGreaterThan(two); expect(three).toBeLessThan(3);
  });
});
