import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, FolderKanban, Search, X } from "lucide-react";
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
import * as data from "./data";
import { defaultMode, missingLangs, searchGuide, titleFor, visibleToc, type SearchHit } from "./logic";
import type { Guide, GuideMode, GuideSection, GuideVersion, TocItem } from "./types";

const MODE_KEY = "haic_guide_mode";
const MODES: { id: GuideMode; key: TranslationKey }[] = [{ id: "en", key: "guide.modeEn" }, { id: "both", key: "guide.modeBoth" }, { id: "vi", key: "guide.modeVi" }];
const INTRO = "intro";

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
    setGuide(undefined); setLoadErr(false);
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

  // ---- Mục đang xem (tải riêng từng mục) ----
  const [sectionId, setSectionId] = useState<string>(INTRO);
  const [section, setSection] = useState<GuideSection | null>(null);
  const [secLoading, setSecLoading] = useState(false);
  const [secErr, setSecErr] = useState(false);
  useEffect(() => {
    if (!selectedId || !version || sectionId === INTRO) { setSection(null); setSecErr(false); return; }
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
  const openHit = (id: string) => { setTerm(q); setSectionId(id); window.scrollTo({ top: 0 }); };
  const go = (id: string) => { setTerm(""); setSectionId(id); window.scrollTo({ top: 0 }); };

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
    if (!selected || !(await confirm({ message: t("guide.archiveConfirm", { name: selected.name }), danger: true, confirmLabel: t("guide.archive") }))) return;
    await guard(async () => { await data.archiveGuide(selected.id, actor, selected.name); toast("success", t("guide.archived.ok")); reload(); });
  };

  const fmt = (ts?: { toDate?: () => Date } | null) => (ts?.toDate ? ts.toDate().toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB") : "—");
  const idx = toc.findIndex((i) => i.id === sectionId);
  const prev = sectionId === INTRO ? null : idx > 0 ? toc[idx - 1].id : INTRO;
  const next = sectionId === INTRO ? toc[0]?.id ?? null : idx >= 0 && idx < toc.length - 1 ? toc[idx + 1].id : null;
  const cur = toc[idx];
  const flags = (version?.reviewFlags ?? []).filter((f) => isAdmin && (sectionId === INTRO || f.sectionId === sectionId));
  const langName = (l: "en" | "vi") => t(l === "en" ? "guide.langEn" : "guide.langVi");

  const tocGroup = (kind: TocItem["kind"], label: TranslationKey) => {
    const items = toc.filter((i) => i.kind === kind);
    if (!items.length) return null;
    return (
      <div key={kind}>
        <div className="mb-1 mt-3 font-mono text-[11px] tracking-widest text-muted">{t(label)}</div>
        {items.map((i) => (
          <button key={i.id} onClick={() => go(i.id)} aria-current={sectionId === i.id ? "true" : undefined}
            className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm ${sectionId === i.id ? "bg-accent-soft text-accent" : "text-fg hover:bg-hover"}`}>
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
                <button key={p.id} onClick={() => { select(p.id); setPicking(false); setPq(""); }}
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
                <div className="font-serif text-lg font-semibold text-fg">{titleFor(guide.title, mode)}</div>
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
                  <Select label={t("guide.version")} value={version.id} onChange={(e) => { setVersionId(e.target.value); setSectionId(INTRO); }}>
                    {versions.map((v) => <option key={v.id} value={v.id}>{v.versionNumber} · {t(`guide.status.${v.status}` as TranslationKey)}</option>)}
                  </Select>
                )}
                {isAdmin && version.status === "draft" && <button className="btn btn-primary btn-sm" onClick={() => setPub({ summary: version.changeSummary })}>{t("guide.publish")}</button>}
                {isAdmin && guide.hasPublished && <button className="btn btn-danger btn-sm" onClick={archive}>{t("guide.archive")}</button>}
              </div>
            </div>

            {isAdmin && guide.archived && <Notice>{t("guide.archivedNotice")}</Notice>}
            {isAdmin && !guide.archived && version.status === "draft" && <Notice>{t("guide.draftNotice")}</Notice>}
            {version.status === "archived" && <Notice>{t("guide.oldVersionNotice", { v: version.versionNumber })}</Notice>}

            <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
              {/* Mục lục + tìm kiếm */}
              <aside className="card flex flex-col gap-2 p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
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
                            <button key={h.sectionId} onClick={() => openHit(h.sectionId)} className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-hover">
                              <div className="flex items-center justify-between gap-2 text-sm font-medium text-fg"><span><span className="font-mono text-accent">{it.num}</span> {titleFor(it.title, mode === "both" ? "en" : mode) || it.title.en || it.title.vi}</span><span className="shrink-0 text-xs text-muted">{t("guide.matches", { n: h.count })}</span></div>
                              <div className="mt-0.5 line-clamp-2 text-xs text-muted">{h.snippet}</div>
                            </button>
                          );
                        })}
                      </>}
                  </div>
                ) : (
                  <nav aria-label={t("guide.toc")}>
                    <button onClick={() => go(INTRO)} aria-current={sectionId === INTRO ? "true" : undefined}
                      className={`flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm ${sectionId === INTRO ? "bg-accent-soft text-accent" : "text-fg hover:bg-hover"}`}>{t("guide.overview")}</button>
                    {tocGroup("procedure", "guide.procedure")}
                    {tocGroup("appendix", "guide.reference")}
                  </nav>
                )}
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

                {sectionId === INTRO ? (
                  <GuideDoc html={version.intro} mode={mode} project={selected ?? { name: "" }} />
                ) : secLoading ? <LoadingState /> : secErr ? <ErrorState text={t("guide.loadError")} onRetry={() => setSectionId((s) => s)} /> : section && cur ? (
                  <section className="guide-doc" style={{ display: "block" }}>
                    <GuideSectionBody toc={cur} html={section.html} mode={mode} project={selected ?? { name: "" }} term={term} missing={missingLangs(section.html, mode).map(langName)} t={t} />
                  </section>
                ) : <EmptyState text={t("guide.empty")} />}

                <GuideDoc html={version.footer} mode={mode} project={selected ?? { name: "" }} className="mt-6" />

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <button className="btn btn-secondary btn-sm" disabled={!prev} onClick={() => prev && go(prev)}><ChevronLeft size={15} /> {t("guide.prev")}</button>
                  <button className="btn btn-secondary btn-sm" disabled={!next} onClick={() => next && go(next)}>{t("guide.next")} <ChevronRight size={15} /></button>
                </div>
              </main>
            </div>
          </>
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
