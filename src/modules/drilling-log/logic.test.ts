import { describe, expect, it } from "vitest";
import {
  CHECKLIST_PRESETS, REPAIR_ITEM_OPTIONS, localizeRepairItem, repairLabel, taskText, togglePreset, buildRepairRows, checklistDocId, checklistFromSaved, checklistToPayload, clStats,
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

describe("checklist (danh sách tự chọn)", () => {
  const tt = (k: string) => `T(${k})`;
  it("có đúng 7 việc gợi ý", () => expect([...CHECKLIST_PRESETS]).toEqual(["exercise", "toolbox", "ppe", "area", "tools", "safe", "cleanup"]));
  it("rỗng: 0/0, 0%", () => expect(clStats(emptyChecklist())).toEqual({ total: 0, done: 0, pct: 0 }));
  it("đếm việc hợp lệ (gợi ý hoặc có chữ), bỏ dòng trống", () => {
    const c = { tasks: [{ id: "1", preset: "ppe", text: "", done: true }, { id: "2", text: " ", done: true }, { id: "3", text: "Việc A", done: false }] };
    expect(clStats(c)).toEqual({ total: 2, done: 1, pct: 50 });
  });
  it("việc gợi ý đổi theo ngôn ngữ; chữ đã sửa thì giữ nguyên", () => {
    expect(taskText({ id: "1", preset: "safe", text: "", done: false }, tt as never)).toBe("T(drillLog.cl.preset.safe)");
    expect(taskText({ id: "1", preset: "safe", text: " Sửa lại ", done: false }, tt as never)).toBe("Sửa lại");
    expect(taskText({ id: "1", preset: "legacy_toolbox", text: "", done: false }, tt as never)).toBe("T(drillLog.cl.item.toolbox)");
  });
  it("togglePreset: thêm không trùng, bỏ đúng mục", () => {
    const a = togglePreset(togglePreset(emptyChecklist(), "ppe", true), "ppe", true);
    expect(a.tasks).toHaveLength(1);
    expect(togglePreset(a, "ppe", false).tasks).toHaveLength(0);
  });
  it("fromSaved: null -> rỗng; có tasks -> giữ nguyên", () => {
    expect(checklistFromSaved(null)).toEqual(emptyChecklist());
    expect(checklistFromSaved({ tasks: [{ id: "a", preset: "tools", text: "", done: true }] }).tasks).toEqual([{ id: "a", preset: "tools", text: "", done: true }]);
  });
  it("fromSaved: dữ liệu cũ (items/customTasks) được chuyển thành danh sách việc", () => {
    const d = checklistFromSaved({ items: { toolbox: true, drill_log: false }, otherEnabled: true, customTasks: [{ text: "x", done: true }, { text: " ", done: true }] });
    expect(d.tasks.map((x) => [x.preset ?? null, x.text, x.done])).toEqual([["legacy_toolbox", "", true], ["legacy_drill_log", "", false], [null, "x", true]]);
  });
  it("toPayload: bỏ dòng rỗng, trim chữ, không có trường undefined", () => {
    const p = checklistToPayload({ tasks: [{ id: "1", preset: "safe", text: "", done: true }, { id: "2", text: " a ", done: false }, { id: "3", text: "", done: true }] });
    expect(p.tasks).toEqual([{ id: "1", preset: "safe", text: "", done: true }, { id: "2", text: "a", done: false }]);
    expect(Object.values(p.tasks[1]).includes(undefined as never)).toBe(false);
  });
  it("id tài liệu cố định theo máy + ngày", () => {
    expect(checklistDocId("M1", "2026-01-02")).toBe("M1_2026-01-02");
  });
});

describe("hạng mục sửa: chỉ một ngôn ngữ", () => {
  it("tách nhãn VI/EN", () => {
    expect(repairLabel("Hỏng bơm / Pump broken", "vi")).toBe("Hỏng bơm");
    expect(repairLabel("Hỏng bơm / Pump broken", "en")).toBe("Pump broken");
  });
  it("localize chuỗi đã lưu, giữ phần tự nhập", () => {
    const v = "Hỏng bơm / Pump broken; Hết nhớt máy / Out of machine oil; Gãy cần số";
    expect(localizeRepairItem(v, "vi")).toBe("Hỏng bơm; Hết nhớt máy; Gãy cần số");
    expect(localizeRepairItem(v, "en")).toBe("Pump broken; Out of machine oil; Gãy cần số");
    expect(localizeRepairItem("", "en")).toBe("");
  });
  it("mọi hạng mục có sẵn đều có cả hai ngôn ngữ khác nhau", () => {
    REPAIR_ITEM_OPTIONS.forEach((o) => { expect(repairLabel(o, "vi")).not.toBe(repairLabel(o, "en")); });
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
