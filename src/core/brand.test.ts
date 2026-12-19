import { describe, it, expect } from "vitest";
import { footerLabel, mergeCompany, resolveBrand } from "./brand";

describe("tiêu đề PDF theo dự án", () => {
  it("không ghi đè: dùng công ty chung, rồi mặc định app", () => {
    expect(resolveBrand("vi", { nameVi: "Cty A" }, {}, "APP", "TAG")).toEqual({ name: "Cty A", tagline: "TAG", logo: "" });
    expect(resolveBrand("en", undefined, undefined, "APP", "TAG").name).toBe("APP");
  });
  it("ghi đè của dự án thắng, theo ngôn ngữ, thiếu thì lấy ngôn ngữ kia", () => {
    const cfg = { brandNameVi: " Cty B ", brandNameEn: "B Co", brandTagVi: "Khảo sát", brandLogo: "data:x" };
    expect(resolveBrand("vi", { nameVi: "A" }, cfg, "APP", "TAG")).toEqual({ name: "Cty B", tagline: "Khảo sát", logo: "data:x" });
    expect(resolveBrand("en", { nameVi: "A" }, cfg, "APP", "TAG")).toEqual({ name: "B Co", tagline: "Khảo sát", logo: "data:x" });
  });
  it("chuỗi toàn khoảng trắng coi như trống", () => {
    expect(mergeCompany({ nameVi: "A", logo: "L" }, { brandNameVi: "  ", brandLogo: "" })).toEqual({ nameVi: "A", nameEn: undefined, logo: "L" });
  });
});

describe("chân trang PDF", () => {
  it("mặc định / tên công ty / tự nhập, trống thì lùi về mặc định", () => {
    expect(footerLabel({}, "Cty A", "APP")).toBe("APP");
    expect(footerLabel({ footerMode: "company" }, " Cty A ", "APP")).toBe("Cty A");
    expect(footerLabel({ footerMode: "company" }, "", "APP")).toBe("APP");
    expect(footerLabel({ footerMode: "custom", footerText: " Dự án X " }, "Cty A", "APP")).toBe("Dự án X");
    expect(footerLabel({ footerMode: "custom", footerText: "  " }, "Cty A", "APP")).toBe("APP");
  });
});
