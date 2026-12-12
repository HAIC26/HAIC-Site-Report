import { describe, expect, it } from "vitest";
import { byTeam, dailySeries, niceMax, soilRock, statusCounts } from "./charts";
import type { ProgressRow } from "./progress";

describe("biểu đồ dự án", () => {
  it("đếm trạng thái hạng mục", () => expect(statusCounts([{ pct: 100 }, { pct: 120 }, { pct: 30 }, { pct: 0 }])).toEqual({ done: 2, inProgress: 1, notStarted: 1 }));
  it("chuỗi theo ngày: cộng các hố, điền ngày trống bằng 0, lũy kế đúng", () => {
    const s = dailySeries([{ dailyLog: { "2026-12-01": 5, "2026-12-03": 2 } }, { dailyLog: { "2026-12-01": 3 } }]);
    expect(s.map((p) => [p.d, p.v, p.cum])).toEqual([["2026-12-01", 8, 8], ["2026-12-02", 0, 8], ["2026-12-03", 2, 10]]);
  });
  it("giới hạn số ngày gần nhất nhưng giữ lũy kế thật; không có số liệu thì rỗng", () => {
    const log: Record<string, number> = {}; for (let i = 1; i <= 28; i++) log[`2026-11-${String(i).padStart(2, "0")}`] = 1;
    const s = dailySeries([{ dailyLog: log }], 10);
    expect(s).toHaveLength(10); expect(s[9].cum).toBe(28); expect(s[0].cum).toBe(19);
    expect(dailySeries([{ dailyLog: {} }, {}])).toEqual([]);
  });
  it("gom theo đội, bỏ hạng mục địa hình", () => {
    const r = (kind: "soil" | "survey", assignee: string, total: number, contract: number) => ({ kind, assignee, total, contract }) as ProgressRow;
    expect(byTeam([r("soil", "A", 10, 20), r("soil", "A", 5, 10), r("soil", "B", 30, 30), r("survey", "C", 9, 9)])).toEqual([{ team: "B", total: 30, contract: 30 }, { team: "A", total: 15, contract: 30 }]);
  });
  it("đất/đá và số đẹp", () => {
    expect(soilRock([{ soilM: 3, rockM: 1 }, { soilM: 2 }])).toEqual({ soil: 5, rock: 1 });
    expect([niceMax(0), niceMax(7), niceMax(23), niceMax(120), niceMax(1)]).toEqual([1, 10, 50, 200, 1]);
  });
});
