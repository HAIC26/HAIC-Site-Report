import { NavLink } from "react-router-dom";
import { BookOpen, Coins, Drill, FileText, FolderKanban, History, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Package, Settings, Tags, X, type LucideIcon } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import type { TranslationKey } from "@/i18n";

export interface NavItem { to: string; key: TranslationKey; icon: LucideIcon; soon?: boolean }

/** Danh sách module — thêm module mới chỉ cần thêm 1 dòng ở đây + 1 route trong routes.tsx. */
export const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard },
  { to: "/projects", key: "nav.projects", icon: FolderKanban },
  { to: "/daily-report", key: "nav.dailyReport", icon: FileText },
  { to: "/drilling-log", key: "nav.drillingLog", icon: Drill },
  { to: "/equipment", key: "nav.equipment", icon: Package },
  { to: "/drilling-team", key: "nav.drillingTeam", icon: Coins },
  { to: "/materials", key: "nav.materials", icon: Tags },
  { to: "/guide", key: "nav.guide", icon: BookOpen },
  { to: "/activity", key: "nav.activityLog", icon: History },
  { to: "/settings", key: "nav.settings", icon: Settings },
];

interface Props { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onCloseMobile: () => void; pendingCount: number }

export function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile, pendingCount }: Props) {
  const { t } = useT();
  const width = collapsed ? "lg:w-[var(--w-sidebar-collapsed)]" : "lg:w-[var(--w-sidebar)]";

  const list = (compact: boolean) => (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-2" aria-label="Main">
      {NAV_ITEMS.map(({ to, key, icon: Icon, soon }) => (
        <NavLink key={to} to={to} onClick={onCloseMobile} title={compact ? t(key) : undefined}
          className={({ isActive }) =>
            `relative flex h-10 items-center gap-3 rounded-md px-3 font-medium ${compact ? "justify-center !px-0" : ""} ${isActive ? "bg-accent-soft text-accent" : "text-fg hover:bg-hover"}`}>
          <Icon size={19} className="shrink-0" />
          {!compact && <span className="truncate">{t(key)}</span>}
          {!compact && soon && <span className="badge badge-muted ml-auto">{t("nav.comingSoon")}</span>}
          {to === "/settings" && pendingCount > 0 && (
            <span className={`badge badge-danger ${compact ? "absolute right-1 top-1 !px-1.5" : "ml-auto"}`} aria-label={`${pendingCount}`}>{pendingCount}</span>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <>
      {/* Desktop / laptop */}
      <aside className={`sticky top-header hidden h-[calc(100vh-var(--h-header))] shrink-0 flex-col border-r border-line bg-[var(--c-sidebar-bg)] lg:flex ${width} no-print`}>
        {list(collapsed)}
        <button className="m-2 flex h-9 items-center justify-center gap-2 rounded-md text-muted hover:bg-hover" onClick={onToggle}
          aria-label={collapsed ? t("nav.expand") : t("nav.collapse")} title={collapsed ? t("nav.expand") : t("nav.collapse")}>
          {collapsed ? <PanelLeftOpen size={18} /> : <><PanelLeftClose size={18} /><span className="text-sm">{t("nav.collapse")}</span></>}
        </button>
      </aside>

      {/* Mobile / tablet: ngăn kéo */}
      {mobileOpen && (
        <div className="fixed inset-0 z-drawer lg:hidden no-print" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="absolute left-0 top-0 flex h-full w-[min(82vw,280px)] flex-col bg-[var(--c-sidebar-bg)] shadow-pop">
            <div className="flex h-header items-center justify-between border-b border-line px-3">
              <span className="font-bold text-fg">{t("app.name")}</span>
              <button className="icon-btn" onClick={onCloseMobile} aria-label={t("common.close")}><X size={18} /></button>
            </div>
            {list(false)}
          </aside>
        </div>
      )}
    </>
  );
}
