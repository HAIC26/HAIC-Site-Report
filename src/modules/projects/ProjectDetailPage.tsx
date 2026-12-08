import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { orderBy } from "firebase/firestore";
import { ArrowLeft, ClipboardPaste, Eraser, Mountain, Pencil, Plus, Route, Trash2 } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { useCollection } from "@/lib/useFirestore";
import { can } from "@/core/permissions";
import { errorMessage } from "@/core/errors";
import { dateKey, displayDate } from "@/core/dates";
import { EmptyState, ErrorState, LoadingState, PageHeader, PctBadge, StatCard, Tabs } from "@/components/ui/Display";
import { DateInput, NumberInput, Select, TextArea, TextInput } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { parseBoreholePaste } from "@/lib/paste";
import { SURVEY_DEFAULT_UNITS, SURVEY_TYPES, type Borehole, type SurveyItem, type SurveyType } from "@/types";
import { buildRows, computeSummary, type ProgressRow } from "./progress";
import { surveyLabel, unitLabel, useSummarySync } from "./shared";
import * as data from "./data";

type Tab = "bh" | "sv";

/** Ô nhập khối lượng của ngày đang chọn: lưu khi rời ô hoặc nhấn Enter. */
function QtyInput({ value, disabled, label, onCommit }: { value: number; disabled: boolean; label: string; onCommit: (v: number | null) => void }) {
  const [draft, setDraft] = useState(value ? String(value) : "");
  useEffect(() => { setDraft(value ? String(value) : ""); }, [value]);
  const commit = () => {
    const s = draft.trim().replace(",", ".");
    if (s === "") { if (value) onCommit(null); return; }
    const n = Number(s);
    if (!Number.isFinite(n) || n < 0) { setDraft(value ? String(value) : ""); return; }
    if (n !== value) onCommit(n);
  };
  return <input className="ctl !h-8 w-24 text-right tabular-nums" inputMode="decimal" value={draft} disabled={disabled} aria-label={label}
    onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}

