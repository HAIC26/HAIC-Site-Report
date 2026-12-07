import { describe, expect, it } from "vitest";
import { companyDisplayName, makeReportT, resolveReportLang } from "./reportLang";

describe("reportLang", () => {
  it("auto theo giao diện, còn lại cố định", () => {
    expect(resolveReportLang(undefined, "en")).toBe("en");
    expect(resolveReportLang("auto", "vi")).toBe("vi");
    expect(resolveReportLang("vi", "en")).toBe("vi");
    expect(resolveReportLang("both", "en")).toBe("both");
  });
  it("một ngôn ngữ", () => {
    expect(makeReportT("en")("rp.col.today")).toBe("Today");
    expect(makeReportT("vi")("rp.col.today")).toBe("Hôm nay");
  });
  it("song ngữ: nhãn cột xuống dòng, nhãn thường dùng ' / '", () => {
    const t = makeReportT("both");
    expect(t("rp.col.today")).toBe("Hôm nay\nToday");
    expect(t("rp.projectLabel")).toBe("DỰ ÁN / PROJECT");
    expect(t("rp.completedOf", { done: 2, total: 4, pct: "50.0" })).toBe("2/4 · 50.0%");
  });
  it("tên công ty", () => {
    expect(companyDisplayName("both", "A", "B")).toBe("A / B");
    expect(companyDisplayName("en", "A", "")).toBe("A");
    expect(companyDisplayName("vi", "", "B")).toBe("B");
  });
});
