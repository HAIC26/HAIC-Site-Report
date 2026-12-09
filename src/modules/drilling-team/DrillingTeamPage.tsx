import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PdfThemeSelect } from "@/theme/PdfThemeSelect";
import { doc, getDoc, limit, orderBy } from "firebase/firestore";
import { FileDown, Plus, Save, Trash2, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { useCollection } from "@/lib/useFirestore";
import { can } from "@/core/permissions";
import { dateKey, daysBetween, displayDate } from "@/core/dates";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/Display";
import { DateInput, TextInput } from "@/components/ui/Form";
import type { TranslationKey } from "@/i18n";
import type { Borehole, CompanySettings } from "@/types";
import { safeFileName } from "@/modules/daily-report/export";
import {
  buildCombinedTeam, computeTotals, dateRangeArray, dayTotal, daysFromSheet, doneBoreholes, rangesOf, emptyForm, formatMoney, formatTotals, formFromPayment,
  normTeamKey, otherCompleted, sumRock, sumSoil, teamSheetFor, teamsList, type SheetForm, type CombinedTeam, type TeamBodyInput,
} from "./calc";
import * as data from "./data";
import { exportLongPdf } from "./pdf";
import { CombinedPayment, SinglePayment } from "./PaymentDocument";
import type { DateRange, DrillTeamPayment, MoneyItem, PayMethod, SheetData, Totals } from "./types";

const k = (s: string) => `drillTeam.${s}` as TranslationKey;
const lastTeamKey = (pid: string) => `dtp_lastTeam_${pid}`;

/** Ô số: giữ chữ đang gõ, chỉ ghi vào phiếu khi rời ô / Enter (như sự kiện "change" của app cũ). */
function Num({ value, onCommit, int, blankZero, disabled, label, className = "w-28" }: {
  value: number; onCommit: (v: number) => void; int?: boolean; blankZero?: boolean; disabled?: boolean; label: string; className?: string;
}) {
  const show = (v: number) => (blankZero && !v ? "" : String(v));
  const [draft, setDraft] = useState(show(value));
  useEffect(() => { setDraft(show(value)); /* eslint-disable-next-line */ }, [value]);
  const commit = () => {
    let n = Number(draft.trim().replace(",", ".")) || 0;
    if (int) n = Math.max(0, Math.round(n));
    setDraft(show(n));
    if (n !== value) onCommit(n);
  };
  return <input className={`ctl !h-9 text-right tabular-nums ${className}`} inputMode="decimal" aria-label={label} value={draft} disabled={disabled}
    onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}

function Cur({ value, onChange, disabled, label }: { value: string; onChange: (v: string) => void; disabled?: boolean; label: string }) {
  return <select className="ctl !h-9 w-24" aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}><option value="USD">USD</option><option value="VND">VND</option></select>;
}

type Job =
  | { kind: "single"; team: string; rep: string; input: Omit<TeamBodyInput, "totals">; totals: Totals }
  | { kind: "combined"; teams: (CombinedTeam & { totals: Totals })[] };

