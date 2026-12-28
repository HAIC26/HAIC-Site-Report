import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PdfThemeSelect } from "@/theme/PdfThemeSelect";
import { doc, setDoc, where } from "firebase/firestore";
import { Camera, Copy, Eye, FileDown, FileText, Image as ImageIcon, Mountain, PenLine, Printer, Undo2, Pencil, Map as MapIcon } from "lucide-react";
import { db } from "@/lib/firebase";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { useCollection, useDocument } from "@/lib/useFirestore";
import { can } from "@/core/permissions";
import { errorMessage } from "@/core/errors";
import { compressImage, ImageTooBigError } from "@/core/images";
import { mergeCompany } from "@/core/brand";
import { BrandEditor } from "@/components/BrandEditor";
import { dateKey, displayDate } from "@/core/dates";
import { logActivity } from "@/core/activity";
import { EmptyState, LoadingState, PageHeader, Tabs } from "@/components/ui/Display";
import { DateInput, Select, TextArea, TextInput } from "@/components/ui/Form";
import { CAPTION_CUSTOM, CAPTION_PRESETS, captionSelectValue } from "./layoutCaption";
import { WEATHER_CUSTOM, WEATHER_PRESETS, weatherSelectValue } from "./weather";
import type { ActivityPhoto, Borehole, CompanySettings, ReportConfig, ReportMeta, SurveyItem } from "@/types";
import { buildRows } from "@/modules/projects/progress";
import { surveyLabel, unitLabel, useSummarySync } from "@/modules/projects/shared";
import { saveNextDayPlan } from "@/modules/projects/data";
import type { TranslationKey } from "@/i18n";
import { makeReportT, resolveReportLang } from "./reportLang";
import { SectionOrder } from "./SectionOrder";
import { ActivityPanel } from "./ActivityPanel";
import { ReportDocument, buildSummaryText, type ReportData } from "./ReportDocument";
import { SignaturePad } from "./SignaturePad";
import { DataEntryPanel } from "./DataEntryPanel";
import { isLegacyReportNo, nextReportNo } from "./reportNo";
import { exportPdf, safeFileName } from "./export";

type EditTab = "info" | "data" | "activity" | "layout" | "sign";
interface Draft { meta: ReportMeta; config: ReportConfig }

