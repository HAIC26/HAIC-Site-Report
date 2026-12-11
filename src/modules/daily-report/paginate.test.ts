import { describe, expect, it } from "vitest";
import { PAGE_CAPACITY, paginate, type FlowItem } from "./paginate";

const rows = (n: number, table: "geo" | "topo" = "geo"): FlowItem[] => Array.from({ length: n }, (_, index) => ({ t: "row", table, index }));

describe("paginate", () => {
  it("báo cáo ngắn nằm gọn trang 1", () => {
    const pages = paginate([{ t: "head", table: "geo" }, ...rows(5), { t: "block", name: "plan", units: 9 }]);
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
    const pages = paginate([{ t: "head", table: "geo" }, ...rows(PAGE_CAPACITY - 19), { t: "block", name: "plan", units: 12 }]);
    expect(pages).toHaveLength(2);
    expect(pages[1][0].item).toMatchObject({ t: "block", name: "plan" });
  });
  it("tiêu đề mục không bị bỏ lẻ cuối trang", () => {
    const pages = paginate([{ t: "head", table: "geo" }, ...rows(PAGE_CAPACITY - 11 - 7), { t: "head", table: "topo" }, ...rows(3, "topo")]);
    const last = pages[pages.length - 1];
    expect(last[0].item).toMatchObject({ t: "head", table: "topo" });
  });
});

describe("paginate – khối layout", () => {
  const base: FlowItem[] = [{ t: "head", table: "geo" }, { t: "row", table: "geo", index: 0 }, { t: "groupAvg", table: "geo" }];
  it("vừa trang hiện tại thì không sang trang mới", () => {
    const p = paginate([...base, { t: "block", name: "layout", units: 15, minUnits: 10 }]);
    expect(p).toHaveLength(1);
    expect(p[0][p[0].length - 1].fitUnits).toBeUndefined();
  });
  it("thiếu chỗ nhưng thu nhỏ được thì dồn lên trang hiện tại", () => {
    const p = paginate([...base, { t: "block", name: "layout", units: 60, minUnits: 20 }]);
    expect(p).toHaveLength(1);
    expect(p[0][p[0].length - 1].fitUnits).toBeGreaterThanOrEqual(20);
  });
  it("không thu nhỏ đủ thì sang trang mới, giữ cỡ đầy đủ", () => {
    const rows: FlowItem[] = Array.from({ length: 25 }, (_, index) => ({ t: "row", table: "geo", index }));
    const p = paginate([{ t: "head", table: "geo" }, ...rows, { t: "block", name: "layout", units: 40, minUnits: 30 }]);
    expect(p).toHaveLength(2);
    expect(p[1][0].fitUnits).toBeUndefined();
  });
});

describe("bảng địa chất tiêu đề 3 hàng + bảng 2", () => {
  it("tiêu đề geo cao hơn topo/bh", async () => {
    const m = await import("./paginate");
    expect(m.headUnits("geo")).toBeGreaterThan(m.headUnits("topo"));
    expect(m.headUnits("bh")).toBe(m.headUnits("topo"));
    expect(m.contUnits("geo")).toBeGreaterThan(m.contUnits("bh"));
  });
  it("bảng bh được chia trang như bảng khác", () => {
    const pages = paginate([{ t: "head", table: "bh" }, ...Array.from({ length: 80 }, (_, index) => ({ t: "row", table: "bh", index }) as FlowItem)]);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[1][0]).toMatchObject({ item: { t: "head", table: "bh" }, continued: true });
  });
});
