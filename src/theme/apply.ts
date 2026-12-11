import { resolveVars, pdfPalette, themeById, type PdfThemeId, type ThemePrefs, type Mode, normalizePrefs, THEMES } from "./themes";

/** Khóa localStorage. LAST = bản "đã tính sẵn" để index.html áp trước khi vẽ UI (không nháy). */
export const LS_MODE = "sh_theme";              // khóa cũ: "light" | "dark"
export const LS_LAST = "sh_tp_last";            // { prefs, vars } của lần dùng gần nhất trên thiết bị này
export const userKey = (uid: string) => `sh_tp_u_${uid}`;

// Mọi biến CSS mà theme có thể đặt — để dọn sạch khi đổi theme / về mặc định.
const VAR_KEYS: string[] = Array.from(new Set([
  ...THEMES.flatMap((t) => Object.keys(t.vars)),
  "--c-accent", "--c-accent-soft", "--c-focus", "--c-on-accent", "--c-glow", "--grad-accent", "--grad-progress", "--c-menu-active",
]));
const PDF_KEYS = ["--p-sec", "--p-sec-text", "--p-th", "--p-th-text", "--p-line", "--p-line-strong", "--p-tint", "--p-title", "--p-accent", "--p-grad", "--p-track"];

const root = () => document.documentElement;

export function systemMode(): Mode {
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; } catch { return "light"; }
}

/** Áp theme lên <html>: thuộc tính data-* + CSS variables. Rất nhẹ, không đụng React. */
export function applyPrefs(p: ThemePrefs, writeLast = true): void {
  const el = root();
  const vars = resolveVars(p);
  for (const k of VAR_KEYS) if (!(k in vars)) el.style.removeProperty(k);
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  el.setAttribute("data-theme", p.mode);
  el.setAttribute("data-skin", p.themeId);
  el.setAttribute("data-glow", p.neonGlow ? "1" : "0");
  el.setAttribute("data-anim", p.animations ? "1" : "0");
  el.setAttribute("data-grad", p.gradients ? "1" : "0");
  const vivid = p.themeId !== "default" && !!themeById(p.themeId)?.vivid;
  el.setAttribute("data-vivid", vivid ? "1" : "0");
  if (writeLast) {
    try {
      localStorage.setItem(LS_LAST, JSON.stringify({ prefs: p, vars, vivid }));
      localStorage.setItem(LS_MODE, p.mode);
    } catch { /* bỏ qua */ }
  }
}

/** Màu PDF — đặt trên <html>, chỉ các tài liệu A4 dùng (biến --p-*). Mỗi trình duyệt/người dùng có bộ riêng. */
export function applyPdfPalette(pdfTheme: PdfThemeId, p: ThemePrefs): void {
  const c = pdfPalette(pdfTheme, p.themeId);
  const m: Record<string, string> = {
    "--p-sec": c.sec, "--p-sec-text": c.secText, "--p-th": c.th, "--p-th-text": c.thText, "--p-line": c.line,
    "--p-line-strong": c.lineStrong, "--p-tint": c.tint, "--p-title": c.title, "--p-accent": c.accent,
    "--p-grad": `linear-gradient(90deg, ${c.grad.join(", ")})`, "--p-track": c.track,
  };
  for (const k of PDF_KEYS) root().style.setProperty(k, m[k]);
}

export function readUserPrefs(uid: string): ThemePrefs | null {
  try { const s = localStorage.getItem(userKey(uid)); return s ? normalizePrefs(JSON.parse(s), systemMode()) : null; } catch { return null; }
}
export function writeUserPrefs(uid: string, p: ThemePrefs | null): void {
  try { if (p) localStorage.setItem(userKey(uid), JSON.stringify(p)); else localStorage.removeItem(userKey(uid)); } catch { /* bỏ qua */ }
}
export function clearLast(): void { try { localStorage.removeItem(LS_LAST); } catch { /* bỏ qua */ } }

export function initialPrefs(): ThemePrefs {
  try {
    const s = localStorage.getItem(LS_LAST);
    if (s) return normalizePrefs((JSON.parse(s) as { prefs?: unknown }).prefs, systemMode());
    const m = localStorage.getItem(LS_MODE);
    if (m === "light" || m === "dark") return normalizePrefs({ mode: m });
  } catch { /* bỏ qua */ }
  return normalizePrefs({ mode: systemMode() });
}
