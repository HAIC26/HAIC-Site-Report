import { describe, expect, it } from "vitest";
import { parseBoreholePaste } from "./paste";

describe("parseBoreholePaste", () => {
  it("đọc dữ liệu Excel dán vào, bỏ dòng tiêu đề, hiểu dấu phẩy thập phân", () => {
    const r = parseBoreholePaste("Tên\tKL\tX\tY\tZ\tĐội\nHK1\t30,5\t1209772.92\t463967.98\t40.05\tĐội A\nHK2\t20\n\n");
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual({ name: "HK1", contractVolume: 30.5, coordN: "1209772.92", coordE: "463967.98", elevation: "40.05", team: "Đội A" });
    expect(r[1].contractVolume).toBe(20);
  });
  it("bỏ dòng không có tên", () => {
    expect(parseBoreholePaste("\t5\nHK3\t5")).toHaveLength(1);
  });
});
