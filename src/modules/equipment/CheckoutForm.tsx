import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Save, X } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { Select, TextInput } from "@/components/ui/Form";
import { SearchPicker } from "@/components/ui/SearchPicker";
import { EmptyState } from "@/components/ui/Display";
import { EQUIPMENT_CATEGORIES } from "./catalog";
import { createCheckout, getMaterialsOnce, updateCheckout } from "./data";
import { addDraftItem, cleanDraftForSave, filterDraft, filterMaterialsForPicker, materialLabel } from "./logic";
import { NumCell } from "./NumCell";
import type { DraftItem, MaterialLite } from "./types";

interface Props { projectId: string; editingLogId: string | null; initial: DraftItem[]; actor: { uid: string; name: string }; onDone: () => void; onCancel: () => void }

/** Lập phiếu xuất kho mới / sửa phiếu chưa nhập kho. */
export function CheckoutForm({ projectId, editingLogId, initial, actor, onDone, onCancel }: Props) {
  const { t, lang } = useT();
  const { toast } = useFeedback();
  const [materials, setMaterials] = useState<MaterialLite[] | null>(null);
  const [cat, setCat] = useState("");
  const [search, setSearch] = useState("");
  const [matId, setMatId] = useState("");
  const [custom, setCustom] = useState("");
  const [qty, setQty] = useState("1");
  const [draft, setDraft] = useState<DraftItem[]>(initial);
  const [dq, setDq] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let on = true;
    getMaterialsOnce().then((m) => on && setMaterials(m)).catch((e) => { console.warn("failed to load materials", e); if (on) setMaterials([]); });
    return () => { on = false; };
  }, []);

  const options = useMemo(() => filterMaterialsForPicker(materials ?? [], cat, search), [materials, cat, search]);
  const catLabel = (id?: string | null) => EQUIPMENT_CATEGORIES.find((c) => c.id === id)?.[lang];
  const pickerOptions = useMemo(() => options.map((m) => ({ id: m.id, label: m.name || "", sub: [m.spec, catLabel(m.category)].filter(Boolean).join(" · ") || undefined })), [options, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = () => {
    const n = Number(qty.replace(",", ".")) || 0;
    if (n <= 0) return;
    if (matId) {
      const m = materials?.find((x) => x.id === matId);
      if (!m) return;
      setDraft((d) => addDraftItem(d, { materialId: m.id, name: m.name || "", spec: m.spec || null, imageUrl: m.imageUrl || null, qty: n }));
    } else {
      const name = custom.trim();
      if (!name) { toast("error", t("equipment.customNameRequired")); return; }
      setDraft((d) => addDraftItem(d, { name, qty: n }));
    }
    setQty("1"); setCustom("");
  };

  const save = async () => {
    const items = cleanDraftForSave(draft);
    if (!items.length) { toast("error", t("equipment.nothingToSave")); return; }
    setSaving(true);
    try {
      if (editingLogId) await updateCheckout(projectId, editingLogId, items, actor);
      else await createCheckout(projectId, items, actor);
      toast("success", t("common.saved"));
      onDone();
    } catch (e) { console.warn(e); toast("error", t("equipment.saveError")); setSaving(false); }
  };

  const visible = filterDraft(draft, dq, lang);
  return (
    <div className="space-y-4">
      <div><button className="btn btn-ghost btn-sm" onClick={onCancel}><ArrowLeft size={15} /> {t("common.back")}</button></div>
      <div className="card space-y-3 p-4">
        <h2 className="text-lg font-semibold text-fg">{t(editingLogId ? "equipment.editTitle" : "equipment.newTitle")}</h2>
        <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
          <Select label={t("equipment.category")} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">{t("equipment.allCategories")}</option>
            {EQUIPMENT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c[lang]}</option>)}
          </Select>
          <SearchPicker label={t("equipment.searchEquipment")} placeholder={t("equipment.searchPlaceholder")}
            query={search} onQuery={(q) => { setSearch(q); setMatId(""); }} options={pickerOptions} selectedId={matId}
            onPick={(id) => { const m = materials?.find((x) => x.id === id); setMatId(id); setSearch(m ? materialLabel(m) : ""); setCustom(""); }}
            onClear={() => { setSearch(""); setMatId(""); }}
            loading={materials === null} loadingText={t("equipment.loadingMaterials")} emptyText={t("equipment.noResults")}
            onUseTyped={(q) => { setCustom(q); setSearch(""); setMatId(""); }} useTypedText={(q) => t("equipment.useTyped").replace("{q}", q)}
            moreText={(n) => t("equipment.moreResults").replace("{n}", String(n))} />
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
          {!matId && <TextInput label={t("equipment.customName")} value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />}
          <TextInput label={t("equipment.quantity")} type="number" inputMode="decimal" min={1} value={qty} onChange={(e) => setQty(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} className={matId ? "sm:col-start-2" : ""} />
        </div>
        <p className="text-sm text-muted">{t("equipment.fromMaterialsNote")}</p>
        <button className="btn btn-primary btn-sm" onClick={add}><Plus size={15} /> {t("equipment.addItem")}</button>
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="font-semibold text-fg">{t("equipment.draftTitle")}</h3>
        <TextInput value={dq} onChange={(e) => setDq(e.target.value)} placeholder={t("equipment.searchList")} aria-label={t("equipment.searchList")} />
        {!draft.length ? <EmptyState text={t("equipment.draftEmpty")} /> : !visible.length ? <EmptyState text={t("equipment.noResults")} /> : (
          <>
            <p className="text-xs text-muted sm:hidden">↔ {t("equipment.swipeHint")}</p>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>{t("equipment.colName")}</th><th>{t("equipment.colSpec")}</th><th className="num">{t("equipment.colQty")}</th><th /></tr></thead>
                <tbody>{visible.map(({ it, i }) => (
                  <tr key={i}>
                    <td>{it.name}</td><td>{it.spec || "—"}</td>
                    <td className="num"><NumCell value={it.qty} label={`${it.name} — ${t("equipment.colQty")}`} onChange={(n) => setDraft((d) => d.map((x, k) => (k === i ? { ...x, qty: n } : x)))} /></td>
                    <td className="text-right"><button className="icon-btn text-danger" title={t("equipment.removeItem")} aria-label={t("equipment.removeItem")} onClick={() => setDraft((d) => d.filter((_, k) => k !== i))}><X size={16} /></button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}
        <button className="btn btn-primary" disabled={saving} onClick={() => void save()}><Save size={16} /> {t("equipment.saveCheckout")}</button>
      </div>
    </div>
  );
}
