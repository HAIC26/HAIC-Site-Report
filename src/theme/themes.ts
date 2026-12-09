/**
 * HAIC SITE REPORT — Định nghĩa 8 theme cá nhân hóa (NGUỒN DUY NHẤT của bảng màu).
 * - Giao diện web: buildVars() sinh CSS variables, áp lên <html> (đổi theme tức thì, không render lại React).
 * - PDF: mỗi theme có palette riêng (pdf) — nền giấy luôn trắng, chỉ tiêu đề/bảng/viền/nhấn đổi màu.
 */
export type Mode = "light" | "dark";
export type ThemeId =
  | "neon-cyberpunk" | "midnight-blue" | "matrix-green" | "royal-purple"
  | "clean-white" | "neon-cyber-light" | "emerald-light" | "lavender-light";
/** "default" = giao diện gốc của app (themes.css), chỉ đổi sáng/tối. */
export type SkinId = ThemeId | "default";
export type AccentId = "theme" | "blue" | "cyan" | "emerald" | "violet" | "pink" | "amber";
export type PdfThemeId = "follow" | "professional-blue" | ThemeId;

export interface ThemePrefs {
  themeId: SkinId;
  mode: Mode;
  accentColor: AccentId;
  neonGlow: boolean;
  animations: boolean;
  gradients: boolean;
}

export interface PdfPalette {
  sec: string; secText: string;     // thanh tiêu đề mục
  th: string; thText: string;       // tiêu đề cột bảng
  line: string; lineStrong: string; // viền ô / viền ngoài đậm
  tint: string;                     // hàng tổng / nền nhấn nhẹ
  title: string;                    // chữ tiêu đề báo cáo
  accent: string;                   // nhấn (đường kẻ, link)
  grad: string[];                   // thanh tiến độ
  track: string;                    // nền thanh tiến độ
}

interface Swatch { primary: string; secondary: string; accent: string; bg: string }
export interface ThemeDef {
  id: ThemeId; mode: Mode; name: { vi: string; en: string }; neon: boolean; pair: ThemeId;
  swatch: Swatch; grad: string[]; vars: Record<string, string>; pdf: PdfPalette;
}

interface Src {
  bg: string; bg2: string; card: string; modal: string; text: string; text2: string; border: string;
  accent: string; secondary: string; accent2: string; header: string; sidebar: string; input: string;
  hover: string; onAccent: string; success: string; warning: string; danger: string; glow: string;
}

function buildVarsFrom(s: Src, mode: Mode, grad: string[]): Record<string, string> {
  const dark = mode === "dark";
  return {
    "--c-primary": s.header, "--c-accent": s.accent, "--c-accent-soft": `color-mix(in srgb, ${s.accent} ${dark ? 22 : 13}%, ${s.card})`,
    "--c-teal": s.secondary, "--c-bg": s.bg, "--c-bg-2": s.bg2, "--c-card": s.card, "--c-modal": s.modal,
    "--c-text": s.text, "--c-text-2": s.text2, "--c-success": s.success, "--c-warning": s.warning, "--c-danger": s.danger,
    "--c-border": s.border, "--c-input": s.input, "--c-input-border": `color-mix(in srgb, ${s.border} 70%, ${s.text2})`,
    "--c-hover": s.hover, "--c-header-bg": s.header, "--c-header-text": "#f1f5f9", "--c-sidebar-bg": s.sidebar,
    "--c-on-accent": s.onAccent, "--c-focus": `color-mix(in srgb, ${s.accent} 45%, transparent)`,
    "--c-secondary": s.secondary, "--c-accent-2": s.accent2,
    "--c-table-head": s.bg2, "--c-table-head-text": s.text2, "--c-row": "transparent", "--c-row-hover": s.hover,
    "--c-menu-active": `color-mix(in srgb, ${s.accent} ${dark ? 22 : 13}%, ${s.card})`,
    "--c-glow": s.glow, "--c-track": dark ? "rgba(255,255,255,0.09)" : "rgba(15,27,51,0.09)",
    "--shadow-card": dark ? "0 1px 2px rgba(0,0,0,0.5)" : "0 1px 2px rgba(15,27,51,0.06), 0 1px 3px rgba(15,27,51,0.05)",
    "--shadow-pop": dark ? "0 10px 28px rgba(0,0,0,0.6)" : "0 8px 24px rgba(15,27,51,0.16)",
    "--grad-progress": `linear-gradient(90deg, ${grad.join(", ")})`,
    "--grad-accent": `linear-gradient(135deg, ${s.accent}, ${s.secondary})`,
  };
}

