import { useEffect, useMemo, useState } from "react";
import { FileDown, Plus, Save, X } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { EmptyState, ErrorState, LoadingState, ProgressBar } from "@/components/ui/Display";
import { Select, TextInput } from "@/components/ui/Form";
import type { TranslationKey } from "@/i18n";
import type { Actor } from "@/core/activity";
import { getChecklist, saveChecklist } from "./data";
import { CHECKLIST_ITEM_IDS, checklistFromSaved, checklistToPayload, clStats, emptyChecklist, getMachineDayLog, safeFileName } from "./logic";
import { ChecklistDocument, type PrintCtx } from "./PrintDocs";
import type { ChecklistDraft, DrillMachine } from "./types";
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
  const otherDone = draft.otherEnabled && stats.otherDone;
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
            <div className="space-y-2">
              {CHECKLIST_ITEM_IDS.map((id, i) => {
                const done = !!draft.items[id];
                return (
                  <label key={id} className={`${rowCls(done)} ${dis ? "" : "cursor-pointer"}`}>
                    <input type="checkbox" className={cbCls} checked={done} disabled={dis} onChange={(e) => change((d) => ({ ...d, items: { ...d.items, [id]: e.target.checked } }))} />
                    <span className="w-6 shrink-0 text-center text-muted">{i + 1}</span>
                    <span className={`flex-1 ${done ? "text-muted" : "text-fg"}`}>{t(`drillLog.cl.item.${id}` as TranslationKey)}</span>
                    <StatusBadge done={done} />
                  </label>
                );
              })}
              <label className={`${rowCls(otherDone)} ${dis ? "" : "cursor-pointer"}`}>
                <input type="checkbox" className={cbCls} checked={draft.otherEnabled} disabled={dis}
                  onChange={(e) => change((d) => ({ ...d, otherEnabled: e.target.checked, custom: e.target.checked && !d.custom.length ? [{ text: "", done: false }] : d.custom }))} />
                <span className="w-6 shrink-0 text-center text-muted">{CHECKLIST_ITEM_IDS.length + 1}</span>
                <span className="flex-1 text-fg">{t("drillLog.cl.other")}</span>
                <StatusBadge done={otherDone} />
              </label>
              {draft.otherEnabled && (
                <div className="space-y-2 pl-4 sm:pl-10">
                  {draft.custom.map((c, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input type="checkbox" className={cbCls} checked={c.done} disabled={dis} aria-label={t("drillLog.cl.done")}
                        onChange={(e) => change((d) => ({ ...d, custom: d.custom.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)) }))} />
                      <input className="ctl" value={c.text} disabled={dis} placeholder={t("drillLog.cl.enterTask")}
                        onChange={(e) => change((d) => ({ ...d, custom: d.custom.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) }))} />
                      {!dis && (
                        <button type="button" className="icon-btn shrink-0" title={t("drillLog.cl.removeTask")} aria-label={t("drillLog.cl.removeTask")}
                          onClick={() => change((d) => { const custom = d.custom.filter((_, j) => j !== i); return { ...d, custom: custom.length ? custom : [{ text: "", done: false }] }; })}><X size={16} /></button>
                      )}
                    </div>
                  ))}
                  {!dis && <button type="button" className="btn btn-ghost btn-sm" onClick={() => change((d) => ({ ...d, custom: [...d.custom, { text: "", done: false }] }))}><Plus size={14} /> {t("drillLog.cl.addTask")}</button>}
                </div>
              )}
            </div>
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
