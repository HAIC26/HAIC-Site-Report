import { useState } from "react";
import { PdfThemeSelect } from "@/theme/PdfThemeSelect";
import { limit, orderBy } from "firebase/firestore";
import { Copy, Download, PackageCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/Display";
import { useCollection } from "@/lib/useFirestore";
import { dateKey } from "@/core/dates";
import { safeFileName } from "@/modules/daily-report/export";
import type { Project } from "@/types";
import { CheckinForm } from "./CheckinForm";
import { CheckoutForm } from "./CheckoutForm";
import { deleteLog, getLatestLog } from "./data";
import { checkinTotals, draftFromLog, itemLabel, repeatItems, timeLabel } from "./logic";
import { RepeatModal } from "./RepeatModal";
import type { DraftItem, EquipmentLog } from "./types";
import { usePdfExport } from "./usePdfExport";

const PAGE = 30;
type View = { k: "list" } | { k: "form"; logId: string | null; draft: DraftItem[] } | { k: "checkin"; log: EquipmentLog };
interface Props { project: Project; writable: boolean; isAdmin: boolean; actor: { uid: string; name: string }; onEditing: (v: boolean) => void }

export function LogsTab({ project, writable, isAdmin, actor, onEditing }: Props) {
  const { t, lang } = useT();
  const { toast, confirm } = useFeedback();
  const { projects } = useProjects();
  const [n, setN] = useState(PAGE);
  const [view, setViewRaw] = useState<View>({ k: "list" });
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [repeatBusy, setRepeatBusy] = useState(false);
  const pdf = usePdfExport();
  const logs = useCollection<EquipmentLog>(`projects/${project.id}/equipmentLogs`, [orderBy("createdAt", "desc"), limit(n)], [n]);
  const setView = (v: View) => { setViewRaw(v); onEditing(v.k !== "list"); };

  const repeat = async (p: Project) => {
    setRepeatBusy(true);
    try {
      const prev = await getLatestLog(p.id);
      if (!prev) { toast("info", t("equipment.repeatNone")); return; }
      setRepeatOpen(false);
      setView({ k: "form", logId: null, draft: repeatItems(prev.items || [], lang) });
      toast("info", t("equipment.repeatLoaded", { name: p.name }));
    } catch (e) { console.warn(e); toast("error", t("equipment.saveError")); }
    finally { setRepeatBusy(false); }
  };

  const del = async (log: EquipmentLog) => {
    if (!(await confirm({ message: t("equipment.deleteConfirm"), danger: true, confirmLabel: t("common.delete") }))) return;
    try { await deleteLog(project.id, log.id, actor); } catch (e) { console.warn(e); toast("error", t("equipment.saveError")); }
  };

  const exportOne = async (kind: "checkout" | "checkin", log: EquipmentLog) => {
    const ok = await pdf.run(`${kind}:${log.id}`, (company) => ({ kind, project, log, company, preparedBy: actor.name, lang, t }),
      `${safeFileName(project.name)}_${kind === "checkout" ? "xuatkho" : "nhapkho"}_${dateKey()}.pdf`);
    if (!ok) toast("error", t("equipment.exportFailed"));
  };

  if (view.k === "form") return <CheckoutForm projectId={project.id} editingLogId={view.logId} initial={view.draft} actor={actor} onDone={() => setView({ k: "list" })} onCancel={() => setView({ k: "list" })} />;
  if (view.k === "checkin") return <CheckinForm projectId={project.id} log={view.log} actor={actor} onDone={() => setView({ k: "list" })} onCancel={() => setView({ k: "list" })} />;

  return (
    <div className="space-y-3">
      {writable && (
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => setView({ k: "form", logId: null, draft: [] })}><Plus size={16} /> {t("equipment.new")}</button>
          <PdfThemeSelect />
          <button className="btn btn-secondary" onClick={() => setRepeatOpen(true)} disabled={!projects.length}><Copy size={16} /> {t("equipment.repeat")}</button>
        </div>
      )}
      {logs.loading ? <LoadingState /> : logs.error ? <ErrorState text={t("equipment.loadError")} /> : logs.data.length === 0 ? <EmptyState text={t("equipment.empty")} /> : (
        <>
          {logs.data.map((log) => {
            const items = log.items || [];
            const done = !!log.checkin;
            const preview = items.slice(0, 3).map((it) => itemLabel(it, lang)).join(", ") + (items.length > 3 ? "…" : "");
            const tot = done ? checkinTotals(log.checkin?.items || []) : null;
            return (
              <div key={log.id} className="card space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-fg">{timeLabel(log.createdAt, lang)} · {t("equipment.itemsCount", { n: items.length })}</h3>
                  <span className={`badge ${done ? "badge-success" : "badge-warning"}`}>{t(done ? "equipment.checkedIn" : "equipment.notCheckedIn")}</span>
                </div>
                <div className="text-sm text-muted">{preview || "—"}</div>
                {tot && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg">
                    <span>{t("equipment.totalIssued")}: <b>{tot.issued}</b></span><span>{t("equipment.totalReturned")}: <b>{tot.returned}</b></span>
                    <span>{t("equipment.totalDamaged")}: <b>{tot.damaged}</b></span><span>{t("equipment.totalLost")}: <b>{tot.lost}</b></span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {writable && !done && <button className="btn btn-secondary btn-sm" onClick={() => setView({ k: "form", logId: log.id, draft: draftFromLog(items, lang) })}><Pencil size={14} /> {t("equipment.edit")}</button>}
                  {writable && <button className="btn btn-primary btn-sm" onClick={() => setView({ k: "checkin", log })}><PackageCheck size={14} /> {t(done ? "equipment.editCheckin" : "equipment.checkin")}</button>}
                  <button className="btn btn-secondary btn-sm" disabled={!!pdf.busy} onClick={() => void exportOne("checkout", log)}><Download size={14} /> {pdf.busy === `checkout:${log.id}` ? t("equipment.exporting") : t("equipment.pdfOut")}</button>
                  {done && <button className="btn btn-secondary btn-sm" disabled={!!pdf.busy} onClick={() => void exportOne("checkin", log)}><Download size={14} /> {pdf.busy === `checkin:${log.id}` ? t("equipment.exporting") : t("equipment.pdfIn")}</button>}
                  {isAdmin && <button className="btn btn-danger btn-sm" onClick={() => void del(log)}><Trash2 size={14} /> {t("common.delete")}</button>}
                </div>
              </div>
            );
          })}
          {logs.data.length >= n && <div className="text-center"><button className="btn btn-secondary" onClick={() => setN(n + PAGE)}>{t("equipment.loadMore")}</button></div>}
        </>
      )}
      {repeatOpen && <RepeatModal projects={projects} currentId={project.id} busy={repeatBusy} onPick={(p) => void repeat(p)} onClose={() => setRepeatOpen(false)} />}
      {pdf.node}
    </div>
  );
}
