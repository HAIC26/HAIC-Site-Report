import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { applyPdfPalette, applyPrefs, initialPrefs, systemMode } from "@/theme/apply";
import { DEFAULT_BG, normalizeBg, type BgPrefs } from "@/theme/background";
import { THEMES, normalizePrefs, themeById, type Mode, type PdfThemeId, type SkinId, type ThemePrefs } from "@/theme/themes";

export type Theme = Mode;
export const THEME_KEY = "sh_theme"; // giữ nguyên khóa của app cũ

interface Ctx {
  /** Chế độ sáng/tối đang hiển thị (đã tính cả xem thử). */
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
  /** Tùy chọn đã lưu của tài khoản hiện tại. */
  prefs: ThemePrefs;
  /** Tùy chọn đang hiển thị (= xem thử nếu có, không thì prefs). */
  effective: ThemePrefs;
  /** Xem thử tức thì, KHÔNG lưu. null = hủy xem thử. */
  preview: (p: ThemePrefs | null) => void;
  /** Đặt tùy chọn đã lưu + lưu lên tài khoản. */
  save: (p: ThemePrefs) => void;
  /** Chỉ đặt lại giao diện (từ cache/Firestore, không ghi ngược lên server). */
  hydrate: (p: ThemePrefs) => void;
  /** Đăng ký hàm lưu lên server (do ThemePrefsSync cung cấp). */
  setPersist: (fn: ((p: ThemePrefs | null) => void) | null) => void;
  /** Đổi tùy chọn nền họa tiết: áp NGAY, lưu lên tài khoản sau 0,8 giây (gộp các lần kéo thanh trượt). */
  setBg: (patch: Partial<BgPrefs>) => void;
  /** Khôi phục riêng tùy chọn nền (không đụng theme/ngôn ngữ/font). */
  resetBg: () => void;
  /** Về giao diện mặc định và xóa tùy chọn đã lưu. */
  reset: () => void;
  pdfTheme: PdfThemeId;
  setPdfTheme: (id: PdfThemeId) => void;
}
const ThemeContext = createContext<Ctx | null>(null);

/** Theme đối ứng sáng↔tối (nút đổi nhanh trên thanh trên). */
function flipped(p: ThemePrefs): ThemePrefs {
  if (p.themeId === "default") return { ...p, mode: p.mode === "dark" ? "light" : "dark" };
  const pair = themeById(p.themeId)?.pair ?? "clean-white";
  const t = THEMES.find((x) => x.id === pair)!;
  return { ...p, themeId: t.id as SkinId, mode: t.mode };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<ThemePrefs>(initialPrefs);
  const [prev, setPrev] = useState<ThemePrefs | null>(null);
  const [pdfTheme, setPdfTheme] = useState<PdfThemeId>("follow");
  const persistRef = useRef<((p: ThemePrefs | null) => void) | null>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const effective = prev ?? prefs;

  // Áp lên <html>: chỉ chạy khi giá trị thực sự đổi (không phụ thuộc render của trang).
  useEffect(() => { applyPrefs(effective, !prev); }, [effective, prev]);
  useEffect(() => { applyPdfPalette(pdfTheme, effective); }, [pdfTheme, effective]);

  const hydrate = useCallback((p: ThemePrefs) => setPrefs(p), []);
  const save = useCallback((p: ThemePrefs) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setPrev(null); setPrefs(p); persistRef.current?.(p);
  }, []);
  const setBg = useCallback((patch: Partial<BgPrefs>) => {
    const bg = normalizeBg({ ...prefsRef.current.backgroundPreferences, ...patch });
    const n = { ...prefsRef.current, backgroundPreferences: bg };
    prefsRef.current = n;
    setPrefs(n);
    setPrev((p) => (p ? { ...p, backgroundPreferences: bg } : p));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; persistRef.current?.(prefsRef.current); }, 800);
  }, []);
  const resetBg = useCallback(() => setBg({ ...DEFAULT_BG }), [setBg]);
  const reset = useCallback(() => {
    const d = normalizePrefs({ mode: systemMode() });
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    setPrev(null); setPrefs(d); persistRef.current?.(null);
  }, []);
  const setPersist = useCallback((fn: ((p: ThemePrefs | null) => void) | null) => { persistRef.current = fn; }, []);
  const setTheme = useCallback((m: Theme) => { if (m !== prefs.mode) save(flipped(prefs)); }, [prefs, save]);
  const toggle = useCallback(() => save(flipped(prefs)), [prefs, save]);

  // Chưa từng chọn gì: theo dõi thay đổi giao diện của hệ điều hành.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      let saved: string | null = null;
      try { saved = localStorage.getItem(THEME_KEY); } catch { /* bỏ qua */ }
      if (saved === "light" || saved === "dark") return;
      setPrefs((p) => (p.themeId === "default" ? { ...p, mode: e.matches ? "dark" : "light" } : p));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const value = useMemo<Ctx>(
    () => ({ theme: effective.mode, setTheme, toggle, prefs, effective, preview: setPrev, save, hydrate, setPersist, reset, setBg, resetBg, pdfTheme, setPdfTheme }),
    [effective, setTheme, toggle, prefs, save, hydrate, setPersist, reset, setBg, resetBg, pdfTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const c = useContext(ThemeContext);
  if (!c) throw new Error("useTheme phải nằm trong ThemeProvider");
  return c;
}
