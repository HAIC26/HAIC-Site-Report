import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Coffee, Copy, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import type { ActivityPhoto, ReportConfig, ReportMeta, WorkRow } from "@/types";
import { MAX_PHOTOS, PHOTO_PRESETS, hhmm, newId, rowMinutes, toMin, totalMinutes } from "./activity";
import * as photoApi from "./photos";

interface Props {
  projectId: string; ro: boolean;
  meta: ReportMeta; setMeta: (p: Partial<ReportMeta>) => void;
  cfg: ReportConfig; setCfg: (p: Partial<ReportConfig>) => void;
  photos: ActivityPhoto[]; photosLoading: boolean; dKey: string;
  boreholes: string[];
}

function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-fg">
      <input type="checkbox" className="h-4 w-4 accent-[var(--c-accent)]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />{label}
    </label>
  );
}

/** Chú thích: gõ tự do, lưu khi rời ô (không ghi Firestore mỗi phím). */
function CaptionInput({ value, disabled, onCommit, placeholder }: { value: string; disabled: boolean; onCommit: (v: string) => void; placeholder: string }) {
  const [v, setV] = useState(value);
  const [prev, setPrev] = useState(value);
  if (value !== prev) { setPrev(value); setV(value); }
  return <input className="ctl" value={v} disabled={disabled} placeholder={placeholder} maxLength={120}
    onChange={(e) => setV(e.target.value)} onBlur={() => { if (v !== value) onCommit(v.trim()); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}

function PhotosSection({ projectId, dKey, ro, cfg, setCfg, photos, loading }: Pick<Props, "projectId" | "dKey" | "ro" | "cfg" | "setCfg" | "photos"> & { loading: boolean }) {
  const { t } = useT();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const sorted = [...photos].sort((a, b) => a.order - b.order);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    let order = sorted.reduce((m, p) => Math.max(m, p.order), 0);
    let count = sorted.length;
    try {
      for (const f of Array.from(files)) {
        if (count >= MAX_PHOTOS) { toast("error", t("act.photoLimit", { n: MAX_PHOTOS })); break; }
        try { await photoApi.addPhoto(projectId, dKey, f, ++order); count++; } catch (e) { console.warn(e); toast("error", /permission|insufficient/i.test(String((e as { code?: string })?.code ?? "") + String((e as Error)?.message ?? "")) ? t("act.photoDenied") : t("act.photoFail")); }
      }
    } finally { setBusy(false); if (file.current) file.current.value = ""; }
  };
  const move = (i: number, dir: -1 | 1) => { const a = sorted[i], b = sorted[i + dir]; if (a && b) void photoApi.swapOrder(projectId, a, b).catch((e) => { console.warn(e); toast("error", t("common.error")); }); };

  return (
    <section className="rounded-lg border border-line p-3">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-fg">{t("act.photos")}</h3>
        <Toggle checked={!!cfg.showPhotos} disabled={ro} onChange={(v) => setCfg({ showPhotos: v })} label={t("act.showInReport")} />
      </div>
      <p className="mb-2 text-xs text-muted">{t("act.photosHint")} {t("act.photoLimit", { n: MAX_PHOTOS })}</p>
      {!ro && (
        <div className="mb-3">
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => void upload(e.target.files)} />
          <button className="btn btn-secondary btn-sm" disabled={busy || sorted.length >= MAX_PHOTOS} onClick={() => file.current?.click()}><ImagePlus size={15} /> {busy ? t("act.uploading") : t("act.addPhotos")}</button>
        </div>
      )}
      {loading ? null : !sorted.length ? <p className="text-sm text-muted">{t("act.noPhotos")}</p> : (
        <ul className="grid gap-2">{sorted.map((p, i) => (
          <li key={p.id} className="flex gap-2 rounded-md border border-line p-2">
            <img src={p.image} alt="" className="h-20 w-28 shrink-0 rounded object-cover" />
            <div className="grid min-w-0 flex-1 content-start gap-1.5">
              <CaptionInput value={p.caption} disabled={ro} placeholder={t("act.caption")} onCommit={(v) => void photoApi.setCaption(projectId, p.id, v).catch(() => toast("error", t("common.error")))} />
              <div className="flex flex-wrap items-center gap-1">
                <select className="ctl !h-8 !w-auto max-w-[11rem] text-sm" value="" disabled={ro} aria-label={t("act.quickCaption")}
                  onChange={(e) => { if (e.target.value) void photoApi.setCaption(projectId, p.id, e.target.value).catch(() => toast("error", t("common.error"))); }}>
                  <option value="">{t("act.quickCaption")}</option>
                  {PHOTO_PRESETS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
                <span className="flex-1" />
                {!ro && <>
                  <button className="icon-btn" disabled={i === 0} title={t("act.moveUp")} aria-label={t("act.moveUp")} onClick={() => move(i, -1)}><ArrowUp size={16} /></button>
                  <button className="icon-btn" disabled={i === sorted.length - 1} title={t("act.moveDown")} aria-label={t("act.moveDown")} onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
                  <button className="icon-btn text-danger" title={t("act.deletePhoto")} aria-label={t("act.deletePhoto")} onClick={() => void photoApi.removePhoto(projectId, p.id).catch(() => toast("error", t("common.error")))}><Trash2 size={16} /></button>
                </>}
              </div>
            </div>
          </li>
        ))}</ul>
      )}
    </section>
  );
}

function WorkSection({ title, rows, onChange, show, onShow, ro, boreholes, listId, copyFrom }: {
  title: string; rows: WorkRow[]; onChange: (r: WorkRow[]) => void; show: boolean; onShow: (v: boolean) => void; ro: boolean; boreholes: string[]; listId: string; copyFrom?: WorkRow[];
}) {
  const { t } = useT();
  const upd = (id: string, patch: Partial<WorkRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const last = rows[rows.length - 1];
  const add = () => {
    const loc = last?.loc ?? "";
    const from = last?.to || "08:00";
    onChange([...rows, { id: newId(), loc, from, to: "", content: loc ? t("act.drill", { loc }) : "", note: "" }]);
  };
  const addLunch = () => {
    const from = "12:00";
    onChange([...rows, { id: newId(), loc: last?.loc ?? "", from, to: "13:00", content: t("act.lunch"), note: "" }]);
  };
  const total = totalMinutes(rows);
  return (
    <section className="rounded-lg border border-line p-3">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-fg">{title}</h3>
        <Toggle checked={show} disabled={ro} onChange={onShow} label={t("act.showInReport")} />
      </div>
      <p className="mb-2 text-xs text-muted">{t("act.workHint")}</p>
      <datalist id={listId}>{boreholes.map((b) => <option key={b} value={b} />)}</datalist>
      <ul className="grid gap-2">{rows.map((r) => {
        const bad = toMin(r.from) != null && toMin(r.to) != null && (toMin(r.to) as number) < (toMin(r.from) as number);
        return (
          <li key={r.id} className="grid gap-2 rounded-md border border-line p-2 sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_auto]">
            <input className="ctl" list={listId} value={r.loc} disabled={ro} placeholder={t("act.loc")} aria-label={t("act.loc")} onChange={(e) => upd(r.id, { loc: e.target.value })} maxLength={40} />
            <input className="ctl" type="time" value={r.from} disabled={ro} aria-label={t("act.from")} onChange={(e) => upd(r.id, { from: e.target.value })} />
            <input className="ctl" type="time" value={r.to} disabled={ro} aria-label={t("act.to")} onChange={(e) => upd(r.id, { to: e.target.value })} />
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className={`tabular-nums ${bad ? "text-warning" : "text-muted"}`} title={bad ? "+24h" : undefined}>{t("act.minutes", { n: rowMinutes(r) })}</span>
              {!ro && <button className="icon-btn text-danger" title={t("act.deleteRow")} aria-label={t("act.deleteRow")} onClick={() => onChange(rows.filter((x) => x.id !== r.id))}><Trash2 size={16} /></button>}
            </div>
            <input className="ctl sm:col-span-2" value={r.content} disabled={ro} placeholder={t("act.content")} aria-label={t("act.content")} onChange={(e) => upd(r.id, { content: e.target.value })} maxLength={200} />
            <textarea className="ctl !h-auto min-h-9 py-1.5 sm:col-span-2" rows={2} value={r.note} disabled={ro} placeholder={t("act.note")} aria-label={t("act.note")} onChange={(e) => upd(r.id, { note: e.target.value })} maxLength={300} />
          </li>
        );
      })}</ul>
      {!ro && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button className="btn btn-secondary btn-sm" onClick={add}><Plus size={15} /> {t("act.addRow")}</button>
          <button className="btn btn-ghost btn-sm" onClick={addLunch}><Coffee size={15} /> {t("act.addLunch")}</button>
          {copyFrom && copyFrom.length > 0 && !rows.length && (
            <button className="btn btn-ghost btn-sm" onClick={() => onChange(copyFrom.map((r) => ({ ...r, id: newId() })))}><Copy size={15} /> {t("act.copyToday")}</button>
          )}
          <span className="ml-auto text-sm font-semibold tabular-nums text-fg">{t("act.total", { n: total })}</span>
        </div>
      )}
      {ro && <p className="mt-2 text-right text-sm font-semibold tabular-nums text-fg">{t("act.total", { n: total })}</p>}
    </section>
  );
}

export function ActivityPanel(p: Props) {
  const { t } = useT();
  const today = p.meta.workToday ?? [];
  const next = p.meta.workNext ?? [];
  return (
    <div className="grid gap-4">
      <PhotosSection projectId={p.projectId} dKey={p.dKey} ro={p.ro} cfg={p.cfg} setCfg={p.setCfg} photos={p.photos} loading={p.photosLoading} />
      <WorkSection title={t("act.todayWork")} rows={today} onChange={(r) => p.setMeta({ workToday: r })} show={!!p.cfg.showTodayWork} onShow={(v) => p.setCfg({ showTodayWork: v })} ro={p.ro} boreholes={p.boreholes} listId="act-bh-today" />
      <WorkSection title={t("act.nextWork")} rows={next} onChange={(r) => p.setMeta({ workNext: r })} show={!!p.cfg.showNextWork} onShow={(v) => p.setCfg({ showNextWork: v })} ro={p.ro} boreholes={p.boreholes} listId="act-bh-next" copyFrom={today} />
    </div>
  );
}
