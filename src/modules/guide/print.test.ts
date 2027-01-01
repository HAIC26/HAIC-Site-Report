import { describe, expect, it } from "vitest";
import { cssString, pdfFileName } from "./GuidePrint";

describe("in / PDF", () => {
  it("tên tệp PDF bỏ ký tự không an toàn, giữ chữ có dấu", () => {
    expect(pdfFileName("Sân bay: Techo/Demo?", "Hướng dẫn", "1.0")).toBe("Sân bay TechoDemo - Hướng dẫn - v1.0");
    expect(pdfFileName("A", "B", "2.1", "3 Lõi đá").endsWith("v2.1 - 3 Lõi đá")).toBe(true);
    expect(pdfFileName("x".repeat(300), "B", "1").length).toBeLessThanOrEqual(120);
  });
  it("cssString thoát dấu nháy, gạch chéo, xuống dòng và thẻ", () => {
    expect(cssString('a"b\\c\nd</style>')).toBe('a\\"b\\\\c d\\3C /style>');
  });
});
