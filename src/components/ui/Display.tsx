import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";

export function StatCard({ value, label, tone = "accent" }: { value: ReactNode; label: string; tone?: "accent" | "success" | "warning" | "danger" | "teal" }) {
  const color = { accent: "text-accent", success: "text-success", warning: "text-warning", danger: "text-danger", teal: "text-teal" }[tone];
  return (
    <div className="card px-4 py-3">
      <div className={`text-2xl font-bold tabular-nums ${color}`}>{value}</div>
      <div className="mt-0.5 text-sm text-muted">{label}</div>
    </div>
  );
}

export function ProgressBar({ pct, className = "" }: { pct: number; className?: string }) {
  const v = Math.max(0, Math.min(100, pct));
  const color = pct >= 100 ? "var(--c-success)" : pct >= 40 ? "var(--c-warning)" : "var(--c-danger)";
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-bg-2 ${className}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

export function PctBadge({ pct }: { pct: number }) {
  const tone = pct >= 100 ? "badge-success" : pct >= 40 ? "badge-warning" : "badge-danger";
  return <span className={`badge ${tone}`}>{pct.toFixed(1)}%</span>;
}

export function LoadingState({ label }: { label?: string }) {
  const { t } = useT();
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-muted" role="status">
      <Loader2 className="animate-spin" size={18} /> {label ?? t("common.loading")}
    </div>
  );
}

export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center text-muted">
      <Inbox size={28} />
      <p>{text}</p>
      {action}
    </div>
  );
}

export function ErrorState({ text, onRetry }: { text?: string; onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <AlertTriangle size={28} className="text-danger" />
      <p className="text-fg">{text ?? t("common.error")}</p>
      {onRetry && <button className="btn btn-secondary btn-sm" onClick={onRetry}>{t("common.retry")}</button>}
    </div>
  );
}

export function PageHeader({ title, actions, subtitle }: { title: string; actions?: ReactNode; subtitle?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-fg">{title}</h1>
        {subtitle && <div className="text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, compact }: { tabs: { id: T; label: string; icon?: ReactNode }[]; value: T; onChange: (v: T) => void; compact?: boolean }) {
  return (
    <div role="tablist" className="flex overflow-x-auto border-b border-line">
      {tabs.map((tb) => (
        <button key={tb.id} role="tab" aria-selected={value === tb.id} onClick={() => onChange(tb.id)}
          className={`flex shrink-0 items-center border-b-2 py-2.5 font-semibold transition-colors ${compact ? "gap-1 px-1.5 text-[13px]" : "gap-2 px-4"} ${value === tb.id ? "border-accent text-accent" : "border-transparent text-muted hover:text-fg"}`}>
          {tb.icon}{tb.label}
        </button>
      ))}
    </div>
  );
}
