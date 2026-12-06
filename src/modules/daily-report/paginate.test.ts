import { describe, expect, it } from "vitest";
import { PAGE_CAPACITY, paginate, type FlowItem } from "./paginate";

const rows = (n: number, table: "geo" | "topo" = "geo"): FlowItem[] => Array.from({ length: n }, (_, index) => ({ t: "row", table, index }));

describe("paginate", () => {
  it("báo cáo ngắn nằm gọn trang 1", () => {
    const pages = paginate([{ t: "head", table: "geo" }, ...rows(5), { t: "block", name: "summary", units: 9 }]);
    expect(pages).toHaveLength(1);
  });
  it("bảng dài sang trang mới, lặp lại tiêu đề cột và không mất dòng nào", () => {
    const pages = paginate([{ t: "head", table: "geo" }, ...rows(120)]);
    expect(pages.length).toBeGreaterThan(2);
    const all = pages.flat().filter((p) => p.item.t === "row");
    expect(all).toHaveLength(120);
    for (const p of pages.slice(1)) {
      expect(p[0].item).toMatchObject({ t: "head", table: "geo" });
      expect(p[0].continued).toBe(true);
    }
  });
  it("khối (block) không bị cắt đôi: nếu không đủ chỗ thì chuyển sang trang sau", () => {
    const pages = paginate([{ t: "head", table: "geo" }, ...rows(PAGE_CAPACITY - 16), { t: "block", name: "summary", units: 12 }]);
    expect(pages).toHaveLength(2);
    expect(pages[1][0].item).toMatchObject({ t: "block", name: "summary" });
  });
  it("tiêu đề mục không bị bỏ lẻ cuối trang", () => {
    const pages = paginate([{ t: "head", table: "geo" }, ...rows(PAGE_CAPACITY - 11 - 4), { t: "head", table: "topo" }, ...rows(3, "topo")]);
    const last = pages[pages.length - 1];
    expect(last[0].item).toMatchObject({ t: "head", table: "topo" });
  });
});
