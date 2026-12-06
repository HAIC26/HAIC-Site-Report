import { Moon, Sun } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";

type Variant = "head" | "plain";

export function LanguageSwitcher({ variant = "plain" }: { variant?: Variant }) {
  const { lang, setLang, t } = useT();
  const wrap = variant === "head" ? "border-white/20 bg-white/5" : "border-line bg-card";
  return (
    <div role="group" aria-label={t("header.language")} className={`inline-flex overflow-hidden rounded-md border ${wrap}`}>
      {(["vi", "en"] as const).map((l) => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
          className={`h-8 px-2.5 text-xs font-bold ${lang === l ? "bg-accent text-on-accent" : variant === "head" ? "text-head-fg hover:bg-white/10" : "text-muted hover:bg-hover"}`}
          style={lang === l ? { color: "var(--c-on-accent)" } : undefined}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function ThemeSwitcher({ variant = "plain" }: { variant?: Variant }) {
  const { theme, toggle } = useTheme();
  const { t } = useT();
  const label = theme === "dark" ? t("header.switchToLight") : t("header.switchToDark");
  const cls = variant === "head" ? "btn btn-head btn-sm !px-2" : "btn btn-secondary btn-sm !px-2";
  return (
    <button className={cls} onClick={toggle} aria-label={label} title={label}>
      {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
