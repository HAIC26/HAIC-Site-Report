import { describe, expect, it } from "vitest";
import {
  allowancesOf, rangesOf, workDays, boreholePct, buildCombinedModel, buildCombinedTeam, buildTeamBody, computeTotals, dateRangeArray, daysFromSheet,
  doneBoreholes, emptyForm, formatMoney, formatTotals, formFromPayment, normTeamKey, otherCompleted, pickOpenSheet, teamSheetFor, teamsList, totalsFromSheet,
} from "./calc";
import type { Borehole } from "@/types";
import type { DrillTeamPayment } from "./types";

const ts = (ms: number) => ({ toMillis: () => ms }) as never;
const bh = (name: string, team: string, contract: number, logged: number, soilM: number, rockM: number): Borehole =>
  ({ id: name, name, team, contractVolume: contract, soilM, rockM, dailyLog: logged ? { "2026-01-01": logged } : {} });

describe("normTeamKey / teamsList", () => {
  it("bỏ dấu, hoa/thường, khoảng trắng, đ", () => {
    expect(normTeamKey("  Đội  Nhuận ")).toBe("doi nhuan");
    expect(normTeamKey("NHUAN")).toBe(normTeamKey("nhuan"));
    expect(normTeamKey(null)).toBe("");
  });
  it("gộp tên chỉ khác hoa/thường, ưu tiên nhãn có chữ hoa, sắp xếp số tự nhiên", () => {
    const list = teamsList([{ team: "nhuan" }, { team: "Nhuan" }, { team: "Team 10" }, { team: "Team 2" }, { team: "" }, {}]);
    expect(list).toEqual(["Nhuan", "Team 2", "Team 10"]);
  });
});

describe("formatMoney / formatTotals", () => {
  it("USD tối đa 2 số lẻ, VND theo vi-VN + ₫", () => {
    expect(formatMoney(1234.567, "USD")).toBe("$1,234.57");
    expect(formatMoney(1500000, "VND")).toBe("1.500.000 ₫");
    expect(formatMoney("abc", "USD")).toBe("$0");
    expect(formatMoney(-50, "USD")).toBe("$-50");
  });
  it("VND giữ tối đa 3 số lẻ (không làm tròn nguyên)", () => {
    expect(formatMoney(1000.12345, "VND")).toBe("1.000,123 ₫");
  });
  it("bỏ loại tiền bằng 0 nếu còn loại khác; 1 loại thì hiện cả 0; rỗng -> 0 ₫", () => {
    expect(formatTotals({ USD: 0, VND: 5000 })).toEqual(["5.000 ₫"]);
    expect(formatTotals({ USD: 0 })).toEqual(["$0"]);
    expect(formatTotals({})).toEqual(["0 ₫"]);
    expect(formatTotals({ USD: 10, VND: 5000 })).toEqual(["$10", "5.000 ₫"]);
  });
});

describe("hố khoan hoàn thành", () => {
  it("pct = lũy kế / hợp đồng * 100; hợp đồng 0 -> 0", () => {
    expect(boreholePct(bh("A", "x", 20, 15, 0, 0))).toBe(75);
    expect(boreholePct(bh("A", "x", 0, 15, 0, 0))).toBe(0);
  });
  it("chỉ lấy hố >= 100% đúng đội (chuẩn hóa tên); không dung sai", () => {
    const all = [bh("A", "Nhuan", 20, 20, 12, 8), bh("B", "nhuan ", 10, 9.99, 5, 4), bh("C", "Khac", 10, 10, 3, 7), bh("D", "", 5, 5, 1, 4)];
    expect(doneBoreholes(all, "NHUAN").map((b) => b.name)).toEqual(["A"]);
    expect(doneBoreholes(all, "").length).toBe(0);
    expect(otherCompleted(all, "Nhuan").map((b) => b.name)).toEqual(["C", "D"]);
  });
});

