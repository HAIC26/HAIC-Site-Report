import { useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { TextInput } from "@/components/ui/Form";
import { saveCheckin } from "./data";
import { buildCheckinItems, checkinOverflow, defaultCheckinRows, includesQ, itemName } from "./logic";
import { NumCell } from "./NumCell";
import type { CheckinRow, EquipmentLog } from "./types";

/** Nhập kho từng mục: đã trả / hư hỏng / mất + ghi chú. */
export function CheckinForm({ projectId, log, actor, onDone, onCancel }: { projectId: string; log: EquipmentLog; actor: { uid: string; name: string }; onDone: () => void; onCancel: () => void }) {
  const { t, lang } = useT();
  const { toast } = useFeedback();
  const [rows, setRows] = useState<CheckinRow[]>(() => defaultCheckinRows(log, lang));
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (i: number, patch: Partial<CheckinRow>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const numVal = (s: string) => Math.max(0, Number(s.replace(",", ".")) || 0);

  const save = async () => {
    setSaving(true);
    try {
      await saveCheckin(projectId, log.id, buildCheckinItems(log, rows, lang), actor);
      toast("success", t("common.saved"));
      onDone();
    } catch (e) { console.warn(e); toast("error", t("equipment.saveError")); setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div><button className="btn btn-ghost btn-sm" onClick={onCancel}><ArrowLeft size={15} /> {t("common.back")}</button></div>
      <div className="card space-y-3 p-4">
        <h2 className="text-lg font-semibold text-fg">{t("equipment.checkinTitle")}</h2>
        <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("equipment.searchList")} aria-label={t("equipment.searchList")} />
        <p className="text-xs text-muted sm:hidden">↔ {t("equipment.swipeHint")}</p>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr>
              <th>{t("equipment.colName")}</th><th>{t("equipment.colSpec")}</th><th className="num">{t("equipment.issued")}</th>
              <th className="num">{t("equipment.returned")}</th><th className="num">{t("equipment.damaged")}</th><th className="num">{t("equipment.lost")}</th><th>{t("equipment.note")}</th>
            </tr></thead>
            <tbody>{(log.items || []).map((it, i) => {
              const nm = itemName(it, lang);
              if (!includesQ(nm, q) && !includesQ(it.spec, q)) return null;
              const r = rows[i];
              const over = checkinOverflow(it.qty, r);
              return (
                <tr key={i}>
                  <td>{nm}{over && <div className="text-xs text-danger" role="alert">{t("equipment.overflow")}</div>}</td>
                  <td>{it.spec || "—"}</td>
                  <td className="num">{it.qty}</td>
                  <td className="num"><NumCell value={numVal(r.returned)} label={`${nm} — ${t("equipment.returned")}`} onChange={(n) => set(i, { returned: String(n) })} /></td>
                  <td className="num"><NumCell value={numVal(r.damaged)} label={`${nm} — ${t("equipment.damaged")}`} onChange={(n) => set(i, { damaged: String(n) })} /></td>
                  <td className="num"><NumCell value={numVal(r.lost)} label={`${nm} — ${t("equipment.lost")}`} onChange={(n) => set(i, { lost: String(n) })} /></td>
                  <td><input className="ctl !h-8 min-w-40" value={r.note} aria-label={`${nm} — ${t("equipment.note")}`} onChange={(e) => set(i, { note: e.target.value })} /></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <button className="btn btn-primary" disabled={saving} onClick={() => void save()}><Save size={16} /> {t("equipment.saveCheckin")}</button>
      </div>
    </div>
  );
}
