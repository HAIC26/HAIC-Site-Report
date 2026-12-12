/**
 * HAIC SITE REPORT — Định nghĩa 8 theme cá nhân hóa (NGUỒN DUY NHẤT của bảng màu).
 * - Giao diện web: buildVars() sinh CSS variables, áp lên <html> (đổi theme tức thì, không render lại React).
 * - PDF: mỗi theme có palette riêng (pdf) — nền giấy luôn trắng, chỉ tiêu đề/bảng/viền/nhấn đổi màu.
 */
import { backgroundVars, normalizeBg, type BgPrefs } from "./background";

export type Mode = "light" | "dark";
export type ThemeId =
  | "royal-gold" | "royal-gold-light" | "aurora" | "aurora-light" | "sunset-blaze" | "sunrise-light"
  | "prism-noir" | "prism-light" | "jade-emperor" | "jade-light" | "orchid-noir" | "orchid-light"
  | "tva-archive" | "tva-terminal" | "ocean-deep" | "arctic-ice" | "crimson-night" | "rose-quartz"
  | "neon-cyberpunk" | "midnight-blue" | "matrix-green" | "royal-purple"
  | "clean-white" | "neon-cyber-light" | "emerald-light" | "lavender-light"
  | "steampunk-brass" | "steampunk-parchment" | "retro-synthwave" | "retro-pop-light"
  | "art-deco-noir" | "art-deco-ivory" | "retro-diner-night" | "retro-diner-light";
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
  /** Nền họa tiết (lưu chung doc users/{uid}/preferences/theme, trường backgroundPreferences). */
  backgroundPreferences: BgPrefs;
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
  /** Theme "nổi bật": nút/chữ số/thanh dùng gradient nhiều màu mặc định. */
  vivid?: boolean;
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

const vivid = (d: ThemeDef): ThemeDef => ({ ...d, vivid: true });
const OK = { success: "#34d399", warning: "#fbbf24", danger: "#fb7185" };
const OK_L = { success: "#15803d", warning: "#b45309", danger: "#dc2626" };

/**
 * Font chữ + kiểu biểu tượng (Lucide) theo theme — CHỈ áp cho giao diện app.
 * Tất cả font đều hỗ trợ tiếng Việt. Chỉ là CSS variables (nhẹ); PDF/A4 dùng font cố định riêng (--font-pdf), không đọc các biến này.
 */
export interface TypeStyle { head: string; body: string; stroke: number; square?: boolean }
const sans = (f: string, fallback = "system-ui, -apple-system, \"Segoe UI\", Arial, sans-serif") => `"${f}", ${fallback}`;
const serif = (f: string) => `"${f}", Georgia, "Times New Roman", serif`;
const mono = (f: string) => `"${f}", ui-monospace, "Cascadia Code", Consolas, monospace`;
export const THEME_TYPE: Record<string, TypeStyle & { load: string[] }> = {};
function typeFor(ids: string[], t: TypeStyle, load: string[]) { for (const id of ids) THEME_TYPE[id] = { ...t, load }; }
typeFor(["tva-archive", "tva-terminal"], { head: mono("Courier Prime"), body: sans("IBM Plex Sans"), stroke: 1.75, square: true }, ["Courier Prime:wght@400;700", "IBM Plex Sans:wght@400;500;600;700"]);
typeFor(["royal-gold", "royal-gold-light"], { head: serif("Playfair Display"), body: sans("Inter"), stroke: 1.5 }, ["Playfair Display:wght@500;700", "Inter:wght@400;500;600;700"]);
typeFor(["aurora", "aurora-light"], { head: sans("Lexend"), body: sans("Inter"), stroke: 2 }, ["Lexend:wght@500;700", "Inter:wght@400;500;600;700"]);
typeFor(["sunset-blaze", "sunrise-light"], { head: sans("Montserrat"), body: sans("Be Vietnam Pro"), stroke: 2.25 }, ["Montserrat:wght@600;800", "Be Vietnam Pro:wght@400;500;600;700"]);
typeFor(["prism-noir", "prism-light"], { head: sans("Space Grotesk"), body: sans("Inter"), stroke: 2 }, ["Space Grotesk:wght@500;700", "Inter:wght@400;500;600;700"]);
typeFor(["jade-emperor", "jade-light"], { head: serif("Noto Serif"), body: sans("Noto Sans"), stroke: 1.5 }, ["Noto Serif:wght@500;700", "Noto Sans:wght@400;500;600;700"]);
typeFor(["orchid-noir", "orchid-light"], { head: sans("Quicksand"), body: sans("Nunito"), stroke: 2 }, ["Quicksand:wght@500;700", "Nunito:wght@400;600;700"]);
typeFor(["ocean-deep", "arctic-ice"], { head: sans("Be Vietnam Pro"), body: sans("Source Sans 3"), stroke: 1.75 }, ["Be Vietnam Pro:wght@500;700", "Source Sans 3:wght@400;600;700"]);
typeFor(["crimson-night", "rose-quartz"], { head: serif("Lora"), body: sans("Inter"), stroke: 1.5 }, ["Lora:wght@500;700", "Inter:wght@400;500;600;700"]);
typeFor(["neon-cyberpunk", "neon-cyber-light"], { head: mono("JetBrains Mono"), body: sans("Roboto"), stroke: 2, square: true }, ["JetBrains Mono:wght@500;700", "Roboto:wght@400;500;700"]);
typeFor(["midnight-blue", "clean-white"], { head: sans("Inter"), body: sans("Inter"), stroke: 2 }, ["Inter:wght@400;500;600;700"]);
typeFor(["matrix-green", "emerald-light"], { head: mono("JetBrains Mono"), body: sans("IBM Plex Sans"), stroke: 1.75, square: true }, ["JetBrains Mono:wght@500;700", "IBM Plex Sans:wght@400;500;600;700"]);
typeFor(["royal-purple", "lavender-light"], { head: serif("Merriweather"), body: sans("Source Sans 3"), stroke: 1.75 }, ["Merriweather:wght@400;700", "Source Sans 3:wght@400;600;700"]);

