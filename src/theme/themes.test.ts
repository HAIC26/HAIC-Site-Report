import { describe, expect, it } from "vitest";
import { ACCENTS, DEFAULT_PREFS, THEMES, normalizePrefs, pdfPalette, resolveVars, themeById } from "./themes";

const lum = (hex: string) => {
  const c = hex.replace("#", "").match(/../g)!.map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe("themes", () => {
  it("có đúng 8 theme: 4 tối + 4 sáng, mỗi theme có cặp đối ứng ngược chế độ", () => {
    expect(THEMES).toHaveLength(8);
    expect(THEMES.filter((t) => t.mode === "dark")).toHaveLength(4);
    for (const t of THEMES) expect(themeById(t.pair)!.mode).not.toBe(t.mode);
  });
  it("mọi theme định nghĩa cùng một bộ CSS variables", () => {
    const keys = Object.keys(THEMES[0].vars).sort();
    for (const t of THEMES) expect(Object.keys(t.vars).sort()).toEqual(keys);
  });
  it("chữ trên nền chính và chữ trên nút nhấn đủ tương phản (≥ 4.5)", () => {
    for (const t of THEMES) {
      const src = t.vars;
      expect(contrast(src["--c-text"], src["--c-card"]), t.id + " text/card").toBeGreaterThanOrEqual(4.5);
      expect(contrast(src["--c-on-accent"], src["--c-accent"]), t.id + " on-accent").toBeGreaterThanOrEqual(4.5);
      expect(contrast(src["--c-accent"], src["--c-card"]), t.id + " accent/card").toBeGreaterThanOrEqual(3.2);
    }
  });
  it("PDF: chữ tiêu đề đọc được trên nền tiêu đề (≥ 4.5), nền giấy luôn trắng", () => {
    for (const t of THEMES) {
      expect(contrast(t.pdf.secText, t.pdf.sec), t.id + " sec").toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.pdf.thText, t.pdf.th), t.id + " th").toBeGreaterThanOrEqual(4.5);
    }
  });
  it("pdfPalette: follow theo theme ứng dụng, mặc định = Professional Blue", () => {
    expect(pdfPalette("follow", "default").sec).toBe("#17365d");
    expect(pdfPalette("follow", "matrix-green")).toBe(themeById("matrix-green")!.pdf);
    expect(pdfPalette("clean-white", "matrix-green")).toBe(themeById("clean-white")!.pdf);
  });
  it("normalizePrefs: dữ liệu rác -> mặc định; chế độ theo theme", () => {
    expect(normalizePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(normalizePrefs({ themeId: "hack", accentColor: "x", neonGlow: "yes" })).toEqual(DEFAULT_PREFS);
    expect(normalizePrefs({ themeId: "neon-cyberpunk", mode: "light" }).mode).toBe("dark");
    expect(normalizePrefs({ themeId: "clean-white", mode: "dark" }).mode).toBe("light");
  });
  it("màu nhấn ghi đè accent nhưng không đổi nền", () => {
    const base = resolveVars(normalizePrefs({ themeId: "midnight-blue" }));
    const v = resolveVars(normalizePrefs({ themeId: "midnight-blue", accentColor: "pink" }));
    expect(v["--c-accent"]).toBe(ACCENTS.find((a) => a.id === "pink")!.dark);
    expect(v["--c-bg"]).toBe(base["--c-bg"]);
  });
});
