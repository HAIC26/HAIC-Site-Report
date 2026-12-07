import { describe, expect, it } from "vitest";
import {
  buyLocationDisplay, buyLocationPrefill, categoryText, customCategories, excelRows, filterMaterials, formatMaterialPrice, formatMaterialTime,
  isUrlLike, pageSlice, paginateRows, safeHref, splitLegacyBuyLocation, tsToDate, validateMaterial,
} from "./logic";
import type { Material } from "./types";

const t = (k: string) => k;
const m = (o: Partial<Material>): Material => ({ id: "x", ...o });

describe("nơi mua", () => {
  it("tách dữ liệu cũ 'Tên - link'", () => {
    expect(splitLegacyBuyLocation("Cửa hàng ABC - https://maps.app.goo.gl/xyz")).toEqual({ name: "Cửa hàng ABC", url: "https://maps.app.goo.gl/xyz" });
    expect(splitLegacyBuyLocation("https://a.com")).toEqual({ name: "", url: "https://a.com" });
    expect(splitLegacyBuyLocation("Chỉ tên")).toEqual({ name: "Chỉ tên", url: "" });
    expect(splitLegacyBuyLocation(undefined)).toEqual({ name: "", url: "" });
  });
  it("hiển thị ưu tiên trường mới, rơi về trường cũ", () => {
    expect(buyLocationDisplay(m({ buyLocationName: "A", buyLocationUrl: "https://a" }))).toEqual({ text: "A", url: "https://a" });
    expect(buyLocationDisplay(m({ buyLocationUrl: "https://a" }))).toEqual({ text: "https://a", url: "https://a" });
    expect(buyLocationDisplay(m({ buyLocation: "Shop - https://s.vn" }))).toEqual({ text: "Shop", url: "https://s.vn" });
    expect(buyLocationDisplay(m({}))).toBeNull();
  });
  it("điền sẵn form cho vật tư cũ", () => {
    expect(buyLocationPrefill(m({ buyLocation: "Shop - https://s.vn" }))).toEqual({ name: "Shop", url: "https://s.vn" });
    expect(buyLocationPrefill(null)).toEqual({ name: "", url: "" });
  });
  it("isUrlLike / safeHref chặn javascript:", () => {
    expect(isUrlLike(" HTTPS://x.y")).toBe(true);
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("maps.google.com/x")).toBe("https://maps.google.com/x");
    expect(safeHref("https://a.b")).toBe("https://a.b");
  });
});

describe("giá & thời gian", () => {
  it("định dạng VND/USD", () => {
    expect(formatMaterialPrice({ price: 1234000, currency: "VND" })).toBe("1.234.000 ₫");
    expect(formatMaterialPrice({ price: 1234.567, currency: "USD" })).toBe("$1,234.57");
    expect(formatMaterialPrice({ price: undefined })).toBe("0 ₫");
  });
  it("thời gian", () => {
    expect(formatMaterialTime(null, "vi")).toBe("—");
    expect(tsToDate({ seconds: 1700000000 })?.getTime()).toBe(1700000000000);
    expect(formatMaterialTime({ toDate: () => new Date(2024, 0, 5, 9, 30) }, "en")).toContain("1/5/2024");
  });
});

describe("lọc, sắp xếp, phân trang", () => {
  const list = [m({ id: "1", name: "Cần khoan 10", category: "main" }), m({ id: "2", name: "Cần khoan 2", category: "main", spec: "Ø91" }), m({ id: "3", name: "Găng tay", category: "ppe", buyLocation: "Shop ABC" }), m({ id: "4", name: "Xô", category: "Nhóm riêng" })];
  it("sắp xếp tự nhiên theo tên", () => {
    expect(filterMaterials(list, "", "").map((x) => x.id)).toEqual(["2", "1", "3", "4"]);
  });
  it("lọc theo nhóm và tìm trong tên/quy cách/nơi mua cũ", () => {
    expect(filterMaterials(list, "", "ppe").map((x) => x.id)).toEqual(["3"]);
    expect(filterMaterials(list, "ø91", "").map((x) => x.id)).toEqual(["2"]);
    expect(filterMaterials(list, "abc", "").map((x) => x.id)).toEqual(["3"]);
    expect(filterMaterials(list, "khoan", "ppe")).toEqual([]);
  });
  it("nhóm tự nhập", () => { expect(customCategories(list)).toEqual(["Nhóm riêng"]); expect(categoryText("main", t)).toBe("materials.cat.main"); expect(categoryText("Nhóm riêng", t)).toBe("Nhóm riêng"); });
  it("phân trang", () => {
    const a = Array.from({ length: 60 }, (_, i) => i);
    expect(pageSlice(a, 1)).toMatchObject({ pages: 3, from: 1, to: 25 });
    expect(pageSlice(a, 9)).toMatchObject({ page: 3, from: 51, to: 60 });
    expect(pageSlice([], 1)).toMatchObject({ pages: 1, from: 0, to: 0 });
  });
  it("chia trang PDF chừa chỗ chữ ký", () => {
    expect(paginateRows(5, 29, 35, 7)).toEqual([5]);
    expect(paginateRows(25, 29, 35, 7)).toEqual([22, 3]);
    expect(paginateRows(0, 29, 35, 7)).toEqual([0]);
    expect(paginateRows(70, 29, 35, 7).reduce((a, b) => a + b, 0)).toBe(70);
  });
});

describe("kiểm tra form & Excel", () => {
  it("validate", () => {
    expect(validateMaterial("", "1")).toBe("name");
    expect(validateMaterial("a", "")).toBe("price");
    expect(validateMaterial("a", "-1")).toBe("price");
    expect(validateMaterial("a", "1,5")).toBeNull();
    expect(validateMaterial("a", "0")).toBeNull();
  });
  it("hàng Excel", () => {
    const rows = excelRows([m({ name: "A", price: 10, currency: "USD", buyLocation: "S - https://s.vn", category: "ppe" })], t, "vi");
    expect(rows).toHaveLength(2);
    expect(rows[1].slice(0, 8)).toEqual([1, "A", "materials.cat.ppe", "", 10, "USD", "S", "https://s.vn"]);
  });
});
