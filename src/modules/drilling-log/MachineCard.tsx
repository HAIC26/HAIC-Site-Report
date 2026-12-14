import { useEffect, useRef, useState } from "react";
import { ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import type { TranslationKey } from "@/i18n";
import type { Actor } from "@/core/activity";
import { DrillIcon } from "./DrillIcon";
import { updateMachineField } from "./data";
import { DRILL_LOG_FIELDS, REPAIR_ITEM_OPTIONS, composeRepairItem, formatBreakdownPeriods, getMachineDayLog, localizeRepairItem, parseRepairItem, repairLabel } from "./logic";
import type { BreakdownPeriod, DayLog, DayLogField, DrillMachine } from "./types";

const LABEL: Record<DayLogField, TranslationKey> = {
  operator: "drillLog.f.operator", engineer: "drillLog.f.engineer", morningStart: "drillLog.f.morningStart", lunchBreak: "drillLog.f.lunchBreak",
  afternoonStart: "drillLog.f.afternoonStart", endOfDay: "drillLog.f.endOfDay", breakdownPeriods: "drillLog.f.breakdownPeriods",
  repairItem: "drillLog.f.repairItem", suspensionTime: "drillLog.f.suspensionTime", suspensionReason: "drillLog.f.suspensionReason",
};

type Commit = (field: DayLogField, value: DayLog[DayLogField]) => Promise<void>;

/** Giữ giá trị đang gõ; đồng bộ từ Firestore chỉ khi ô không đang được focus (không mất con trỏ khi có snapshot). */
function useDraft(value: string) {
  const [v, setV] = useState(value);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setV(value); }, [value]);
  return { v, setV, focused };
}

function TextField({ field, value, disabled, commit }: { field: DayLogField; value: string; disabled: boolean; commit: Commit }) {
  const { v, setV, focused } = useDraft(value);
  return (
    <input className="ctl" value={v} disabled={disabled}
      onFocus={() => { focused.current = true; }}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => { focused.current = false; if (v !== value) void commit(field, v); }} />
  );
}

/** Ô giờ + nút ✕ xóa giờ chắc chắn (bộ chọn giờ gốc trên điện thoại có thể không xóa về rỗng thật). */
function TimeField({ field, value, disabled, commit }: { field: DayLogField; value: string; disabled: boolean; commit: Commit }) {
  const { t } = useT();
  const { v, setV, focused } = useDraft(value);
  const set = (nv: string) => { setV(nv); if (nv !== value) void commit(field, nv); };
  return (
    <div className="flex items-center gap-1">
      <input type="time" className="ctl" value={v} disabled={disabled}
        onFocus={() => { focused.current = true; }} onBlur={() => { focused.current = false; }}
        onChange={(e) => set(e.target.value)} />
      {!disabled && (
        <button type="button" className="icon-btn shrink-0" title={t("drillLog.clearTime")} aria-label={t("drillLog.clearTime")} onClick={() => set("")} disabled={!v}>
          <X size={16} />
        </button>
      )}
    </div>
  );
}

/** Nhiều khoảng "hỏng máy → sửa xong" trong cùng một ngày. Lưu cả danh sách mỗi lần đổi giờ / xóa dòng. */
function PeriodsField({ value, disabled, commit }: { value: BreakdownPeriod[]; disabled: boolean; commit: Commit }) {
  const { t } = useT();
  const sig = JSON.stringify(value || []);
  const [rows, setRows] = useState<BreakdownPeriod[]>(value || []);
  useEffect(() => { setRows(JSON.parse(sig) as BreakdownPeriod[]); }, [sig]);

  if (disabled) return <div className="ctl !h-auto min-h-[2.25rem] bg-bg-2 py-2">{formatBreakdownPeriods(value)}</div>;

  const save = (next: BreakdownPeriod[]) => { setRows(next); void commit("breakdownPeriods", next.map((p) => ({ start: p.start || "", end: p.end || "" }))); };
  const edit = (i: number, k: "start" | "end", val: string) => save(rows.map((p, j) => (j === i ? { ...p, [k]: val } : p)));
  return (
    <div className="space-y-2">
      {rows.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <input type="time" className="ctl" aria-label={t("drillLog.periodStart")} value={p.start || ""} onChange={(e) => edit(i, "start", e.target.value)} />
          <span className="text-muted">→</span>
          <input type="time" className="ctl" aria-label={t("drillLog.periodEnd")} value={p.end || ""} onChange={(e) => edit(i, "end", e.target.value)} />
          <button type="button" className="icon-btn shrink-0" title={t("drillLog.removePeriod")} aria-label={t("drillLog.removePeriod")} onClick={() => save(rows.filter((_, j) => j !== i))}><X size={16} /></button>
        </div>
      ))}
      {!rows.length && <div className="text-sm text-muted">{t("drillLog.noPeriods")}</div>}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows([...rows, { start: "", end: "" }])}><Plus size={14} /> {t("drillLog.addPeriod")}</button>
    </div>
  );
}

