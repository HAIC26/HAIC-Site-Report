import { describe, expect, it } from "vitest";
import { geoColWidths } from "./geoCols";

const sum = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) * 100) / 100;
describe("độ rộng cột bảng địa chất", () => {
  it("bật: 12 cột, tổng 100%", () => { const w = geoColWidths(true); expect(w).toHaveLength(12); expect(sum(w)).toBe(100); });
  it("tắt: 10 cột, tổng vẫn 100%, tọa độ thiết kế rộng hơn", () => {
    const w = geoColWidths(false); expect(w).toHaveLength(10); expect(sum(w)).toBe(100); expect(w[2]).toBeGreaterThan(11);
  });
});
