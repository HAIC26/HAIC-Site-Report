import { describe, it, expect } from "vitest";
import { mergeCompany, resolveBrand } from "./brand";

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
