import coreVi from "./vi";
import coreEn from "./en";
import { moduleEn, moduleVi } from "./modules";

const vi = { ...coreVi, ...moduleVi };
const en = { ...coreEn, ...moduleEn };
export type TranslationKey = keyof typeof vi;

export type Lang = "vi" | "en";
export const dictionaries: Record<Lang, Record<TranslationKey, string>> = { vi, en };
export const LANG_KEY = "sh_lang"; // giữ nguyên khóa của app cũ

export function readStoredLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === "en" ? "en" : "vi"; // mặc định tiếng Việt
  } catch {
    return "vi";
  }
}

/** Dịch theo khóa, thay {tham_số}. Thiếu khóa ở EN thì lùi về VI, rồi trả về chính khóa. */
export function translate(lang: Lang, key: TranslationKey, params?: Record<string, string | number>): string {
  let s = dictionaries[lang][key] ?? dictionaries.vi[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