describe("dateRangeArray / daysFromSheet", () => {
  it("gồm hai đầu, đảo ngược/sai -> rỗng, qua tháng/năm", () => {
    expect(dateRangeArray("2026-01-30", "2026-02-02")).toEqual(["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-02"]);
    expect(dateRangeArray("2026-01-05", "2026-01-04")).toEqual([]);
    expect(dateRangeArray("", "2026-01-04")).toEqual([]);
    expect(dateRangeArray("2026-02-30", "2026-03-04")).toEqual([]);
    expect(dateRangeArray("2025-12-31", "2026-01-01")).toEqual(["2025-12-31", "2026-01-01"]);
  });
  it("cắt tối đa 400 ngày", () => { expect(dateRangeArray("2020-01-01", "2026-01-01").length).toBe(400); });
  it("ghi đè theo ngày ưu tiên; mặc định số lượng 1, đơn giá 0", () => {
    const d = daysFromSheet({ startDate: "2026-01-01", endDate: "2026-01-02", workerCount: 3, workerRate: 100, laborRate: 50, dailyOverrides: { "2026-01-02": { workerCount: 0, laborRate: 70 } } });
    expect(d[0]).toMatchObject({ workerCount: 3, laborCount: 1, workerRate: 100, laborRate: 50 });
    expect(d[1]).toMatchObject({ workerCount: 0, laborCount: 1, workerRate: 100, laborRate: 70 });
    expect(daysFromSheet({ startDate: "2026-01-01", endDate: "2026-01-01" })[0]).toMatchObject({ workerCount: 1, laborCount: 1, workerRate: 0, laborRate: 0 });
  });
});

describe("computeTotals", () => {
  const matched = [{ soilM: 12.5, rockM: 8 }, { soilM: 7.5, rockM: 2 }]; // đất 20, đá 10
  it("khoán: đất 20m*15 USD + đá 10m*40 USD; trừ ứng, cộng phụ cấp", () => {
    const f = { ...emptyForm("T"), soilRate: 15, rockRate: 40, allowances: [{ date: "", amount: 100, currency: "USD", note: "" }], advances: [{ date: "", amount: 150, currency: "USD", note: "" }] };
    expect(computeTotals(f, matched)).toEqual({ USD: 300 + 400 + 100 - 150 });
  });
  it("khoán nhiều loại tiền cộng riêng, không quy đổi", () => {
    const f = { ...emptyForm(), soilRate: 200000, soilCurrency: "VND", rockRate: 40, rockCurrency: "USD", advances: [{ date: "", amount: 1000000, currency: "VND", note: "" }] };
    expect(computeTotals(f, matched)).toEqual({ VND: 4000000 - 1000000, USD: 400 });
  });
  it("công nhật: 3 ngày, thợ 2*100 + CN 1*50 mỗi ngày; ngày giữa ghi đè", () => {
    const f = { ...emptyForm(), method: "daily" as const, startDate: "2026-03-01", endDate: "2026-03-03", workerCount: 2, workerRate: 100, laborCount: 1, laborRate: 50, dailyOverrides: { "2026-03-02": { workerCount: 0 } } };
    expect(computeTotals(f, [])).toEqual({ USD: 250 + 50 + 250 });
  });
  it("công nhật không có khoảng ngày -> không có loại tiền nào (tổng rỗng)", () => {
    expect(computeTotals({ ...emptyForm(), method: "daily" }, [])).toEqual({});
  });
  it("computeTotals bỏ qua khoản không có loại tiền; totalsFromSheet coi là USD", () => {
    const a = [{ date: "", amount: 30, currency: "", note: "" }];
    expect(computeTotals({ ...emptyForm(), allowances: a }, [])).toEqual({ USD: 0 });
    expect(totalsFromSheet({ allowances: a }, [], [])).toEqual({ USD: 30 });
  });
  it("không làm tròn khi cộng (số lẻ dấu phẩy động giữ nguyên)", () => {
    const t = computeTotals({ ...emptyForm(), soilRate: 0.1 }, [{ soilM: 0.2, rockM: 0 }, { soilM: 0.1, rockM: 0 }]);
    expect(t.USD).toBeCloseTo(0.03, 12);
  });
});