typeFor(["steampunk-brass", "steampunk-parchment"], { head: serif("Playfair Display"), body: sans("Source Sans 3"), stroke: 2, square: true }, ["Playfair Display:wght@500;700", "Source Sans 3:wght@400;600;700"]);
typeFor(["retro-synthwave", "retro-pop-light"], { head: sans("Lexend"), body: sans("Be Vietnam Pro"), stroke: 2.25 }, ["Lexend:wght@500;700", "Be Vietnam Pro:wght@400;500;600;700"]);
typeFor(["art-deco-noir", "art-deco-ivory"], { head: sans("Montserrat"), body: sans("Inter"), stroke: 1.5, square: true }, ["Montserrat:wght@500;700", "Inter:wght@400;500;600;700"]);
typeFor(["retro-diner-night", "retro-diner-light"], { head: sans("Nunito"), body: sans("Nunito"), stroke: 2, }, ["Nunito:wght@400;600;800"]);

const withType = (t: ThemeDef): ThemeDef => {
  const bgv = backgroundVars(t.id, { a: t.swatch.primary, b: t.swatch.secondary, c: t.swatch.accent, dark: t.mode === "dark" });
  const y = THEME_TYPE[t.id];
  if (!y) return { ...t, vars: { ...t.vars, ...bgv } };
  return { ...t, vars: { ...t.vars, ...bgv,
    "--font-sans": y.body, "--font-head": y.head,
    "--icon-stroke": String(y.stroke), "--icon-cap": y.square ? "square" : "round", "--icon-join": y.square ? "miter" : "round",
    "--font-load": y.load.join("|") } };
};