/** Chọn nhiều hạng mục sửa + "Tự nhập". Chỉ LƯU khi đóng bảng chọn (Xong / bấm lại nút) như app cũ. */
function RepairField({ value, disabled, commit }: { value: string; disabled: boolean; commit: Commit }) {
  const { t, lang } = useT();
  const parsed = parseRepairItem(value);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Set<string>>(parsed.selected);
  const [manualOn, setManualOn] = useState(!!parsed.manual);
  const [manual, setManual] = useState(parsed.manual);
  useEffect(() => {
    if (open) return;
    const p = parseRepairItem(value);
    setSel(p.selected); setManualOn(!!p.manual); setManual(p.manual);
  }, [value, open]);

  if (disabled) return <div className="ctl !h-auto min-h-[2.25rem] bg-bg-2 py-2">{parsed.parts.length ? localizeRepairItem(value, lang).split("; ").join(", ") : "—"}</div>;

  const composed = composeRepairItem(sel, manualOn, manual);
  const summary = composed ? [...REPAIR_ITEM_OPTIONS.filter((o) => sel.has(o)).map((o) => repairLabel(o, lang)), ...(manualOn && manual.trim() ? [manual.trim()] : [])].join(", ") : t("drillLog.repairPlaceholder");
  const close = () => { setOpen(false); if (composed !== value) void commit("repairItem", composed); };
  const toggle = (o: string) => setSel((s) => { const n = new Set(s); if (n.has(o)) n.delete(o); else n.add(o); return n; });

  return (
    <div>
      <button type="button" className="ctl flex !h-auto min-h-[2.25rem] w-full items-center justify-between gap-2 py-2 text-left" aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}>
        <span className={composed ? "" : "text-muted"}>{summary}</span><ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-1 space-y-1 rounded-md border border-line bg-card p-2">
          <div className="grid gap-1 sm:grid-cols-2">
            {REPAIR_ITEM_OPTIONS.map((o) => (
              <label key={o} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-bg-2">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-[var(--c-accent)]" checked={sel.has(o)} onChange={() => toggle(o)} />
                <span>{repairLabel(o, lang)}</span>
              </label>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 font-semibold hover:bg-bg-2">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-[var(--c-accent)]" checked={manualOn} onChange={(e) => setManualOn(e.target.checked)} />
            <span>{t("drillLog.manualInput")}</span>
          </label>
          {manualOn && <textarea className="ctl" rows={2} autoFocus value={manual} placeholder={t("drillLog.manualInputPlaceholder")} onChange={(e) => setManual(e.target.value)} />}
          <div className="flex justify-end"><button type="button" className="btn btn-primary btn-sm" onClick={close}>{t("drillLog.done")}</button></div>
        </div>
      )}
    </div>
  );
}

export function MachineCard({ projectId, machine, dKey, writable, actor, onEdit, onDelete }: {
  projectId: string; machine: DrillMachine; dKey: string; writable: boolean; actor: Actor; onEdit: () => void; onDelete: () => void;
}) {
  const { t } = useT();
  const { toast } = useFeedback();
  const { data, carried } = getMachineDayLog(machine, dKey);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");

  const commit: Commit = async (field, value) => {
    setState("saving");
    try {
      await updateMachineField(projectId, machine.id, dKey, field, value, actor, machine.name || "—");
      setState("saved");
    } catch (e) { console.warn(e); setState("idle"); toast("error", t("drillLog.saveError")); }
  };

  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-fg"><DrillIcon /> {machine.name || "—"}</h2>
        <div className="flex items-center gap-2">
          {state !== "idle" && <span className="text-xs text-muted" aria-live="polite">{state === "saving" ? t("common.saving") : t("common.saved")}</span>}
          {writable && <button className="btn btn-ghost btn-sm" onClick={onEdit}><Pencil size={14} /> {t("common.edit")}</button>}
          {writable && <button className="btn btn-danger btn-sm" onClick={onDelete}><Trash2 size={14} /> {t("common.delete")}</button>}
        </div>
      </div>
      {carried && Object.keys(data).length > 0 && <p className="mb-3 text-xs text-muted">↺ {t("drillLog.carriedNote")}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DRILL_LOG_FIELDS.map((f) => {
          const wide = f.type === "periods" || f.type === "multiselect";
          const val = data[f.key];
          return (
            <div key={f.key} className={wide ? "sm:col-span-2 lg:col-span-3" : ""}>
              <label className="lbl">{t(LABEL[f.key])}</label>
              {f.type === "periods" ? <PeriodsField value={(val as BreakdownPeriod[] | undefined) || []} disabled={!writable} commit={commit} />
                : f.type === "multiselect" ? <RepairField value={(val as string | undefined) || ""} disabled={!writable} commit={commit} />
                : f.type === "time" ? <TimeField field={f.key} value={(val as string | undefined) || ""} disabled={!writable} commit={commit} />
                : <TextField field={f.key} value={(val as string | undefined) || ""} disabled={!writable} commit={commit} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
