import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, CopyPlus, FolderKanban, History, Pencil, Printer, Save, Search, X } from "lucide-react";
import { Timestamp } from "firebase/firestore";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { can } from "@/core/permissions";
import { errorMessage } from "@/core/errors";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/Display";
import { Select, TextInput } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import type { TranslationKey } from "@/i18n";
import { GuideDoc } from "./GuideDoc";
import { GuideSectionBody, Notice } from "./GuideSectionBody";
import { RichEditor, type EditorHandle } from "./RichEditor";
import { FRAME_FOOTER, FRAME_INTRO, SectionManager } from "./SectionManager";
import { HistoryModal } from "./HistoryModal";
import { GuidePrint, type PrintJob } from "./GuidePrint";
import { addItem, newSectionId, nextNum, removeItem } from "./tocOps";
import * as data from "./data";
import { defaultMode, missingLangs, searchGuide, titleFor, visibleToc, type SearchHit } from "./logic";
import type { Guide, GuideMode, GuideSection, GuideVersion, TocItem } from "./types";

const MODE_KEY = "haic_guide_mode";
const MODES: { id: GuideMode; key: TranslationKey }[] = [{ id: "en", key: "guide.modeEn" }, { id: "both", key: "guide.modeBoth" }, { id: "vi", key: "guide.modeVi" }];
const INTRO = FRAME_INTRO;
type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";
const MAX_HTML = 300_000;   // ký tự; tiếng Việt tối đa 3 byte/ký tự nên vẫn dưới giới hạn 1 MiB của một tài liệu Firestore

