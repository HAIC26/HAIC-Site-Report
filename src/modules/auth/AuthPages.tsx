import { useState, type FormEvent } from "react";
import { Clock, Ban, ShieldAlert } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { Logo } from "@/components/layout/AppHeader";
import { LanguageSwitcher, ThemeSwitcher } from "@/components/layout/Switchers";
import { TextInput } from "@/components/ui/Form";
import { isFirebaseConfigured } from "@/lib/firebase";
import type { TranslationKey } from "@/i18n";

export function authErrorKey(err: unknown): TranslationKey {
  const code = String((err as { code?: string })?.code ?? "");
  if (/invalid-credential|wrong-password|user-not-found/.test(code)) return "auth.err.invalidCredential";
  if (code.includes("email-already-in-use")) return "auth.err.emailInUse";
  if (code.includes("weak-password")) return "auth.err.weakPassword";
  if (code.includes("invalid-email")) return "auth.err.invalidEmail";
  if (code.includes("too-many-requests")) return "auth.err.tooMany";
  if (code.includes("network")) return "auth.err.network";
  if (/api-key|configuration-not-found/.test(code)) return "auth.err.config";
  return "auth.err.generic";
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-bg p-4">
      <div className="fixed right-3 top-3 flex items-center gap-2"><LanguageSwitcher /><ThemeSwitcher /></div>
      <div className="card w-full max-w-md p-6">{children}</div>
    </div>
  );
}

function Brand() {
  const { t } = useT();
  return (
    <div className="mb-5 flex items-center gap-3">
      <Logo size={40} />
      <div>
        <div className="text-lg font-bold text-fg">{t("app.name")}</div>
        <div className="text-sm text-muted">{t("app.tagline")}</div>
      </div>
    </div>
  );
}

export function AuthPage() {
  const { t } = useT();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (mode === "register" && pw !== pw2) { setErr(t("auth.passwordMismatch")); return; }
    setBusy(true);
    try {
      if (mode === "login") await login(email.trim(), pw);
      else await register(name.trim(), email.trim(), pw);
    } catch (ex) {
      setErr(t(authErrorKey(ex)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <Brand />
      {!isFirebaseConfigured && (
        <div className="mb-4 flex gap-2 rounded-md border border-warning p-3 text-sm text-fg" role="alert">
          <ShieldAlert size={18} className="shrink-0 text-warning" /> {t("auth.err.config")}
        </div>
      )}
      <h1 className="mb-4 text-xl font-bold text-fg">{mode === "login" ? t("auth.login") : t("auth.register")}</h1>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === "register" && <TextInput label={t("auth.fullName")} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" maxLength={100} />}
        <TextInput label={t("auth.email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <TextInput label={t("auth.password")} type="password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        {mode === "register" && <TextInput label={t("auth.confirmPassword")} type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} required minLength={6} autoComplete="new-password" />}
        {mode === "register" && <p className="text-xs text-muted">{t("auth.registerNote")}</p>}
        {err && <p className="text-sm text-danger" role="alert">{err}</p>}
        <button className="btn btn-primary w-full" disabled={busy || !isFirebaseConfigured}>{mode === "login" ? t("auth.login") : t("auth.createAccount")}</button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        {mode === "login" ? t("auth.noAccount") : t("auth.haveAccount")}{" "}
        <button className="font-semibold text-accent hover:underline" onClick={() => { setMode(mode === "login" ? "register" : "login"); setErr(""); }}>
          {mode === "login" ? t("auth.registerNow") : t("auth.loginNow")}
        </button>
      </p>
    </Shell>
  );
}

/** Hiển thị khi tài khoản chưa được duyệt / bị từ chối / bị khóa. Không tải bất kỳ dữ liệu nghiệp vụ nào. */
export function PendingPage() {
  const { t } = useT();
  const { profile, user, logout } = useAuth();
  const status = profile?.status ?? "pending";
  const cfg = {
    pending: { icon: Clock, title: "pending.title", body: "pending.body", color: "text-warning" },
    active: { icon: Clock, title: "pending.title", body: "pending.body", color: "text-warning" },
    rejected: { icon: Ban, title: "pending.rejectedTitle", body: "pending.rejectedBody", color: "text-danger" },
    disabled: { icon: Ban, title: "pending.disabledTitle", body: "pending.disabledBody", color: "text-danger" },
  }[status] as { icon: typeof Clock; title: TranslationKey; body: TranslationKey; color: string };
  const Icon = cfg.icon;
  return (
    <Shell>
      <Brand />
      <div className="flex flex-col items-center gap-3 text-center">
        <Icon size={40} className={cfg.color} />
        <h1 className="text-xl font-bold text-fg">{t(cfg.title)}</h1>
        <p className="text-muted">{t(cfg.body)}</p>
        <p className="text-xs text-muted">{t("pending.signedInAs", { email: user?.email ?? "" })}</p>
        <button className="btn btn-secondary" onClick={() => void logout()}>{t("header.logout")}</button>
      </div>
    </Shell>
  );
}
