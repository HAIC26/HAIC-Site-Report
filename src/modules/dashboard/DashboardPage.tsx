import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Plus, UserRound } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { can } from "@/core/permissions";
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar, StatCard } from "@/components/ui/Display";
import { projectState } from "@/modules/projects/progress";
import type { Project } from "@/types";

function ProjectRow({ p, onOpen }: { p: Project; onOpen: () => void }) {
  const { t } = useT();
  const pct = p.summary?.pctAvg ?? 0;
  return (
    <button onClick={onOpen} className="card flex w-full flex-col gap-2 p-3 text-left hover:bg-hover">
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-fg">{p.name}</span>
        <span className="text-sm font-bold tabular-nums text-accent">{pct.toFixed(0)}%</span>
      </div>
      <ProgressBar pct={pct} />
      <div className="flex justify-between text-xs text-muted">
        <span>{t("project.manager.short")}: {p.manager || "—"}</span>
        <span>{p.summary ? `${p.summary.itemsDone}/${p.summary.itemsTotal}` : t("dash.noSummary")}</span>
      </div>
    </button>
  );
}

/** Dashboard chỉ dùng số liệu `summary` đã lưu trên tài liệu dự án — KHÔNG tải hố khoan/hạng mục của từng dự án. */
export default function DashboardPage() {
  const { t } = useT();
  const nav = useNavigate();
  const { profile } = useAuth();
  const { projects, loading, error, select } = useProjects();

  const stats = useMemo(() => {
    const by = { done: [] as Project[], inProgress: [] as Project[], notStarted: [] as Project[] };
    projects.forEach((p) => by[projectState(p.summary)].push(p));
    const avg = projects.length ? projects.reduce((a, p) => a + Math.min(100, p.summary?.pctAvg ?? 0), 0) / projects.length : 0;
    const itemsDone = projects.reduce((a, p) => a + (p.summary?.itemsDone ?? 0), 0);
    const itemsTotal = projects.reduce((a, p) => a + (p.summary?.itemsTotal ?? 0), 0);
    const attention = [...by.inProgress, ...by.notStarted].filter((p) => p.summary?.itemsTotal).sort((a, b) => (a.summary!.pctAvg - b.summary!.pctAvg)).slice(0, 5);
    const mgr = new Map<string, number>();
    projects.forEach((p) => { const k = (p.manager || "—").trim() || "—"; mgr.set(k, (mgr.get(k) ?? 0) + 1); });
    return { by, avg, itemsDone, itemsTotal, attention, mgr: [...mgr.entries()].sort((a, b) => b[1] - a[1]) };
  }, [projects]);

  const open = (p: Project) => { select(p.id); nav(`/projects/${p.id}`); };

  return (
    <>
      <PageHeader title={t("dash.title")} actions={can(profile?.role, "project.create") && <Link className="btn btn-primary" to="/projects"><Plus size={16} /> {t("project.create")}</Link>} />
      {loading ? <LoadingState /> : error ? <ErrorState /> : projects.length === 0 ? <div className="card"><EmptyState text={t("project.empty")} /></div> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard value={projects.length} label={t("dash.totalProjects")} />
            <StatCard value={`${stats.avg.toFixed(1)}%`} label={t("dash.avgProgress")} tone="teal" />
            <StatCard value={stats.by.done.length} label={t("dash.completed")} tone="success" />
            <StatCard value={stats.by.inProgress.length} label={t("dash.inProgress")} tone="warning" />
            <StatCard value={stats.by.notStarted.length} label={t("dash.notStarted")} tone="danger" />
            <StatCard value={`${stats.itemsDone}/${stats.itemsTotal}`} label={t("dash.itemsDone")} />
          </div>
          <p className="-mt-2 text-xs text-muted">{t("dash.avgNote")}</p>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card p-4">
              <h2 className="mb-3 flex items-center gap-2 font-semibold text-fg"><AlertTriangle size={16} className="text-warning" /> {t("dash.attention")}</h2>
              {stats.attention.length === 0 ? <p className="text-sm text-muted">{t("common.noData")}</p> : (
                <div className="flex flex-wrap gap-2">
                  {stats.attention.map((p) => (
                    <button key={p.id} onClick={() => open(p)} className="badge badge-warning !px-3 !py-1.5 hover:brightness-110">{p.name} — {p.summary!.pctAvg.toFixed(0)}%</button>
                  ))}
                </div>
              )}
            </section>
            <section className="card p-4">
              <h2 className="mb-3 flex items-center gap-2 font-semibold text-fg"><UserRound size={16} className="text-accent" /> {t("dash.byManager")}</h2>
              <div className="flex flex-wrap gap-2">{stats.mgr.map(([name, n]) => <span key={name} className="badge badge-info !px-3 !py-1.5">{name}: {n}</span>)}</div>
            </section>
          </div>

          <section>
            <h2 className="mb-2 font-semibold text-fg">{t("dash.activeProjects")}</h2>
            {[...stats.by.inProgress, ...stats.by.notStarted].length === 0 ? <p className="text-sm text-muted">{t("common.noData")}</p> : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[...stats.by.inProgress, ...stats.by.notStarted].slice(0, 6).map((p) => <ProjectRow key={p.id} p={p} onOpen={() => open(p)} />)}</div>
            )}
          </section>
          {stats.by.done.length > 0 && (
            <section>
              <h2 className="mb-2 font-semibold text-fg">{t("dash.completedProjects")}</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{stats.by.done.map((p) => <ProjectRow key={p.id} p={p} onOpen={() => open(p)} />)}</div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