export default function GuidePage() {
  const { t, lang } = useT();
  const { profile } = useAuth();
  const { toast, confirm } = useFeedback();
  const { projects, loading: projectsLoading, selectedId, selected, select } = useProjects();
  const isAdmin = can(profile?.role, "guide.manage");
  const actor = { uid: profile!.uid, name: profile!.name };

  const [mode, setModeState] = useState<GuideMode>(() => {
    try { const v = localStorage.getItem(MODE_KEY); if (v === "en" || v === "vi" || v === "both") return v; } catch { /* không có localStorage */ }
    return defaultMode(lang);
  });
  const setMode = (m: GuideMode) => { setModeState(m); try { localStorage.setItem(MODE_KEY, m); } catch { /* bỏ qua */ } };

  // ---- Bước 1: chọn dự án (danh sách lấy từ module Dự án có sẵn) ----
  const [picking, setPicking] = useState(false);
  const [pq, setPq] = useState("");
  const matches = useMemo(() => {
    const q = pq.trim().toLowerCase();
    return projects.filter((p) => !q || `${p.name} ${p.location ?? ""}`.toLowerCase().includes(q));
  }, [projects, pq]);

  // ---- Hướng dẫn của dự án đang chọn ----
  const [guide, setGuide] = useState<Guide | null | undefined>(undefined);   // undefined = đang tải
  const [versions, setVersions] = useState<GuideVersion[]>([]);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!selectedId) { setGuide(null); setVersions([]); return; }
    let live = true;
    setGuide(undefined); setLoadErr(false); setEditing(false); setSaveState("idle");
    (async () => {
      try {
        const g = await data.loadGuide(selectedId);
        const vs = g ? await data.loadVersions(selectedId, isAdmin) : [];
        if (!live) return;
        setGuide(g); setVersions(vs);
        setVersionId((cur) => (cur && vs.some((v) => v.id === cur) ? cur : (vs.find((v) => v.id === g?.publishedVersionId) ?? vs[0])?.id ?? null));
        setSectionId(INTRO);
      } catch (e) { console.warn(e); if (live) { setLoadErr(true); setGuide(null); } }
    })();
    return () => { live = false; };
  }, [selectedId, isAdmin, tick]);

  const version = versions.find((v) => v.id === versionId) ?? null;
  const toc: TocItem[] = useMemo(() => (version ? visibleToc(version.toc, isAdmin) : []), [version, isAdmin]);

  // Font số/mã hỗ trợ tiếng Việt (nạp một lần, có font dự phòng nếu mạng lỗi)
  useEffect(() => {
    try {
      if (document.getElementById("guide-fonts")) return;
      const l = document.createElement("link"); l.id = "guide-fonts"; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap"; document.head.appendChild(l);
    } catch { /* bỏ qua */ }
  }, []);

  // ---- Chỉnh sửa (Admin) ----
  const [editing, setEditing] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const dirty = saveState === "dirty" || saveState === "error";
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState(false);
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);
  const [chooseEdit, setChooseEdit] = useState(false);
  const [nv, setNv] = useState<{ summary: string } | null>(null);
  const editorRef = useRef<EditorHandle>(null);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const isFrame = (id: string) => id === INTRO || id === FRAME_FOOTER;

  // Cảnh báo khi đóng/tải lại tab hoặc bấm liên kết sang trang khác lúc còn thay đổi chưa lưu
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const onLink = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]");
      if (a && !window.confirm(t("guide.ed.discardConfirm"))) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onLink, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", onLink, true); };
  }, [dirty, t]);
  const confirmLeave = useCallback(async () => !dirtyRef.current || (await confirm({ message: t("guide.ed.discardConfirm"), danger: true, confirmLabel: t("guide.ed.discard") })), [confirm, t]);
  const patchVersion = (patch: Partial<GuideVersion>) => setVersions((vs) => vs.map((v) => (v.id === versionId ? { ...v, ...patch, updatedAt: Timestamp.now(), updatedBy: { uid: actor.uid, name: actor.name } } : v)));

  // ---- Mục đang xem (tải riêng từng mục) ----
  const [sectionId, setSectionId] = useState<string>(INTRO);
  const [section, setSection] = useState<GuideSection | null>(null);
  const [secLoading, setSecLoading] = useState(false);
  const [secErr, setSecErr] = useState(false);
  useEffect(() => {
    if (!selectedId || !version || isFrame(sectionId)) { setSection(null); setSecErr(false); return; }
    let live = true; setSecLoading(true); setSecErr(false);
    data.loadSection(selectedId, version.id, sectionId, isAdmin)
      .then((s) => { if (live) setSection(s); })
      .catch((e) => { console.warn(e); if (live) setSecErr(true); })
      .finally(() => { if (live) setSecLoading(false); });
    return () => { live = false; };
  }, [selectedId, version?.id, sectionId, isAdmin]);

  // ---- Tìm kiếm trong hướng dẫn ----
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");           // từ khóa đang tô sáng trong mục
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    if (!selectedId || !version || q.trim().length < 2) { setHits(null); setSearching(false); return; }
    let live = true; setSearching(true);
    const h = setTimeout(async () => {
      try {
        const all = await data.loadAllSections(selectedId, version.id, isAdmin);
        if (live) setHits(searchGuide(q, toc, all));
      } catch (e) { console.warn(e); if (live) toast("error", t("guide.loadError")); }
      finally { if (live) setSearching(false); }
    }, 300);
    return () => { live = false; clearTimeout(h); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, selectedId, version?.id, toc]);
  const go = async (id: string) => { if (id !== sectionId && !(await confirmLeave())) return; setSaveState("idle"); setTerm(""); setSectionId(id); window.scrollTo({ top: 0 }); };
  const openHit = async (id: string) => { if (id !== sectionId && !(await confirmLeave())) return; setSaveState("idle"); setTerm(q); setSectionId(id); window.scrollTo({ top: 0 }); };
  const pickProject = async (id: string) => { if (!(await confirmLeave())) return; select(id); setPicking(false); setPq(""); };
  const pickVersion = async (id: string) => { if (!(await confirmLeave())) return; setEditing(false); setSaveState("idle"); setVersionId(id); setSectionId(INTRO); };

  // ---- Hành động của Admin ----
  const guard = async (fn: () => Promise<void>) => { try { await fn(); } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); } };
  const create = async () => {
    if (!selected || !(await confirm({ message: t("guide.createConfirm", { name: selected.name }), confirmLabel: t("guide.createFromTemplate") }))) return;
    await guard(async () => {
      try { await data.createGuideFromTemplate(selected.id, selected.name, actor); toast("success", t("guide.created")); reload(); }
      catch (e) { if ((e as Error).message === "guide-exists") { toast("error", t("guide.exists")); reload(); } else throw e; }
    });
  };
  const [pub, setPub] = useState<{ summary: string } | null>(null);
  const doPublish = async () => {
    if (!selected || !guide || !version || !pub) return;
    await guard(async () => { await data.publishVersion(selected.id, guide, version, pub.summary, actor, selected.name); setPub(null); toast("success", t("guide.published.ok")); reload(); });
  };
  const archive = async () => {
    if (!selected || !guide || !(await confirm({ message: t("guide.archiveConfirm", { name: selected.name }), danger: true, confirmLabel: t("guide.archive") }))) return;
    await guard(async () => { await data.archiveGuide(selected.id, guide, actor, selected.name); toast("success", t("guide.archived.ok")); reload(); });
  };

  const idx = toc.findIndex((i) => i.id === sectionId);
  const cur = toc[idx];
  const editLabel = () => (sectionId === INTRO ? t("guide.overview") : sectionId === FRAME_FOOTER ? t("guide.ed.footerEdit") : `${cur?.num ?? ""} ${cur ? titleFor(cur.title, "en") || titleFor(cur.title, "vi") : ""}`.trim());
  const save = useCallback(async (): Promise<boolean> => {
    if (!selected || !version || !editorRef.current || saveState === "saving") return false;
    const html = editorRef.current.getHtml();
    if (html.length > MAX_HTML) { toast("error", t("guide.ed.tooBig")); return false; }
    setSaveState("saving");
    try {
      if (sectionId === INTRO) { await data.saveFrame(selected.id, version, { intro: html }, actor); patchVersion({ intro: html }); }
      else if (sectionId === FRAME_FOOTER) { await data.saveFrame(selected.id, version, { footer: html }, actor); patchVersion({ footer: html }); }
      else { await data.saveSection(selected.id, version, sectionId, html, actor, editLabel()); setSection((s) => (s ? { ...s, html } : s)); patchVersion({}); }
      setSaveState("saved"); return true;
    } catch (e) { console.warn(e); setSaveState("error"); toast("error", errorMessage(e, t)); return false; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, version, sectionId, saveState, cur]);
  useEffect(() => {
    if (!editing) return;
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void save(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [editing, save]);

  const beginEdit = () => { if (!version) return; if (version.status === "draft") setEditing(true); else if (version.status === "published") setChooseEdit(true); };
  const endEdit = async () => { if (!(await confirmLeave())) return; setEditing(false); setSaveState("idle"); };
  const applyToc = async (next: TocItem[], label: string) => {
    if (!selected || !version) return;
    setBusy(true);
    try { await data.saveToc(selected.id, version, next, actor, label); patchVersion({ toc: next }); }
    catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
    finally { setBusy(false); }
  };
  const addSec = async (kind: TocItem["kind"], parent?: string) => {
    if (!selected || !version || !(await confirmLeave())) return;
    const id = newSectionId(version.toc, kind, parent);
    const item: TocItem = { id, kind, num: nextNum(version.toc, kind, parent), title: { en: t("guide.ed.newTitleEn"), vi: t("guide.ed.newTitleVi") }, visible: true, ...(parent ? { parent } : {}) };
    const next = addItem(version.toc, item);
    setBusy(true);
    try {
      await data.addSection(selected.id, version, next, item, `<p class="en">${t("guide.ed.sampleEn")}</p><p class="vi">${t("guide.ed.sampleVi")}</p>`, actor);
      patchVersion({ toc: next }); setSaveState("idle"); setTerm(""); setSectionId(id);
    } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
    finally { setBusy(false); }
  };
  const delSec = async (id: string) => {
    if (!selected || !version) return;
    const it = version.toc.find((x) => x.id === id); if (!it) return;
    const { toc: next, removed } = removeItem(version.toc, id);
    if (!(await confirm({ message: t("guide.ed.delSecConfirm", { name: `${it.num} ${titleFor(it.title, "en") || titleFor(it.title, "vi")}`, n: removed.length - 1 }), danger: true, confirmLabel: t("common.delete") }))) return;
    setBusy(true);
    try {
      await data.deleteSections(selected.id, version, next, removed, actor, `${it.num} ${titleFor(it.title, "en") || titleFor(it.title, "vi")}`);
      patchVersion({ toc: next });
      if (removed.includes(sectionId)) { setSaveState("idle"); setSectionId(INTRO); }
    } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
    finally { setBusy(false); }
  };
  const doNewVersion = async () => {
    if (!selected || !guide || !version || !nv) return;
    await guard(async () => {
      const created = await data.createNewVersion(selected.id, guide, version, versions.map((v) => v.versionNumber), nv.summary, actor);
      setNv(null); setChooseEdit(false); setVersionId(created.id); setSectionId(INTRO); setEditing(true); setSaveState("idle");
      toast("success", t("guide.ed.versionCreated", { v: created.versionNumber })); reload();
    });
  };
  const delDraft = async () => {
    if (!selected || !guide || !version || version.status !== "draft" || versions.length < 2) return;
    if (!(await confirm({ message: t("guide.ed.delDraftConfirm", { v: version.versionNumber }), danger: true, confirmLabel: t("common.delete") }))) return;
    await guard(async () => { await data.deleteDraftVersion(selected.id, guide, version, actor); setEditing(false); setSaveState("idle"); setVersionId(null); toast("success", t("guide.ed.draftDeleted")); reload(); });
  };

  const fmt = (ts?: { toDate?: () => Date } | null) => (ts?.toDate ? ts.toDate().toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB") : "—");
  const prev = sectionId === INTRO ? null : idx > 0 ? toc[idx - 1].id : INTRO;
  const next = sectionId === INTRO ? toc[0]?.id ?? null : idx >= 0 && idx < toc.length - 1 ? toc[idx + 1].id : null;
  const flags = (version?.reviewFlags ?? []).filter((f) => isAdmin && (sectionId === INTRO || f.sectionId === sectionId));
  const langName = (l: "en" | "vi") => t(l === "en" ? "guide.langEn" : "guide.langVi");

  const tocGroup = (kind: TocItem["kind"], label: TranslationKey) => {
    const items = toc.filter((i) => i.kind === kind);
    if (!items.length) return null;
    return (
      <div key={kind}>
        <div className="mb-1 mt-3 font-mono text-[11px] tracking-widest text-muted">{t(label)}</div>
        {items.map((i) => (
          <button key={i.id} onClick={() => void go(i.id)} aria-current={sectionId === i.id ? "true" : undefined}
            className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm ${i.parent ? "ml-4 w-[calc(100%-1rem)]" : ""} ${sectionId === i.id ? "bg-accent-soft text-accent" : "text-fg hover:bg-hover"}`}>
            <span className="w-4 shrink-0 font-mono text-accent">{i.num}</span>
            <span className="min-w-0">
              <span className="block">{titleFor(i.title, mode === "both" ? "en" : mode) || titleFor(i.title, mode === "en" ? "vi" : "en")}{!i.visible && <span className="ml-1 text-xs text-muted">{t("guide.hiddenSection")}</span>}</span>
              {mode === "both" && i.title.vi && <span className="block text-xs italic text-muted">{i.title.vi}</span>}
            </span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("guide.title")} actions={
        <div className="inline-flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("guide.mode")}>
          {MODES.map((m) => (
            <button key={m.id} onClick={() => setMode(m.id)} aria-pressed={mode === m.id}
              className={`px-3 py-1.5 font-mono text-xs ${mode === m.id ? "bg-accent text-white" : "text-fg hover:bg-hover"}`}>{t(m.key)}</button>
          ))}
        </div>} />

      {/* Bước 1: dự án */}
      <div className="card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FolderKanban size={18} className="shrink-0 text-accent" />
            <div className="min-w-0">
              <div className="truncate font-semibold text-fg">{selected?.name ?? t("guide.step1")}</div>
              {selected?.location && <div className="truncate text-xs text-muted">{selected.location}</div>}
            </div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => setPicking((v) => !v)}>{picking ? t("common.close") : t("guide.changeProject")}</button>
        </div>
        {picking && (
          <div className="mt-3 flex flex-col gap-2">
            <TextInput aria-label={t("guide.searchProject")} placeholder={t("guide.searchProject")} value={pq} onChange={(e) => setPq(e.target.value)} />
            <div className="max-h-56 overflow-y-auto rounded-md border border-line">
              {matches.length === 0 && <div className="p-3 text-sm text-muted">{t("guide.noProjectMatch")}</div>}
              {matches.map((p) => (
                <button key={p.id} onClick={() => void pickProject(p.id)}
                  className={`block w-full border-b border-line px-3 py-2 text-left text-sm last:border-b-0 hover:bg-hover ${p.id === selectedId ? "bg-accent-soft" : ""}`}>
                  <div className="font-medium text-fg">{p.name}</div>
                  {p.location && <div className="text-xs text-muted">{p.location}</div>}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {projectsLoading || guide === undefined ? <LoadingState /> :
        !projects.length ? <EmptyState text={t("guide.noProjects")} /> :
        loadErr ? <ErrorState text={t("guide.loadError")} onRetry={reload} /> :
        !guide || !version ? (
          <EmptyState text={isAdmin ? t("guide.emptyAdmin") : t("guide.empty")}
            action={isAdmin && selected && !guide ? <button className="btn btn-primary" onClick={create}>{t("guide.createFromTemplate")}</button> : undefined} />
        ) : (
          <>
            {/* Thông tin hướng dẫn */}
            <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <div className="text-lg font-semibold text-fg" style={{ fontFamily: "var(--font-head, var(--font-sans))" }}>{titleFor(guide.title, mode)}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className={`badge ${version.status === "published" ? "badge-success" : version.status === "draft" ? "badge-warning" : "badge-muted"}`}>{t(`guide.status.${version.status}` as TranslationKey)}</span>
                  <span>{t("guide.version")} <b className="font-mono text-fg">{version.versionNumber}</b></span>
                  {version.publishedAt && <span>{t("guide.published")}: {fmt(version.publishedAt)}{version.publishedBy ? ` ${t("guide.by")} ${version.publishedBy.name}` : ""}</span>}
                  <span>{t("guide.updated")}: {fmt(version.updatedAt ?? version.createdAt)}{version.updatedBy ? ` ${t("guide.by")} ${version.updatedBy.name}` : ""}</span>
                </div>
                {version.changeSummary && <div className="mt-1 text-xs text-muted">{version.changeSummary}</div>}
              </div>
              <div className="flex flex-wrap items-end gap-2">
                {versions.length > 1 && (
                  <Select label={t("guide.version")} value={version.id} onChange={(e) => void pickVersion(e.target.value)}>
                    {versions.map((v) => <option key={v.id} value={v.id}>{v.versionNumber} · {t(`guide.status.${v.status}` as TranslationKey)}</option>)}
                  </Select>
                )}
                {!editing && (
                  <div className="flex items-center gap-1">
                    <button className="btn btn-secondary btn-sm" disabled={!!printJob} onClick={() => setPrintJob({ scope: "all" })} title={t("guide.print.hint")}><Printer size={14} /> {printJob ? t("guide.print.preparing") : t("guide.print.all")}</button>
                    {cur && !isFrame(sectionId) && <button className="btn btn-secondary btn-sm" disabled={!!printJob} onClick={() => setPrintJob({ scope: "section", sectionId })} title={t("guide.print.hint")}>{t("guide.print.section")}</button>}
                  </div>
                )}
                {isAdmin && !editing && version.status !== "archived" && <button className="btn btn-secondary btn-sm" onClick={beginEdit}><Pencil size={14} /> {t("guide.ed.edit")}</button>}
                {isAdmin && <button className="btn btn-secondary btn-sm" onClick={() => setHist(true)}><History size={14} /> {t("guide.hist.title")}</button>}
                {isAdmin && version.status !== "draft" && !editing && <button className="btn btn-secondary btn-sm" onClick={() => setNv({ summary: "" })}><CopyPlus size={14} /> {t("guide.ed.newVersion")}</button>}
                {isAdmin && version.status === "draft" && versions.length > 1 && !editing && <button className="btn btn-danger btn-sm" onClick={delDraft}>{t("guide.ed.delDraft")}</button>}
                {isAdmin && version.status === "draft" && <button className="btn btn-primary btn-sm" disabled={dirty} title={dirty ? t("guide.ed.saveFirst") : undefined} onClick={() => setPub({ summary: version.changeSummary })}>{t("guide.publish")}</button>}
                {isAdmin && guide.hasPublished && <button className="btn btn-danger btn-sm" onClick={archive}>{t("guide.archive")}</button>}
              </div>
            </div>

            {isAdmin && guide.archived && <Notice>{t("guide.archivedNotice")}</Notice>}
            {isAdmin && !guide.archived && version.status === "draft" && <Notice>{t("guide.draftNotice")}</Notice>}
            {version.status === "archived" && <Notice>{t("guide.oldVersionNotice", { v: version.versionNumber })}</Notice>}

            <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
              {/* Mục lục + tìm kiếm */}
              <aside className="card flex flex-col gap-2 p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
                {editing && isAdmin ? (
                  <SectionManager toc={version.toc} current={sectionId} mode={mode} busy={busy} onSelect={(id) => void go(id)} onToc={(n, l) => void applyToc(n, l)} onAdd={(k, par) => void addSec(k, par)} onDelete={(id) => void delSec(id)} />
                ) : <>
                <div className="relative">
                  <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input className="ctl !pl-8 !pr-8" aria-label={t("guide.search")} placeholder={t("guide.search")} value={q} onChange={(e) => setQ(e.target.value)} />
                  {q && <button className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted" aria-label={t("common.close")} onClick={() => { setQ(""); setTerm(""); }}><X size={14} /></button>}
                </div>
                {q.trim().length >= 2 ? (
                  <div>
                    {searching ? <div className="p-2 text-sm text-muted">{t("guide.searching")}</div> :
                      hits && hits.length === 0 ? <div className="p-2 text-sm text-muted">{t("guide.noResults")}</div> :
                      hits && <>
                        <div className="px-2 pb-1 text-xs text-muted">{t("guide.results", { n: hits.length })}</div>
                        {hits.map((h) => {
                          const it = toc.find((x) => x.id === h.sectionId)!;
                          return (
                            <button key={h.sectionId} onClick={() => void openHit(h.sectionId)} className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-hover">
                              <div className="flex items-center justify-between gap-2 text-sm font-medium text-fg"><span><span className="font-mono text-accent">{it.num}</span> {titleFor(it.title, mode === "both" ? "en" : mode) || it.title.en || it.title.vi}</span><span className="shrink-0 text-xs text-muted">{t("guide.matches", { n: h.count })}</span></div>
                              <div className="mt-0.5 line-clamp-2 text-xs text-muted">{h.snippet}</div>
                            </button>
                          );
                        })}
                      </>}
                  </div>
                ) : (
                  <nav aria-label={t("guide.toc")}>
                    <button onClick={() => void go(INTRO)} aria-current={sectionId === INTRO ? "true" : undefined}
                      className={`flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm ${sectionId === INTRO ? "bg-accent-soft text-accent" : "text-fg hover:bg-hover"}`}>{t("guide.overview")}</button>
                    {tocGroup("procedure", "guide.procedure")}
                    {tocGroup("appendix", "guide.reference")}
                  </nav>
                )}
                </>}
              </aside>

              {/* Nội dung */}
              <main className="card min-w-0 p-4 sm:p-6">
                {flags.length > 0 && (
                  <div className="mb-4 rounded-md border border-warning p-3 text-sm" style={{ background: "color-mix(in srgb, var(--c-warning) 10%, transparent)" }}>
                    <div className="flex items-center gap-2 font-semibold text-fg"><AlertTriangle size={16} className="text-warning" /> {t("guide.review")}</div>
                    <p className="mt-1 text-xs text-muted">{t("guide.reviewHint")}</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {flags.map((f) => {
                        const it = version.toc.find((x) => x.id === f.sectionId);
                        return <li key={f.sectionId}>{sectionId === INTRO && it && <b className="mr-1 font-mono">{it.num}:</b>}{titleFor(f.note, mode)}</li>;
                      })}
                    </ul>
                    {sectionId === INTRO && version.reviewNote && <p className="mt-2 text-xs italic text-muted">{titleFor(version.reviewNote, mode)}</p>}
                  </div>
                )}

                {editing && isAdmin && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-bg-2 px-3 py-2">
                    <div className="min-w-0 text-sm"><b className="text-fg">{t("guide.ed.editing")}:</b> <span className="text-muted">{editLabel()}</span>
                      {version.status === "published" && <span className="ml-2 badge badge-warning">{t("guide.ed.liveWarn")}</span>}</div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs ${saveState === "error" ? "text-danger" : saveState === "dirty" ? "text-warning" : "text-muted"}`} role="status" aria-live="polite">{t(`guide.ed.state.${saveState}` as TranslationKey)}</span>
                      <button className="btn btn-primary btn-sm" disabled={saveState === "saving" || saveState === "idle" || saveState === "saved"} onClick={() => void save()}><Save size={14} /> {t("common.save")}</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => void endEdit()}>{t("guide.ed.done")}</button>
                    </div>
                  </div>
                )}

                {editing && isAdmin && (isFrame(sectionId) || section) && !secLoading ? (
                  <RichEditor ref={editorRef} resetKey={`${version.id}/${sectionId}`} mode={mode} pid={selected!.id} actor={actor}
                    html={sectionId === INTRO ? version.intro : sectionId === FRAME_FOOTER ? version.footer : section?.html ?? ""}
                    onDirty={() => setSaveState((s) => (s === "saving" ? s : "dirty"))} />
                ) : sectionId === FRAME_FOOTER ? (
                  <EmptyState text={t("guide.ed.footerOnlyEdit")} />
                ) : sectionId === INTRO ? (
                  <GuideDoc html={version.intro} mode={mode} project={selected ?? { name: "" }} pid={selected?.id} />
                ) : secLoading ? <LoadingState /> : secErr ? <ErrorState text={t("guide.loadError")} onRetry={() => setSectionId((s) => s)} /> : section && cur ? (
                  <section className="guide-doc" style={{ display: "block" }}>
                    <GuideSectionBody toc={cur} html={section.html} mode={mode} project={selected ?? { name: "" }} pid={selected?.id} term={term} missing={missingLangs(section.html, mode).map(langName)} t={t} />
                  </section>
                ) : <EmptyState text={t("guide.empty")} />}

                {!editing && <GuideDoc html={version.footer} mode={mode} project={selected ?? { name: "" }} className="mt-6" pid={selected?.id} />}

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <button className="btn btn-secondary btn-sm" disabled={!prev} onClick={() => prev && void go(prev)}><ChevronLeft size={15} /> {t("guide.prev")}</button>
                  <button className="btn btn-secondary btn-sm" disabled={!next} onClick={() => next && void go(next)}>{t("guide.next")} <ChevronRight size={15} /></button>
                </div>
              </main>
            </div>
          </>
        )}

      {printJob && selected && guide && version && (
        <GuidePrint pid={selected.id} project={selected} guide={guide} version={version} mode={mode} isAdmin={isAdmin} job={printJob}
          onDone={() => setPrintJob(null)} onError={() => { setPrintJob(null); toast("error", t("guide.print.error")); }} />
      )}
      {hist && selected && <HistoryModal pid={selected.id} onClose={() => setHist(false)} />}
      {chooseEdit && version && (
        <Modal title={t("guide.ed.editPublishedTitle")} onClose={() => setChooseEdit(false)}
          footer={<button className="btn btn-secondary" onClick={() => setChooseEdit(false)}>{t("common.cancel")}</button>}>
          <p className="mb-3 text-sm text-muted">{t("guide.ed.editPublishedHint", { v: version.versionNumber })}</p>
          <div className="flex flex-col gap-2">
            <button className="btn btn-primary justify-start" onClick={() => { setChooseEdit(false); setNv({ summary: "" }); }}>{t("guide.ed.optNewVersion")}</button>
            <button className="btn btn-secondary justify-start" onClick={() => { setChooseEdit(false); setEditing(true); }}>{t("guide.ed.optDirect")}</button>
          </div>
        </Modal>
      )}
      {nv && version && (
        <Modal title={t("guide.ed.newVersionTitle", { v: version.versionNumber })} onClose={() => setNv(null)}
          footer={<><button className="btn btn-secondary" onClick={() => setNv(null)}>{t("common.cancel")}</button><button className="btn btn-primary" onClick={doNewVersion}>{t("guide.ed.createVersion")}</button></>}>
          <p className="mb-3 text-sm text-muted">{t("guide.ed.newVersionHint")}</p>
          <TextInput label={t("guide.changeSummary")} value={nv.summary} maxLength={300} onChange={(e) => setNv({ summary: e.target.value })} />
        </Modal>
      )}
      {pub && version && (
        <Modal title={t("guide.publishTitle", { v: version.versionNumber })} onClose={() => setPub(null)}
          footer={<><button className="btn btn-secondary" onClick={() => setPub(null)}>{t("common.cancel")}</button><button className="btn btn-primary" onClick={doPublish}>{t("guide.publish")}</button></>}>
          <p className="mb-3 text-sm text-muted">{t("guide.publishHint")}</p>
          <TextInput label={t("guide.changeSummary")} value={pub.summary} maxLength={300} onChange={(e) => setPub({ summary: e.target.value })} />
        </Modal>
      )}
    </div>
  );
}