const RAW_THEMES: ThemeDef[] = [
  // ---- Phong cách TVA (cơ quan giấy tờ thập niên 70: giấy ố vàng, nâu, cam cháy, màn hình CRT hổ phách) ----
  def("tva-archive", "light", { vi: "TVA Archive", en: "TVA Archive" }, false, "tva-terminal",
    { bg: "#efe3c8", bg2: "#e4d3b0", card: "#f7efdc", modal: "#fbf5e6", text: "#3a2414", text2: "#7a5c3e", border: "#cdb68a", accent: "#b34e0a", secondary: "#2f6b5c", accent2: "#e8a317", header: "#5b3a1e", sidebar: "#f3e9d0", input: "#fbf5e6", hover: "#e9d9b8", onAccent: "#ffffff", glow: "rgba(179,78,10,0.3)", ...OK_L },
    ["#e8a317", "#e0701a", "#b34e0a", "#7a3208"],
    { sec: "#5b3a1e", secText: "#ffffff", th: "#e8d3a8", thText: "#3a2414", line: "#a8895a", lineStrong: "#5b3a1e", tint: "#f6ecd2", title: "#a8480a", accent: "#c2570c", grad: ["#e8a317", "#e0701a", "#b34e0a", "#7a3208"], track: "#e6d8b8" }),
  def("tva-terminal", "dark", { vi: "TVA Terminal", en: "TVA Terminal" }, true, "tva-archive",
    { bg: "#120c07", bg2: "#1b120a", card: "#21160d", modal: "#2a1c10", text: "#ffd9a0", text2: "#b58f5e", border: "#4a3320", accent: "#ff9f1c", secondary: "#3fae8f", accent2: "#ff6b35", header: "#1a0f06", sidebar: "#160e07", input: "#150d07", hover: "#2e2013", onAccent: "#1a0c02", glow: "rgba(255,159,28,0.4)", success: "#5fd39b", warning: "#ffd166", danger: "#ff7a6b" },
    ["#8a3b0a", "#e0701a", "#ff9f1c", "#ffd166"],
    { sec: "#3b1f0c", secText: "#ffe9c7", th: "#5b3a1e", thText: "#ffd9a0", line: "#b07a3a", lineStrong: "#5b3a1e", tint: "#fbefd8", title: "#a8480a", accent: "#e0701a", grad: ["#8a3b0a", "#e0701a", "#ff9f1c", "#ffd166"], track: "#eadcc0" }),
  // ---- 6 theme tối nổi bật (màu sặc sỡ nhưng sang) + bản sáng đối ứng ----
  vivid(def("royal-gold", "dark", { vi: "Royal Gold", en: "Royal Gold" }, true, "royal-gold-light",
    { bg: "#0a090b", bg2: "#131015", card: "#17141a", modal: "#1e1a22", text: "#fbf3e0", text2: "#b9aa8a", border: "#3a3122", accent: "#f2c14e", secondary: "#e0a98a", accent2: "#ff7e5f", header: "#0d0b08", sidebar: "#0f0d0b", input: "#0e0c0e", hover: "#241f27", onAccent: "#1a1200", glow: "rgba(242,193,78,0.4)", ...OK },
    ["#b8860b", "#f2c14e", "#ffe08a", "#e0a98a"],
    { sec: "#1c1408", secText: "#f6dd9a", th: "#3a2c10", thText: "#f6dd9a", line: "#b8963e", lineStrong: "#5c430c", tint: "#fbf3dc", title: "#8a6100", accent: "#c9972b", grad: ["#b8860b", "#f2c14e", "#ffe08a", "#e0a98a"], track: "#efe6cf" })),
  def("royal-gold-light", "light", { vi: "Royal Gold Light", en: "Royal Gold Light" }, false, "royal-gold",
    { bg: "#fbf7ee", bg2: "#f1e9d6", card: "#ffffff", modal: "#ffffff", text: "#2b2210", text2: "#7a6a45", border: "#e6dbbd", accent: "#8a5a00", secondary: "#b8860b", accent2: "#d97706", header: "#3a2c10", sidebar: "#ffffff", input: "#ffffff", hover: "#f6efdc", onAccent: "#ffffff", glow: "rgba(184,134,11,0.25)", ...OK_L },
    ["#b8860b", "#e0a82e", "#f2c14e", "#d97706"],
    { sec: "#5c430c", secText: "#ffffff", th: "#f6e7bf", thText: "#3a2c10", line: "#cdb36a", lineStrong: "#8a5a00", tint: "#fdf7e6", title: "#8a5a00", accent: "#b8860b", grad: ["#b8860b", "#e0a82e", "#f2c14e", "#d97706"], track: "#efe6cf" }),
  vivid(def("aurora", "dark", { vi: "Aurora", en: "Aurora" }, true, "aurora-light",
    { bg: "#050e18", bg2: "#091a28", card: "#0c2030", modal: "#112a3d", text: "#e6fff7", text2: "#8bb9ad", border: "#17403f", accent: "#2ef2b0", secondary: "#7c6cff", accent2: "#38bdf8", header: "#06141f", sidebar: "#07121c", input: "#071a26", hover: "#12303f", onAccent: "#02150e", glow: "rgba(46,242,176,0.4)", ...OK },
    ["#2ef2b0", "#38bdf8", "#7c6cff", "#d946ef"],
    { sec: "#0f3d3a", secText: "#ffffff", th: "#0f766e", thText: "#ffffff", line: "#3aa89a", lineStrong: "#0f3d3a", tint: "#e3f9f3", title: "#0f766e", accent: "#7c6cff", grad: ["#2ef2b0", "#38bdf8", "#7c6cff", "#d946ef"], track: "#dcece8" })),
  def("aurora-light", "light", { vi: "Aurora Light", en: "Aurora Light" }, false, "aurora",
    { bg: "#f1faf8", bg2: "#e0f1ee", card: "#ffffff", modal: "#ffffff", text: "#0e2a2a", text2: "#4f7470", border: "#cde5e1", accent: "#0f766e", secondary: "#6d5dfc", accent2: "#0ea5e9", header: "#134e4a", sidebar: "#ffffff", input: "#ffffff", hover: "#e8f5f2", onAccent: "#ffffff", glow: "rgba(15,118,110,0.25)", ...OK_L },
    ["#2ef2b0", "#0ea5e9", "#6d5dfc", "#d946ef"],
    { sec: "#0f766e", secText: "#ffffff", th: "#ccfbf1", thText: "#134e4a", line: "#7cc7bd", lineStrong: "#0f766e", tint: "#effcf9", title: "#0f766e", accent: "#6d5dfc", grad: ["#2ef2b0", "#0ea5e9", "#6d5dfc", "#d946ef"], track: "#dcece8" }),
  vivid(def("sunset-blaze", "dark", { vi: "Sunset Blaze", en: "Sunset Blaze" }, true, "sunrise-light",
    { bg: "#130a1b", bg2: "#1c1027", card: "#21132e", modal: "#2a1a3a", text: "#fff0e6", text2: "#c4a3b8", border: "#43264d", accent: "#ff7a45", secondary: "#ff3d81", accent2: "#ffc857", header: "#170b20", sidebar: "#140a1c", input: "#150a1d", hover: "#2e1c3f", onAccent: "#1f0a00", glow: "rgba(255,122,69,0.4)", ...OK },
    ["#ffc857", "#ff7a45", "#ff3d81", "#9b5de5"],
    { sec: "#4a1942", secText: "#ffffff", th: "#c2410c", thText: "#ffffff", line: "#d27a5a", lineStrong: "#4a1942", tint: "#fff0e8", title: "#c2410c", accent: "#ff3d81", grad: ["#ffc857", "#ff7a45", "#ff3d81", "#9b5de5"], track: "#f1e1dc" })),
  def("sunrise-light", "light", { vi: "Sunrise Light", en: "Sunrise Light" }, false, "sunset-blaze",
    { bg: "#fff7f1", bg2: "#fbe9de", card: "#ffffff", modal: "#ffffff", text: "#3a1a14", text2: "#85584c", border: "#f0d6c8", accent: "#c2410c", secondary: "#db2777", accent2: "#f59e0b", header: "#7c2d12", sidebar: "#ffffff", input: "#ffffff", hover: "#fdeee4", onAccent: "#ffffff", glow: "rgba(194,65,12,0.25)", ...OK_L },
    ["#f59e0b", "#ff7a45", "#e11d48", "#9b5de5"],
    { sec: "#9a3412", secText: "#ffffff", th: "#ffedd5", thText: "#7c2d12", line: "#e9a47e", lineStrong: "#9a3412", tint: "#fff7ed", title: "#c2410c", accent: "#db2777", grad: ["#f59e0b", "#ff7a45", "#e11d48", "#9b5de5"], track: "#f1e1dc" }),
  vivid(def("prism-noir", "dark", { vi: "Prism Noir", en: "Prism Noir" }, true, "prism-light",
    { bg: "#09090b", bg2: "#121215", card: "#151519", modal: "#1c1c22", text: "#f5f5f7", text2: "#a1a1ad", border: "#2c2c36", accent: "#67e8f9", secondary: "#f472b6", accent2: "#facc15", header: "#0b0b0e", sidebar: "#0c0c0f", input: "#0c0c0f", hover: "#22222b", onAccent: "#051318", glow: "rgba(103,232,249,0.35)", ...OK },
    ["#22d3ee", "#818cf8", "#e879f9", "#fb923c", "#facc15"],
    { sec: "#18181b", secText: "#ffffff", th: "#3f3f46", thText: "#ffffff", line: "#8a8a96", lineStrong: "#18181b", tint: "#f4f4f6", title: "#4338ca", accent: "#818cf8", grad: ["#22d3ee", "#818cf8", "#e879f9", "#fb923c", "#facc15"], track: "#e4e4e7" })),
  def("prism-light", "light", { vi: "Prism Light", en: "Prism Light" }, false, "prism-noir",
    { bg: "#f7f7fa", bg2: "#ececf2", card: "#ffffff", modal: "#ffffff", text: "#18181b", text2: "#5b5b68", border: "#dedee6", accent: "#4338ca", secondary: "#c026d3", accent2: "#0891b2", header: "#27272a", sidebar: "#ffffff", input: "#ffffff", hover: "#f0f0f5", onAccent: "#ffffff", glow: "rgba(67,56,202,0.25)", ...OK_L },
    ["#22d3ee", "#818cf8", "#e879f9", "#fb923c", "#facc15"],
    { sec: "#3f3f46", secText: "#ffffff", th: "#e4e4e7", thText: "#18181b", line: "#a1a1aa", lineStrong: "#3f3f46", tint: "#f4f4f5", title: "#4338ca", accent: "#c026d3", grad: ["#22d3ee", "#818cf8", "#e879f9", "#fb923c", "#facc15"], track: "#e4e4e7" }),
  vivid(def("jade-emperor", "dark", { vi: "Jade Emperor", en: "Jade Emperor" }, true, "jade-light",
    { bg: "#06110d", bg2: "#0b1c15", card: "#0e231a", modal: "#132d22", text: "#e8fff2", text2: "#8dbfa4", border: "#1c4a35", accent: "#2dd4a6", secondary: "#d4af37", accent2: "#f43f5e", header: "#07160f", sidebar: "#08130e", input: "#08170f", hover: "#153828", onAccent: "#031a12", glow: "rgba(45,212,166,0.35)", ...OK },
    ["#047857", "#2dd4a6", "#d4af37", "#f43f5e"],
    { sec: "#064e3b", secText: "#ffffff", th: "#047857", thText: "#ffffff", line: "#3f9b79", lineStrong: "#064e3b", tint: "#e5f8ee", title: "#047857", accent: "#d4af37", grad: ["#047857", "#2dd4a6", "#d4af37", "#f43f5e"], track: "#dcebe3" })),
  def("jade-light", "light", { vi: "Jade Light", en: "Jade Light" }, false, "jade-emperor",
    { bg: "#f3faf6", bg2: "#e2f0e8", card: "#ffffff", modal: "#ffffff", text: "#0f2a1f", text2: "#52756a", border: "#cfe4d8", accent: "#047857", secondary: "#a16207", accent2: "#e11d48", header: "#064e3b", sidebar: "#ffffff", input: "#ffffff", hover: "#e9f5ee", onAccent: "#ffffff", glow: "rgba(4,120,87,0.25)", ...OK_L },
    ["#047857", "#2dd4a6", "#d4af37", "#f43f5e"],
    { sec: "#047857", secText: "#ffffff", th: "#d1fae5", thText: "#064e3b", line: "#7ec7a5", lineStrong: "#047857", tint: "#ecfdf5", title: "#047857", accent: "#b8860b", grad: ["#047857", "#2dd4a6", "#d4af37", "#f43f5e"], track: "#dcebe3" }),
  vivid(def("orchid-noir", "dark", { vi: "Orchid Noir", en: "Orchid Noir" }, true, "orchid-light",
    { bg: "#10061a", bg2: "#190b27", card: "#1e0f2e", modal: "#281639", text: "#fbeaff", text2: "#bd9fcc", border: "#402457", accent: "#e879f9", secondary: "#6366f1", accent2: "#fde047", header: "#14071f", sidebar: "#12071b", input: "#12061b", hover: "#2c1941", onAccent: "#1d0526", glow: "rgba(232,121,249,0.4)", ...OK },
    ["#6366f1", "#c026d3", "#e879f9", "#fde047"],
    { sec: "#4a044e", secText: "#ffffff", th: "#a21caf", thText: "#ffffff", line: "#b86ac4", lineStrong: "#4a044e", tint: "#fbeafe", title: "#a21caf", accent: "#c026d3", grad: ["#6366f1", "#c026d3", "#e879f9", "#fde047"], track: "#efdff3" })),
  def("orchid-light", "light", { vi: "Orchid Light", en: "Orchid Light" }, false, "orchid-noir",
    { bg: "#fcf6fe", bg2: "#f3e6f8", card: "#ffffff", modal: "#ffffff", text: "#2e1237", text2: "#7a5a87", border: "#ead6f0", accent: "#a21caf", secondary: "#4f46e5", accent2: "#d97706", header: "#701a75", sidebar: "#ffffff", input: "#ffffff", hover: "#f7ecfa", onAccent: "#ffffff", glow: "rgba(162,28,175,0.25)", ...OK_L },
    ["#4f46e5", "#a21caf", "#e879f9", "#f5b50b"],
    { sec: "#86198f", secText: "#ffffff", th: "#fae8ff", thText: "#4a044e", line: "#d9a5e0", lineStrong: "#86198f", tint: "#fdf4ff", title: "#a21caf", accent: "#c026d3", grad: ["#4f46e5", "#a21caf", "#e879f9", "#f5b50b"], track: "#efdff3" }),
  // ---- Theme bổ sung ----
  def("ocean-deep", "dark", { vi: "Ocean Deep", en: "Ocean Deep" }, false, "arctic-ice",
    { bg: "#06161d", bg2: "#0b212b", card: "#0e2a36", modal: "#123443", text: "#e3f6fb", text2: "#8fb6c4", border: "#1d4757", accent: "#2dd4bf", secondary: "#0ea5e9", accent2: "#a7f3d0", header: "#05202a", sidebar: "#081c25", input: "#07202a", hover: "#123443", onAccent: "#031a1c", glow: "rgba(45,212,191,0.35)", ...OK },
    ["#0369a1", "#0ea5e9", "#2dd4bf"],
    { sec: "#0c4a6e", secText: "#ffffff", th: "#0e7490", thText: "#ffffff", line: "#4a9fb5", lineStrong: "#0c4a6e", tint: "#e0f4f8", title: "#0e7490", accent: "#0ea5e9", grad: ["#0369a1", "#0ea5e9", "#2dd4bf"], track: "#d9eaf0" }),
  def("arctic-ice", "light", { vi: "Arctic Ice", en: "Arctic Ice" }, false, "ocean-deep",
    { bg: "#f2f8fb", bg2: "#e3eef4", card: "#ffffff", modal: "#ffffff", text: "#10303f", text2: "#51717f", border: "#cfe0e8", accent: "#0369a1", secondary: "#0891b2", accent2: "#38bdf8", header: "#0c4a6e", sidebar: "#ffffff", input: "#ffffff", hover: "#e8f2f7", onAccent: "#ffffff", glow: "rgba(3,105,161,0.25)", ...OK_L },
    ["#0369a1", "#38bdf8", "#67e8f9"],
    { sec: "#0369a1", secText: "#ffffff", th: "#e0f2fe", thText: "#0c4a6e", line: "#8ec9e0", lineStrong: "#0369a1", tint: "#f0f9ff", title: "#0369a1", accent: "#0ea5e9", grad: ["#0369a1", "#38bdf8", "#67e8f9"], track: "#e1edf3" }),
  def("crimson-night", "dark", { vi: "Crimson Night", en: "Crimson Night" }, false, "rose-quartz",
    { bg: "#14070a", bg2: "#1d0c10", card: "#230f14", modal: "#2d151b", text: "#fde8ea", text2: "#c49aa1", border: "#4a2229", accent: "#fb7185", secondary: "#f97316", accent2: "#fbbf24", header: "#1c0a0e", sidebar: "#17080b", input: "#160709", hover: "#33181f", onAccent: "#1a0509", glow: "rgba(251,113,133,0.35)", ...OK },
    ["#9f1239", "#e11d48", "#fb7185", "#fbbf24"],
    { sec: "#7f1d1d", secText: "#ffffff", th: "#be123c", thText: "#ffffff", line: "#c0626f", lineStrong: "#7f1d1d", tint: "#fdecee", title: "#be123c", accent: "#e11d48", grad: ["#9f1239", "#e11d48", "#fb7185", "#fbbf24"], track: "#f1dde0" }),
  def("rose-quartz", "light", { vi: "Rose Quartz", en: "Rose Quartz" }, false, "crimson-night",
    { bg: "#fdf5f6", bg2: "#f6e7ea", card: "#ffffff", modal: "#ffffff", text: "#3a1c24", text2: "#7d5a64", border: "#ecd5da", accent: "#be185d", secondary: "#db2777", accent2: "#fb7185", header: "#831843", sidebar: "#ffffff", input: "#ffffff", hover: "#f9ebee", onAccent: "#ffffff", glow: "rgba(190,24,93,0.25)", ...OK_L },
    ["#f9a8d4", "#ec4899", "#be185d", "#fb7185"],
    { sec: "#9d174d", secText: "#ffffff", th: "#fce7f3", thText: "#831843", line: "#e8a0b8", lineStrong: "#9d174d", tint: "#fdf2f8", title: "#be185d", accent: "#db2777", grad: ["#f9a8d4", "#ec4899", "#be185d", "#fb7185"], track: "#f3e1e6" }),
  // ---- 8 theme gốc ----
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
  // ---- Retro / steampunk / art deco ----
  def("steampunk-brass", "dark", { vi: "Steampunk Brass", en: "Steampunk Brass" }, true, "steampunk-parchment",
    { bg: "#14100c", bg2: "#1d1711", card: "#241c14", modal: "#2d2318", text: "#f1e2c6", text2: "#b39a74", border: "#4a3a26", accent: "#d9822b", secondary: "#4aa393", accent2: "#e6c15a", header: "#1a120a", sidebar: "#17110b", input: "#120d09", hover: "#302418", onAccent: "#1a0e03", glow: "rgba(217,130,43,0.4)", ...OK },
    ["#8a4b12", "#d9822b", "#e6c15a", "#4aa393"],
    { sec: "#3a2410", secText: "#f6e3bf", th: "#e9d3a6", thText: "#3a2410", line: "#a58455", lineStrong: "#5a3a18", tint: "#f8efdb", title: "#8f4d0e", accent: "#c46d1a", grad: ["#8a4b12", "#d9822b", "#e6c15a", "#4aa393"], track: "#eadfc6" }),
  def("steampunk-parchment", "light", { vi: "Steampunk Parchment", en: "Steampunk Parchment" }, false, "steampunk-brass",
    { bg: "#f1e6cf", bg2: "#e6d6b5", card: "#faf2df", modal: "#fdf8ea", text: "#2e2013", text2: "#6f5638", border: "#d0b98e", accent: "#9a4f10", secondary: "#2e7d6e", accent2: "#c98f1a", header: "#4a2f14", sidebar: "#f6ecd5", input: "#fdf8ea", hover: "#ebdcba", onAccent: "#ffffff", glow: "rgba(154,79,16,0.28)", ...OK_L },
    ["#2e7d6e", "#c98f1a", "#9a4f10"],
    { sec: "#7a3f0c", secText: "#ffffff", th: "#ead8ad", thText: "#3a2410", line: "#b79a68", lineStrong: "#7a3f0c", tint: "#f8efd9", title: "#8f4d0e", accent: "#b8620f", grad: ["#2e7d6e", "#c98f1a", "#9a4f10"], track: "#e8dcc0" }),
  vivid(def("retro-synthwave", "dark", { vi: "Retro Synthwave", en: "Retro Synthwave" }, true, "retro-pop-light",
    { bg: "#0d0720", bg2: "#150b30", card: "#1a0f3a", modal: "#221447", text: "#f4eaff", text2: "#a999d6", border: "#3b2a73", accent: "#ff3ea5", secondary: "#22d3ee", accent2: "#ffb347", header: "#12082b", sidebar: "#0f0826", input: "#0c061d", hover: "#251650", onAccent: "#1a0220", glow: "rgba(255,62,165,0.45)", ...OK },
    ["#7c3aed", "#ff3ea5", "#ffb347", "#22d3ee"],
    { sec: "#2a1060", secText: "#ffe3f5", th: "#f3d9ff", thText: "#2a1060", line: "#9b7bd8", lineStrong: "#4c1d95", tint: "#f8f0ff", title: "#b0197a", accent: "#d6268a", grad: ["#7c3aed", "#ff3ea5", "#ffb347", "#22d3ee"], track: "#ece4f7" })),
  def("retro-pop-light", "light", { vi: "Retro Pop Light", en: "Retro Pop Light" }, false, "retro-synthwave",
    { bg: "#fff4e6", bg2: "#ffe6cc", card: "#fffaf3", modal: "#ffffff", text: "#2b1445", text2: "#6b4f8f", border: "#f0cfae", accent: "#c0176f", secondary: "#0e8aa6", accent2: "#e8860c", header: "#4a1a7a", sidebar: "#fff1de", input: "#ffffff", hover: "#ffe9d0", onAccent: "#ffffff", glow: "rgba(192,23,111,0.28)", ...OK_L },
    ["#7c3aed", "#c0176f", "#e8860c"],
    { sec: "#5b21b6", secText: "#ffffff", th: "#ffe0f0", thText: "#4a1060", line: "#d08ab8", lineStrong: "#7a1a66", tint: "#fff0f7", title: "#a3125f", accent: "#c0176f", grad: ["#7c3aed", "#c0176f", "#e8860c"], track: "#f3e6ee" }),
  def("art-deco-noir", "dark", { vi: "Art Deco Noir", en: "Art Deco Noir" }, true, "art-deco-ivory",
    { bg: "#0b0b0d", bg2: "#121214", card: "#17171a", modal: "#1e1e22", text: "#f3ead3", text2: "#b2a687", border: "#3a3426", accent: "#c9a24a", secondary: "#1f9d8a", accent2: "#e3c878", header: "#09090a", sidebar: "#0e0e10", input: "#0d0d0f", hover: "#222226", onAccent: "#161004", glow: "rgba(201,162,74,0.38)", ...OK },
    ["#8a6a1f", "#c9a24a", "#f0dc9a", "#1f9d8a"],
    { sec: "#14110a", secText: "#f0dc9a", th: "#efe2bd", thText: "#2b2208", line: "#a8904e", lineStrong: "#4a3a10", tint: "#f8f3e3", title: "#7a5b0c", accent: "#b58a22", grad: ["#8a6a1f", "#c9a24a", "#f0dc9a", "#1f9d8a"], track: "#ece5d0" }),
  def("art-deco-ivory", "light", { vi: "Art Deco Ivory", en: "Art Deco Ivory" }, false, "art-deco-noir",
    { bg: "#f6f2e8", bg2: "#ebe4d2", card: "#fffdf7", modal: "#ffffff", text: "#1b1a16", text2: "#6a634f", border: "#d9cfb3", accent: "#8a6512", secondary: "#0f766e", accent2: "#b8912e", header: "#1b1a16", sidebar: "#fbf8ef", input: "#ffffff", hover: "#efe8d6", onAccent: "#ffffff", glow: "rgba(138,101,18,0.25)", ...OK_L },
    ["#0f766e", "#b8912e", "#8a6512"],
    { sec: "#1b1a16", secText: "#e8d28a", th: "#eadfb8", thText: "#2b2208", line: "#b3a06a", lineStrong: "#1b1a16", tint: "#faf6e8", title: "#7a5b0c", accent: "#a67c1a", grad: ["#0f766e", "#b8912e", "#8a6512"], track: "#e9e2cd" }),
  def("retro-diner-night", "dark", { vi: "Retro Diner Night", en: "Retro Diner Night" }, true, "retro-diner-light",
    { bg: "#101a1b", bg2: "#162324", card: "#1b2c2d", modal: "#223536", text: "#fbefd9", text2: "#a9bdb5", border: "#34504f", accent: "#ff6b4a", secondary: "#3cc5b8", accent2: "#ffc24b", header: "#0c1415", sidebar: "#0e1819", input: "#0c1516", hover: "#243b3c", onAccent: "#1d0a05", glow: "rgba(255,107,74,0.4)", ...OK },
    ["#3cc5b8", "#ffc24b", "#ff6b4a"],
    { sec: "#164846", secText: "#fdebc8", th: "#cdeae4", thText: "#103533", line: "#6fb3aa", lineStrong: "#164846", tint: "#eefaf7", title: "#a82a19", accent: "#d4452a", grad: ["#3cc5b8", "#ffc24b", "#ff6b4a"], track: "#dfeeea" }),
  def("retro-diner-light", "light", { vi: "Retro Diner", en: "Retro Diner" }, false, "retro-diner-night",
    { bg: "#f7ecd9", bg2: "#efdcbc", card: "#fffaf0", modal: "#ffffff", text: "#2a1a14", text2: "#7a5648", border: "#e1c9a3", accent: "#c2321f", secondary: "#14867c", accent2: "#e8a317", header: "#1c6b65", sidebar: "#fbf1de", input: "#ffffff", hover: "#f1e1c3", onAccent: "#ffffff", glow: "rgba(194,50,31,0.28)", ...OK_L },
    ["#14867c", "#e8a317", "#c2321f"],
    { sec: "#c2321f", secText: "#ffffff", th: "#f6d9a8", thText: "#3a1a10", line: "#c49a6c", lineStrong: "#8a2315", tint: "#fbefd9", title: "#a82a19", accent: "#c2321f", grad: ["#14867c", "#e8a317", "#c2321f"], track: "#eddcc0" }),
];
export const THEMES: ThemeDef[] = RAW_THEMES.map(withType);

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

export const DEFAULT_PREFS: ThemePrefs = { themeId: "default", mode: "light", accentColor: "theme", neonGlow: false, animations: true, gradients: false, backgroundPreferences: normalizeBg(undefined) };

const isBool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
/** Chuẩn hóa dữ liệu bất kỳ (từ cache/Firestore) về ThemePrefs hợp lệ. */
export function normalizePrefs(raw: unknown, fallbackMode: Mode = "light"): ThemePrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const skin: SkinId = r.themeId === "default" || (typeof r.themeId === "string" && themeById(r.themeId)) ? (r.themeId as SkinId) : "default";
  const t = skin === "default" ? undefined : themeById(skin);
  const mode: Mode = t ? t.mode : r.mode === "dark" ? "dark" : r.mode === "light" ? "light" : fallbackMode;
  const accent = ACCENTS.some((a) => a.id === r.accentColor) ? (r.accentColor as AccentId) : "theme";
  return { themeId: skin, mode, accentColor: accent, neonGlow: isBool(r.neonGlow, false), animations: isBool(r.animations, true), gradients: isBool(r.gradients, false), backgroundPreferences: normalizeBg(r.backgroundPreferences) };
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