function def(id: ThemeId, mode: Mode, name: ThemeDef["name"], neon: boolean, pair: ThemeId, s: Src, grad: string[], pdf: PdfPalette): ThemeDef {
  return { id, mode, name, neon, pair, swatch: { primary: s.accent, secondary: s.secondary, accent: s.accent2, bg: s.bg }, grad, vars: buildVarsFrom(s, mode, grad), pdf };
}

const OK = { success: "#34d399", warning: "#fbbf24", danger: "#fb7185" };
const OK_L = { success: "#15803d", warning: "#b45309", danger: "#dc2626" };

export const THEMES: ThemeDef[] = [
  def("neon-cyberpunk", "dark", { vi: "Neon Cyberpunk", en: "Neon Cyberpunk" }, true, "neon-cyber-light",
    { bg: "#0a0a12", bg2: "#12121d", card: "#14141f", modal: "#181826", text: "#e8f6ff", text2: "#9aa8c7", border: "#25253d", accent: "#22d3ee", secondary: "#a855f7", accent2: "#ff2e93", header: "#0d0d1a", sidebar: "#0f0f1a", input: "#0d0d17", hover: "#1c1c2e", onAccent: "#04141a", glow: "rgba(34,211,238,0.45)", ...OK },
    ["#22d3ee", "#3b82f6", "#8b5cf6", "#ff2e93"],
    { sec: "#0f172a", secText: "#e0faff", th: "#1e293b", thText: "#67e8f9", line: "#5fb7c8", lineStrong: "#0e7490", tint: "#e3f8fc", title: "#0e7490", accent: "#06b6d4", grad: ["#22d3ee", "#3b82f6", "#8b5cf6", "#ff2e93"], track: "#e2e8f0" }),
  def("midnight-blue", "dark", { vi: "Midnight Blue", en: "Midnight Blue" }, false, "clean-white",
    { bg: "#0b1730", bg2: "#11213f", card: "#132747", modal: "#17305a", text: "#eaf1ff", text2: "#9fb3d4", border: "#25406b", accent: "#3b82f6", secondary: "#4682b4", accent2: "#67e8f9", header: "#0a1f44", sidebar: "#0e1d3a", input: "#0d1b35", hover: "#1b3560", onAccent: "#04101f", glow: "rgba(59,130,246,0.4)", ...OK },
    ["#1e3a8a", "#3b82f6", "#22d3ee"],
    { sec: "#14305a", secText: "#ffffff", th: "#2563eb", thText: "#ffffff", line: "#4682b4", lineStrong: "#14305a", tint: "#e1ecfb", title: "#1d4ed8", accent: "#3b82f6", grad: ["#1e3a8a", "#3b82f6", "#22d3ee"], track: "#dbe5f3" }),
  def("matrix-green", "dark", { vi: "Matrix Green", en: "Matrix Green" }, true, "emerald-light",
    { bg: "#070b08", bg2: "#0d140f", card: "#0f1a12", modal: "#13211a", text: "#d9ffe6", text2: "#8fb59c", border: "#1b3a26", accent: "#22e56f", secondary: "#10b981", accent2: "#a3e635", header: "#06140b", sidebar: "#09110b", input: "#0a130c", hover: "#14261a", onAccent: "#03140a", glow: "rgba(34,229,111,0.4)", ...OK },
    ["#10b981", "#22e56f", "#a3e635"],
    { sec: "#14532d", secText: "#ffffff", th: "#047857", thText: "#ffffff", line: "#16a34a", lineStrong: "#14532d", tint: "#e4f7e9", title: "#15803d", accent: "#84cc16", grad: ["#10b981", "#22e56f", "#a3e635"], track: "#dcefe2" }),
  def("royal-purple", "dark", { vi: "Royal Purple", en: "Royal Purple" }, false, "lavender-light",
    { bg: "#130a21", bg2: "#1b0f31", card: "#1f1238", modal: "#26164a", text: "#f3ecff", text2: "#b6a5d6", border: "#3a2461", accent: "#a78bfa", secondary: "#a855f7", accent2: "#ff4fa3", header: "#1a0b33", sidebar: "#170d2a", input: "#150b27", hover: "#2a1a4a", onAccent: "#10061f", glow: "rgba(167,139,250,0.4)", ...OK },
    ["#6d28d9", "#8b5cf6", "#d946ef", "#ff4fa3"],
    { sec: "#3b0764", secText: "#ffffff", th: "#7c3aed", thText: "#ffffff", line: "#9333ea", lineStrong: "#3b0764", tint: "#f1e7fb", title: "#6d28d9", accent: "#c026d3", grad: ["#6d28d9", "#8b5cf6", "#d946ef", "#ff4fa3"], track: "#e6dcf3" }),
  def("clean-white", "light", { vi: "Clean White", en: "Clean White" }, false, "midnight-blue",
    { bg: "#f5f7fa", bg2: "#eaeef4", card: "#ffffff", modal: "#ffffff", text: "#1e293b", text2: "#5b6b80", border: "#dbe2ea", accent: "#2563eb", secondary: "#64748b", accent2: "#3b82f6", header: "#1d4ed8", sidebar: "#ffffff", input: "#ffffff", hover: "#eef2f7", onAccent: "#ffffff", glow: "rgba(37,99,235,0.25)", ...OK_L },
    ["#2563eb", "#38bdf8", "#22d3ee"],
    { sec: "#1d4ed8", secText: "#ffffff", th: "#dbeafe", thText: "#1e3a8a", line: "#9ca3af", lineStrong: "#4b5563", tint: "#eff6ff", title: "#1d4ed8", accent: "#2563eb", grad: ["#2563eb", "#38bdf8", "#22d3ee"], track: "#e5e7eb" }),
  def("neon-cyber-light", "light", { vi: "Neon Cyber Light", en: "Neon Cyber Light" }, true, "neon-cyberpunk",
    { bg: "#f4f8fc", bg2: "#e8f0f8", card: "#ffffff", modal: "#ffffff", text: "#0f1b33", text2: "#566a86", border: "#cfe0ef", accent: "#0a7893", secondary: "#8b5cf6", accent2: "#ec4899", header: "#0b1b3a", sidebar: "#ffffff", input: "#ffffff", hover: "#eaf4fb", onAccent: "#ffffff", glow: "rgba(6,182,212,0.35)", ...OK_L },
    ["#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899"],
    { sec: "#06b6d4", secText: "#06202b", th: "#e0f9fd", thText: "#0f1b33", line: "#22b8cf", lineStrong: "#0891b2", tint: "#ecfbfe", title: "#0e7490", accent: "#8b5cf6", grad: ["#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899"], track: "#e3edf5" }),
  def("emerald-light", "light", { vi: "Emerald Light", en: "Emerald Light" }, false, "matrix-green",
    { bg: "#f3f8f5", bg2: "#e6f1ea", card: "#ffffff", modal: "#ffffff", text: "#14291f", text2: "#55705f", border: "#d2e5d9", accent: "#047857", secondary: "#0d9488", accent2: "#22c55e", header: "#065f46", sidebar: "#ffffff", input: "#ffffff", hover: "#eaf4ee", onAccent: "#ffffff", glow: "rgba(4,120,87,0.25)", ...OK_L },
    ["#0d9488", "#10b981", "#4ade80"],
    { sec: "#047857", secText: "#ffffff", th: "#d1fae5", thText: "#064e3b", line: "#5fbf94", lineStrong: "#047857", tint: "#ecfdf5", title: "#047857", accent: "#22c55e", grad: ["#0d9488", "#10b981", "#4ade80"], track: "#e1efe6" }),
  def("lavender-light", "light", { vi: "Lavender Light", en: "Lavender Light" }, false, "royal-purple",
    { bg: "#f7f4fc", bg2: "#ede8f7", card: "#ffffff", modal: "#ffffff", text: "#241a3d", text2: "#6b5f87", border: "#e0d8f0", accent: "#6d28d9", secondary: "#a78bfa", accent2: "#9333ea", header: "#4c1d95", sidebar: "#ffffff", input: "#ffffff", hover: "#f1ecfa", onAccent: "#ffffff", glow: "rgba(109,40,217,0.25)", ...OK_L },
    ["#a78bfa", "#7c3aed", "#9333ea", "#ec4899"],
    { sec: "#7c3aed", secText: "#ffffff", th: "#ede9fe", thText: "#4c1d95", line: "#c4b5fd", lineStrong: "#6d28d9", tint: "#f5f3ff", title: "#6d28d9", accent: "#9333ea", grad: ["#a78bfa", "#7c3aed", "#9333ea", "#ec4899"], track: "#ebe5f5" }),
];

