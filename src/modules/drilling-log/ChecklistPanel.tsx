import { useEffect, useMemo, useState } from "react";
import { ChevronDown, FileDown, ListPlus, Plus, Save, X } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { EmptyState, ErrorState, LoadingState, ProgressBar } from "@/components/ui/Display";
import { Select, TextInput } from "@/components/ui/Form";
import type { TranslationKey } from "@/i18n";
import type { Actor } from "@/core/activity";
import { getChecklist, saveChecklist } from "./data";
import { CHECKLIST_PRESETS, checklistFromSaved, checklistToPayload, clStats, emptyChecklist, getMachineDayLog, newTaskId, presetKey, safeFileName, taskText, togglePreset } from "./logic";
import { ChecklistDocument, type PrintCtx } from "./PrintDocs";
import type { ChecklistDraft, ChecklistTask, DrillMachine } from "./types";
import type { ReactNode } from "react";

interface Props {
  projectId: string; machines: DrillMachine[]; dKey: string; writable: boolean; actor: Actor;
  ctx: PrintCtx; onDirty: (d: boolean) => void; confirmDiscard: () => Promise<boolean>;
  runPdf: (node: ReactNode, filename: string) => Promise<void>;
}

function StatusBadge({ done }: { done: boolean }) {
  const { t } = useT();
  return <span className={`badge ${done ? "badge-success" : "badge-muted"} shrink-0`}>{done ? t("drillLog.cl.done") : t("drillLog.cl.pending")}</span>;
}

