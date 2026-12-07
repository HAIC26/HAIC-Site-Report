import { describe, expect, it } from "vitest";
import {
  CHECKLIST_ITEM_IDS, REPAIR_ITEM_OPTIONS, buildRepairRows, checklistDocId, checklistFromSaved, checklistToPayload, clStats,
  composeRepairItem, emptyChecklist, formatBreakdownPeriods, getMachineDayLog, paginateUnits, parseRepairItem, safeFileName, slugify, textLines,
} from "./logic";
import type { DrillMachine } from "./types";

const m = (name: string, dailyLogs: DrillMachine["dailyLogs"]): DrillMachine => ({ id: name, name, dailyLogs });

describe("getMachineDayLog", () => {
  it("trả đúng ngày đã có, carried=false", () => {
    const r = getMachineDayLog(m("a", { "2026-01-02": { operator: "X" } }), "2026-01-02");
    expect(r).toEqual({ data: { operator: "X" }, carried: false });
  });
  it("kế thừa ngày gần nhất TRƯỚC đó, bỏ qua ngày sau", () => {
    const mm = m("a", { "2026-01-01": { operator: "A" }, "2026-01-05": { operator: "B" }, "2026-01-09": { operator: "C" } });
    const r = getMachineDayLog(mm, "2026-01-07");
    expect(r.carried).toBe(true);
    expect(r.data.operator).toBe("B");
  });
  it("bản kế thừa là bản sao, không đổi dữ liệu gốc", () => {
    const mm = m("a", { "2026-01-01": { operator: "A" } });
    getMachineDayLog(mm, "2026-01-02").data.operator = "Z";
    expect(mm.dailyLogs!["2026-01-01"].operator).toBe("A");
  });
  it("chưa có gì (hoặc chỉ có ngày sau) -> rỗng, không kế thừa", () => {
    expect(getMachineDayLog(m("a", undefined), "2026-01-02")).toEqual({ data: {}, carried: false });
    expect(getMachineDayLog(m("a", { "2026-02-01": { operator: "A" } }), "2026-01-02")).toEqual({ data: {}, carried: false });
  });
});

describe("hạng mục sửa", () => {
  const a = REPAIR_ITEM_OPTIONS[0], b = REPAIR_ITEM_OPTIONS[5];
  it("parse tách phần có sẵn và phần tự nhập", () => {
    const r = parseRepairItem(` ${b}; Thay dây curoa ; ${a};; `);
    expect([...r.selected].sort()).toEqual([a, b].sort());
    expect(r.manual).toBe("Thay dây curoa");
    expect(parseRepairItem(undefined).parts).toEqual([]);
  });
  it("compose giữ thứ tự danh sách, tự nhập ở cuối, bỏ khi tắt/rỗng", () => {
    expect(composeRepairItem(new Set([b, a]), true, "  khác ")).toBe(`${a}; ${b}; khác`);
    expect(composeRepairItem(new Set([a]), false, "khác")).toBe(a);
    expect(composeRepairItem(new Set(), true, "   ")).toBe("");
  });
  it("parse rồi compose cho cùng kết quả", () => {
    const v = `${REPAIR_ITEM_OPTIONS[1]}; ${REPAIR_ITEM_OPTIONS[2]}; abc`;
    const p = parseRepairItem(v);
    expect(composeRepairItem(p.selected, !!p.manual, p.manual)).toBe(v);
  });
});

describe("formatBreakdownPeriods", () => {
  it("rỗng -> —; thiếu giờ -> ?", () => {
    expect(formatBreakdownPeriods(undefined)).toBe("—");
    expect(formatBreakdownPeriods([])).toBe("—");
    expect(formatBreakdownPeriods([{ start: "08:00", end: "11:00" }, { start: "13:00", end: "" }])).toBe("08:00 → 11:00; 13:00 → ?");
  });
});

describe("buildRepairRows", () => {
  it("chỉ lấy ngày có hạng mục hoặc khoảng hỏng; sắp theo ngày rồi tên máy (số tự nhiên)", () => {
    const rows = buildRepairRows([
      m("Máy 10", { "2026-01-02": { repairItem: "x" }, "2026-01-01": { operator: "no" } }),
      m("Máy 2", { "2026-01-02": { breakdownPeriods: [{ start: "1", end: "2" }] }, "2026-01-03": { repairItem: "  " } }),
    ]);
    expect(rows.map((r) => `${r.dKey}|${r.machine}`)).toEqual(["2026-01-02|Máy 2", "2026-01-02|Máy 10"]);
    expect(rows[0].periods).toBe("1 → 2");
  });
});

