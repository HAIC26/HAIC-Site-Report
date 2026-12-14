import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PdfThemeSelect } from "@/theme/PdfThemeSelect";
import { FileDown, Plus, Wrench } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { EmptyState, ErrorState, LoadingState, PageHeader, Tabs } from "@/components/ui/Display";
import { DateInput, Select } from "@/components/ui/Form";
import { can } from "@/core/permissions";
import { errorMessage } from "@/core/errors";
import { dateKey } from "@/core/dates";
import { orderBy } from "firebase/firestore";
import { useCollection, useDocument } from "@/lib/useFirestore";
import type { CompanySettings, ReportConfig } from "@/types";
import { resolveBrand } from "@/core/brand";
import { BrandEditor } from "@/components/BrandEditor";
import { Collapsible } from "@/components/ui/Collapsible";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { deleteMachine, saveDayLog } from "./data";
import { getMachineDayLog, slugify } from "./logic";
import { ChecklistPanel } from "./ChecklistPanel";
import { MachineCard } from "./MachineCard";
import { MachineModal } from "./MachineModal";
import { usePdfExport } from "./PdfHost";
import { DrillLogDocument, RepairHistoryDocument, type PrintCtx } from "./PrintDocs";
import type { DrillMachine } from "./types";

type Tab = "log" | "checklist";

