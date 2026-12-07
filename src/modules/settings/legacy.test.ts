import { describe, expect, it } from "vitest";
import { convertLegacyBackup, isLegacyBackup } from "./legacy";

const old = {
  project: { id: "x", name: " Techo ", location: "Phnom Penh", siteEngineer: "A", manager: "B", startDateSite: "2026-01-01", endDateSite: "", workTypes: { soil: true, survey: false },
    nextDayPlan: { "2026-12-05": "Khoan HK2", bad: "x" }, siteImageUrl: "data:image/jpeg;base64,AAA", createdAt: { seconds: 1, nanoseconds: 0 }, createdByName: "Old" },
  boreholes: [
    { id: "b2", name: "BH-02", contractVolume: "30", soilM: 30, dailyLog: { "2026-12-05": 10.5, "2026-12-06": "abc", "x": 1 }, createdAt: { seconds: 200, nanoseconds: 5_000_000 } },
    { id: "b1", name: "BH-01", team: "Nhuan", dailyLog: { "2026-12-05": 20 } },
  ],
  surveyItems: [{ id: "s1", type: "rtk", unit: "Ha", contractQty: 5, dailyLog: { "2026-12-05": 2 } }, { id: "s2", type: "weird_type", dailyLog: {} }],
};

describe("legacy converter", () => {
  it("nhận diện file cũ và từ chối file mới", () => {
    expect(isLegacyBackup(old)).toBe(true);
    expect(isLegacyBackup({ format: "haic-site-report/project", project: {} })).toBe(false);
    expect(isLegacyBackup([])).toBe(false);
  });
  it("chuyển dự án, hố khoan, hạng mục và ảnh", () => {
    const r = convertLegacyBackup(old, "fmt");
    const b = r.backup as any;
    expect(b.format).toBe("fmt");
    expect(b.project.name).toBe("Techo");
    expect(b.project.workTypes).toEqual({ soil: true, survey: false });
    expect(b.project.nextDayPlan).toEqual({ "2026-12-05": "Khoan HK2" });
    expect(b.project.createdAt).toBeUndefined();
    expect(b.assets).toEqual([{ id: "siteImage", data: { dataUrl: "data:image/jpeg;base64,AAA" } }]);
    expect(b.boreholes[0].data.contractVolume).toBe(30);
    expect(b.boreholes[0].data.dailyLog).toEqual({ "2026-12-05": 10.5 });
    expect(b.boreholes[0].data.createdAt).toEqual({ __ts: 200005 });
    expect(b.boreholes[1].data.createdAt.__ts).toBeGreaterThan(0); // có thứ tự dự phòng
    expect(r.counts).toEqual({ boreholes: 2, surveyItems: 2, days: 3 });
  });
  it("hạng mục lạ thành tự nhập và có cảnh báo", () => {
    const r = convertLegacyBackup(old, "f");
    const s = (r.backup as any).surveyItems[1].data;
    expect(s.type).toBe("custom"); expect(s.customLabel).toBe("weird_type");
    expect(r.warnings.some((w) => w.includes("weird_type"))).toBe(true);
    expect(r.warnings.some((w) => w.includes("ngày không hợp lệ"))).toBe(true);
  });
});
