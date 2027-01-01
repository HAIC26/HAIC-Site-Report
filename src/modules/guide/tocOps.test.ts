import { describe, expect, it } from "vitest";
import { addItem, childrenOf, moveItem, newSectionId, nextNum, patchItem, removeItem, stepItem } from "./tocOps";
import type { TocItem } from "./types";

const mk = (id: string, kind: TocItem["kind"], num: string, parent?: string): TocItem => ({ id, kind, num, title: { en: id, vi: id }, visible: true, ...(parent ? { parent } : {}) });
const base = [mk("s0", "procedure", "0"), mk("s1", "procedure", "1"), mk("s1a", "procedure", "1.1", "s1"), mk("s2", "procedure", "2"), mk("apA", "appendix", "A"), mk("apB", "appendix", "B")];
const ids = (t: TocItem[]) => t.map((x) => x.id);

describe("tocOps", () => {
  it("số hiệu kế tiếp", () => {
    expect(nextNum(base, "procedure")).toBe("3"); expect(nextNum(base, "appendix")).toBe("C");
    expect(nextNum(base, "procedure", "s1")).toBe("1.2"); expect(nextNum(base, "procedure", "s2")).toBe("2.1"); expect(nextNum([], "procedure")).toBe("0");
  });
  it("mã mục mới không trùng", () => { expect(newSectionId(base, "procedure")).toBe("s3"); expect(newSectionId([mk("s1", "procedure", "1")], "procedure")).toBe("s2"); expect(newSectionId(base, "appendix")).toBe("ap1"); });
  it("thêm mục đúng nhóm", () => {
    expect(ids(addItem(base, mk("s3", "procedure", "3")))).toEqual(["s0", "s1", "s1a", "s2", "s3", "apA", "apB"]);
    expect(ids(addItem(base, mk("apC", "appendix", "C")))).toEqual(["s0", "s1", "s1a", "s2", "apA", "apB", "apC"]);
    expect(ids(addItem(base, mk("s1b", "procedure", "1.2", "s1")))).toEqual(["s0", "s1", "s1a", "s1b", "s2", "apA", "apB"]);
  });
  it("xóa mục cha xóa luôn mục con", () => {
    const r = removeItem(base, "s1"); expect(r.removed).toEqual(["s1", "s1a"]); expect(ids(r.toc)).toEqual(["s0", "s2", "apA", "apB"]);
  });
  it("kéo thả: mục cha mang theo con", () => {
    expect(ids(moveItem(base, "s1", "s0", "before"))).toEqual(["s1", "s1a", "s0", "s2", "apA", "apB"]);
    expect(ids(moveItem(base, "s0", "s1", "after"))).toEqual(["s1", "s1a", "s0", "s2", "apA", "apB"]);
    expect(ids(moveItem(base, "s1", "s1a", "after"))).toEqual(ids(base)); // không thả vào chính nhóm của nó
  });
  it("mục con chỉ đổi chỗ trong nhóm của cha", () => {
    const t = addItem(base, mk("s1b", "procedure", "1.2", "s1"));
    expect(ids(moveItem(t, "s1b", "s1a", "before"))).toEqual(["s0", "s1", "s1b", "s1a", "s2", "apA", "apB"]);
    expect(ids(moveItem(t, "s1b", "s2", "before"))).toEqual(ids(t));
    expect(childrenOf(t, "s1").map((c) => c.id)).toEqual(["s1a", "s1b"]);
  });
  it("nút lên/xuống", () => {
    expect(ids(stepItem(base, "s2", -1))).toEqual(["s0", "s2", "s1", "s1a", "apA", "apB"]);
    expect(ids(stepItem(base, "apA", 1))).toEqual(["s0", "s1", "s1a", "s2", "apB", "apA"]);
    expect(ids(stepItem(base, "s0", -1))).toEqual(ids(base));
  });
  it("đổi thuộc tính", () => { expect(patchItem(base, "s0", { visible: false })[0].visible).toBe(false); });
});