export default function DrillingLogPage() {
  const { t, lang } = useT();
  const { profile } = useAuth();
  const { selected: project, selectedId, loading: pLoading } = useProjects();
  const { toast, confirm } = useFeedback();
  const writable = can(profile?.role, "data.write");
  const actor = useMemo(() => ({ uid: profile?.uid ?? "", name: profile?.name ?? "" }), [profile?.uid, profile?.name]);

  const [tab, setTab] = useState<Tab>("log");
  const [dKey, setDKey] = useState(dateKey());
  const [filterId, setFilterId] = useState("");
  const [modal, setModal] = useState<{ machine?: DrillMachine } | null>(null);
  const [brandDraft, setBrandDraft] = useState<Partial<ReportConfig>>({});
  useEffect(() => { setBrandDraft({}); }, [selectedId]);
  const commitBrand = (extra?: Partial<ReportConfig>) => {
    if (!selectedId || !writable) return;
    const patch = { ...brandDraft, ...extra };
    if (!Object.keys(patch).length) return;
    setDoc(doc(db, "projects", selectedId, "assets", "reportConfig"), patch, { merge: true }).catch((e) => { console.warn(e); toast("error", errorMessage(e, t)); });
  };
  const [pdfBusy, setPdfBusy] = useState<"" | "log" | "repair">("");
  const dirtyRef = useRef(false);
  const onDirty = useCallback((d: boolean) => { dirtyRef.current = d; }, []);
  const pdf = usePdfExport();

  const live = useCollection<DrillMachine>(selectedId ? `projects/${selectedId}/drillingMachines` : null, [orderBy("createdAt", "asc")]);
  const company = useDocument<CompanySettings>("settings/company");
  const repCfg = useDocument<ReportConfig>(selectedId ? `projects/${selectedId}/assets/reportConfig` : null);

  const machines = live.data;
  const shown = useMemo(() => (filterId ? machines.filter((m) => m.id === filterId) : machines), [machines, filterId]);
  useEffect(() => { if (filterId && !machines.some((m) => m.id === filterId)) setFilterId(""); }, [machines, filterId]);

  // Lưu lại bản kế thừa (từ ngày gần nhất trước đó) của máy chưa có dữ liệu ngày này, như app cũ — mỗi máy+ngày chỉ một lần.
  const carriedSaved = useRef(new Set<string>());
  useEffect(() => {
    if (tab !== "log" || !writable || !selectedId) return;
    shown.forEach((m) => {
      const { data, carried } = getMachineDayLog(m, dKey);
      const key = `${selectedId}|${m.id}|${dKey}`;
      if (!carried || !Object.keys(data).length || carriedSaved.current.has(key)) return;
      carriedSaved.current.add(key);
      saveDayLog(selectedId, m.id, dKey, data, actor, m.name || "—").catch((e) => { console.warn(e); carriedSaved.current.delete(key); });
    });
  }, [tab, writable, selectedId, shown, dKey, actor]);

  const brand = resolveBrand(lang, company.data ?? undefined, { ...repCfg.data, ...brandDraft }, t("app.name"), t("drillLog.p.tag"));
  const ctx: PrintCtx | null = project ? { t, lang, project, companyName: brand.name, tagline: brand.tagline, logo: brand.logo, preparedBy: profile?.name || "", signRole: repCfg.data?.signRole, signName: repCfg.data?.signName, signature: repCfg.data?.signature } : null;

  const confirmDiscard = useCallback(() => confirm({ message: t("drillLog.cl.discard"), danger: true, confirmLabel: t("drillLog.cl.discardBtn") }), [confirm, t]);
  const guardDirty = async () => !dirtyRef.current || (await confirmDiscard());

  const changeTab = async (next: Tab) => {
    if (next === tab) return;
    if (tab === "checklist" && !(await guardDirty())) return;
    dirtyRef.current = false;
    setTab(next);
  };
  const changeDate = async (v: string) => {
    const next = v || dateKey();
    if (next === dKey) return;
    if (tab === "checklist" && !(await guardDirty())) return;
    setDKey(next);
  };

  const exportLog = async () => {
    if (!ctx) return;
    setPdfBusy("log");
    try { await pdf.run(<DrillLogDocument c={ctx} machines={shown} dKey={dKey} />, `${slugify(project?.name)}_drilllog_${dKey}.pdf`); }
    catch (e) { console.warn(e); toast("error", t("common.error")); } finally { setPdfBusy(""); }
  };
  const exportRepair = async () => {
    if (!ctx) return;
    setPdfBusy("repair");
    const label = filterId ? machines.find((m) => m.id === filterId)?.name || "" : t("drillLog.allMachines");
    try { await pdf.run(<RepairHistoryDocument c={ctx} machines={shown} machineLabel={label} />, `${slugify(project?.name)}_suachua_${dateKey()}.pdf`); }
    catch (e) { console.warn(e); toast("error", t("common.error")); } finally { setPdfBusy(""); }
  };

  const del = async (m: DrillMachine) => {
    if (!selectedId || !(await confirm({ message: t("drillLog.deleteMachineConfirm"), danger: true, confirmLabel: t("common.delete") }))) return;
    try { await deleteMachine(selectedId, m.id, actor, m.name || "—"); }
    catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
  };

  if (pLoading) return <LoadingState />;
  if (!project || !selectedId) return <><PageHeader title={t("drillLog.title")} /><div className="card"><EmptyState text={t("drillLog.noProject")} /></div></>;

  const isLog = tab === "log";
  return (
    <div>
      <PageHeader title={t("drillLog.title")} subtitle={project.name}
        actions={isLog && writable ? <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> {t("drillLog.addMachine")}</button> : undefined} />
      <Tabs<Tab> value={tab} onChange={(v) => void changeTab(v)} tabs={[
        { id: "log", label: t("drillLog.tab.log"), icon: <Wrench size={16} /> },
        { id: "checklist", label: t("drillLog.tab.checklist") },
      ]} />

      <div className="card my-4 flex flex-wrap items-end gap-3 p-4">
        <DateInput className="w-full sm:w-48" label={t("common.date")} value={dKey} onChange={(e) => void changeDate(e.target.value)} />
        {isLog && (
          <Select className="w-full sm:w-56" label={t("drillLog.selectMachine")} value={filterId} onChange={(e) => setFilterId(e.target.value)}>
            <option value="">{t("drillLog.allMachines")}</option>
            {machines.map((m) => <option key={m.id} value={m.id}>{m.name || "—"}</option>)}
          </Select>
        )}
        {isLog && (
          <div className="flex flex-wrap items-center gap-2">
            <PdfThemeSelect />
            <button className="btn btn-secondary" onClick={() => void exportLog()} disabled={!!pdfBusy || !shown.length}><FileDown size={16} /> {pdfBusy === "log" ? t("drillLog.exporting") : t("drillLog.exportPdf")}</button>
            <button className="btn btn-secondary" onClick={() => void exportRepair()} disabled={!!pdfBusy || !machines.length}><FileDown size={16} /> {pdfBusy === "repair" ? t("drillLog.exporting") : t("drillLog.exportRepair")}</button>
          </div>
        )}
      </div>

      <Collapsible id="drill.brand" className="mb-4" title={t("brand.title")} summary={brand.name}>
        <BrandEditor value={{ ...repCfg.data, ...brandDraft }} ro={!writable} onChange={(p) => setBrandDraft((d) => ({ ...d, ...p }))} onCommit={commitBrand} />
      </Collapsible>

      {live.loading ? <LoadingState /> : live.error ? <ErrorState text={t("drillLog.loadError")} /> : isLog ? (
        shown.length === 0 ? <div className="card"><EmptyState text={t("drillLog.noMachines")} /></div> : (
          <div className="space-y-4">
            {shown.map((m) => (
              <MachineCard key={m.id} projectId={selectedId} machine={m} dKey={dKey} writable={writable} actor={actor}
                onEdit={() => setModal({ machine: m })} onDelete={() => void del(m)} />
            ))}
          </div>
        )
      ) : ctx && (
        <ChecklistPanel key={selectedId} projectId={selectedId} machines={machines} dKey={dKey} writable={writable} actor={actor}
          ctx={ctx} onDirty={onDirty} confirmDiscard={confirmDiscard} runPdf={pdf.run} />
      )}

      {modal && <MachineModal projectId={selectedId} machine={modal.machine} actor={actor} onClose={() => setModal(null)} />}
      {pdf.host}
    </div>
  );
}
