import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Pencil, Plus, Search, Trash2, User as UserIcon } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { can } from "@/core/permissions";
import { errorMessage } from "@/core/errors";
import { displayDate } from "@/core/dates";
import { EmptyState, ErrorState, LoadingState, PageHeader, ProgressBar } from "@/components/ui/Display";
import type { Project } from "@/types";
import { ProjectFormModal } from "./ProjectFormModal";
import { createProject, deleteProject, duplicateProject, saveSiteImage, updateProject } from "./data";
import { invalidateSiteImage, loadSiteImage } from "./shared";
import { projectState } from "./progress";

function Thumb({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; void loadSiteImage(id).then((v) => on && setSrc(v)); return () => { on = false; }; }, [id]);
  return src ? <img src={src} alt="" className="h-28 w-full object-cover" loading="lazy" /> : <div className="h-28 w-full bg-bg-2" />;
}

export default function ProjectsPage() {
  const { t } = useT();
  const nav = useNavigate();
  const { profile } = useAuth();
  const { projects, loading, error, select } = useProjects();
  const { toast, confirm } = useFeedback();
  const [q, setQ] = useState("");
  const [modal, setModal] = useState<{ project?: Project } | null>(null);
  const actor = { uid: profile!.uid, name: profile!.name };
  const canCreate = can(profile?.role, "project.create");
  const canEdit = can(profile?.role, "project.edit");
  const canDelete = can(profile?.role, "project.delete");

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return k ? projects.filter((p) => p.name.toLowerCase().includes(k) || (p.location ?? "").toLowerCase().includes(k)) : projects;
  }, [projects, q]);

  const save = async (form: Parameters<React.ComponentProps<typeof ProjectFormModal>["onSave"]>[0], image: string | null | undefined) => {
    if (modal?.project) {
      await updateProject(modal.project.id, form, actor, form.name);
      if (image !== undefined) { await saveSiteImage(modal.project.id, image); invalidateSiteImage(modal.project.id); }
    } else {
      const id = await createProject(form, actor);
      if (image) await saveSiteImage(id, image);
      select(id);
    }
  };

  const remove = async (p: Project) => {
    if (!(await confirm({ message: t("common.deleteConfirm", { name: p.name }), danger: true, confirmLabel: t("common.delete") }))) return;
    try { await deleteProject(p, actor); } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
  };
  const dup = async (p: Project) => {
    try { await duplicateProject(p, t("project.duplicateSuffix"), actor); toast("success", t("project.duplicateDone")); }
    catch (e) { console.warn(e); toast("error", t("common.error")); }
  };

  const stateBadge = (p: Project) => {
    const s = projectState(p.summary);
    return s === "done" ? <span className="badge badge-success">{t("project.statusDone")}</span>
      : s === "inProgress" ? <span className="badge badge-warning">{t("project.statusInProgress")}</span>
      : <span className="badge badge-muted">{t("project.statusNotStarted")}</span>;
  };

  return (
    <>
      <PageHeader title={t("project.title")} actions={canCreate && <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> {t("project.create")}</button>} />
      <div className="relative mb-4 max-w-md">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="ctl !pl-9" placeholder={t("project.search")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("common.search")} />
      </div>
      {loading ? <LoadingState /> : error ? <ErrorState /> : list.length === 0 ? <div className="card"><EmptyState text={t("project.empty")} /></div> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((p) => (
            <div key={p.id} className="card flex flex-col overflow-hidden">
              <button className="text-left" onClick={() => { select(p.id); nav(`/projects/${p.id}`); }} aria-label={`${t("project.open")}: ${p.name}`}>
                <Thumb id={p.id} />
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-fg">{p.name}</h3>
                    {stateBadge(p)}
                  </div>
                  {p.location && <div className="mt-0.5 truncate text-xs text-muted">{p.location}</div>}
                  <div className="mt-2 flex items-center gap-1 text-xs text-muted"><UserIcon size={12} /> {t("project.manager.short")}: <b className="text-fg">{p.manager || "—"}</b>{p.startDateSite && <span className="ml-auto">{displayDate(p.startDateSite)}</span>}</div>
                  <div className="mt-2 flex items-center gap-2">
                    <ProgressBar pct={p.summary?.pctAvg ?? 0} />
                    <span className="w-12 text-right text-xs font-semibold tabular-nums text-fg">{(p.summary?.pctAvg ?? 0).toFixed(0)}%</span>
                  </div>
                </div>
              </button>
              {(canEdit || canCreate || canDelete) && (
                <div className="mt-auto flex justify-end gap-1 border-t border-line px-2 py-1.5">
                  {canEdit && <button className="icon-btn" title={t("common.edit")} aria-label={t("common.edit")} onClick={() => setModal({ project: p })}><Pencil size={15} /></button>}
                  {canCreate && <button className="icon-btn" title={t("project.duplicate")} aria-label={t("project.duplicate")} onClick={() => void dup(p)}><Copy size={15} /></button>}
                  {canDelete && <button className="icon-btn text-danger" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => void remove(p)}><Trash2 size={15} /></button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {modal && <ProjectFormModal project={modal.project} onClose={() => setModal(null)} onSave={save} />}
    </>
  );
}