export default function ProjectDetailPage() {
  const { t } = useT();
  const { id = "" } = useParams();
  const { profile } = useAuth();
  const { projects, loading: pLoading } = useProjects();
  const { toast, confirm } = useFeedback();
  const project = projects.find((p) => p.id === id) ?? null;
  const writable = can(profile?.role, "data.write");
  const actor = { uid: profile!.uid, name: profile!.name };

  const [dKey, setDKey] = useState(dateKey());
  const [tab, setTab] = useState<Tab>("bh");
  const [q, setQ] = useState("");
  const [bhModal, setBhModal] = useState<{ item?: Borehole } | null>(null);
  const [svModal, setSvModal] = useState<{ item?: SurveyItem } | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [plan, setPlan] = useState("");

  const bhs = useCollection<Borehole>(id ? `projects/${id}/boreholes` : null, [orderBy("name")]);
  const svs = useCollection<SurveyItem>(id ? `projects/${id}/surveyItems` : null);

  useEffect(() => { if (project) setTab(project.workTypes?.soil === false && project.workTypes?.survey ? "sv" : "bh"); /* eslint-disable-next-line */ }, [project?.id]);
  useEffect(() => { setPlan(project?.nextDayPlan?.[dKey] ?? ""); }, [project?.nextDayPlan, dKey]);

  const rows = useMemo(() => buildRows(bhs.data, svs.data, dKey, surveyLabel(t), unitLabel(t)), [bhs.data, svs.data, dKey, t]);
  const summary = useMemo(() => computeSummary(rows), [rows]);
  useSummarySync(project, rows, !bhs.loading && !svs.loading && !bhs.error && !svs.error);

  const rowById = useMemo(() => new Map(rows.map((r) => [`${r.kind}:${r.id}`, r])), [rows]);
  const kw = q.trim().toLowerCase();
  const bhList = useMemo(() => bhs.data.filter((b) => !kw || b.name.toLowerCase().includes(kw)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), [bhs.data, kw]);

  if (pLoading) return <LoadingState />;
  if (!project) return <ErrorState text={t("project.empty")} />;

  const guard = async (fn: () => Promise<void>) => {
    try { await fn(); } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
  };
  const setQty = (col: data.QtyCollection, itemId: string, v: number | null, label: string) => guard(() => data.setDailyQty(id, col, itemId, dKey, v, actor, label));
  const resetDay = async (col: data.QtyCollection, itemId: string, label: string) => {
    if (await confirm({ message: t("qty.resetConfirm", { date: displayDate(dKey), name: label }), danger: true })) await setQty(col, itemId, null, label);
  };
  const delBh = async (b: Borehole) => { if (await confirm({ message: t("common.deleteConfirm", { name: b.name }), danger: true, confirmLabel: t("common.delete") })) await guard(() => data.deleteBorehole(id, b.id, actor, b.name)); };
  const delSv = async (s: SurveyItem) => { const l = surveyLabel(t)(s); if (await confirm({ message: t("common.deleteConfirm", { name: l }), danger: true, confirmLabel: t("common.delete") })) await guard(() => data.deleteSurveyItem(id, s.id, actor, l)); };

  const geoRows = rows.filter((r) => r.kind === "soil");
  const geoDone = geoRows.filter((r) => r.pct >= 100).length;

  return (
    <>
      <PageHeader
        title={project.name}
        subtitle={<Link to="/projects" className="inline-flex items-center gap-1 text-accent hover:underline"><ArrowLeft size={14} /> {t("project.title")}</Link>}
        actions={<DateInput aria-label={t("common.date")} value={dKey} onChange={(e) => e.target.value && setDKey(e.target.value)} className="w-44" />}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard value={`${summary.pctAvg.toFixed(1)}%`} label={t("dash.avgProgress")} />
        <StatCard value={`${summary.itemsDone}/${summary.itemsTotal}`} label={t("dash.itemsDone")} tone="success" />
        <StatCard value={`${geoDone}/${geoRows.length}`} label={t("project.soil")} tone="teal" />
        <StatCard value={rows.filter((r) => r.kind === "survey").length} label={t("project.survey")} tone="warning" />
      </div>

      <div className="card mb-4">
        <Tabs<Tab> value={tab} onChange={setTab} tabs={[
          { id: "bh", label: t("bh.title"), icon: <Mountain size={16} /> },
          { id: "sv", label: t("sv.title"), icon: <Route size={16} /> },
        ]} />
        <div className="p-3">
          {tab === "bh" ? (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <input className="ctl max-w-xs" placeholder={t("bh.search")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("common.search")} />
                {writable && <div className="ml-auto flex gap-2">
                  <button className="btn btn-secondary btn-sm" onClick={() => setPasteOpen(true)}><ClipboardPaste size={15} /> {t("bh.pasteExcel")}</button>
                  <button className="btn btn-primary btn-sm" onClick={() => setBhModal({})}><Plus size={15} /> {t("bh.add")}</button>
                </div>}
              </div>
              {bhs.loading ? <LoadingState /> : bhs.error ? <ErrorState /> : bhList.length === 0 ? <EmptyState text={t("bh.empty")} /> : (
                <div className="overflow-x-auto">
                  <table className="tbl">
                    <thead><tr>
                      <th>{t("bh.name")}</th><th>{t("bh.team")}</th><th className="num">{t("qty.contract")} (m)</th>
                      <th className="num">{t("bh.todayQty")}</th><th className="num">{t("qty.total")}</th><th className="num">{t("qty.remaining")}</th><th>{t("qty.progress")}</th><th />
                    </tr></thead>
                    <tbody>{bhList.map((b) => {
                      const r = rowById.get(`soil:${b.id}`) as ProgressRow;
                      return (
                        <tr key={b.id}>
                          <td className="font-semibold">{b.name}</td><td>{b.team || "—"}</td>
                          <td className="num">{r.contract}</td>
                          <td className="num"><QtyInput value={r.today} disabled={!writable} label={`${b.name} — ${t("bh.todayQty")}`} onCommit={(v) => void setQty("boreholes", b.id, v, b.name)} /></td>
                          <td className="num">{r.total}</td><td className="num">{r.remaining}</td><td><PctBadge pct={r.pct} /></td>
                          <td className="whitespace-nowrap text-right">
                            {writable && <>
                              <button className="icon-btn" title={t("qty.resetDay")} aria-label={t("qty.resetDay")} onClick={() => void resetDay("boreholes", b.id, b.name)}><Eraser size={15} /></button>
                              <button className="icon-btn" title={t("common.edit")} aria-label={t("common.edit")} onClick={() => setBhModal({ item: b })}><Pencil size={15} /></button>
                              <button className="icon-btn text-danger" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => void delBh(b)}><Trash2 size={15} /></button>
                            </>}
                          </td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              {writable && <div className="mb-3 flex justify-end"><button className="btn btn-primary btn-sm" onClick={() => setSvModal({})}><Plus size={15} /> {t("sv.add")}</button></div>}
              {svs.loading ? <LoadingState /> : svs.error ? <ErrorState /> : svs.data.length === 0 ? <EmptyState text={t("sv.empty")} /> : (
                <div className="overflow-x-auto">
                  <table className="tbl">
                    <thead><tr>
                      <th>{t("rp.col.item")}</th><th>{t("sv.assignee")}</th><th>{t("sv.unit")}</th><th className="num">{t("qty.contract")}</th>
                      <th className="num">{t("sv.todayQty")}</th><th className="num">{t("qty.total")}</th><th className="num">{t("qty.remaining")}</th><th>{t("qty.progress")}</th><th />
                    </tr></thead>
                    <tbody>{svs.data.map((s) => {
                      const r = rowById.get(`survey:${s.id}`) as ProgressRow;
                      return (
                        <tr key={s.id}>
                          <td className="font-semibold">{r.label}</td><td>{s.assignee || "—"}</td><td>{r.unit || "—"}</td><td className="num">{r.contract}</td>
                          <td className="num"><QtyInput value={r.today} disabled={!writable} label={`${r.label} — ${t("sv.todayQty")}`} onCommit={(v) => void setQty("surveyItems", s.id, v, r.label)} /></td>
                          <td className="num">{r.total}</td><td className="num">{r.remaining}</td><td><PctBadge pct={r.pct} /></td>
                          <td className="whitespace-nowrap text-right">
                            {writable && <>
                              <button className="icon-btn" title={t("qty.resetDay")} aria-label={t("qty.resetDay")} onClick={() => void resetDay("surveyItems", s.id, r.label)}><Eraser size={15} /></button>
                              <button className="icon-btn" title={t("common.edit")} aria-label={t("common.edit")} onClick={() => setSvModal({ item: s })}><Pencil size={15} /></button>
                              <button className="icon-btn text-danger" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => void delSv(s)}><Trash2 size={15} /></button>
                            </>}
                          </td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="card p-3">
        <TextArea label={`${t("project.nextDayPlan")} — ${displayDate(dKey)}`} value={plan} placeholder={t("project.nextDayPlanHint")} disabled={!writable}
          onChange={(e) => setPlan(e.target.value)}
          onBlur={() => { if (writable && plan !== (project.nextDayPlan?.[dKey] ?? "")) void guard(() => data.saveNextDayPlan(id, dKey, plan, actor)); }} />
      </div>

      {bhModal && <BoreholeModal item={bhModal.item} onClose={() => setBhModal(null)} onSave={async (f) => {
        if (bhModal.item) await data.updateBorehole(id, bhModal.item.id, f, actor, f.name); else await data.addBorehole(id, f, actor);
      }} />}
      {svModal && <SurveyModal item={svModal.item} onClose={() => setSvModal(null)} onSave={async (f) => {
        const label = surveyLabel(t)({ id: "", ...f } as SurveyItem);
        if (svModal.item) await data.updateSurveyItem(id, svModal.item.id, f, actor, label); else await data.addSurveyItem(id, f, actor, label);
      }} />}
      {pasteOpen && <PasteModal onClose={() => setPasteOpen(false)} onSave={(list) => guard(() => data.addBoreholesBulk(id, list, actor))} />}
    </>
  );
}

function BoreholeModal({ item, onClose, onSave }: { item?: Borehole; onClose: () => void; onSave: (f: data.BoreholeForm) => Promise<void> }) {
  const { t } = useT();
  const { toast } = useFeedback();
  const [f, setF] = useState({
    name: item?.name ?? "", team: item?.team ?? "", contractVolume: item?.contractVolume != null ? String(item.contractVolume) : "",
    coordN: item?.coordN ?? "", coordE: item?.coordE ?? "", elevation: item?.elevation ?? "", waterLevel: item?.waterLevel ?? "",
    soilM: item?.soilM != null ? String(item.soilM) : "", rockM: item?.rockM != null ? String(item.rockM) : "", note: item?.note ?? "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const num = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));
  const submit = async () => {
    if (!f.name.trim()) { setErr(t("common.required")); return; }
    setBusy(true);
    try {
      await onSave({ name: f.name.trim(), team: f.team.trim(), contractVolume: num(f.contractVolume) ?? 0, coordN: f.coordN.trim(), coordE: f.coordE.trim(), elevation: f.elevation.trim(), waterLevel: f.waterLevel.trim(), soilM: num(f.soilM), rockM: num(f.rockM), note: f.note.trim() });
      onClose();
    } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); } finally { setBusy(false); }
  };
  return (
    <Modal title={item ? t("bh.edit") : t("bh.add")} onClose={onClose}
      footer={<><button className="btn btn-secondary" onClick={onClose}>{t("common.cancel")}</button><button className="btn btn-primary" onClick={submit} disabled={busy}>{t("common.save")}</button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput label={t("bh.name")} value={f.name} error={err} onChange={(e) => { set("name", e.target.value); setErr(""); }} autoFocus maxLength={60} />
        <TextInput label={t("bh.team")} value={f.team} onChange={(e) => set("team", e.target.value)} maxLength={100} />
        <NumberInput label={t("bh.contract")} value={f.contractVolume} onChange={(e) => set("contractVolume", e.target.value)} min={0} />
        <TextInput label={t("bh.elevation")} value={f.elevation} onChange={(e) => set("elevation", e.target.value)} />
        <TextInput label={t("bh.coordN")} value={f.coordN} onChange={(e) => set("coordN", e.target.value)} />
        <TextInput label={t("bh.coordE")} value={f.coordE} onChange={(e) => set("coordE", e.target.value)} />
        <TextInput label={t("bh.waterLevel")} value={f.waterLevel} onChange={(e) => set("waterLevel", e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <NumberInput label={t("bh.soilM")} value={f.soilM} onChange={(e) => set("soilM", e.target.value)} min={0} />
          <NumberInput label={t("bh.rockM")} value={f.rockM} onChange={(e) => set("rockM", e.target.value)} min={0} />
        </div>
        <TextArea className="sm:col-span-2" label={t("common.note")} value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={500} />
      </div>
    </Modal>
  );
}

function SurveyModal({ item, onClose, onSave }: { item?: SurveyItem; onClose: () => void; onSave: (f: data.SurveyForm) => Promise<void> }) {
  const { t } = useT();
  const { toast } = useFeedback();
  const [type, setType] = useState<SurveyType>(item?.type ?? "benchmark_place");
  const [customLabel, setCustomLabel] = useState(item?.customLabel ?? "");
  const [unit, setUnit] = useState(item?.unit ?? SURVEY_DEFAULT_UNITS[item?.type ?? "benchmark_place"] ?? "");
  const [contractQty, setContractQty] = useState(item?.contractQty != null ? String(item.contractQty) : "");
  const [assignee, setAssignee] = useState(item?.assignee ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const changeType = (v: SurveyType) => { setType(v); if (v !== "custom") setUnit(SURVEY_DEFAULT_UNITS[v] ?? ""); };
  const submit = async () => {
    if (type === "custom" && !customLabel.trim()) { setErr(t("common.required")); return; }
    setBusy(true);
    try { await onSave({ type, customLabel: type === "custom" ? customLabel.trim() : "", unit: unit.trim(), contractQty: Number(contractQty.replace(",", ".")) || 0, assignee: assignee.trim() }); onClose(); }
    catch (e) { console.warn(e); toast("error", errorMessage(e, t)); } finally { setBusy(false); }
  };
  return (
    <Modal title={item ? t("sv.edit") : t("sv.add")} onClose={onClose}
      footer={<><button className="btn btn-secondary" onClick={onClose}>{t("common.cancel")}</button><button className="btn btn-primary" onClick={submit} disabled={busy}>{t("common.save")}</button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select className="sm:col-span-2" label={t("sv.type")} value={type} onChange={(e) => changeType(e.target.value as SurveyType)}>
          {SURVEY_TYPES.map((k) => <option key={k} value={k}>{t(`sv.type.${k}`)}</option>)}
          <option value="custom">{t("sv.custom")}</option>
        </Select>
        {type === "custom" && <TextInput className="sm:col-span-2" label={t("sv.customLabel")} value={customLabel} error={err} onChange={(e) => { setCustomLabel(e.target.value); setErr(""); }} maxLength={120} />}
        <Select label={t("sv.unit")} value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="mốc">{t("unit.benchmark")}</option><option value="Ha">Ha</option><option value="m">m</option><option value="km">km</option><option value="">—</option>
        </Select>
        <NumberInput label={t("sv.contractQty")} value={contractQty} onChange={(e) => setContractQty(e.target.value)} min={0} />
        <TextInput className="sm:col-span-2" label={t("sv.assignee")} value={assignee} onChange={(e) => setAssignee(e.target.value)} maxLength={100} />
      </div>
    </Modal>
  );
}

function PasteModal({ onClose, onSave }: { onClose: () => void; onSave: (l: data.BoreholeForm[]) => Promise<void> }) {
  const { t } = useT();
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseBoreholePaste(text), [text]);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={t("bh.pasteExcel")} onClose={onClose} size="lg"
      footer={<><button className="btn btn-secondary" onClick={onClose}>{t("common.cancel")}</button>
        <button className="btn btn-primary" disabled={busy || parsed.length === 0} onClick={async () => { setBusy(true); await onSave(parsed); setBusy(false); onClose(); }}>{t("common.add")} ({parsed.length})</button></>}>
      <p className="mb-2 text-sm text-muted">{t("bh.name")} | {t("bh.contract")} | X | Y | Z | {t("bh.team")}</p>
      <textarea className="ctl font-mono" rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("bh.pasteExcel")} autoFocus />
      {parsed.length > 0 && (
        <div className="mt-3 max-h-56 overflow-auto">
          <table className="tbl"><thead><tr><th>{t("bh.name")}</th><th className="num">{t("bh.contract")}</th><th>X</th><th>Y</th><th>Z</th><th>{t("bh.team")}</th></tr></thead>
            <tbody>{parsed.map((r, i) => <tr key={i}><td>{r.name}</td><td className="num">{r.contractVolume}</td><td>{r.coordN}</td><td>{r.coordE}</td><td>{r.elevation}</td><td>{r.team}</td></tr>)}</tbody></table>
        </div>
      )}
    </Modal>
  );
}
