import { describe, expect, it } from "vitest";
import { cleanRows, locationSpans, nextDayKey, rowMinutes, toMin, totalMinutes, workRowUnits } from "./activity";
import { PAGE_CAPACITY, paginate, type FlowItem } from "./paginate";
import { PHOTO_ROW_UNITS } from "./activity";

const r = (loc: string, from = "", to = "", content = "", note = "") => ({ id: Math.random().toString(), loc, from, to, content, note });

describe("nhật trình công việc", () => {
  it("tính số phút, kể cả qua nửa đêm và dữ liệu thiếu", () => {
    expect(toMin("08:30")).toBe(510);
    expect(toMin("25:00")).toBeNull();
    expect(rowMinutes(r("A", "08:00", "12:00"))).toBe(240);
    expect(rowMinutes(r("A", "23:00", "01:00"))).toBe(120);
    expect(rowMinutes(r("A", "08:00", ""))).toBe(0);
    expect(totalMinutes([r("A", "08:00", "12:00"), r("A", "12:00", "13:00"), r("A", "13:00", "17:00")])).toBe(540);
  });
  it("gộp ô hố khoan cho các dòng liên tiếp cùng hố", () => {
    expect(locationSpans([r("HK1"), r("HK1"), r("HK2"), r(""), r("")])).toEqual([2, 0, 1, 1, 1]);
  });
  it("bỏ dòng trống, ước lượng chiều cao dòng", () => {
    expect(cleanRows([r(""), r("HK1")])).toHaveLength(1);
    expect(workRowUnits(r("A", "", "", "x", "a\nb\nc"))).toBe(3);
    expect(workRowUnits(r("A", "", "", "x".repeat(100)))).toBe(3);
  });
  it("ngày kế tiếp qua tháng/năm", () => {
    expect(nextDayKey("2026-12-31")).toBe("2027-01-01");
    expect(nextDayKey("2026-02-28")).toBe("2026-03-01");
  });
  it("bảng ảnh: không để tiêu đề mồ côi, hàng ảnh không bị cắt", () => {
    const flow: FlowItem[] = [{ t: "block", name: "plan", units: PAGE_CAPACITY - 12 - 4 }, { t: "head", table: "photo" }, ...[0, 1, 2, 3].map((index) => ({ t: "row", table: "photo", index, units: PHOTO_ROW_UNITS }) as FlowItem)];
    const pages = paginate(flow, 12);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0].some((p) => p.item.t === "head" && p.item.table === "photo")).toBe(false); // tiêu đề chuyển sang trang sau cùng hàng ảnh đầu
    for (const pg of pages) expect(pg.filter((p) => p.item.t === "row").length * PHOTO_ROW_UNITS).toBeLessThanOrEqual(PAGE_CAPACITY);
  });
});