export const themeById = (id: string): ThemeDef | undefined => THEMES.find((t) => t.id === id);

/** Giao diện gốc của app (khớp themes.css) — dùng cho preview, gradient và PDF khi chọn "mặc định". */
export const DEFAULT_GRAD: Record<Mode, string[]> = { light: ["#2563eb", "#38bdf8", "#0f9d9a"], dark: ["#60a5fa", "#38bdf8", "#2dd4bf"] };

export const PROFESSIONAL_BLUE: PdfPalette = {
  sec: "#17365d", secText: "#ffffff", th: "#17365d", thText: "#ffffff", line: "#1f2937", lineStrong: "#111827",
  tint: "#e5edf7", title: "#1d3f8f", accent: "#2563eb", grad: DEFAULT_GRAD.light, track: "#e5e7eb",
};

export function pdfPalette(id: PdfThemeId, appSkin: SkinId): PdfPalette {
  const key = id === "follow" ? appSkin : id;
  if (key === "default" || key === "professional-blue") return PROFESSIONAL_BLUE;
  return themeById(key)?.pdf ?? PROFESSIONAL_BLUE;
}

export const ACCENTS: { id: AccentId; label: { vi: string; en: string }; light: string; dark: string }[] = [
  { id: "theme", label: { vi: "Theo theme", en: "Theme" }, light: "", dark: "" },
  { id: "blue", label: { vi: "Xanh dương", en: "Blue" }, light: "#2563eb", dark: "#60a5fa" },
  { id: "cyan", label: { vi: "Xanh lơ", en: "Cyan" }, light: "#0a7893", dark: "#22d3ee" },
  { id: "emerald", label: { vi: "Xanh lục", en: "Emerald" }, light: "#047857", dark: "#34d399" },
  { id: "violet", label: { vi: "Tím", en: "Violet" }, light: "#6d28d9", dark: "#a78bfa" },
  { id: "pink", label: { vi: "Hồng", en: "Pink" }, light: "#be185d", dark: "#f472b6" },
  { id: "amber", label: { vi: "Cam vàng", en: "Amber" }, light: "#b45309", dark: "#fbbf24" },
];