/** Co bản xem trước A4 (794px) vừa khung chứa. */
function ScaledPages({ children }: { children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const upd = () => {
      if (!outer.current || !inner.current) return;
      const s = Math.min(1, (outer.current.clientWidth - 8) / inner.current.offsetWidth);
      setScale(s); setH(inner.current.offsetHeight * s);
    };
    upd();
    const ro = new ResizeObserver(upd);
    if (outer.current) ro.observe(outer.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="w-full overflow-hidden" style={{ height: h || undefined }}>
      <div ref={inner} style={{ width: "210mm", transform: `scale(${scale})`, transformOrigin: "top left", display: "flex", flexDirection: "column", gap: "12px" }}>{children}</div>
    </div>
  );
}

export default function DailyReportPage() {
  const { t, lang } = useT();
  const { profile } = useAuth();
  const { selected: project, selectedId, loading: pLoading } = useProjects();
  const { toast } = useFeedback();
  const writable = can(profile?.role, "data.write");
  const actor = useMemo(() => ({ uid: profile!.uid, name: profile!.name }), [profile]);

  const [dKey, setDKey] = useState(dateKey());
  const [editTab, setEditTab] = useState<EditTab>("info");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const bhs = useCollection<Borehole>(selectedId ? `projects/${selectedId}/boreholes` : null);
  const svs = useCollection<SurveyItem>(selectedId ? `projects/${selectedId}/surveyItems` : null);
  const photosLive = useCollection<ActivityPhoto>(selectedId ? `projects/${selectedId}/reportPhotos` : null, [where("dKey", "==", dKey)], [dKey]);
  const photos = useMemo(() => [...photosLive.data].sort((a, b) => a.order - b.order), [photosLive.data]);
  const reports = useCollection<ReportMeta & { id: string }>(selectedId ? `projects/${selectedId}/reports` : null);
  const remoteMeta = useDocument<ReportMeta>(selectedId ? `projects/${selectedId}/reports/${dKey}` : null);
  const remoteCfg = useDocument<ReportConfig>(selectedId ? `projects/${selectedId}/assets/reportConfig` : null);
  const remoteCompany = useDocument<CompanySettings>("settings/company");

  const [plan, setPlan] = useState("");
  useEffect(() => { setPlan(project?.nextDayPlan?.[dKey] ?? ""); }, [project?.id, dKey, project?.nextDayPlan]);
  const savePlan = async (text: string) => {
    if (!project || !writable || text === (project.nextDayPlan?.[dKey] ?? "")) return;
    try { await saveNextDayPlan(project.id, dKey, text, actor); } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
  };
  const commitPlan = () => void savePlan(plan);

  const [draft, setDraft] = useState<Draft>({ meta: {}, config: {} });
  // (dự án, ngày) mà bản nháp hiện tại thực sự thuộc về — chưa khớp thì chưa hiển thị/ghi gì.
  const [loaded, setLoaded] = useState<{ meta: string; cfg: string }>({ meta: "", cfg: "" });
  const [company, setCompany] = useState<CompanySettings>({});
  const hydrated = useRef<{ meta: string; cfg: string; company: boolean }>({ meta: "", cfg: "", company: false });
  const draftRef = useRef(draft); draftRef.current = draft;
  const companyRef = useRef(company); companyRef.current = company;

  // Mặc định cho ngày chưa có báo cáo: số BC = DR-01 rồi tự tăng theo số báo cáo đã có ở các ngày trước; kỹ sư = kỹ sư hiện trường của dự án.
  const defaultsFor = useCallback((): ReportMeta => {
    const earlier = reports.data.filter((r) => r.id < dKey).map((r) => r.reportNo);
    return { reportNo: nextReportNo(earlier), engineer: project?.siteEngineer ?? "", equipment: remoteCfg.data?.equipment ?? "", weather: remoteCfg.data?.weather ?? "", signDate: dKey };
  }, [reports.data, project?.siteEngineer, remoteCfg.data?.equipment, remoteCfg.data?.weather, dKey]);

  // Nạp dữ liệu từ server MỘT LẦN cho mỗi (dự án, ngày) — sau đó trạng thái cục bộ là nguồn nhập liệu (tránh ghi đè lúc đang gõ).
  useEffect(() => {
    if (!selectedId || remoteMeta.loading || reports.loading || remoteCfg.loading) return;
    const key = `${selectedId}:${dKey}`;
    if (hydrated.current.meta === key) return;
    hydrated.current.meta = key;
    const defaults = defaultsFor();
    const meta = { ...defaults, ...(remoteMeta.data ?? {}) };
    if (remoteMeta.data) meta.weather = remoteMeta.data.weather ?? ""; // ngày đã có báo cáo: giữ nguyên, chỉ ngày mới mới tự điền thời tiết gần nhất
    setWxCustom(!!meta.weather && !WEATHER_PRESETS.some((p) => p.value === meta.weather));
    if (!meta.equipment) meta.equipment = defaults.equipment; // thiết bị lưu theo dự án cho tới khi người dùng sửa
    if (isLegacyReportNo(meta.reportNo)) meta.reportNo = defaults.reportNo; // số kiểu cũ BCN-xx -> DR-xx
    setDraft((d) => ({ ...d, meta })); setLoaded((l) => ({ ...l, meta: key }));
    hist.current = []; setCanUndo(false);
  }, [selectedId, dKey, remoteMeta.loading, remoteMeta.data, reports.loading, remoteCfg.loading, defaultsFor]);
  useEffect(() => {
    if (!selectedId || remoteCfg.loading) return;
    if (hydrated.current.cfg === selectedId) return;
    hydrated.current.cfg = selectedId;
    setDraft((d) => ({ ...d, config: { layoutHeightMm: 150, layoutFit: "contain", ...(remoteCfg.data ?? {}) } })); setLoaded((l) => ({ ...l, cfg: selectedId }));
  }, [selectedId, remoteCfg.loading, remoteCfg.data]);
  useEffect(() => {
    if (remoteCompany.loading || hydrated.current.company) return;
    hydrated.current.company = true;
    setCompany(remoteCompany.data ?? {});
  }, [remoteCompany.loading, remoteCompany.data]);

  // ---- Lưu tự động (debounce) ----
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const flush = useCallback(async (what: "meta" | "cfg" | "company") => {
    if (!selectedId) return;
    // Chỉ ghi khi bản nháp ĐÚNG là của (dự án, ngày) này — không bao giờ ghi dữ liệu dự án này vào dự án khác.
    if (what === "meta" && hydrated.current.meta !== `${selectedId}:${dKey}`) return;
    if (what === "cfg" && hydrated.current.cfg !== selectedId) return;
    setSaving(true);
    try {
      if (what === "meta") await setDoc(doc(db, "projects", selectedId, "reports", dKey), draftRef.current.meta, { merge: true });
      if (what === "cfg") await setDoc(doc(db, "projects", selectedId, "assets", "reportConfig"), draftRef.current.config, { merge: true });
      if (what === "company") { await setDoc(doc(db, "settings", "company"), companyRef.current, { merge: true }); void logActivity(null, actor, "updated", "company", ""); }
      setSavedAt(new Date().toLocaleTimeString(lang === "vi" ? "vi-VN" : "en-GB", { hour: "2-digit", minute: "2-digit" }));
    } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
    finally { setSaving(false); }
  }, [selectedId, dKey, actor, lang, t, toast]);
  const schedule = useCallback((what: "meta" | "cfg" | "company") => {
    if (!writable) return;
    clearTimeout(timers.current[what]);
    timers.current[what] = setTimeout(() => void flush(what), 900);
  }, [flush, writable]);
  // Khi đổi ngày/dự án hoặc rời trang: ghi NGAY các thay đổi còn chờ (không bỏ mất).
  useEffect(() => () => {
    for (const k of ["meta", "cfg", "company"] as const) {
      if (timers.current[k]) { clearTimeout(timers.current[k]); delete timers.current[k]; void flush(k); }
    }
  }, [flush]);

  // ---- Hoàn tác ----
  const hist = useRef<Draft[]>([]);
  const lastPush = useRef(0);
  const [canUndo, setCanUndo] = useState(false);
  const pushHistory = () => {
    const now = Date.now();
    if (now - lastPush.current > 700) { hist.current.push(structuredClone(draftRef.current)); if (hist.current.length > 30) hist.current.shift(); setCanUndo(true); }
    lastPush.current = now;
  };
  const undo = () => {
    const prev = hist.current.pop();
    if (!prev) return;
    setDraft(prev); setCanUndo(hist.current.length > 0);
    schedule("meta"); schedule("cfg");
  };

  const setMeta = (patch: Partial<ReportMeta>) => { pushHistory(); setDraft((d) => ({ ...d, meta: { ...d.meta, ...patch } })); schedule("meta"); };
  const [wxCustom, setWxCustom] = useState(false);
  const [capCustom, setCapCustom] = useState(false);
  /** Đổi thời tiết của ngày; nếu đang sửa ngày mới nhất thì nhớ làm mặc định cho các ngày sau (không đổi các báo cáo cũ). */
  const changeWeather = (v: string) => {
    setMeta({ weather: v });
    const latest = reports.data.reduce((a, r) => (r.id > a ? r.id : a), "");
    if (dKey >= latest) setCfg({ weather: v });
  };
  const setCfg = (patch: Partial<ReportConfig>) => { pushHistory(); setDraft((d) => ({ ...d, config: { ...d.config, ...patch } })); schedule("cfg"); };
  const setComp = (patch: Partial<CompanySettings>) => { setCompany((c) => ({ ...c, ...patch })); schedule("company"); };

  // ---- Dữ liệu báo cáo ----
  const rows = useMemo(() => buildRows(bhs.data, svs.data, dKey, surveyLabel(t), unitLabel(t)), [bhs.data, svs.data, dKey, t]);
  useSummarySync(project, rows, !bhs.loading && !svs.loading && !bhs.error && !svs.error);

  const rLang = resolveReportLang(draft.config.reportLang, lang);
  const rT = useMemo(() => makeReportT(rLang), [rLang]);
  const reportData: ReportData | null = useMemo(() => project ? ({
    project, dKey, rows, meta: draft.meta, config: draft.config, company: mergeCompany(company, draft.config), plan, lang: rLang, t: rT, photos,
  }) : null, [project, dKey, rows, draft, company, plan, rLang, rT, photos]);

  const printRoot = useRef<HTMLDivElement>(null);
  const doExport = async () => {
    if (!printRoot.current || !project) return;
    setBusy(true);
    try { await exportPdf(printRoot.current, `HAIC_Report_${safeFileName(project.name)}_${dKey}.pdf`); }
    catch (e) { console.warn(e); toast("error", t("common.error")); }
    finally { setBusy(false); }
  };
  const doCopy = async () => {
    if (!reportData) return;
    try { await navigator.clipboard.writeText(buildSummaryText(reportData)); toast("success", t("rp.copied")); } catch { toast("error", t("common.error")); }
  };

  // ---- Tải ảnh ----
  const pickImage = async (file: File | undefined, opt: Parameters<typeof compressImage>[1], apply: (url: string) => void) => {
    if (!file) return;
    try { apply(await compressImage(file, opt)); }
    catch (e) { toast("error", e instanceof ImageTooBigError ? t("rp.imageTooBig") : t("common.error")); }
  };

  const draftReady = loaded.meta.startsWith(`${selectedId}:`) && loaded.cfg === selectedId;
  if (pLoading || (project && !draftReady)) return <LoadingState />;
  if (!project || !reportData) return <><PageHeader title={t("rp.title")} /><div className="card"><EmptyState text={t("rp.noProject")} /></div></>;

  const ro = !writable;
  const wide = editTab === "data";
  const m = draft.meta, c = draft.config;
  const templates: TranslationKey[] = ["rp.tpl.continueDrilling", "rp.tpl.moveRig", "rp.tpl.continueSurvey", "rp.tpl.weatherStop", "rp.tpl.done"];
  /** Mẫu câu nhanh: 2 mẫu đầu tự gợi ý tên hố khoan (đang làm dở / hố kế tiếp chưa làm). */
  const phraseFor = (k: TranslationKey) => {
    const soil = rows.filter((r) => r.kind === "soil");
    const pick = k === "rp.tpl.continueDrilling" ? soil.find((r) => r.pct > 0 && r.pct < 100) ?? soil.find((r) => r.pct === 0)
      : k === "rp.tpl.moveRig" ? soil.find((r) => r.pct === 0) : undefined;
    if (k === "rp.tpl.continueDrilling" || k === "rp.tpl.moveRig") return pick ? `${t(k)} ${pick.label}.` : `${t(k)} `;
    return t(k);
  };

  const editor = (
    <div className="card flex flex-col">
      <Tabs<EditTab> value={editTab} onChange={setEditTab} tabs={[
        { id: "info", label: t("rp.tabInfo"), icon: <FileText size={16} /> },
        { id: "data", label: t("rp.tabData"), icon: <Mountain size={16} /> },
        { id: "activity", label: t("rp.tabActivity"), icon: <Camera size={16} /> },
        { id: "layout", label: t("rp.tabLayout"), icon: <MapIcon size={16} /> },
        { id: "sign", label: t("rp.tabSignature"), icon: <PenLine size={16} /> },
      ]} fit />
      <div className="flex flex-col gap-4 p-3">
        {editTab === "data" && <DataEntryPanel project={project} dKey={dKey} writable={writable} actor={actor} bhs={bhs} svs={svs} rows={rows} />}

        {editTab === "activity" && selectedId && <ActivityPanel projectId={selectedId} dKey={dKey} ro={ro} meta={m} setMeta={setMeta} cfg={c} setCfg={setCfg}
          photos={photos} photosLoading={photosLive.loading} boreholes={bhs.data.map((b) => b.name).filter(Boolean)} />}

        {editTab === "info" && (<>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput className="sm:col-span-2" label={t("rp.reportTitle")} value={m.title ?? ""} placeholder={t("rp.reportTitleDefault")} onChange={(e) => setMeta({ title: e.target.value })} disabled={ro} maxLength={150} />
            <Select className="sm:col-span-2" label={t("rp.reportLang")} value={c.reportLang ?? "auto"} disabled={ro} onChange={(e) => setCfg({ reportLang: e.target.value as NonNullable<ReportConfig["reportLang"]> })}>
              {(["auto", "vi", "en", "both"] as const).map((k) => <option key={k} value={k}>{t(`rp.reportLang.${k}` as TranslationKey)}</option>)}
            </Select>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line p-3 sm:col-span-2">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--c-accent)]" checked={!!c.showBoreholeSummary} disabled={ro} onChange={(e) => setCfg({ showBoreholeSummary: e.target.checked })} />
              <span><span className="font-semibold text-fg">{t("rp.showBhSummary")}</span><span className="block text-xs text-fg-muted">{t("rp.showBhSummaryHint")}</span></span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line p-3 sm:col-span-2">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--c-accent)]" checked={c.showActualCoord !== false} disabled={ro} onChange={(e) => setCfg({ showActualCoord: e.target.checked })} />
              <span><span className="font-semibold text-fg">{t("rp.showActualCoord")}</span><span className="block text-xs text-fg-muted">{t("rp.showActualCoordHint")}</span></span>
            </label>
            <SectionOrder cfg={c} setCfg={setCfg} ro={ro} />
            <TextInput label={t("rp.reportNo")} value={m.reportNo ?? ""} onChange={(e) => setMeta({ reportNo: e.target.value })} disabled={ro} maxLength={30} />
            <div>
              <Select label={t("rp.weather")} value={weatherSelectValue(m.weather, wxCustom)} disabled={ro} onChange={(e) => {
                const v = e.target.value;
                if (v === WEATHER_CUSTOM) { setWxCustom(true); if (WEATHER_PRESETS.some((p) => p.value === m.weather)) setMeta({ weather: "" }); return; }
                setWxCustom(false); changeWeather(v);
              }}>
                <option value="">{t("rp.weatherQuick")}</option>
                {WEATHER_PRESETS.map((p) => <option key={p.value} value={p.value}>{t(p.key) === p.value ? p.value : `${p.value} (${t(p.key)})`}</option>)}
                <option value={WEATHER_CUSTOM}>{t("rp.weatherCustom")}</option>
              </Select>
              {wxCustom && <TextInput className="mt-2" aria-label={t("rp.weatherCustom")} placeholder={t("rp.weatherCustomPh")} value={m.weather ?? ""} onChange={(e) => changeWeather(e.target.value)} disabled={ro} maxLength={80} />}
            </div>
            <TextInput className="sm:col-span-2" label={t("rp.engineer")} value={m.engineer ?? ""} onChange={(e) => setMeta({ engineer: e.target.value })} disabled={ro} maxLength={100} />
            <TextInput className="sm:col-span-2" label={t("rp.equipment")} value={m.equipment ?? ""} onChange={(e) => { setMeta({ equipment: e.target.value }); setCfg({ equipment: e.target.value }); }} disabled={ro} maxLength={200} />
          </div>
          <div className="rounded-lg border border-line p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-fg">{t("rp.nextPlan")} — {displayDate(dKey)}</span>
              <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--c-accent)]" checked={c.showPlan !== false} disabled={ro} onChange={(e) => setCfg({ showPlan: e.target.checked })} />{t("act.showInReport")}</label>
              <select className="ctl !h-8 !w-auto max-w-[220px] text-sm" value="" disabled={ro} aria-label={t("rp.nextPlanTemplates")}
                onChange={(e) => { const k = e.target.value as TranslationKey; if (!k) return; const next = plan ? `${plan}\n${phraseFor(k)}` : phraseFor(k); setPlan(next); void savePlan(next); }}>
                <option value="">{t("rp.nextPlanTemplates")}</option>
                {templates.map((k) => <option key={k} value={k}>{t(k)}</option>)}
              </select>
            </div>
            <TextArea value={plan} disabled={ro} placeholder={t("project.nextDayPlanHint")} onChange={(e) => setPlan(e.target.value)} onBlur={commitPlan} />
          </div>
          <div className="rounded-lg border border-line p-3">
            <div className="mb-2 font-semibold text-fg">{t("rp.company")}</div>
            <p className="mb-2 text-xs text-muted">{t("rp.companyNote")}</p>
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-16 w-32 items-center justify-center overflow-hidden rounded-md border border-line bg-white">{company.logo ? <img src={company.logo} alt="" className="max-h-full max-w-full object-contain" /> : <ImageIcon size={22} className="text-muted" />}</div>
              <div className="flex flex-wrap gap-2">
                <label className={`btn btn-secondary btn-sm cursor-pointer ${ro ? "pointer-events-none opacity-50" : ""}`}>{company.logo ? t("common.changeImage") : t("rp.logo")}
                  <input type="file" accept="image/*" hidden onChange={(e) => { void pickImage(e.target.files?.[0], { maxWidth: 480, maxHeight: 240, type: "image/png", maxBytes: 150_000 }, (u) => setComp({ logo: u })); e.target.value = ""; }} /></label>
                {company.logo && !ro && <button className="btn btn-ghost btn-sm" onClick={() => setComp({ logo: "" })}>{t("common.default")}</button>}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput label={`${t("rp.companyName")} (VI)`} value={company.nameVi ?? ""} onChange={(e) => setComp({ nameVi: e.target.value })} disabled={ro} maxLength={120} />
              <TextInput label={`${t("rp.companyName")} (EN)`} value={company.nameEn ?? ""} onChange={(e) => setComp({ nameEn: e.target.value })} disabled={ro} maxLength={120} />
            </div>
          </div>
          <div className="rounded-lg border border-line p-3">
            <div className="mb-2 font-semibold text-fg">{t("brand.title")}</div>
            <BrandEditor value={c} onChange={setCfg} ro={ro} showTagline={false} />
          </div>
          <div className="rounded-lg border border-line p-3">
            <div className="mb-2 font-semibold text-fg">{t("rp.footerTitle")}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select label={t("rp.footerMode")} value={c.footerMode ?? "default"} disabled={ro} onChange={(e) => setCfg({ footerMode: e.target.value as "default" | "company" | "custom" })}>
                <option value="default">{t("rp.footerModeDefault")}</option><option value="company">{t("rp.footerModeCompany")}</option><option value="custom">{t("rp.footerModeCustom")}</option>
              </Select>
              {c.footerMode === "custom" && <TextInput label={t("rp.footerText")} value={c.footerText ?? ""} placeholder={t("app.name")} disabled={ro} onChange={(e) => setCfg({ footerText: e.target.value })} maxLength={120} />}
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={c.footerShowDate !== false} disabled={ro} onChange={(e) => setCfg({ footerShowDate: e.target.checked })} /> {t("rp.footerShowDate")}</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={c.footerShowPage !== false} disabled={ro} onChange={(e) => setCfg({ footerShowPage: e.target.checked })} /> {t("rp.footerShowPage")}</label>
            </div>
          </div>
        </>)}

        {editTab === "layout" && (<>
          <div className="font-semibold text-fg">{t("rp.layoutTitle")}</div>
          <div className="flex flex-wrap items-center gap-2">
            <label className={`btn btn-primary btn-sm cursor-pointer ${ro ? "pointer-events-none opacity-50" : ""}`}><ImageIcon size={15} /> {t("rp.layoutUpload")}
              <input type="file" accept="image/*" hidden onChange={(e) => { void pickImage(e.target.files?.[0], { maxWidth: 1600, maxHeight: 1200, type: "image/jpeg", quality: 0.82, maxBytes: 600_000 }, (u) => setCfg({ layoutImage: u })); e.target.value = ""; }} /></label>
            {c.layoutImage && !ro && <button className="btn btn-ghost btn-sm" onClick={() => setCfg({ layoutImage: "" })}>{t("common.remove")}</button>}
          </div>
          <div>
            <label className="lbl" htmlFor="lh">{t("rp.layoutHeight")}: <b className="text-accent">{c.layoutHeightMm ?? 150} mm</b></label>
            <input id="lh" type="range" min={60} max={220} step={1} value={c.layoutHeightMm ?? 150} disabled={ro} className="w-full accent-[var(--c-accent)]" onChange={(e) => setCfg({ layoutHeightMm: Number(e.target.value) })} />
          </div>
          <Select label={t("rp.layoutFit")} value={c.layoutFit ?? "contain"} disabled={ro} onChange={(e) => setCfg({ layoutFit: e.target.value as "contain" | "cover" })}>
            <option value="contain">{t("rp.fit.contain")}</option><option value="cover">{t("rp.fit.cover")}</option>
          </Select>
          <div>
            <Select label={t("rp.layoutCaption")} value={captionSelectValue(c, capCustom)} disabled={ro} onChange={(e) => {
              const v = e.target.value;
              if (v === CAPTION_CUSTOM) {
                setCapCustom(true);
                const cur = CAPTION_PRESETS.find((p) => p.id === c.layoutCaptionPreset);
                setCfg({ layoutCaptionPreset: "", ...(cur && !(c.layoutCaption ?? "").trim() ? { layoutCaption: t(cur.key) } : {}) }); // đang ở mẫu: lấy chữ mẫu làm điểm bắt đầu để sửa
                return;
              }
              setCapCustom(false);
              setCfg({ layoutCaptionPreset: v as ReportConfig["layoutCaptionPreset"] });
            }}>
              <option value="">{t("rp.layoutCaptionDefault")}</option>
              {CAPTION_PRESETS.map((p) => <option key={p.id} value={p.id}>{t(p.key)}</option>)}
              <option value={CAPTION_CUSTOM}>{t("rp.weatherCustom")}</option>
            </Select>
            {captionSelectValue(c, capCustom) === CAPTION_CUSTOM && <TextInput className="mt-2" aria-label={t("rp.weatherCustom")} value={c.layoutCaption ?? ""} placeholder={t("rp.layoutCaptionDefault")} disabled={ro} onChange={(e) => setCfg({ layoutCaption: e.target.value })} maxLength={200} />}
          </div>
          {!c.layoutImage && <p className="text-sm text-muted">{t("rp.layoutEmpty")}</p>}
        </>)}

        {editTab === "sign" && (<>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput label={t("rp.signName")} value={c.signName ?? ""} disabled={ro} onChange={(e) => setCfg({ signName: e.target.value })} maxLength={100} />
            <TextInput label={t("rp.signRole")} value={c.signRole ?? ""} placeholder={t("rp.signRoleDefault")} disabled={ro} onChange={(e) => setCfg({ signRole: e.target.value })} maxLength={100} />
            <DateInput label={t("rp.signDate")} value={m.signDate ?? dKey} disabled={ro} onChange={(e) => setMeta({ signDate: e.target.value })} />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-20 w-44 items-center justify-center rounded-md border border-line bg-white">{c.signature ? <img src={c.signature} alt="" className="max-h-full max-w-full" /> : <PenLine size={22} className="text-muted" />}</div>
            <div className="flex flex-wrap gap-2">
              <label className={`btn btn-secondary btn-sm cursor-pointer ${ro ? "pointer-events-none opacity-50" : ""}`}>{t("rp.signUpload")}
                <input type="file" accept="image/*" hidden onChange={(e) => { void pickImage(e.target.files?.[0], { maxWidth: 600, maxHeight: 240, type: "image/png", maxBytes: 150_000 }, (u) => setCfg({ signature: u })); e.target.value = ""; }} /></label>
              {c.signature && !ro && <button className="btn btn-ghost btn-sm" onClick={() => setCfg({ signature: "" })}>{t("rp.signClear")}</button>}
            </div>
          </div>
          {!ro && <SignaturePad onApply={(u) => setCfg({ signature: u })} />}
        </>)}
      </div>
    </div>
  );

  return (
    <>
      <PageHeader title={t("rp.title")} subtitle={project.name}
        actions={<>
          <DateInput aria-label={t("rp.date")} value={dKey} onChange={(e) => e.target.value && setDKey(e.target.value)} className="w-40" />
          <button className="btn btn-secondary btn-sm" onClick={undo} disabled={!canUndo || ro}><Undo2 size={15} /> {t("common.undo")}</button>
          <button className="btn btn-secondary btn-sm" onClick={() => void doCopy()}><Copy size={15} /> {t("rp.copySummary")}</button>
          <button className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer size={15} /> {t("rp.printVector")}</button>
          <PdfThemeSelect /><button className="btn btn-primary btn-sm" onClick={() => void doExport()} disabled={busy}><FileDown size={15} /> {busy ? t("rp.exporting") : t("rp.exportPdf")}</button>
        </>} />
      <div className="mb-2 flex items-center justify-between text-xs text-muted" aria-live="polite">
        <span>{t("rp.autosave")}: {saving ? t("common.saving") : savedAt ? t("common.savedAt", { time: savedAt }) : t("common.saved")}</span>
        <div className="lg:hidden">
          <div className="inline-flex overflow-hidden rounded-md border border-line">
            <button className={`flex h-8 items-center gap-1 px-3 ${mobileView === "edit" ? "bg-accent font-semibold" : "bg-card text-fg"}`} style={mobileView === "edit" ? { color: "var(--c-on-accent)" } : undefined} onClick={() => setMobileView("edit")}><Pencil size={14} /> {t("rp.edit")}</button>
            <button className={`flex h-8 items-center gap-1 px-3 ${mobileView === "preview" ? "bg-accent font-semibold" : "bg-card text-fg"}`} style={mobileView === "preview" ? { color: "var(--c-on-accent)" } : undefined} onClick={() => setMobileView("preview")}><Eye size={14} /> {t("rp.preview")}</button>
          </div>
        </div>
      </div>

      {/* Tab "Nhập liệu" cần bảng rộng: chiếm hết chiều ngang, ẩn bản xem trước trên máy tính. */}
      <div className={`grid gap-4 ${wide ? "" : "lg:grid-cols-[minmax(340px,460px)_minmax(0,1fr)]"}`}>
        <div className={mobileView === "edit" ? "" : "hidden lg:block"}>{editor}</div>
        <div className={`min-w-0 rounded-lg bg-bg-2 p-2 ${mobileView === "preview" ? (wide ? "lg:hidden" : "") : (wide ? "hidden" : "hidden lg:block")}`}>
          <ScaledPages><ReportDocument data={reportData} /></ScaledPages>
        </div>
      </div>

      {/* Bản không co giãn dùng cho xuất PDF và in vector */}
      <div id="print-root" ref={printRoot} className="offscreen" aria-hidden="true"><ReportDocument data={reportData} /></div>
    </>
  );
}
