import { describe, expect, it } from "vitest";
import {
  addDraftItem, availableFromCheckout, buildCheckinItems, checkinOverflow, checkinTotals, cleanDraftForSave, consumableDailyRows, consumableTotalRows, consumedTotal,
  defaultCheckinRows, filterDraft, filterMaterialsForPicker, itemLabel, itemName, paginateFlow, parseQty, planConsumableSync, remainingClamped, remainingOf,
  remainingUpdates, repeatItems, timeLabel, type FlowEntry,
} from "./logic";
import type { Consumable, DraftItem, EquipmentLog } from "./types";

describe("tên thiết bị", () => {
  it("ưu tiên name, rồi customName, rồi danh mục cũ theo ngôn ngữ", () => {
    expect(itemName({ name: "Cần khoan" }, "vi")).toBe("Cần khoan");
    expect(itemName({ customName: "Tự nhập" }, "vi")).toBe("Tự nhập");
    expect(itemName({ itemId: "drilling_machine" }, "vi")).toBe("Máy khoan");
    expect(itemName({ itemId: "drilling_machine" }, "en")).toBe("Drilling Machine");
    expect(itemName({ itemId: "khong_co" }, "vi")).toBe("khong_co");
    expect(itemName({}, "vi")).toBe("—");
  });
  it("nhãn có quy cách", () => {
    expect(itemLabel({ name: "Cần khoan", spec: "3.2 m", qty: 1 }, "vi")).toBe("Cần khoan — 3.2 m");
    expect(itemLabel({ name: "Búa", qty: 1 }, "vi")).toBe("Búa");
  });
  it("timeLabel", () => {
    expect(timeLabel(null, "vi")).toBe("—");
    expect(timeLabel({ seconds: 1700000000 }, "en")).toMatch(/2023/);
  });
});

describe("chọn từ bảng giá", () => {
  const list = [{ id: "1", name: "Cần 10", category: "main" }, { id: "2", name: "Cần 2", category: "main" }, { id: "3", name: "Găng", category: "ppe" }, { id: "4", name: "Xô" }, { id: "5", name: "Ống", spec: "Ø91", category: "main" }];
  it("lọc nhóm: giữ vật tư chưa có nhóm, sắp xếp số tự nhiên", () => {
    expect(filterMaterialsForPicker(list, "main", "").map((m) => m.id)).toEqual(["2", "1", "5", "4"]);
    expect(filterMaterialsForPicker(list, "", "").length).toBe(5);
  });
  it("tìm theo tên hoặc quy cách", () => {
    expect(filterMaterialsForPicker(list, "", "ø91").map((m) => m.id)).toEqual(["5"]);
    expect(filterMaterialsForPicker(list, "", "cần").map((m) => m.id)).toEqual(["2", "1"]);
  });
});

describe("phiếu nháp", () => {
  it("cộng dồn khi trùng tên+quy cách, bỏ qua số lượng <= 0", () => {
    let d: DraftItem[] = [];
    d = addDraftItem(d, { name: "Cần", spec: "3 m", qty: 2 });
    d = addDraftItem(d, { name: "Cần", spec: "3 m", qty: 3 });
    d = addDraftItem(d, { name: "Cần", spec: null, qty: 1 });
    d = addDraftItem(d, { name: "Cần", qty: 0 });
    d = addDraftItem(d, { name: "  ", qty: 5 });
    expect(d.map((x) => [x.name, x.spec, x.qty])).toEqual([["Cần", "3 m", 5], ["Cần", null, 1]]);
  });
  it("lọc nháp và làm sạch khi lưu", () => {
    const d: DraftItem[] = [{ name: "Búa SPT", qty: 1 }, { name: "Ống", spec: "Ø91", qty: 0 }];
    expect(filterDraft(d, "ø9", "vi").map((x) => x.i)).toEqual([1]);
    const saved = cleanDraftForSave(d);
    expect(saved).toHaveLength(1);
    expect(Object.values(saved[0]).includes(undefined)).toBe(false);
    expect(saved[0].spec).toBeNull();
  });
  it("lặp lại phiếu: bỏ tồn kho cũ", () => {
    const r = repeatItems([{ name: "A", qty: 2, remainingQty: 1 }, { itemId: "pump", qty: 1 }], "vi");
    expect(r[0]).not.toHaveProperty("remainingQty");
    expect(r[1].name).toBe("Máy bơm");
  });
});