/** Check list công việc: 1 tài liệu cố định `{machineId}_{dKey}`, đọc 1 lần theo ID, lưu merge. Team = máy khoan. */
export function ChecklistPanel({ projectId, machines, dKey, writable, actor, ctx, onDirty, confirmDiscard, runPdf }: Props) {
  const { t } = useT();
  const { toast } = useFeedback();
  const [selId, setSelId] = useState("");
  const machineId = machines.some((m) => m.id === selId) ? selId : machines[0]?.id ?? "";
  const machine = machines.find((m) => m.id === machineId) ?? null;

  const [draft, setDraft] = useState<ChecklistDraft>(emptyChecklist());
  const [exists, setExists] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [pickOpen, setPickOpen] = useState(false);

  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);

  // Chỉ nạp lại khi đổi dự án / máy (team) / ngày — snapshot máy khoan không làm mất phần đang gõ dở.
  useEffect(() => {
    if (!machineId) return;
    let stale = false;
    setStatus("loading");
    getChecklist(projectId, machineId, dKey).then((saved) => {
      if (stale) return;
      setDraft(checklistFromSaved(saved)); setExists(!!saved); setDirty(false); setStatus("ready");
    }).catch((e) => { if (stale) return; console.warn(e); setStatus("error"); });
    return () => { stale = true; };
  }, [projectId, machineId, dKey, reload]);

  const stats = useMemo(() => clStats(draft), [draft]);
  const info = machine ? getMachineDayLog(machine, dKey).data : {};
  const change = (fn: (d: ChecklistDraft) => ChecklistDraft) => { setDraft(fn); setDirty(true); };

  if (!machines.length) return <div className="card"><EmptyState text={t("drillLog.cl.noTeams")} /></div>;

  const pickTeam = async (id: string) => {
    if (id === machineId) return;
    if (dirty && !(await confirmDiscard())) return;
    setSelId(id);
  };

  const save = async () => {
    if (!machine || busy) return;
    setBusy(true);
    try {
      const payload = checklistToPayload(draft);
      await saveChecklist(projectId, machine, dKey, payload, actor, !exists);
      setDraft(checklistFromSaved(payload)); setExists(true); setDirty(false);
      toast("success", t("drillLog.cl.savedToast"));
    } catch (e) { console.warn(e); toast("error", t("drillLog.saveError")); } finally { setBusy(false); }
  };

  const exportPdf = async () => {
    if (!machine) return;
    setPdfBusy(true);
    try {
      await runPdf(<ChecklistDocument c={ctx} machine={machine} dKey={dKey} operator={info.operator || ""} engineer={info.engineer || ""} draft={draft} />,
        `Checklist-${safeFileName(ctx.preparedBy)}-${dKey}.pdf`);
    } catch (e) { console.warn(e); toast("error", t("common.error")); } finally { setPdfBusy(false); }
  };

  const dis = !writable;
  const complete = stats.total > 0 && stats.done === stats.total;
  const text = (x: ChecklistTask) => taskText(x, t as never);
  const patch = (id: string, p: Partial<ChecklistTask>) => change((d) => ({ tasks: d.tasks.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const allOn = CHECKLIST_PRESETS.every((p) => draft.tasks.some((x) => x.preset === p));
  const rowCls = (done: boolean) => `flex items-center gap-3 rounded-md border border-line px-3 py-2.5 ${done ? "bg-bg-2" : "bg-card"}`;
  const cbCls = "h-5 w-5 shrink-0 accent-[var(--c-accent)]";

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <h2 className="mb-3 text-lg font-semibold text-fg">{t("drillLog.cl.title")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label={t("drillLog.cl.selectTeam")} value={machineId} onChange={(e) => void pickTeam(e.target.value)}>
            {machines.map((m) => <option key={m.id} value={m.id}>{m.name || "—"}</option>)}
          </Select>
          <TextInput label={t("drillLog.f.operator")} value={info.operator || ""} placeholder="—" disabled readOnly />
          <TextInput label={t("drillLog.cl.engineer")} value={info.engineer || ""} placeholder="—" disabled readOnly />
          <TextInput label={t("drillLog.cl.preparedBy")} value={ctx.preparedBy} disabled readOnly />
        </div>
      </div>

      <div className="card p-4">
        <h3 className="mb-3 font-semibold text-fg">{t("drillLog.cl.today")}</h3>
        {status === "loading" && <LoadingState />}
        {status === "error" && <ErrorState text={t("drillLog.cl.loadError")} onRetry={() => setReload((n) => n + 1)} />}
        {status === "ready" && (
          <>
            <div className="mb-3">
              <div className={`mb-1 flex flex-wrap justify-between gap-2 text-sm font-semibold ${complete ? "text-success" : "text-fg"}`}>
                <span>{t("drillLog.cl.progress")}</span>
                <span>{complete ? "✓ " : ""}{stats.done}/{stats.total} {t("drillLog.cl.done")} — {stats.pct}%</span>
              </div>
              <ProgressBar pct={stats.pct} />
            </div>
            {draft.tasks.length === 0 && <p className="mb-3 text-sm text-muted">{t("drillLog.cl.empty")}</p>}
            <div className="space-y-2">
              {draft.tasks.map((x, i) => (
                <div key={x.id} className={rowCls(x.done)}>
                  <input type="checkbox" className={cbCls} checked={x.done} disabled={dis} aria-label={t("drillLog.cl.done")} onChange={(e) => patch(x.id, { done: e.target.checked })} />
                  <span className="w-6 shrink-0 text-center text-muted">{i + 1}</span>
                  <input className={`ctl min-w-0 flex-1 ${x.done ? "text-muted" : ""}`} value={text(x)} disabled={dis} placeholder={t("drillLog.cl.enterTask")}
                    onChange={(e) => (e.target.value ? patch(x.id, { text: e.target.value }) : change((d) => ({ tasks: d.tasks.map((y) => (y.id === x.id ? { id: y.id, text: "", done: y.done } : y)) })))}
                    onBlur={() => { if (x.preset && x.text && x.text.trim() === t(presetKey(x.preset) as never)) patch(x.id, { text: "" }); }} />
                  <span className="hidden sm:inline"><StatusBadge done={x.done} /></span>
                  {!dis && (
                    <button type="button" className="icon-btn shrink-0" title={t("drillLog.cl.removeTask")} aria-label={t("drillLog.cl.removeTask")}
                      onClick={() => change((d) => ({ tasks: d.tasks.filter((y) => y.id !== x.id) }))}><X size={16} /></button>
                  )}
                </div>
              ))}
            </div>
            {!dis && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-secondary btn-sm" aria-expanded={pickOpen} onClick={() => setPickOpen((v) => !v)}>
                    <ListPlus size={15} /> {t("drillLog.cl.pick")} <ChevronDown size={14} className={`transition-transform ${pickOpen ? "rotate-180" : ""}`} />
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => change((d) => ({ tasks: [...d.tasks, { id: newTaskId(), text: "", done: false }] }))}><Plus size={14} /> {t("drillLog.cl.addTask")}</button>
                </div>
                {pickOpen && (
                  <div className="rounded-md border border-line bg-card p-2">
                    <div className="grid gap-1 sm:grid-cols-2">
                      {CHECKLIST_PRESETS.map((p) => (
                        <label key={p} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-bg-2">
                          <input type="checkbox" className="h-4 w-4 shrink-0 accent-[var(--c-accent)]" checked={draft.tasks.some((x) => x.preset === p)} onChange={(e) => change((d) => togglePreset(d, p, e.target.checked))} />
                          <span>{t(presetKey(p) as never)}</span>
                        </label>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => change((d) => CHECKLIST_PRESETS.reduce((acc, p) => togglePreset(acc, p, !allOn), d))}>{allOn ? t("drillLog.cl.clearAll") : t("drillLog.cl.selectAll")}</button>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickOpen(false)}>{t("drillLog.done")}</button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <p className={`mt-3 text-sm ${dirty ? "text-warning" : "text-muted"}`} aria-live="polite">
              {dirty ? t("drillLog.cl.dirty") : exists ? t("drillLog.cl.saved") : t("drillLog.cl.notSaved")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {writable && <button className="btn btn-primary" onClick={() => void save()} disabled={busy}><Save size={16} /> {t("common.save")}</button>}
              <button className="btn btn-secondary" onClick={() => void exportPdf()} disabled={pdfBusy}><FileDown size={16} /> {pdfBusy ? t("drillLog.exporting") : t("drillLog.exportPdf")}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