export const DEFAULT_PREFS: ThemePrefs = { themeId: "default", mode: "light", accentColor: "theme", neonGlow: false, animations: true, gradients: false };

const isBool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
/** Chuẩn hóa dữ liệu bất kỳ (từ cache/Firestore) về ThemePrefs hợp lệ. */
export function normalizePrefs(raw: unknown, fallbackMode: Mode = "light"): ThemePrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const skin: SkinId = r.themeId === "default" || (typeof r.themeId === "string" && themeById(r.themeId)) ? (r.themeId as SkinId) : "default";
  const t = skin === "default" ? undefined : themeById(skin);
  const mode: Mode = t ? t.mode : r.mode === "dark" ? "dark" : r.mode === "light" ? "light" : fallbackMode;
  const accent = ACCENTS.some((a) => a.id === r.accentColor) ? (r.accentColor as AccentId) : "theme";
  return { themeId: skin, mode, accentColor: accent, neonGlow: isBool(r.neonGlow, false), animations: isBool(r.animations, true), gradients: isBool(r.gradients, false) };
}

export function resolveVars(p: ThemePrefs): Record<string, string> {
  const t = p.themeId === "default" ? undefined : themeById(p.themeId);
  const vars: Record<string, string> = t ? { ...t.vars } : {
    "--grad-progress": `linear-gradient(90deg, ${DEFAULT_GRAD[p.mode].join(", ")})`,
    "--c-glow": "rgba(37,99,235,0.3)",
  };
  const a = ACCENTS.find((x) => x.id === p.accentColor);
  const col = a && a.id !== "theme" ? a[p.mode] : "";
  if (col) {
    const card = vars["--c-card"] ?? (p.mode === "dark" ? "#243244" : "#ffffff");
    vars["--c-accent"] = col;
    vars["--c-accent-soft"] = `color-mix(in srgb, ${col} ${p.mode === "dark" ? 22 : 13}%, ${card})`;
    vars["--c-menu-active"] = vars["--c-accent-soft"];
    vars["--c-focus"] = `color-mix(in srgb, ${col} 45%, transparent)`;
    vars["--c-on-accent"] = p.mode === "dark" ? "#04101f" : "#ffffff";
    vars["--c-glow"] = `color-mix(in srgb, ${col} 40%, transparent)`;
    vars["--grad-accent"] = `linear-gradient(135deg, ${col}, ${t?.vars["--c-secondary"] ?? col})`;
  }
  return vars;
}

export function gradientStops(skin: SkinId, mode: Mode): string[] {
  return (skin === "default" ? undefined : themeById(skin)?.grad) ?? DEFAULT_GRAD[mode];
}