describe("nhập kho", () => {
  const log: EquipmentLog = { id: "L", items: [{ name: "A", spec: "x", qty: 5 }, { name: "B", qty: 2 }], checkin: { items: [{ name: "A", spec: "x", issuedQty: 5, returnedQty: 3, damagedQty: 1, lostQty: 1, note: "mòn" }] } };
  it("giá trị mặc định: lấy lần nhập trước, mục mới trả đủ", () => {
    expect(defaultCheckinRows(log, "vi")).toEqual([{ returned: "3", damaged: "1", lost: "1", note: "mòn" }, { returned: "2", damaged: "0", lost: "0", note: "" }]);
    expect(defaultCheckinRows({ ...log, checkin: null }, "vi")[0].returned).toBe("5");
  });
  it("dựng mục nhập kho + tổng", () => {
    const items = buildCheckinItems(log, [{ returned: "4", damaged: "", lost: "-1", note: " ok " }, { returned: "2", damaged: "0", lost: "0", note: "" }], "vi");
    expect(items[0]).toEqual({ name: "A", spec: "x", issuedQty: 5, returnedQty: 4, damagedQty: 0, lostQty: 0, note: "ok" });
    expect(items[1].spec).toBeNull();
    expect(checkinTotals(items)).toEqual({ issued: 7, returned: 6, damaged: 0, lost: 0 });
  });
  it("cảnh báo vượt", () => {
    expect(checkinOverflow(5, { returned: "4", damaged: "1", lost: "1", note: "" })).toBe(true);
    expect(checkinOverflow(5, { returned: "4", damaged: "1", lost: "0", note: "" })).toBe(false);
  });
  it("parseQty", () => { expect(parseQty("")).toBe(0); expect(parseQty("-3")).toBe(0); expect(parseQty("2.5")).toBe(2.5); });
});

describe("vật tư tiêu hao", () => {
  const c: Consumable = { id: "c1", name: "Nhớt", issuedQty: 10, dailyLog: { "2026-12-01": 0.1, "2026-12-02": 0.2 } };
  it("tổng và còn lại, không sai số thực", () => {
    expect(consumedTotal(c.dailyLog)).toBe(0.3);
    expect(remainingOf(c)).toBe(9.7);
    expect(remainingOf({ ...c, issuedQty: null })).toBeNull();
    expect(remainingOf({ issuedQty: undefined, dailyLog: {} })).toBeNull();
    expect(remainingOf({ issuedQty: 1, dailyLog: { a: 3 } })).toBe(-2);
    expect(remainingClamped({ issuedQty: 1, dailyLog: { a: 3 } })).toBe(0);
  });
  const logs: EquipmentLog[] = [{ id: "L1", items: [{ name: "Nhớt", spec: "lít", qty: 10 }, { name: "Bao", qty: 4 }] }];
  it("danh sách có thể theo dõi: loại mục đã theo dõi, lọc tìm kiếm", () => {
    const tracked: Consumable[] = [{ id: "t", name: "Nhớt — lít", sourceLogId: "L1", issuedQty: 10 }];
    const a = availableFromCheckout(logs, tracked, "vi");
    expect(a).toEqual([{ logId: "L1", itemIndex: 1, name: "Bao", unit: "", issuedQty: 4 }]);
    expect(availableFromCheckout(logs, [], "vi", "nhớt")).toHaveLength(1);
    expect(availableFromCheckout(logs, [], "vi")[0].unit).toBe("lít");
  });
  it("đồng bộ Đã xuất khi sửa phiếu (khớp theo tên, cập nhật vị trí)", () => {
    const cons: Consumable[] = [{ id: "a", name: "Bao", sourceLogId: "L1", sourceItemIndex: 1, issuedQty: 4 }, { id: "b", name: "Nhớt — lít", sourceLogId: "L1", sourceItemIndex: 0, issuedQty: 10 }, { id: "z", name: "Đã xóa", sourceLogId: "L1", sourceItemIndex: 9, issuedQty: 1 }];
    const next = [{ name: "Bao", qty: 7 }, { name: "Nhớt", spec: "lít", qty: 10 }];
    expect(planConsumableSync(cons, next)).toEqual([
      { id: "a", patch: { issuedQty: 7, sourceItemIndex: 0 } },
      { id: "b", patch: { sourceItemIndex: 1 } },
    ]);
  });
  it("tìm theo index cũ khi tên đổi", () => {
    expect(planConsumableSync([{ id: "a", name: "Tên cũ", sourceItemIndex: 0, issuedQty: 1 }], [{ name: "Tên mới", qty: 3 }])).toEqual([{ id: "a", patch: { issuedQty: 3 } }]);
  });
  it("tồn còn lại ghi ngược vào phiếu gốc; bỏ qua mục không đổi", () => {
    const cons: Consumable[] = [{ id: "a", name: "Nhớt — lít", sourceLogId: "L1", sourceItemIndex: 0, issuedQty: 10, dailyLog: { d: 4 } }, { id: "b", name: "Bao", sourceLogId: "L1", sourceItemIndex: 1, issuedQty: 4, dailyLog: { d: 9 } }, { id: "c", name: "Tự nhập" }];
    expect(remainingUpdates(cons, logs).map((u) => [u.itemIndex, u.remaining])).toEqual([[0, 6], [1, 0]]);
    const logs2: EquipmentLog[] = [{ id: "L1", items: [{ name: "Nhớt", qty: 10, remainingQty: 6 }, { name: "Bao", qty: 4 }] }];
    expect(remainingUpdates(cons, logs2).map((u) => u.itemIndex)).toEqual([1]);
  });
  it("hàng báo cáo", () => {
    const items: Consumable[] = [{ id: "1", name: "B", unit: "cái", issuedQty: 5, dailyLog: { "2026-12-02": 1, "2026-12-01": 2, "2026-12-03": 0 } }, { id: "2", name: "A", dailyLog: { "2026-12-01": 3 } }];
    expect(consumableDailyRows(items).map((r) => `${r.dKey}|${r.name}|${r.qty}`)).toEqual(["2026-12-01|A|3", "2026-12-01|B|2", "2026-12-02|B|1"]);
    expect(consumableTotalRows(items)).toEqual([{ name: "B", unit: "cái", issued: 5, total: 3, remaining: 2 }, { name: "A", unit: "", issued: null, total: 3, remaining: null }]);
  });
});

