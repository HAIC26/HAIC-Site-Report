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

describe("parseBoreholePaste – nhập cách nhau bằng dấu cách / dấu ;", () => {
  it("6 giá trị cách nhau bằng dấu cách", () => {
    const r = parseBoreholePaste("123123 123123 123123 123123 123123 123123");
    expect(r).toEqual([{ name: "123123", contractVolume: 123123, coordN: "123123", coordE: "123123", elevation: "123123", team: "123123" }]);
  });
  it("nhiều dấu cách liền nhau, tên đội có dấu cách, nhiều dòng", () => {
    const r = parseBoreholePaste("BH-01   30,5  1209772.92 463967.98  40.05  Đội khoan A\nBH-02 20");
    expect(r[0]).toEqual({ name: "BH-01", contractVolume: 30.5, coordN: "1209772.92", coordE: "463967.98", elevation: "40.05", team: "Đội khoan A" });
    expect(r[1]).toMatchObject({ name: "BH-02", contractVolume: 20, coordN: "", team: "" });
  });
  it("tách theo dấu chấm phẩy và bỏ dòng tiêu đề", () => {
    const r = parseBoreholePaste("Tên;KL;X;Y;Z;Đội\nHK1;12;1;2;3;Đội B");
    expect(r).toHaveLength(1);
    expect(r[0].team).toBe("Đội B");
  });
  it("Tab vẫn giữ tên có dấu cách", () => {
    expect(parseBoreholePaste("BH 01\t10")[0]).toMatchObject({ name: "BH 01", contractVolume: 10 });
  });
});