describe("phiếu cũ / nạp phiếu", () => {
  it("phiếu cũ 1 ô phụ cấp -> 1 khoản", () => {
    expect(allowancesOf({ allowanceAmount: 500, allowanceCurrency: "VND", allowanceNote: "xăng" })).toEqual([{ date: "", amount: 500, currency: "VND", note: "xăng" }]);
    expect(allowancesOf({ allowanceAmount: 0 })).toEqual([]);
    expect(allowancesOf({ allowances: [] })).toEqual([]);
  });
  it("nạp phiếu: mặc định, copy sâu, người đại diện mặc định là tên đội", () => {
    expect(formFromPayment(null, "Nhuan")).toEqual(emptyForm("Nhuan"));
    const p = { id: "1", method: "daily", workerCount: 0, workerRate: 10, dailyOverrides: { "2026-01-01": { workerCount: 5 } }, advances: [{ date: "d", amount: 1, currency: "VND", note: "" }] } as DrillTeamPayment;
    const f = formFromPayment(p, "Nhuan");
    expect(f.workerCount).toBe(0); // ?? giữ 0
    expect(f.laborCount).toBe(1);
    expect(f.drillTeamRep).toBe("Nhuan");
    f.dailyOverrides["2026-01-01"].workerCount = 9;
    expect(p.dailyOverrides!["2026-01-01"].workerCount).toBe(5);
  });
});

describe("chọn phiếu", () => {
  const mk = (id: string, team: string, status: "open" | "completed", ms: number): DrillTeamPayment => ({ id, team, status, updatedAt: ts(ms) });
  const sheets = [mk("1", "Nhuan", "completed", 300), mk("2", "nhuan", "open", 100), mk("3", "Nhuan", "open", 200), mk("4", "Khac", "completed", 50)];
  it("teamSheetFor: ưu tiên phiếu đang mở mới nhất, không có thì phiếu mới nhất", () => {
    expect(teamSheetFor(sheets, "NHUAN")!.id).toBe("3");
    expect(teamSheetFor(sheets, "Khac")!.id).toBe("4");
    expect(teamSheetFor(sheets, "Zzz")).toBeNull();
  });
  it("pickOpenSheet: phiếu mở gần nhất của đội", () => {
    expect(pickOpenSheet(sheets.filter((s) => s.status === "open"), "nhuan")!.id).toBe("3");
    expect(pickOpenSheet([], "x")).toBeNull();
  });
});