describe("chia trang", () => {
  const mk = (n: number): FlowEntry<number>[] => [{ t: "head", table: "t", u: 2 }, ...Array.from({ length: n }, (_, i) => ({ t: "row" as const, table: "t", row: i, u: 1 }))];
  const cap = { first: 10, rest: 20, tail: 6 };
  it("một trang khi vừa", () => {
    const p = paginateFlow(mk(2), cap);
    expect(p).toHaveLength(1);
    expect(p[0].tail).toBe(true);
  });
  it("ngắt trang lặp lại tiêu đề, mọi dòng đều xuất hiện đúng một lần", () => {
    const p = paginateFlow(mk(40), cap);
    expect(p.length).toBeGreaterThan(2);
    expect(p[1].entries[0].t).toBe("head");
    const rows = p.flatMap((x) => x.entries).filter((e) => e.t === "row").map((e) => (e as { row: number }).row);
    expect(rows).toEqual(Array.from({ length: 40 }, (_, i) => i));
    p.forEach((pg, i) => expect(pg.tail).toBe(i === p.length - 1));
  });
  it("thêm trang cho khối cuối khi hết chỗ", () => {
    const p = paginateFlow(mk(8), cap); // 2+8 = 10 = đầy trang 1
    expect(p).toHaveLength(2);
    expect(p[1].entries).toHaveLength(0);
  });
  it("tiêu đề mục không mồ côi cuối trang", () => {
    const e: FlowEntry<number>[] = [{ t: "row", table: "x", row: 9, u: 1 }, { t: "title", key: "a", u: 1 }, { t: "head", table: "t", u: 2 }, { t: "row", table: "t", row: 0, u: 1 }];
    const p = paginateFlow(e, { first: 4, rest: 20, tail: 1 });
    expect(p[0].entries).toHaveLength(1);
    expect(p[1].entries[0].t).toBe("title");
  });
});


describe("filterMaterialsForPicker: tìm không dấu, nhiều từ", () => {
  const list = [{ id: "1", name: "Ống chống PVC", spec: "Ø90" }, { id: "2", name: "Mũi khoan", spec: "HQ3" }] as never[];
  it("gõ không dấu vẫn ra", async () => {
    const { filterMaterialsForPicker } = await import("./logic");
    expect(filterMaterialsForPicker(list, "", "ong chong").map((m: { id: string }) => m.id)).toEqual(["1"]);
    expect(filterMaterialsForPicker(list, "", "hq3 mui").map((m: { id: string }) => m.id)).toEqual(["2"]);
    expect(filterMaterialsForPicker(list, "", "")).toHaveLength(2);
  });
});
