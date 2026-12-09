import { describe, expect, it } from "vitest";
import { formatReportNo, isLegacyReportNo, nextReportNo } from "./reportNo";

describe("số báo cáo", () => {
  it("ngày đầu tiên là DR-01", () => expect(nextReportNo([])).toBe("DR-01"));
  it("tự tăng theo số báo cáo đã có", () => {
    expect(nextReportNo(["DR-01"])).toBe("DR-02");
    expect(nextReportNo(["DR-01", "DR-02", "DR-03"])).toBe("DR-04");
  });
  it("tiếp tục từ số người dùng tự đặt", () => expect(nextReportNo(["DR-10"])).toBe("DR-11"));
  it("số BCN-xx cũ (mọi ngày đều BCN-01) không làm kẹt số", () => expect(nextReportNo(["BCN-01", "BCN-01", "BCN-01"])).toBe("DR-04"));
  it("báo cáo cũ chưa có số vẫn được đếm", () => expect(nextReportNo([undefined, "", "DR-02"])).toBe("DR-04"));
  it("định dạng và nhận diện số cũ", () => {
    expect(formatReportNo(7)).toBe("DR-07");
    expect(formatReportNo(120)).toBe("DR-120");
    expect(isLegacyReportNo("BCN-03")).toBe(true);
    expect(isLegacyReportNo("DR-03")).toBe(false);
    expect(isLegacyReportNo("ABC-01")).toBe(false);
  });
});
