import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LANG_KEY, readStoredLang, translate, type Lang, type TranslationKey } from "@/i18n";

type TFn = (key: TranslationKey, params?: Record<string, string | number>) => string;
interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: TFn }
const LanguageContext = createContext<Ctx | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStoredLang);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(LANG_KEY, l); } catch { /* bỏ qua */ }
  }, []);

  useEffect(() => { document.documentElement.setAttribute("lang", lang); }, [lang]);

  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (k, p) => translate(lang, k, p) }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useT() {
  const c = useContext(LanguageContext);
  if (!c) throw new Error("useT phải nằm trong LanguageProvider");
  return c;
}
