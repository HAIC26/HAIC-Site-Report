import { useEffect, useMemo, useState } from "react";
import { PdfThemeSelect } from "@/theme/PdfThemeSelect";
import { limit, orderBy } from "firebase/firestore";
import { Download, Plus, X } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { DateInput, Select, TextInput } from "@/components/ui/Form";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/Display";
import { useCollection } from "@/lib/useFirestore";
import { dateKey } from "@/core/dates";
import { safeFileName } from "@/modules/daily-report/export";
import type { Project } from "@/types";
import { addConsumable, deleteConsumable, getMaterialsOnce, setConsumableDay, updateLogItemRemaining } from "./data";
import { availableFromCheckout, includesQ, materialLabel, parseQty, remainingOf, remainingUpdates, sortByName } from "./logic";
import type { Consumable, EquipmentLog, MaterialLite } from "./types";
import { usePdfExport } from "./usePdfExport";

const LOG_LIMIT = 100; // số phiếu xuất gần nhất dùng cho "Từ phiếu xuất kho"

/** Ô số lượng tiêu hao của ngày đang chọn: lưu khi rời ô / Enter. */
function DayQty({ value, disabled, label, onCommit }: { value: number | undefined; disabled: boolean; label: string; onCommit: (n: number) => void }) {
  const [txt, setTxt] = useState(value == null ? "" : String(value));
  useEffect(() => { setTxt(value == null ? "" : String(value)); }, [value]);
  const commit = () => {
    if (txt === (value == null ? "" : String(value))) return;
    onCommit(parseQty(txt.replace(",", ".")));
  };
  return <input className="ctl !h-8 w-24 text-right tabular-nums" inputMode="decimal" disabled={disabled} aria-label={label} value={txt}
    onChange={(e) => setTxt(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}

export function ConsumablesTab({ project, writable, actor }: { project: Project; writable: boolean; actor: { uid: string; name: string } }) {
  const { t, lang } = useT();
  const { toast, confirm } = useFeedback();
  const [dKey, setDKey] = useState(dateKey());
  const [fq, setFq] = useState("");
  const [lq, setLq] = useState("");
  const [materials, setMaterials] = useState<MaterialLite[]>([]);
  const [matId, setMatId] = useState("");
  const [custom, setCustom] = useState("");
  const [unit, setUnit] = useState("");
  const pdf = usePdfExport();
  const items = useCollection<Consumable>(`projects/${project.id}/consumables`, [orderBy("name")]);
  const logs = useCollection<EquipmentLog>(`projects/${project.id}/equipmentLogs`, [orderBy("createdAt", "desc"), limit(LOG_LIMIT)]);

  useEffect(() => {
    if (!writable) return;
    let on = true;
    getMaterialsOnce().then((m) => on && setMaterials(sortByName(m))).catch((e) => console.warn("failed to load materials", e));
    return () => { on = false; };
  }, [writable]);

  const available = useMemo(() => availableFromCheckout(logs.data, items.data, lang, fq), [logs.data, items.data, lang, fq]);
  const visible = useMemo(() => items.data.filter((c) => includesQ(c.name, lq)), [items.data, lq]);
  const fail = (e: unknown) => { console.warn(e); toast("error", t("equipment.saveError")); };

  const addManual = async () => {
    const m = materials.find((x) => x.id === matId);
    const name = m ? materialLabel(m) : custom.trim();
    if (!name) { toast("error", t("equipment.customNameRequired")); return; }
    try { await addConsumable(project.id, { name, unit: unit.trim() }, actor); setMatId(""); setCustom(""); setUnit(""); } catch (e) { fail(e); }
  };

  const exportReport = async () => {
    // Khấu trừ tiêu hao và ghi lại "còn lại" vào phiếu xuất gốc trước khi xuất.
    for (const u of writable ? remainingUpdates(items.data, logs.data) : []) {
      try { await updateLogItemRemaining(project.id, u.logId, u.itemIndex, u.remaining, actor); } catch (e) { console.warn("cannot update source log remaining", e); }
    }
    const ok = await pdf.run("consumables", (company) => ({ kind: "consumables", project, consumables: items.data, company, preparedBy: actor.name, lang, t }),
      `${safeFileName(project.name)}_vattutieuhao_${dateKey()}.pdf`);
    if (!ok) toast("error", t("equipment.exportFailed"));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <DateInput label={t("equipment.date")} value={dKey} onChange={(e) => setDKey(e.target.value || dateKey())} className="w-44" />
        <PdfThemeSelect />
        <button className="btn btn-secondary" disabled={!!pdf.busy || !items.data.length} onClick={() => void exportReport()}><Download size={16} /> {pdf.busy ? t("equipment.exporting") : t("equipment.exportConsumables")}</button>
      </div>

      {writable && (
        <>
          <div className="card space-y-3 p-4">
            <h3 className="font-semibold text-fg">{t("equipment.fromCheckoutTitle")}</h3>
            <TextInput value={fq} onChange={(e) => setFq(e.target.value)} placeholder={t("equipment.searchList")} aria-label={t("equipment.searchList")} />
            {logs.loading ? <LoadingState /> : !available.length ? <EmptyState text={t(fq.trim() ? "equipment.noResults" : "equipment.noAvailable")} /> : (
              <div className="max-h-80 divide-y divide-line overflow-y-auto">
                {available.map((a) => (
                  <div key={`${a.logId}:${a.itemIndex}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <span className="min-w-0 flex-1 break-words text-fg">{a.name}</span>
                    <span className="text-sm text-muted">{t("equipment.issued")}: {a.issuedQty}</span>
                    <button className="btn btn-secondary btn-sm" onClick={() => void addConsumable(project.id, { name: a.name, unit: a.unit, sourceLogId: a.logId, sourceItemIndex: a.itemIndex, issuedQty: a.issuedQty }, actor).catch(fail)}><Plus size={14} /> {t("equipment.track")}</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card space-y-3 p-4">
            <h3 className="font-semibold text-fg">{t("equipment.addConsumableTitle")}</h3>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_10rem]">
              <Select label={t("equipment.selectMaterial")} value={matId} onChange={(e) => setMatId(e.target.value)}>
                <option value="">{t("equipment.customInput")}</option>
                {materials.map((m) => <option key={m.id} value={m.id}>{materialLabel(m)}</option>)}
              </Select>
              {!matId && <TextInput label={t("equipment.customName")} value={custom} onChange={(e) => setCustom(e.target.value)} />}
              <TextInput label={t("equipment.unit")} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={t("equipment.unitPlaceholder")} className={matId ? "sm:col-start-2" : ""} />
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => void addManual()}><Plus size={15} /> {t("equipment.addItem")}</button>
          </div>
        </>
      )}

      <TextInput value={lq} onChange={(e) => setLq(e.target.value)} placeholder={t("equipment.searchList")} aria-label={t("equipment.searchList")} />
      {items.loading ? <LoadingState /> : items.error ? <ErrorState text={t("equipment.loadError")} /> : !items.data.length ? <div className="card"><EmptyState text={t("equipment.consumablesEmpty")} /></div> : !visible.length ? <div className="card"><EmptyState text={t("equipment.noResults")} /></div> : (
        <div className="card p-4">
          <h3 className="mb-2 font-semibold text-fg">{t("equipment.consumablesTitle")}</h3>
          <p className="mb-1 text-xs text-muted sm:hidden">↔ {t("equipment.swipeHint")}</p>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>{t("equipment.materialName")}</th><th>{t("equipment.unit")}</th><th className="num">{t("equipment.quantity")}</th><th className="num">{t("equipment.remaining")}</th>{writable && <th />}</tr></thead>
              <tbody>{visible.map((c) => {
                const rem = remainingOf(c);
                return (
                  <tr key={c.id}>
                    <td>{c.name}</td><td>{c.unit || "—"}</td>
                    <td className="num"><DayQty value={(c.dailyLog || {})[dKey]} disabled={!writable} label={`${c.name} — ${t("equipment.quantity")}`}
                      onCommit={(v) => void setConsumableDay(project.id, c.id, dKey, v, actor, c.name).catch(fail)} /></td>
                    <td className={`num ${rem != null && rem < 0 ? "text-danger" : ""}`}>{rem != null ? rem : "—"}</td>
                    {writable && <td className="text-right"><button className="icon-btn text-danger" aria-label={t("common.delete")} title={t("common.delete")} onClick={async () => {
                      if (await confirm({ message: t("equipment.consumableDeleteConfirm"), danger: true, confirmLabel: t("common.delete") })) void deleteConsumable(project.id, c.id, actor, c.name).catch(fail);
                    }}><X size={16} /></button></td>}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </div>
      )}
      {pdf.node}
    </div>
  );
}
