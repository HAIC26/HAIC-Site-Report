import { useEffect, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { GradientProgressBar } from "@/components/ui/GradientProgressBar";
import { BG_MAX, BG_MIN, type BgStyle } from "@/theme/background";
import { ACCENTS, THEMES, themeById, type Mode, type ThemeDef, type ThemePrefs } from "@/theme/themes";

/** So sánh bỏ qua phần nền họa tiết (phần đó áp dụng ngay, không qua nút "Áp dụng theme"). */
const core = (p: ThemePrefs) => JSON.stringify({ ...p, backgroundPreferences: undefined });
const same = (a: ThemePrefs, b: ThemePrefs) => core(a) === core(b);

/** Thẻ xem trước thu nhỏ — dùng màu của chính theme (không phụ thuộc theme đang bật). */
function PreviewCard({ th, selected, lang, onPick, label, modeLabel }: { th: ThemeDef; selected: boolean; lang: "vi" | "en"; onPick: () => void; label: string; modeLabel: string }) {
  const v = th.vars;
  return (
    <button type="button" onClick={onPick} aria-pressed={selected}
      className="group relative overflow-hidden rounded-lg border text-left transition-shadow"
      style={{ borderColor: selected ? "var(--c-accent)" : "var(--c-border)", boxShadow: selected ? "0 0 0 2px var(--c-accent)" : "var(--shadow-card)", background: "var(--c-card)" }}>
      <div style={{ background: v["--c-bg"], padding: 8 }}>
        <div className="flex overflow-hidden rounded" style={{ border: `1px solid ${v["--c-border"]}`, height: 92 }}>
          <div style={{ width: 26, background: v["--c-sidebar-bg"], borderRight: `1px solid ${v["--c-border"]}` }} className="flex flex-col gap-1 p-1">
            <span style={{ height: 5, borderRadius: 2, background: v["--c-accent"], opacity: 0.9 }} />
            <span style={{ height: 5, borderRadius: 2, background: v["--c-text-2"], opacity: 0.35 }} />
            <span style={{ height: 5, borderRadius: 2, background: v["--c-text-2"], opacity: 0.35 }} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div style={{ height: 12, background: v["--c-header-bg"] }} />
            <div className="flex flex-1 flex-col justify-center gap-1.5 p-1.5" style={{ background: v["--c-bg"] }}>
              <div className="flex flex-col gap-1 rounded p-1.5" style={{ background: v["--c-card"], border: `1px solid ${v["--c-border"]}` }}>
                <span style={{ height: 4, width: "60%", borderRadius: 2, background: v["--c-text"], opacity: 0.8 }} />
                <GradientProgressBar value={72} height={6} theme={th.id} animate={false} />
              </div>
              <span className="self-start rounded px-2 text-[9px] font-bold leading-4" style={{ background: v["--c-accent"], color: v["--c-on-accent"] }}>OK</span>
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-fg">{label}</div>
          <div className="mt-1 flex items-center gap-1" aria-hidden>
            {[th.swatch.primary, th.swatch.secondary, th.swatch.accent, th.swatch.bg].map((c, i) => <span key={i} className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: c }} />)}
          </div>
        </div>
        <span className="badge badge-muted shrink-0">{modeLabel}</span>
      </div>
      {selected && <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full" style={{ background: "var(--c-accent)", color: "var(--c-on-accent)" }}><Check size={13} /></span>}
      <span className="sr-only">{lang}</span>
    </button>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-line px-3 py-2 text-sm text-fg">
      <span>{label}</span>
      <input type="checkbox" role="switch" className="h-4 w-4 accent-[var(--c-accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function PersonalizationSection() {
  const { t, lang } = useT();
  const { prefs, effective, preview, save, reset, setBg, resetBg } = useTheme();
  const bg = effective.backgroundPreferences;
  const { toast } = useFeedback();
  const [draft, setDraft] = useState<ThemePrefs>(prefs);
  const dirty = !same(draft, prefs);
  const [view, setView] = useState<Mode>(prefs.mode);

  const prefsCore = core(prefs);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setDraft(prefs); setView(prefs.mode); }, [prefsCore]);
  useEffect(() => () => preview(null), [preview]); // rời trang: bỏ xem thử chưa lưu

  const edit = (patch: Partial<ThemePrefs>) => { const n = { ...draft, ...patch, backgroundPreferences: prefs.backgroundPreferences }; setDraft(n); preview(same(n, prefs) ? null : n); };
  const pick = (th: ThemeDef) => edit({ themeId: th.id, mode: th.mode });
  // Đổi tab Sáng/Tối: nếu đang chọn một theme thì chuyển sang theme đối ứng cùng họ màu.
  const switchView = (m: Mode) => {
    setView(m);
    const cur = draft.themeId === "default" ? undefined : themeById(draft.themeId);
    if (cur && cur.mode !== m) pick(themeById(cur.pair)!);
  };
  const apply = () => { save({ ...draft, backgroundPreferences: prefs.backgroundPreferences }); toast("success", t("pz.saved")); };
  const cancel = () => { preview(null); setDraft(prefs); };
  const doReset = () => { reset(); toast("success", t("pz.resetDone")); };

  return (
    <section className="card p-4" aria-labelledby="pz-h">
      <h2 id="pz-h" className="text-lg font-semibold text-fg">{t("pz.title")}</h2>
      <p className="mb-3 mt-1 text-sm text-muted">{t("pz.hint")}</p>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-fg">{t("pz.themes")}</h3>
        <div role="tablist" className="inline-flex overflow-hidden rounded-md border border-line">
          {(["dark", "light"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={view === m} onClick={() => switchView(m)}
              className={`h-8 px-3 text-xs font-bold ${view === m ? "bg-accent" : "text-muted hover:bg-hover"}`} style={view === m ? { color: "var(--c-on-accent)" } : undefined}>
              {m === "dark" ? t("pz.dark") : t("pz.light")}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {THEMES.filter((th) => th.mode === view).map((th) => (
          <PreviewCard key={th.id} th={th} lang={lang} selected={draft.themeId === th.id} onPick={() => pick(th)}
            label={th.name[lang]} modeLabel={th.mode === "dark" ? t("pz.dark") : t("pz.light")} />
        ))}
      </div>
      {draft.themeId === "default" && <p className="mt-2 text-xs text-muted">{t("pz.defaultHint")}</p>}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-fg">{t("pz.accent")}</h3>
          <div className="flex flex-wrap gap-2">
            {ACCENTS.map((a) => {
              const col = a.id === "theme" ? "var(--c-accent)" : a[draft.mode];
              const on = draft.accentColor === a.id;
              return (
                <button key={a.id} type="button" onClick={() => edit({ accentColor: a.id })} aria-pressed={on} title={a.label[lang]}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-fg"
                  style={{ borderColor: on ? "var(--c-accent)" : "var(--c-border)", boxShadow: on ? "0 0 0 1px var(--c-accent)" : "none" }}>
                  <span className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: a.id === "theme" ? "conic-gradient(#2563eb,#0f9d9a,#a855f7,#2563eb)" : col }} />
                  {a.label[lang]}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-fg">{t("pz.effects")}</h3>
          <div className="grid gap-2">
            <Switch checked={draft.neonGlow} onChange={(v) => edit({ neonGlow: v })} label={t("pz.glow")} />
            <Switch checked={draft.animations} onChange={(v) => edit({ animations: v })} label={t("pz.anim")} />
            <Switch checked={draft.gradients} onChange={(v) => edit({ gradients: v })} label={t("pz.grad")} />
          </div>
          <p className="mt-1.5 text-xs text-muted">{t("pz.gradNote")}</p>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-fg">{t("pz.bg.title")}</h3>
          <button className="btn btn-ghost btn-sm" onClick={resetBg} title={t("pz.bg.resetHint")}><RotateCcw size={14} />{t("pz.bg.reset")}</button>
        </div>
        <p className="mb-3 mt-1 text-xs text-muted">{t("pz.bg.hint")}</p>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-2">
            <Switch checked={bg.enabled} onChange={(v) => setBg({ enabled: v })} label={t("pz.bg.title")} />
            <div className={bg.enabled ? "" : "pointer-events-none opacity-50"}>
              <div className="mb-1 flex items-center justify-between text-sm text-fg">
                <label htmlFor="bg-op">{t("pz.bg.opacity")}</label><b className="tabular-nums">{bg.opacity}%</b>
              </div>
              <input id="bg-op" type="range" min={BG_MIN} max={BG_MAX} step={1} value={bg.opacity} disabled={!bg.enabled} className="w-full accent-[var(--c-accent)]"
                onChange={(e) => setBg({ opacity: Number(e.target.value) })} />
              <div className="mt-1 flex gap-1.5">
                {[10, 20, 30, 40].map((v) => (
                  <button key={v} type="button" onClick={() => setBg({ opacity: v })} aria-pressed={bg.opacity === v}
                    className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-fg" style={{ borderColor: bg.opacity === v ? "var(--c-accent)" : "var(--c-border)" }}>{v}%</button>
                ))}
              </div>
            </div>
            <div className={bg.enabled ? "" : "pointer-events-none opacity-50"}>
              <div className="mb-1 text-sm text-fg">{t("pz.bg.style")}</div>
              <div role="radiogroup" className="inline-flex overflow-hidden rounded-md border border-line">
                {(["automatic", "minimal", "decorative"] as BgStyle[]).map((s) => (
                  <button key={s} role="radio" aria-checked={bg.style === s} onClick={() => setBg({ style: s })}
                    className={`h-8 px-3 text-xs font-bold ${bg.style === s ? "bg-accent" : "text-muted hover:bg-hover"}`} style={bg.style === s ? { color: "var(--c-on-accent)" } : undefined}>
                    {t(s === "automatic" ? "pz.bg.auto" : s === "minimal" ? "pz.bg.minimal" : "pz.bg.decorative")}
                  </button>
                ))}
              </div>
            </div>
            <Switch checked={bg.animation} onChange={(v) => setBg({ animation: v })} label={t("pz.bg.anim")} />
            <p className="-mt-1 text-xs text-muted">{t("pz.bg.animHint")}</p>
          </div>
          <div>
            <div className="mb-1 text-sm text-fg">{t("pz.bg.preview")}</div>
            <div className="bg-demo rounded-lg border border-line" data-bgstyle={bg.style} style={{ height: 150 }} aria-hidden>
              <div className="relative flex h-full items-center justify-center p-3">
                <div className="w-3/5 rounded-md border border-line p-2" style={{ background: "var(--c-card)" }}>
                  <div className="mb-1.5 h-2 w-2/3 rounded" style={{ background: "var(--c-text)", opacity: 0.75 }} />
                  <GradientProgressBar value={68} height={7} animate={false} />
                </div>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["automatic", "minimal", "decorative"] as BgStyle[]).map((s) => (
                <button key={s} type="button" onClick={() => setBg({ style: s })} aria-pressed={bg.style === s}
                  className="bg-demo rounded-md border text-xs font-semibold text-fg" data-bgstyle={s}
                  style={{ height: 54, borderColor: bg.style === s ? "var(--c-accent)" : "var(--c-border)", boxShadow: bg.style === s ? "0 0 0 1px var(--c-accent)" : "none" }}>
                  <span className="relative rounded px-1.5 py-0.5" style={{ background: "var(--c-card)" }}>{t(s === "automatic" ? "pz.bg.auto" : s === "minimal" ? "pz.bg.minimal" : "pz.bg.decorative")}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={apply} disabled={!dirty}><Check size={16} />{t("pz.apply")}</button>
        {dirty && <button className="btn btn-secondary" onClick={cancel}>{t("pz.cancelPreview")}</button>}
        <button className="btn btn-ghost ml-auto" onClick={doReset}><RotateCcw size={15} />{t("pz.reset")}</button>
        {dirty && <span className="badge badge-warning">{t("pz.previewing")}</span>}
      </div>
    </section>
  );
}