describe("checklist", () => {
  it("rỗng: 0/7, 0%", () => {
    expect(clStats(emptyChecklist())).toEqual({ total: 7, done: 0, pct: 0, otherDone: false });
  });
  it("đếm mục cố định + việc tự nhập hợp lệ; bỏ qua nếu tắt 'khác'", () => {
    const c = { items: { toolbox: true, boring_log: true }, otherEnabled: true, custom: [{ text: "a", done: true }, { text: "  ", done: true }, { text: "b", done: false }] };
    expect(clStats(c)).toEqual({ total: 9, done: 3, pct: 33, otherDone: false });
    expect(clStats({ ...c, otherEnabled: false })).toMatchObject({ total: 7, done: 2, pct: 29 });
  });
  it("otherDone khi mọi việc tự nhập đều xong", () => {
    expect(clStats({ items: {}, otherEnabled: true, custom: [{ text: "a", done: true }] }).otherDone).toBe(true);
  });
  it("100% khi tất cả xong", () => {
    const items = Object.fromEntries(CHECKLIST_ITEM_IDS.map((i) => [i, true]));
    expect(clStats({ items, otherEnabled: false, custom: [] }).pct).toBe(100);
  });
  it("fromSaved: null -> rỗng; bật 'khác' mà chưa có dòng thì thêm dòng trống", () => {
    expect(checklistFromSaved(null)).toEqual(emptyChecklist());
    expect(checklistFromSaved({ otherEnabled: true }).custom).toEqual([{ text: "", done: false }]);
    expect(checklistFromSaved({ items: { toolbox: true }, otherEnabled: false, customTasks: [{ text: "x", done: true }] }).custom).toEqual([{ text: "x", done: true }]);
  });
  it("toPayload: đủ mọi mã, trim và bỏ dòng rỗng, tắt 'khác' thì không lưu việc tự nhập", () => {
    const p = checklistToPayload({ items: { toolbox: true }, otherEnabled: true, custom: [{ text: " a ", done: true }, { text: "", done: true }] });
    expect(Object.keys(p.items)).toEqual([...CHECKLIST_ITEM_IDS]);
    expect(p.items.toolbox).toBe(true);
    expect(p.items.drill_log).toBe(false);
    expect(p.customTasks).toEqual([{ text: "a", done: true }]);
    expect(checklistToPayload({ items: {}, otherEnabled: false, custom: [{ text: "a", done: true }] }).customTasks).toEqual([]);
  });
  it("id tài liệu cố định theo máy + ngày", () => {
    expect(checklistDocId("M1", "2026-01-02")).toBe("M1_2026-01-02");
  });
});

describe("tên file", () => {
  it("slugify bỏ dấu, đ->d", () => {
    expect(slugify("Dự án Đồng Nai #1")).toBe("Du_an_Dong_Nai_1");
    expect(slugify("")).toBe("report");
  });
  it("safeFileName giữ khoảng trắng, bỏ ký tự cấm", () => {
    expect(safeFileName("Nguyễn Văn Đạt: A/B")).toBe("Nguyen Van Dat AB");
    expect(safeFileName("")).toBe("user");
  });
});

describe("chia trang", () => {
  it("textLines", () => {
    expect(textLines("", 10)).toBe(1);
    expect(textLines("a".repeat(25), 10)).toBe(3);
    expect(textLines("a\nb", 10)).toBe(2);
  });
  it("luôn >= 1 trang, chuyển trang khi đầy", () => {
    expect(paginateUnits([], 5, 5)).toEqual([[]]);
    expect(paginateUnits([20, 20, 20], 6, 6, 46)).toEqual([[0, 1], [2]]);
  });
  it("khối ký tên không vừa -> thêm trang cuối", () => {
    expect(paginateUnits([20, 18], 6, 10, 46)).toEqual([[0, 1], []]);
  });
  it("một khối quá cao vẫn được đặt (không lặp vô hạn)", () => {
    expect(paginateUnits([100], 0, 0, 46)).toEqual([[0]]);
  });
});
