import { describe, expect, it } from "vitest";
import { defaultMode, escapeHtml, fillTokens, fold, hasLang, missingLangs, nextVersionNumber, plainText, searchGuide, titleFor, visibleToc } from "./logic";
import type { TocItem } from "./types";
import seed from "./seed/techoSeed.json";

const toc: TocItem[] = [
  { id: "a", kind: "procedure", num: "1", title: { en: "Sampling schedule", vi: "Quy cách lấy mẫu" }, visible: true },
  { id: "b", kind: "appendix", num: "A", title: { en: "Core recovery", vi: "Độ thu hồi lõi" }, visible: false },
];

describe("guide logic", () => {
  it("chế độ mặc định theo ngôn ngữ giao diện", () => { expect(defaultMode("en")).toBe("en"); expect(defaultMode("vi")).toBe("vi"); });
  it("tiêu đề theo chế độ, thiếu thì không dịch bậy", () => {
    const t = { en: "Soil", vi: "Đất" };
    expect(titleFor(t, "en")).toBe("Soil"); expect(titleFor(t, "vi")).toBe("Đất"); expect(titleFor(t, "both")).toBe("Soil / Đất");
    expect(titleFor({ en: "Soil", vi: "" }, "vi")).toBe("");
  });
  it("phát hiện thiếu ngôn ngữ", () => {
    const h = '<p class="en">x</p><p class="vi">y</p>';
    expect(missingLangs(h, "both")).toEqual([]);
    expect(missingLangs('<p class="en">x</p>', "vi")).toEqual(["vi"]);
    expect(hasLang('<span class="inline-vi">a</span>', "vi")).toBe(true);
    expect(hasLang('<p class="envelope">x</p>', "en")).toBe(false);
  });
  it("token {{project}} được thay và escape", () => {
    expect(fillTokens("A {{project}} B {{project}}", { name: '<b>X&Y</b>' })).toBe("A &lt;b&gt;X&amp;Y&lt;/b&gt; B &lt;b&gt;X&amp;Y&lt;/b&gt;");
    expect(escapeHtml(`"'`)).toBe("&quot;&#39;");
  });
  it("plainText bỏ thẻ và SVG", () => { expect(plainText('<p>A &amp; B</p><svg><text>HIDE</text></svg><p>C</p>')).toBe("A & B C"); });
  it("fold bỏ dấu, giữ độ dài", () => { const s = "Quy cách Đất ạ"; expect(fold(s)).toBe("quy cach dat a"); expect(fold(s).length).toBe(s.length); });
  it("tìm kiếm không phân biệt dấu, cả hai ngôn ngữ, bỏ mục ẩn", () => {
    const secs = { a: { id: "a", published: true, html: '<p class="en">Every sample is 0.5 m</p><p class="vi">Mọi mẫu đều dài 0.5 m</p>' }, b: { id: "b", published: true, html: "<p>mau</p>" } };
    const r = searchGuide("mau", toc, secs);
    expect(r.map((h) => h.sectionId)).toEqual(["a"]);
    expect(r[0].count).toBeGreaterThan(0);
    expect(searchGuide("x", toc, secs)).toEqual([]);
  });
  it("số phiên bản kế tiếp", () => { expect(nextVersionNumber([])).toBe("1.0"); expect(nextVersionNumber(["1.0", "2.0"])).toBe("3.0"); });
  it("mục ẩn chỉ Admin thấy", () => { expect(visibleToc(toc, false)).toHaveLength(1); expect(visibleToc(toc, true)).toHaveLength(2); });
});

describe("nội dung mẫu Techo", () => {
  const s = seed as { intro: string; footer: string; sections: { id: string; kind: string; num: string; title: { en: string; vi: string }; html: string }[]; reviewFlags: { sectionId: string }[] };
  it("đủ 10 mục quy trình (0–9) và 6 phụ lục (A–F), có đủ tiêu đề EN + VI", () => {
    expect(s.sections.filter((x) => x.kind === "procedure").map((x) => x.num)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(s.sections.filter((x) => x.kind === "appendix").map((x) => x.num)).toEqual(["A", "B", "C", "D", "E", "F"]);
    for (const x of s.sections) { expect(x.title.en).toBeTruthy(); expect(x.title.vi).toBeTruthy(); expect(x.title.en).not.toMatch(/&amp;/); }
  });
  it("không còn tên dự án cứng, dùng token; không có script/sự kiện", () => {
    const all = JSON.stringify(s);
    expect(all).not.toMatch(/Techo/); expect(s.intro).toContain("{{project}}");
    expect(all).not.toMatch(/<script|onerror=|onclick=|javascript:/i);
  });
  it("mọi mục đều có cả khối EN và VI; cờ rà soát trỏ đúng mục", () => {
    for (const x of s.sections) { expect(hasLang(x.html, "en")).toBe(true); expect(hasLang(x.html, "vi")).toBe(true); }
    for (const f of s.reviewFlags) expect(s.sections.some((x) => x.id === f.sectionId)).toBe(true);
  });
});
