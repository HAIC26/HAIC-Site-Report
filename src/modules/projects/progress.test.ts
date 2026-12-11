import { describe, expect, it } from "vitest";
import { averagePct, buildRows, computeSummary, projectState, statusOf, sumDailyLog } from "./progress";
import type { Borehole, SurveyItem } from "@/types";

describe("sumDailyLog", () => {
  it("cộng mọi ngày và loại sai số số thực", () => {
    expect(sumDailyLog({ "2026-01-01": 0.1, "2026-01-02": 0.2 })).toBe(0.3);
    expect(sumDailyLog({ a: 66.8 - 20, b: 20 })).toBe(66.8);
  });
  it("xử lý rỗng / giá trị rác", () => {
    expect(sumDailyLog(undefined)).toBe(0);
    expect(sumDailyLog({ a: NaN as unknown as number, b: 5 })).toBe(5);
  });
});

describe("buildRows", () => {
  const bh: Borehole[] = [
    { id: "1", name: "BH-10", contractVolume: 30, team: "A", dailyLog: { "2026-12-05": 10, "2026-12-04": 20 } },
    { id: "2", name: "BH-2", contractVolume: 20, dailyLog: { "2026-12-05": 5 } },
    { id: "3", name: "BH-3", contractVolume: 20 },
  ];
  const sv: SurveyItem[] = [{ id: "s1", type: "rtk", unit: "Ha", contractQty: 10, dailyLog: { "2026-12-05": 12 } }];
  const rows = buildRows(bh, sv, "2026-12-05", () => "RTK");

  it("tính hôm nay, lũy kế, còn lại, % (không chặn trần)", () => {
    const r1 = rows.find((r) => r.id === "1")!;
    expect(r1.today).toBe(10);
    expect(r1.total).toBe(30);
    expect(r1.remaining).toBe(0);
    expect(r1.pct).toBe(100);
    expect(rows.find((r) => r.id === "s1")!.pct).toBe(120);
  });
  it("sắp xếp: đang làm -> hoàn thành -> chưa làm, tên tự nhiên", () => {
    expect(rows.map((r) => r.id)).toEqual(["2", "1", "s1", "3"]);
  });
});

describe("tiến độ trung bình", () => {
  it("chặn mỗi hạng mục tối đa 100%", () => {
    expect(averagePct([{ pct: 120 }, { pct: 40 }])).toBe(70);
  });
  it("summary + phân loại dự án", () => {
    const s = computeSummary([
      { id: "a", kind: "soil", label: "a", unit: "m", assignee: "", contract: 1, today: 0, total: 1, remaining: 0, extra: 0, pct: 100 },
      { id: "b", kind: "soil", label: "b", unit: "m", assignee: "", contract: 1, today: 0, total: 0, remaining: 1, extra: 0, pct: 0 },
    ]);
    expect(s).toEqual({ itemsTotal: 2, itemsDone: 1, pctAvg: 50 });
    expect(projectState(s)).toBe("inProgress");
    expect(projectState(undefined)).toBe("notStarted");
    expect(statusOf(100)).toBe("done");
  });
});

describe("KL phát sinh", () => {
  it("extra = phần vượt hợp đồng, không âm", () => {
    const rows = buildRows([
      { id: "a", name: "A", contractVolume: 20, dailyLog: { "2026-12-01": 25 } },
      { id: "b", name: "B", contractVolume: 20, dailyLog: { "2026-12-01": 5 } },
    ] as never, [], "2026-12-01", (s) => String(s.id));
    expect(rows.find((r) => r.id === "a")?.extra).toBe(5);
    expect(rows.find((r) => r.id === "b")?.extra).toBe(0);
  });
});