describe("thân phiếu PDF và phiếu tổng hợp", () => {
  const mb = [{ name: "BH1", soilM: 10, rockM: 5 }, { name: "BH2", soilM: 4, rockM: 0 }];
  it("khoán cùng loại tiền: 1 dòng tổng khối lượng", () => {
    const m = buildTeamBody({ method: "contract", boreholes: mb, days: [], soilRate: 10, soilCurrency: "USD", rockRate: 30, rockCurrency: "USD", workerCurrency: "USD", laborCurrency: "USD", startDate: "", endDate: "", allowances: [], advances: [], totals: {} });
    expect(m.totalSoilM).toBe(14); expect(m.totalRockM).toBe(5);
    expect(m.volumeTotalsLine).toEqual(["$" + (140 + 150)]);
    expect(m.contractRows[0]).toMatchObject({ soilMoney: 100, rockMoney: 150 });
  });
  it("khoán khác loại tiền: 2 dòng; phụ cấp/ứng sắp theo ngày và cộng theo loại tiền", () => {
    const m = buildTeamBody({ method: "contract", boreholes: mb, days: [], soilRate: 100000, soilCurrency: "VND", rockRate: 30, rockCurrency: "USD", workerCurrency: "USD", laborCurrency: "USD", startDate: "", endDate: "",
      allowances: [{ date: "2026-02-01", amount: 5, currency: "USD", note: "" }, { date: "2026-01-01", amount: 7, currency: "USD", note: "" }], advances: [{ date: "", amount: 9, currency: "VND", note: "" }], totals: {} });
    expect(m.volumeTotalsLine).toEqual(["1.400.000 ₫", "$150"]);
    expect(m.sortedAllowances.map((a) => a.date)).toEqual(["2026-01-01", "2026-02-01"]);
    expect(m.totalAllowance).toEqual({ USD: 12 }); expect(m.totalAdvance).toEqual({ VND: 9 });
  });
  it("công nhật: tổng thợ/công nhân theo ngày", () => {
    const days = daysFromSheet({ startDate: "2026-01-01", endDate: "2026-01-02", workerCount: 2, workerRate: 10, laborCount: 3, laborRate: 4 });
    const m = buildTeamBody({ method: "daily", boreholes: [], days, soilRate: 0, soilCurrency: "USD", rockRate: 0, rockCurrency: "USD", workerCurrency: "USD", laborCurrency: "VND", startDate: "", endDate: "", allowances: [], advances: [], totals: {} });
    expect(m.totalWorkerMoney).toBe(40); expect(m.totalLaborMoney).toBe(24);
    expect(m.volumeTotalsLine).toEqual(["$40", "24 ₫"]);
  });
  it("tổng hợp: cộng tổng các đội; đội công nhật không tính tiền theo hố khoan; làm tròn 2 số lẻ khi hiển thị tóm tắt", () => {
    const a = buildCombinedTeam("A", { id: "a", team: "A", method: "contract", soilRate: 10, rockRate: 20, advances: [{ date: "", amount: 50, currency: "USD", note: "" }] } as DrillTeamPayment,
      [bh("B1", "A", 1, 1, 1.111, 2.222) as Borehole]);
    const b = buildCombinedTeam("B", { id: "b", team: "B", method: "daily", startDate: "2026-01-01", endDate: "2026-01-02", workerRate: 100, workerCount: 1, laborCount: 0 } as DrillTeamPayment,
      [bh("B2", "B", 1, 1, 3, 4) as Borehole]);
    const c = buildCombinedTeam("C", null, []);
    expect(c.hasSheet).toBe(false); expect(c.drillTeamRep).toBe("C"); expect(c.totals).toEqual({ USD: 0 });
    const m = buildCombinedModel([a, b, c]);
    expect(a.totals.USD).toBeCloseTo(1.111 * 10 + 2.222 * 20 - 50, 9);
    expect(m.grand.USD).toBeCloseTo(a.totals.USD + 200, 9);
    expect(m.summaryRows[0]).toMatchObject({ soilTotal: 1.11, rockTotal: 2.22, vol: { m: 3.33 } });
    expect(m.summaryRows[1].vol).toEqual({ days: 2 });
    expect(m.volRows[1]).toMatchObject({ isContract: false, soilMoney: 0 });
    expect(m.allMoneyTot.USD).toBeCloseTo(1.111 * 10 + 2.222 * 20, 9);
    expect(m.sumSoilM).toBe(4.11);
  });
});

describe("nhiều khoảng ngày (đội nghỉ giữa chừng)", () => {
  it("hợp các khoảng, bỏ ngày trùng, sắp xếp", () => {
    const sh = { startDate: "2026-01-10", endDate: "2026-01-12", extraRanges: [{ startDate: "2026-01-20", endDate: "2026-01-21" }, { startDate: "2026-01-12", endDate: "2026-01-13" }] };
    expect(workDays(sh)).toEqual(["2026-01-10", "2026-01-11", "2026-01-12", "2026-01-13", "2026-01-20", "2026-01-21"]);
    expect(daysFromSheet(sh)).toHaveLength(6);
  });
  it("phiếu cũ không có extraRanges vẫn như trước; khoảng trống bị bỏ", () => {
    expect(workDays({ startDate: "2026-01-01", endDate: "2026-01-02" })).toHaveLength(2);
    expect(rangesOf({ startDate: "2026-01-01", endDate: "2026-01-02", extraRanges: [{ startDate: "", endDate: "" }] })).toHaveLength(1);
  });
  it("tiền tính theo tổng số ngày của mọi khoảng; ghi đè theo ngày vẫn đúng", () => {
    const f = { ...emptyForm("A"), method: "daily" as const, startDate: "2026-01-01", endDate: "2026-01-02", extraRanges: [{ startDate: "2026-01-10", endDate: "2026-01-10" }], workerRate: 100, workerCount: 2, laborRate: 10, laborCount: 1, dailyOverrides: { "2026-01-10": { workerCount: 1 } } };
    expect(computeTotals(f, [])).toEqual({ USD: (2 * 100 + 10) * 2 + (1 * 100 + 10) });
  });
});
