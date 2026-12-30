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
    expect(m.headUnits("bh")).toBeGreaterThan(m.headUnits("topo"));
    expect(m.contUnits("geo")).toBeGreaterThan(m.contUnits("bh"));
  });
  it("bảng bh được chia trang như bảng khác", () => {
    const pages = paginate([{ t: "head", table: "bh" }, ...Array.from({ length: 80 }, (_, index) => ({ t: "row", table: "bh", index }) as FlowItem)]);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[1][0]).toMatchObject({ item: { t: "head", table: "bh" }, continued: true });
  });
});

describe("mỗi bảng nằm trọn một trang + tự lấp chỗ trống", () => {
  const tbl = (table: "geo" | "work" | "next", n: number): FlowItem[] => [{ t: "head", table }, ...Array.from({ length: n }, (_, index) => ({ t: "row", table, index }) as FlowItem)];
  const tables = (pg: ReturnType<typeof paginate>) => pg.map((p) => p.filter((x) => x.item.t === "head" && !x.continued).map((x) => (x.item as { table: string }).table));
  it("bảng vừa một trang không bị cắt: không đủ chỗ thì chuyển nguyên sang trang sau", () => {
    const pg = paginate([...tbl("geo", 20), ...tbl("work", 20)]);
    expect(pg).toHaveLength(2);
    expect(tables(pg)).toEqual([["geo"], ["work"]]);
    expect(pg[1].some((x) => x.continued)).toBe(false);
  });
  it("autoFill kéo bảng nhỏ phía sau lên lấp chỗ trống", () => {
    const flow = [...tbl("geo", 20), ...tbl("work", 20), ...tbl("next", 3)];
    expect(tables(paginate(flow))).toEqual([["geo"], ["work", "next"]]);
    expect(tables(paginate(flow, 11, true))).toEqual([["geo", "next"], ["work"]]);
  });
  it("khối chữ ký luôn ở cuối, không bị kéo lên", () => {
    const pg = paginate([...tbl("geo", 20), ...tbl("work", 20), { t: "block", name: "signature", units: 5 }], 11, true);
    const last = pg[pg.length - 1];
    expect(last[last.length - 1].item).toMatchObject({ t: "block", name: "signature" });
  });
});

describe("hiệu chỉnh sức chứa + ảnh hoạt động có trang riêng", () => {
  const geo29: FlowItem[] = [{ t: "head", table: "geo" }, ...Array.from({ length: 29 }, (_, index) => ({ t: "row", table: "geo", index }) as FlowItem), { t: "groupAvg", table: "geo" }];
  const head: FlowItem[] = [{ t: "block", name: "overall", units: 2.6 }];
  const work: FlowItem[] = [{ t: "head", table: "work" }, ...Array.from({ length: 6 }, (_, index) => ({ t: "row", table: "work", index }) as FlowItem), { t: "groupAvg", table: "work" }];
  const photos = (n: number): FlowItem[] => [{ t: "head", table: "photo" }, ...Array.from({ length: Math.ceil(n / 2) }, (_, index) => ({ t: "row", table: "photo", index, units: 11.2 }) as FlowItem)];
  const sign: FlowItem = { t: "block", name: "signature", units: 9.5 };
  const kinds = (pg: ReturnType<typeof paginate>) => pg.map((p) => p.map((x) => (x.item.t === "block" ? x.item.name : x.item.t === "head" ? x.item.table : null)).filter(Boolean));

  it("bảng 29 hố khoan + kế hoạch nằm trọn trang 1 (không đẩy sang trang 2)", () => {
    const pg = paginate([...head, ...geo29, { t: "block", name: "plan", units: 3.2 }, ...work, ...photos(6), sign]);
    expect(kinds(pg)[0]).toEqual(["overall", "geo", "plan"]);
  });
  it("6 ảnh luôn ở trang riêng cuối cùng cùng chữ ký, kể cả khi trang trước còn trống", () => {
    const pg = paginate([...head, ...geo29, { t: "block", name: "plan", units: 3.2 }, ...work, ...photos(6), sign]);
    expect(pg).toHaveLength(3);
    expect(kinds(pg)[1]).toEqual(["work"]);
    expect(kinds(pg)[2]).toEqual(["photo", "signature"]);
  });
  it("ít ảnh vẫn có trang riêng; autoFill không kéo phần ảnh lên lấp chỗ trống", () => {
    const flow = [...head, ...geo29, ...work, ...photos(2), sign];
    expect(kinds(paginate(flow)).slice(-1)[0]).toEqual(["photo", "signature"]);
    expect(kinds(paginate(flow, 9.3, true)).slice(-1)[0]).toEqual(["photo", "signature"]);
  });
  it("báo cáo không có ảnh thì chữ ký ở lại trang cuối như cũ", () => {
    expect(paginate([...head, ...geo29.slice(0, 10), { t: "groupAvg", table: "geo" }, sign])).toHaveLength(1);
  });
});