export default function DrillingTeamPage() {
  const { t, lang } = useT();
  const { profile } = useAuth();
  const { selected: project, selectedId: pid, loading: pLoading } = useProjects();
  const { toast, confirm } = useFeedback();
  const writable = can(profile?.role, "data.write");
  const isAdmin = can(profile?.role, "project.delete");
  const actor = useMemo(() => ({ uid: profile?.uid ?? "", name: profile?.name ?? "" }), [profile?.uid, profile?.name]);

  const bhs = useCollection<Borehole>(pid ? `projects/${pid}/boreholes` : null);
  const sheets = useCollection<DrillTeamPayment>(pid ? `projects/${pid}/drillTeamPayments` : null, [orderBy("createdAt", "desc"), limit(200)]);

  const [team, setTeam] = useState("");
  const [form, setForm] = useState<SheetForm>(emptyForm());
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [status, setStatus] = useState<"" | "open" | "completed">("");
  const [busy, setBusy] = useState(false);
  const [combined, setCombined] = useState<string[]>([]);
  const [listCount, setListCount] = useState(10);
  const [job, setJob] = useState<Job | null>(null);
  const jobRef = useRef<HTMLDivElement>(null);
  const jobDone = useRef<((ok: boolean) => void) | null>(null);
  const loadToken = useRef(0);
  const restored = useRef<string | null>(null);

  const teams = useMemo(() => teamsList(bhs.data), [bhs.data]);
  const matched = useMemo(() => doneBoreholes(bhs.data, team), [bhs.data, team]);
  const others = useMemo(() => (team && !matched.length ? otherCompleted(bhs.data, team) : []), [bhs.data, team, matched.length]);
  const totals = useMemo(() => computeTotals(form, matched), [form, matched]);
  const days = useMemo(() => daysFromSheet(form), [form]);
  const patch = useCallback((p: Partial<SheetForm>) => setForm((f) => ({ ...f, ...p })), []);

  const applySheet = useCallback((p: DrillTeamPayment | null, tm: string) => {
    setSheetId(p?.id ?? null); setStatus((p?.status as "open" | "completed") || ""); setForm(formFromPayment(p, tm));
  }, []);

  const selectTeam = useCallback(async (tm: string) => {
    const token = ++loadToken.current;
    setTeam(tm); applySheet(null, tm);
    if (!pid) return;
    try { if (tm) localStorage.setItem(lastTeamKey(pid), tm); else localStorage.removeItem(lastTeamKey(pid)); } catch { /* bỏ qua */ }
    if (!tm) return;
    try {
      const existing = await data.getOpenPayment(pid, tm);
      if (existing && token === loadToken.current) applySheet(existing, tm);
    } catch (e) { console.warn(e); if (token === loadToken.current) toast("error", t(k("loadSheetError"))); }
  }, [pid, applySheet, toast, t]);

  // Đổi dự án: xóa sạch trạng thái cũ.
  useEffect(() => {
    loadToken.current++; setTeam(""); applySheet(null, ""); setCombined([]); setListCount(10); restored.current = null;
  }, [pid, applySheet]);
  // Khôi phục đội chọn gần nhất (1 lần/dự án) khi hố khoan đã tải xong.
  useEffect(() => {
    if (!pid || bhs.loading || restored.current === pid) return;
    restored.current = pid;
    let saved = "";
    try { saved = localStorage.getItem(lastTeamKey(pid)) || ""; } catch { /* bỏ qua */ }
    if (saved && teams.includes(saved)) void selectTeam(saved);
  }, [pid, bhs.loading, teams, selectTeam]);

  // Xuất PDF: dựng tài liệu ngoài màn hình rồi chụp.
  useEffect(() => {
    if (!job) return;
    const el = jobRef.current?.firstElementChild as HTMLElement | null;
    const finish = jobDone.current; jobDone.current = null;
    if (!el) { finish?.(false); setJob(null); return; }
    const name = `${safeFileName(project?.name || "project")}_${job.kind === "single" ? "khoiluong_doikhoan" : "tonghop_doikhoan"}_${dateKey()}.pdf`;
    void (async () => {
      try { await new Promise((r) => setTimeout(r, 50)); await exportLongPdf(el, name); finish?.(true); }
      catch (e) { console.warn(e); finish?.(false); }
      finally { setJob(null); }
    })();
  }, [job, project?.name]);

  const runJob = (j: Job) => new Promise<boolean>((resolve) => { jobDone.current = resolve; setJob(j); });
  const pdfCommon = async () => {
    let company: CompanySettings = {};
    try { const s = await getDoc(doc(db, "settings", "company")); if (s.exists()) company = s.data() as CompanySettings; } catch { /* bỏ qua */ }
    return company;
  };
  const [company, setCompany] = useState<CompanySettings>({});

  const payload = (): SheetData => ({ ...form, team, boreholeIds: matched.map((b) => b.id) });
  const guard = async (fn: () => Promise<void>, errKey: string = k("saveError")) => {
    setBusy(true);
    try { await fn(); } catch (e) { console.warn(e); toast("error", t(errKey as TranslationKey)); } finally { setBusy(false); }
  };

  const save = () => {
    if (!pid || !team) { toast("info", t(k("selectTeamFirst"))); return; }
    void guard(async () => { setSheetId(await data.saveProgress(pid, sheetId, payload(), actor)); setStatus("open"); toast("success", t(k("toastSaved"))); });
  };
  const closeSheet = async (id: string, tm: string) => {
    if (!pid || !(await confirm({ message: t(k("closeConfirm")) }))) return;
    await guard(async () => {
      await data.closePayment(pid, id, tm, actor);
      if (sheetId === id) applySheet(null, team);
      toast("success", t(k("toastClosed")));
    });
  };
  const deleteSheet = async (s: DrillTeamPayment) => {
    if (!pid || !(await confirm({ message: t(k("deleteConfirm")), danger: true, confirmLabel: t("common.delete") }))) return;
    await guard(async () => {
      await data.deletePayment(pid, s.id, s.team || "", actor);
      if (sheetId === s.id) applySheet(null, team);
      toast("success", t(k("toastDeleted")));
    });
  };
  const openSheet = (s: DrillTeamPayment) => {
    const tm = teams.find((l) => normTeamKey(l) === normTeamKey(s.team)) || s.team || "";
    loadToken.current++; setTeam(tm); applySheet(s, tm);
    if (pid) try { localStorage.setItem(lastTeamKey(pid), tm); } catch { /* bỏ qua */ }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const exportSingle = () => {
    if (!pid || !project || !team) { toast("info", t(k("selectTeamFirst"))); return; }
    void guard(async () => {
      const id = await data.finalizePayment(pid, sheetId, payload(), actor);
      setSheetId(id); setStatus("completed");
      setCompany(await pdfCommon());
      const ok = await runJob({
        kind: "single", team, rep: form.drillTeamRep, totals,
        input: {
          method: form.method, boreholes: matched, days: form.method === "daily" ? days : [],
          soilRate: form.soilRate, soilCurrency: form.soilCurrency, rockRate: form.rockRate, rockCurrency: form.rockCurrency,
          workerCurrency: form.workerCurrency, laborCurrency: form.laborCurrency, startDate: form.startDate, endDate: form.endDate, ranges: rangesOf(form),
          allowances: form.allowances, advances: form.advances,
        },
      });
      toast(ok ? "success" : "error", t(ok ? k("toastExported") : k("exportError")));
    });
  };
  const exportCombined = () => {
    if (!project) return;
    if (!combined.length) { toast("info", t(k("selectTeamsFirst"))); return; }
    void guard(async () => {
      const list = combined.map((key) => {
        const label = teams.find((l) => normTeamKey(l) === key) || key;
        return buildCombinedTeam(label, teamSheetFor(sheets.data, label), doneBoreholes(bhs.data, label));
      });
      setCompany(await pdfCommon());
      const ok = await runJob({ kind: "combined", teams: list });
      if (!ok) toast("error", t(k("exportError")));
    }, k("exportError"));
  };

  // ---------- Giao diện ----------
  if (pLoading) return <LoadingState />;
  if (!project || !pid) return <><PageHeader title={t("nav.drillingTeam")} /><EmptyState text={t(k("noProject"))} /></>;

  const ro = !writable;
  const money = (v: number, c: string) => formatMoney(v, c);
  const setItem = (key: "allowances" | "advances", i: number, p: Partial<MoneyItem>) => patch({ [key]: form[key].map((a, n) => (n === i ? { ...a, ...p } : a)) } as Partial<SheetForm>);
  const addItem = (key: "allowances" | "advances") => patch({ [key]: [...form[key], { date: dateKey(), amount: 0, currency: "USD", note: "" }] } as Partial<SheetForm>);
  const delItem = (key: "allowances" | "advances", i: number) => patch({ [key]: form[key].filter((_, n) => n !== i) } as Partial<SheetForm>);
  const setOverride = (dKey: string, p: Partial<SheetForm["dailyOverrides"][string]>) => patch({ dailyOverrides: { ...form.dailyOverrides, [dKey]: { ...(form.dailyOverrides[dKey] || {}), ...p } } });

  const moneyTable = (key: "allowances" | "advances") => {
    const items = form[key]; const adv = key === "advances";
    if (!items.length) return <p className="text-muted">{t(k(adv ? "noAdvances" : "noAllowances"))}</p>;
    return (
      <div className="overflow-x-auto"><table className="tbl">
        <thead><tr><th>{t(k(adv ? "advanceDate" : "dateCol"))}</th><th className="num">{t(k(adv ? "advanceAmount" : "allowanceAmount"))}</th><th>{t(k("currency"))}</th><th>{t("common.note")}</th><th /></tr></thead>
        <tbody>{items.map((a, i) => (
          <tr key={i}>
            <td><input type="date" className="ctl !h-9 w-40" value={a.date || ""} disabled={ro} aria-label={t(k("dateCol"))} onChange={(e) => setItem(key, i, { date: e.target.value })} /></td>
            <td className="num"><Num value={a.amount} blankZero disabled={ro} label={t(k(adv ? "advanceAmount" : "allowanceAmount"))} onCommit={(v) => setItem(key, i, { amount: v })} /></td>
            <td><Cur value={String(a.currency)} disabled={ro} label={t(k("currency"))} onChange={(v) => setItem(key, i, { currency: v })} /></td>
            <td><input className="ctl !h-9 min-w-40" value={a.note} disabled={ro} placeholder={adv ? "" : t(k("allowanceNotePh"))} aria-label={t("common.note")} onChange={(e) => setItem(key, i, { note: e.target.value })} /></td>
            <td>{!ro && <button className="icon-btn text-danger" title={t(k("removeRow"))} aria-label={t(k("removeRow"))} onClick={() => delItem(key, i)}><X size={16} /></button>}</td>
          </tr>
        ))}</tbody>
      </table></div>
    );
  };

  const setRange = (i: number, r: Partial<DateRange>) => patch({ extraRanges: (form.extraRanges ?? []).map((x, j) => (j === i ? { ...x, ...r } : x)) });
  const addRange = () => patch({ extraRanges: [...(form.extraRanges ?? []), { startDate: "", endDate: "" }] });
  const delRange = (i: number) => patch({ extraRanges: (form.extraRanges ?? []).filter((_, j) => j !== i) });
  const rangeTooLong = rangesOf(form).some((r) => r.startDate && r.endDate && daysBetween(r.startDate, r.endDate) >= 400);
  const dayGrand = days.reduce((s, d) => s + dayTotal(d), 0);
  const sheetList = sheets.data;

  return (
    <>
      <PageHeader title={t("nav.drillingTeam")} subtitle={project.name} />

      <div className="card mb-4 p-4">
        <label className="lbl" htmlFor="dtp-team">{t(k("teamLabel"))}</label>
        <select id="dtp-team" className="ctl max-w-sm" value={team} disabled={bhs.loading} onChange={(e) => void selectTeam(e.target.value)}>
          <option value="">{bhs.loading ? t("common.loading") : t(k("teamPick"))}</option>
          {teams.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        {!bhs.loading && !bhs.error && teams.length === 0 && <p className="mt-2 text-muted">{t(k("noTeams"))}</p>}
        {bhs.error && <ErrorState text={t(k("loadError"))} />}
      </div>

      {/* Phiếu đã lưu */}
      <div className="card mb-4 p-4">
        <h2 className="mb-2 font-semibold text-fg">{t(k("savedTitle"))}</h2>
        {sheets.loading ? <LoadingState /> : sheets.error ? <ErrorState text={t(k("loadError"))} /> : sheetList.length === 0 ? <EmptyState text={t(k("noSaved"))} /> : (
          <>
            <ul className="divide-y divide-line">
              {sheetList.slice(0, listCount).map((s) => {
                const ts = s.updatedAt?.toDate?.() ?? s.createdAt?.toDate?.();
                const done = s.status === "completed";
                return (
                  <li key={s.id} className={`flex flex-wrap items-center gap-2 py-2 ${sheetId === s.id ? "font-semibold" : ""}`}>
                    <span className="font-semibold text-fg">{s.team || "—"}</span>
                    <span className={`badge ${done ? "badge-success" : "badge-info"}`}>{t(k(done ? "statusDone" : "statusOpen"))}</span>
                    <span className="text-muted">{t(k(s.method === "daily" ? "methodDaily" : "methodContract"))} · {ts ? ts.toLocaleString(lang === "vi" ? "vi-VN" : "en-US") : "—"}</span>
                    <span className="ml-auto flex gap-2">
                      <button className="btn btn-secondary btn-sm" onClick={() => openSheet(s)}>{t(k("openSheet"))}</button>
                      {writable && !done && <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void closeSheet(s.id, s.team || "")}>{t(k("closeSheet"))}</button>}
                      {isAdmin && <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => void deleteSheet(s)}><Trash2 size={14} /> {t("common.delete")}</button>}
                    </span>
                  </li>
                );
              })}
            </ul>
            {sheetList.length > listCount && <button className="btn btn-ghost btn-sm mt-2" onClick={() => setListCount((n) => n + 20)}>{t(k("showMore"))}</button>}
            {sheetList.length >= 200 && <p className="mt-2 text-xs text-muted">{t(k("listTruncated"))}</p>}
          </>
        )}
      </div>

      {/* Phiếu tổng hợp */}
      <div className="card mb-4 p-4">
        <h2 className="mb-1 font-semibold text-fg">{t(k("combinedTitle"))}</h2>
        <p className="mb-2 text-sm text-muted">{t(k("combinedHint"))}</p>
        {teams.length === 0 ? <p className="text-muted">—</p> : (
          <div className="grid gap-1 sm:grid-cols-2">
            {teams.map((label) => {
              const key = normTeamKey(label); const idx = combined.indexOf(key);
              const done = doneBoreholes(bhs.data, label);
              const totalM = Math.round((sumSoil(done) + sumRock(done)) * 100) / 100;
              const sh = teamSheetFor(sheets.data, label);
              return (
                <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded border border-line px-3 py-2">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--c-accent)]" checked={idx >= 0} onChange={(e) => setCombined((c) => (e.target.checked ? (c.includes(key) ? c : [...c, key]) : c.filter((x) => x !== key)))} />
                  <span className="w-5 text-center text-xs text-muted">{idx >= 0 ? idx + 1 : ""}</span>
                  <span className="flex-1"><span className="font-semibold text-fg">{label}</span><br /><span className="text-xs text-muted">{done.length} {t(k("boreholesDoneUnit"))} · {t(k("totalM"))}: {totalM}</span></span>
                  {sh ? <span className={`badge ${sh.status === "completed" ? "badge-success" : "badge-info"}`}>{t(k(sh.status === "completed" ? "statusDone" : "statusOpen"))}</span> : <span className="badge badge-muted">{t(k("noSheetBadge"))}</span>}
                </label>
              );
            })}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2"><PdfThemeSelect /><button className="btn btn-primary" disabled={busy || !teams.length} onClick={exportCombined}><FileDown size={16} /> {t(k("combinedExport"))}</button></div>
      </div>

      {team && (
        <>
          {/* Hố khoan hoàn thành */}
          <div className="card mb-4 p-4">
            <h2 className="mb-2 font-semibold text-fg">{t(k("completedTitle"))}</h2>
            <div className="overflow-x-auto"><table className="tbl">
              <thead><tr><th>{t(k("boreholeName"))}</th><th className="num">{t(k("soilM"))}</th><th className="num">{t(k("rockM"))}</th><th className="num">{t(k("totalM"))}</th></tr></thead>
              <tbody>{matched.length ? matched.map((b) => (
                <tr key={b.id}><td>{b.name || "—"}</td><td className="num">{b.soilM || 0}</td><td className="num">{b.rockM || 0}</td><td className="num">{(Number(b.soilM) || 0) + (Number(b.rockM) || 0)}</td></tr>
              )) : <tr><td colSpan={4} className="text-center text-muted">{t(k("noCompleted"))}</td></tr>}</tbody>
              {matched.length > 0 && <tfoot><tr className="font-semibold"><td>{t("common.total")}</td><td className="num">{sumSoil(matched)}</td><td className="num">{sumRock(matched)}</td><td className="num">{sumSoil(matched) + sumRock(matched)}</td></tr></tfoot>}
            </table></div>
            {others.length > 0 && (
              <div className="mt-3">
                <p className="mb-2 text-warning">⚠ {t(k("mismatchNote"))}</p>
                <div className="overflow-x-auto"><table className="tbl">
                  <thead><tr><th>{t(k("boreholeName"))}</th><th className="num">{t(k("totalM"))}</th><th>{t(k("teamLabel"))}</th></tr></thead>
                  <tbody>{others.map((b) => <tr key={b.id}><td>{b.name || "—"}</td><td className="num">{(Number(b.soilM) || 0) + (Number(b.rockM) || 0)}</td><td>{b.team || t(k("noTeamAssigned"))}</td></tr>)}</tbody>
                </table></div>
              </div>
            )}
          </div>

          {/* Phương thức tính */}
          <div className="card mb-4 p-4">
            <h2 className="mb-2 font-semibold text-fg">{t(k("paymentMethod"))}</h2>
            <div className="mb-3 flex gap-2">
              {(["contract", "daily"] as PayMethod[]).map((m) => (
                <button key={m} disabled={ro} className={`btn ${form.method === m ? "btn-primary" : "btn-ghost"}`} onClick={() => patch({ method: m })}>{t(k(m === "contract" ? "methodContract" : "methodDaily"))}</button>
              ))}
            </div>
            {form.method === "contract" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {([["soilRate", "soilCurrency"], ["rockRate", "rockCurrency"]] as const).map(([r, c]) => (
                  <div key={r} className="flex items-end gap-2">
                    <div><span className="lbl">{t(k(r))}</span><Num value={form[r]} blankZero disabled={ro} label={t(k(r))} className="w-40" onCommit={(v) => patch({ [r]: v })} /></div>
                    <div><span className="lbl">{t(k("currency"))}</span><Cur value={String(form[c])} disabled={ro} label={t(k("currency"))} onChange={(v) => patch({ [c]: v })} /></div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  <DateInput label={t(k("startDate"))} value={form.startDate} disabled={ro} onChange={(e) => patch({ startDate: e.target.value })} />
                  <DateInput label={t(k("endDate"))} value={form.endDate} disabled={ro} onChange={(e) => patch({ endDate: e.target.value })} />
                </div>
                {(form.extraRanges ?? []).map((r, i) => (
                  <div key={i} className="mb-3 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <DateInput label={`${t(k("period"))} ${i + 2}: ${t(k("startDate"))}`} value={r.startDate} disabled={ro} onChange={(e) => setRange(i, { startDate: e.target.value })} />
                    <DateInput label={`${t(k("period"))} ${i + 2}: ${t(k("endDate"))}`} value={r.endDate} disabled={ro} onChange={(e) => setRange(i, { endDate: e.target.value })} />
                    {!ro && <button className="icon-btn text-danger" title={t(k("removeRange"))} aria-label={t(k("removeRange"))} onClick={() => delRange(i)}><X size={16} /></button>}
                  </div>
                ))}
                {!ro && <div className="mb-3 flex flex-wrap items-center gap-3">
                  <button className="btn btn-ghost btn-sm" onClick={addRange}><Plus size={15} /> {t(k("addRange"))}</button>
                  {(form.extraRanges ?? []).length > 0 && <span className="text-xs text-muted">{t(k("rangeOverlap"))}</span>}
                </div>}
                {rangeTooLong && <p className="mb-2 text-warning">{t(k("dateRangeCapped"))}</p>}
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  {([["workerRate", "workerCurrency", "workerCount"], ["laborRate", "laborCurrency", "laborCount"]] as const).map(([r, c, n]) => (
                    <div key={r} className="flex flex-wrap items-end gap-2">
                      <div><span className="lbl">{t(k(r))}</span><Num value={form[r]} blankZero disabled={ro} label={t(k(r))} className="w-32" onCommit={(v) => patch({ [r]: v })} /></div>
                      <div><span className="lbl">{t(k("currency"))}</span><Cur value={String(form[c])} disabled={ro} label={t(k("currency"))} onChange={(v) => patch({ [c]: v })} /></div>
                      <div><span className="lbl">{t(k(n))}</span><Num int value={form[n]} disabled={ro} label={t(k(n))} className="w-20" onCommit={(v) => patch({ [n]: v })} /></div>
                    </div>
                  ))}
                </div>
                <p className="mb-1 text-xs text-muted sm:hidden">↔ {t(k("swipeHint"))}</p>
                {days.length === 0 ? <p className="text-muted">{t(k("selectDateRange"))}</p> : (
                  <div className="overflow-x-auto"><table className="tbl">
                    <thead><tr><th>{t(k("dateCol"))}</th><th className="num">{t(k("workerCount"))}</th><th className="num">{t(k("workerRate"))}</th><th className="num">{t(k("laborCount"))}</th><th className="num">{t(k("laborRate"))}</th><th className="num">{t(k("dayTotal"))}</th></tr></thead>
                    <tbody>{days.map((d) => (
                      <tr key={d.dKey}>
                        <td className="whitespace-nowrap">{displayDate(d.dKey)}</td>
                        <td className="num"><Num int value={d.workerCount} disabled={ro} label={t(k("workerCount"))} className="w-20" onCommit={(v) => setOverride(d.dKey, { workerCount: v })} /></td>
                        <td className="num"><Num value={d.workerRate} disabled={ro} label={t(k("workerRate"))} className="w-28" onCommit={(v) => setOverride(d.dKey, { workerRate: v })} /></td>
                        <td className="num"><Num int value={d.laborCount} disabled={ro} label={t(k("laborCount"))} className="w-20" onCommit={(v) => setOverride(d.dKey, { laborCount: v })} /></td>
                        <td className="num"><Num value={d.laborRate} disabled={ro} label={t(k("laborRate"))} className="w-28" onCommit={(v) => setOverride(d.dKey, { laborRate: v })} /></td>
                        <td className="num">{dayTotal(d).toLocaleString(lang === "vi" ? "vi-VN" : "en-US")}</td>
                      </tr>
                    ))}</tbody>
                    <tfoot><tr className="font-semibold"><td colSpan={5}>{t("common.total")} ({days.length} {t(k("days"))})</td>
                      <td className="num">{form.workerCurrency === form.laborCurrency ? money(dayGrand, form.workerCurrency) : "—"}</td></tr></tfoot>
                  </table></div>
                )}
              </>
            )}
          </div>

          <div className="card mb-4 p-4">
            <h2 className="mb-2 font-semibold text-fg">{t(k("allowanceTitle"))}</h2>
            {moneyTable("allowances")}
            {!ro && <button className="btn btn-ghost btn-sm mt-2" onClick={() => addItem("allowances")}><Plus size={15} /> {t(k("addAllowance"))}</button>}
          </div>
          <div className="card mb-4 p-4">
            <h2 className="mb-2 font-semibold text-fg">{t(k("advancesTitle"))}</h2>
            {moneyTable("advances")}
            {!ro && <button className="btn btn-ghost btn-sm mt-2" onClick={() => addItem("advances")}><Plus size={15} /> {t(k("addAdvance"))}</button>}
          </div>
          <div className="card mb-4 p-4">
            <h2 className="mb-2 font-semibold text-fg">{t(k("repTitle"))}</h2>
            <TextInput className="max-w-md" label={t(k("repName"))} value={form.drillTeamRep} disabled={ro} placeholder={t(k("repPh"))} onChange={(e) => patch({ drillTeamRep: e.target.value })} />
          </div>

          <div className="card mb-4 p-4">
            <h2 className="mb-2 font-semibold text-fg">{t(k("grandTotalTitle"))}</h2>
            {formatTotals(totals).map((l, i) => <div key={i} className="text-2xl font-bold tabular-nums text-accent">{l}</div>)}
            <p className="mt-2 text-sm text-muted">{sheetId ? t(k(status === "completed" ? "completedNote" : "savedNote")) : t(k("notSavedNote"))}</p>
            {writable && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn btn-secondary" disabled={busy} onClick={save}><Save size={16} /> {t(k("saveProgress"))}</button>
                {sheetId && status !== "completed" && <button className="btn btn-secondary" disabled={busy} onClick={() => void closeSheet(sheetId, team)}>{t(k("closeSheet"))}</button>}
                <PdfThemeSelect /><button className="btn btn-primary" disabled={busy} onClick={exportSingle}><FileDown size={16} /> {t(k("saveExport"))}</button>
              </div>
            )}
          </div>
        </>
      )}

      {job && (
        <div ref={jobRef} className="offscreen" aria-hidden>
          {job.kind === "single"
            ? <SinglePayment c={{ project, company, userName: actor.name, lang, t, exportedAt: new Date().toLocaleString(lang === "vi" ? "vi-VN" : "en-US") }} team={job.team} rep={job.rep} input={job.input} totals={job.totals} />
            : <CombinedPayment c={{ project, company, userName: actor.name, lang, t, exportedAt: new Date().toLocaleString(lang === "vi" ? "vi-VN" : "en-US") }} teams={job.teams} />}
        </div>
      )}
    </>
  );
}
