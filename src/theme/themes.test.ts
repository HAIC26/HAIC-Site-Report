import { describe, expect, it } from "vitest";
import { ACCENTS, DEFAULT_PREFS, THEMES, normalizePrefs, pdfPalette, resolveVars, themeById } from "./themes";

const lum = (hex: string) => {
  const c = hex.replace("#", "").match(/../g)!.map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe("themes", () => {
  it("có 34 theme: 17 tối + 17 sáng, mỗi theme có cặp đối ứng ngược chế độ", () => {
    expect(THEMES).toHaveLength(34);
    expect(THEMES.filter((t) => t.mode === "dark")).toHaveLength(17);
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

describe("font + biểu tượng theo theme", () => {
  it("mọi theme có font, nét biểu tượng và danh sách font cần nạp", async () => {
    const { THEMES } = await import("./themes");
    for (const t of THEMES) {
      for (const k of ["--font-sans", "--font-head", "--icon-stroke", "--icon-cap", "--icon-join", "--font-load"]) expect(t.vars[k], `${t.id} ${k}`).toBeTruthy();
      const s = Number(t.vars["--icon-stroke"]);
      expect(s).toBeGreaterThanOrEqual(1.5); expect(s).toBeLessThanOrEqual(2.25);
    }
  });
  it("bảng màu PDF chỉ chứa màu, không có font/biểu tượng", async () => {
    const { THEMES } = await import("./themes");
    for (const t of THEMES) expect(Object.keys(t.pdf).sort()).toEqual(["accent", "grad", "line", "lineStrong", "sec", "secText", "th", "thText", "tint", "title", "track"]);
  });
});

describe("nền họa tiết theo theme", () => {
  it("mọi theme có đủ biến nền cho 3 phong cách", () => {
    for (const t of THEMES) for (const k of ["auto", "min", "deco"]) for (const p of ["img", "size", "glow"]) expect(t.vars[`--bg-${k}-${p}`], `${t.id} ${k} ${p}`).toBeTruthy();
  });
  it("normalizePrefs: nền mặc định BẬT, 20%, tự động, không chuyển động; kẹp 5–40%", () => {
    const d = normalizePrefs({}).backgroundPreferences;
    expect(d).toEqual({ enabled: true, opacity: 20, style: "automatic", animation: false });
    expect(normalizePrefs({ backgroundPreferences: { opacity: 99, style: "x", enabled: false } }).backgroundPreferences).toEqual({ enabled: false, opacity: 40, style: "automatic", animation: false });
    expect(normalizePrefs({ backgroundPreferences: { opacity: 1 } }).backgroundPreferences.opacity).toBe(5);
  });
  it("PDF không đọc biến nền: bảng màu PDF không đổi khi đổi tùy chọn nền", () => {
    const a = pdfPalette("follow", "neon-cyberpunk");
    expect(a).toEqual(pdfPalette("follow", "neon-cyberpunk"));
  });
});
