import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Menu, User as UserIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { LanguageSwitcher, ThemeSwitcher } from "./Switchers";

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="12" fill="var(--c-accent)" />
      <path d="M14 44V20h6v9h10v-9h6v24h-6v-10H20v10z" fill="#fff" />
      <path d="M42 44l6-24 6 24z" fill="#fff" opacity=".7" />
    </svg>
  );
}

export function ProjectSelector() {
  const { t } = useT();
  const { projects, selectedId, select } = useProjects();
  return (
    <div className="flex min-w-0 items-center gap-2">
      <label htmlFor="hdr-project" className="hidden text-xs font-semibold uppercase tracking-wide text-head-fg opacity-70 xl:block">{t("header.currentProject")}</label>
      <select id="hdr-project" value={selectedId ?? ""} onChange={(e) => select(e.target.value)} disabled={projects.length === 0}
        className="h-8 w-full min-w-0 max-w-[260px] truncate rounded-md border border-white/20 bg-white/10 px-2 text-sm font-semibold text-head-fg sm:max-w-[320px]"
        aria-label={t("header.selectProject")}>
        {projects.length === 0 && <option value="">{t("header.noProject")}</option>}
        {projects.map((p) => <option key={p.id} value={p.id} className="text-fg bg-card">{p.name}</option>)}
      </select>
    </div>
  );
}

export function UserMenu() {
  const { t } = useT();
  const { profile, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  if (!profile) return null;
  return (
    <div className="relative" ref={ref}>
      <button className="btn btn-head btn-sm !px-2" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold" style={{ color: "var(--c-on-accent)" }}>
          {(profile.name || "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden max-w-[120px] truncate sm:block">{profile.name}</span>
        <ChevronDown size={14} className="hidden sm:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-drawer mt-1 w-56 rounded-md border border-line bg-card p-1 text-fg shadow-pop">
          <div className="border-b border-line px-3 py-2">
            <div className="truncate font-semibold">{profile.name}</div>
            <div className="truncate text-xs text-muted">{profile.email}</div>
            <div className="mt-1"><span className="badge badge-info">{t(`role.${profile.role}`)}</span></div>
          </div>
          <button role="menuitem" className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-hover" onClick={() => { setOpen(false); nav("/settings"); }}>
            <UserIcon size={16} /> {t("header.profile")}
          </button>
          <button role="menuitem" className="flex w-full items-center gap-2 rounded px-3 py-2 text-left hover:bg-hover" onClick={() => void logout()}>
            <LogOut size={16} /> {t("header.logout")}
          </button>
        </div>
      )}
    </div>
  );
}

export function AppHeader({ onMenu }: { onMenu: () => void }) {
  const { t } = useT();
  return (
    <header className="sticky top-0 z-header flex h-header items-center gap-3 bg-head-bg px-3 text-head-fg no-print">
      <button className="btn btn-head btn-sm !px-2 lg:hidden" onClick={onMenu} aria-label={t("nav.openMenu")}><Menu size={18} /></button>
      <div className="flex shrink-0 items-center gap-2">
        <Logo />
        <div className="hidden leading-tight sm:block">
          <div className="font-bold tracking-wide">{t("app.name")}</div>
          <div className="text-[11px] text-head-fg opacity-70">{t("app.tagline")}</div>
        </div>
      </div>
      <div className="mx-1 min-w-0 flex-1 sm:mx-4"><ProjectSelector /></div>
      <div className="flex shrink-0 items-center gap-2">
        <LanguageSwitcher variant="head" />
        <ThemeSwitcher variant="head" />
        <UserMenu />
      </div>
    </header>
  );
}
