import { useEffect, useMemo, useRef, useState } from "react";
import { PdfThemeSelect } from "@/theme/PdfThemeSelect";
import { orderBy } from "firebase/firestore";
import { ChevronLeft, ChevronRight, Copy, ExternalLink, FileSpreadsheet, FileText, ImageIcon, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useAuth } from "@/app/providers/AuthProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { useCollection, useDocument } from "@/lib/useFirestore";
import { can } from "@/core/permissions";
import { errorMessage } from "@/core/errors";
import { dateKey } from "@/core/dates";
import type { CompanySettings } from "@/types";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/Display";
import { NumberInput, Select, TextInput } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { exportPdf } from "@/modules/daily-report/export";
import type { Currency, Material, MaterialInput } from "./types";
import {
  MATERIAL_CATEGORIES, PAGE_SIZE, buyLocationDisplay, buyLocationPrefill, categoryText, customCategories, excelRows, filterMaterials,
  formatMaterialPrice, formatMaterialTime, isKnownCategory, pageSlice, safeHref, validateMaterial,
} from "./logic";
import { buildXlsx, downloadBytes, type Cell } from "./xlsx";
import { MaterialsPdf } from "./MaterialsPdf";
import * as data from "./data";

const CUSTOM = "__custom__";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export default function MaterialsPage() {
  const { t, lang } = useT();
  const { profile } = useAuth();
  const { toast, confirm } = useFeedback();
  const writable = can(profile?.role, "data.write");
  const isAdmin = profile?.role === "admin"; // rules: chỉ admin được xóa
  const actor = { uid: profile!.uid, name: profile!.name };

  // Chỉ nghe khi trang đang mở (hook gỡ listener khi rời trang).
  const mats = useCollection<Material>("materials", [orderBy("name")]);
  const company = useDocument<CompanySettings>("settings/company");

  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<{ item?: Material; copy?: boolean } | null>(null);
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);
  const pdfRoot = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => filterMaterials(mats.data, q, cat), [mats.data, q, cat]);
  const customCats = useMemo(() => customCategories(mats.data), [mats.data]);
  const view = pageSlice(filtered, page);
  useEffect(() => { setPage(1); }, [q, cat]);

  const guard = async (fn: () => Promise<void>) => {
    try { await fn(); } catch (e) { console.warn(e); toast("error", errorMessage(e, t)); }
  };
  const del = async (m: Material) => {
    if (await confirm({ message: t("common.deleteConfirm", { name: m.name || "—" }), danger: true, confirmLabel: t("common.delete") })) await guard(() => data.deleteMaterial(m, actor));
  };

  const fileName = (ext: string) => `bang_gia_vat_tu_${dateKey()}.${ext}`;
  const doExcel = () => {
    setExporting("xlsx");
    try {
      const rows = excelRows(filtered, t, lang) as Cell[][];
      downloadBytes(buildXlsx(t("materials.sheetName"), rows, [6, 36, 24, 22, 14, 10, 28, 40, 40, 20]), fileName("xlsx"), XLSX_MIME);
    } catch (e) { console.warn(e); toast("error", t("materials.exportError")); }
    finally { setExporting(null); }
  };
  const doPdf = async () => {
    setExporting("pdf");
    try {
      await new Promise((r) => setTimeout(r, 60)); // chờ bản A4 ngoài màn hình render xong
      if (pdfRoot.current) await exportPdf(pdfRoot.current, fileName("pdf"));
    } catch (e) { console.warn(e); toast("error", t("materials.exportError")); }
    finally { setExporting(null); }
  };

  const noLabel = (m: Material) => m.name || "—";

  return (
    <>
      <PageHeader
        title={t("materials.title")}
        subtitle={t("materials.subtitle")}
        actions={writable && <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> {t("materials.add")}</button>}
      />

      <div className="card mb-4 p-3">
        <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-end">
          <div className="relative min-w-0 flex-1 sm:min-w-[14rem]">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="ctl !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("materials.searchPlaceholder")} aria-label={t("common.search")} />
          </div>
          <select className="ctl w-full sm:w-56" value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t("materials.category")}>
            <option value="">{t("materials.allCategories")}</option>
            {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{t(`materials.cat.${c}`)}</option>)}
            {customCats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <div className="col-span-2 sm:col-auto"><PdfThemeSelect /></div>
            <button className="btn btn-secondary w-full justify-center sm:w-auto" disabled={!!exporting || !filtered.length} onClick={() => void doPdf()}><FileText size={16} /> {exporting === "pdf" ? t("common.saving") : t("materials.exportPdf")}</button>
            <button className="btn btn-secondary w-full justify-center sm:w-auto" disabled={!!exporting || !filtered.length} onClick={doExcel}><FileSpreadsheet size={16} /> {t("materials.exportExcel")}</button>
          </div>
        </div>
      </div>

      <div className="card">
        {mats.loading ? <LoadingState /> : mats.error ? <ErrorState /> : mats.data.length === 0 ? <EmptyState text={t("materials.empty")} /> : filtered.length === 0 ? <EmptyState text={t("materials.notFound")} /> : (
          <>
            {/* Điện thoại: mỗi vật tư là một thẻ gọn (không phải vuốt ngang) */}
            <ul className="divide-y divide-line md:hidden">{view.items.map((m) => {
              const loc = buyLocationDisplay(m);
              const href = safeHref(loc?.url);
              const img = safeHref(m.imageUrl);
              return (
                <li key={m.id} className="px-3 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="break-words font-semibold text-fg">{noLabel(m)}</div>
                      {m.spec && <div className="mt-0.5 break-words text-sm text-muted">{m.spec}</div>}
                    </div>
                    <div className="shrink-0 text-right text-base font-bold tabular-nums text-fg">{formatMaterialPrice(m)}</div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    {m.category && <span className="badge badge-muted !whitespace-normal">{categoryText(m.category, t)}</span>}
                    {loc && <span className="inline-flex min-w-0 items-center gap-1"><MapPin size={13} className="shrink-0" />
                      {href ? <a className="truncate text-accent" href={href} target="_blank" rel="noopener noreferrer">{loc.text}</a> : <span className="truncate">{loc.text}</span>}</span>}
                    <span>{formatMaterialTime(m.updatedAt, lang)}{m.updatedBy ? ` · ${m.updatedBy}` : ""}</span>
                  </div>
                  {(img || href || writable || isAdmin) && (
                    <div className="mt-1 flex items-center justify-end gap-1">
                      {img && <a className="icon-btn" href={img} target="_blank" rel="noopener noreferrer" title={t("materials.viewImage")} aria-label={t("materials.viewImage")}><ImageIcon size={17} /></a>}
                      {href && <a className="icon-btn" href={href} target="_blank" rel="noopener noreferrer" title={t("materials.buyUrl")} aria-label={t("materials.buyUrl")}><ExternalLink size={17} /></a>}
                      {writable && <>
                        <button className="icon-btn" title={t("materials.copy")} aria-label={t("materials.copy")} onClick={() => setModal({ item: m, copy: true })}><Copy size={17} /></button>
                        <button className="icon-btn" title={t("common.edit")} aria-label={t("common.edit")} onClick={() => setModal({ item: m })}><Pencil size={17} /></button>
                      </>}
                      {isAdmin && <button className="icon-btn text-danger" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => void del(m)}><Trash2 size={17} /></button>}
                    </div>
                  )}
                </li>
              );
            })}</ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="tbl">
                <thead><tr>
                  <th>{t("materials.name")}</th><th>{t("materials.category")}</th><th>{t("materials.spec")}</th>
                  <th className="num">{t("materials.price")}</th><th>{t("materials.buyLocation")}</th><th>{t("materials.lastUpdated")}</th><th />
                </tr></thead>
                <tbody>{view.items.map((m) => {
                  const loc = buyLocationDisplay(m);
                  const href = safeHref(loc?.url);
                  const img = safeHref(m.imageUrl);
                  return (
                    <tr key={m.id}>
                      <td className="font-semibold">{noLabel(m)}</td>
                      <td>{m.category ? <span className="badge badge-muted">{categoryText(m.category, t)}</span> : "—"}</td>
                      <td>{m.spec || "—"}</td>
                      <td className="num whitespace-nowrap font-semibold tabular-nums">{formatMaterialPrice(m)}</td>
                      <td>{loc ? (
                        <span className="inline-flex items-center gap-1"><MapPin size={14} className="shrink-0 text-muted" />
                          {href ? <a className="text-accent hover:underline" href={href} target="_blank" rel="noopener noreferrer">{loc.text}</a> : loc.text}
                        </span>
                      ) : "—"}</td>
                      <td className="whitespace-nowrap text-xs text-muted">{formatMaterialTime(m.updatedAt, lang)}{m.updatedBy ? <div>{t("materials.updatedBy", { name: m.updatedBy })}</div> : null}</td>
                      <td className="whitespace-nowrap text-right">
                        {img && <a className="icon-btn" href={img} target="_blank" rel="noopener noreferrer" title={t("materials.viewImage")} aria-label={t("materials.viewImage")}><ImageIcon size={15} /></a>}
                        {href && <a className="icon-btn" href={href} target="_blank" rel="noopener noreferrer" title={t("materials.buyUrl")} aria-label={t("materials.buyUrl")}><ExternalLink size={15} /></a>}
                        {writable && <>
                          <button className="icon-btn" title={t("materials.copy")} aria-label={t("materials.copy")} onClick={() => setModal({ item: m, copy: true })}><Copy size={15} /></button>
                          <button className="icon-btn" title={t("common.edit")} aria-label={t("common.edit")} onClick={() => setModal({ item: m })}><Pencil size={15} /></button>
                        </>}
                        {isAdmin && <button className="icon-btn text-danger" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => void del(m)}><Trash2 size={15} /></button>}
                      </td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-sm text-muted">
              <span>{t("materials.range", { from: view.from, to: view.to, total: filtered.length })}</span>
              {view.pages > 1 && (
                <div className="flex items-center gap-2">
                  <button className="btn btn-secondary btn-sm" disabled={view.page <= 1} onClick={() => setPage(view.page - 1)}><ChevronLeft size={15} /> {t("common.prev")}</button>
                  <span>{t("materials.pageOf", { p: view.page, n: view.pages })}</span>
                  <button className="btn btn-secondary btn-sm" disabled={view.page >= view.pages} onClick={() => setPage(view.page + 1)}>{t("common.next")} <ChevronRight size={15} /></button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {exporting === "pdf" && (
        <div className="offscreen" aria-hidden="true">
          <div ref={pdfRoot}><MaterialsPdf items={filtered} company={company.data ?? {}} lang={lang} t={t} userName={profile?.name ?? ""} /></div>
        </div>
      )}

      {modal && <MaterialModal item={modal.item} copy={modal.copy} customCats={customCats} onClose={() => setModal(null)} onSave={async (f) => {
        if (modal.item && !modal.copy) await data.updateMaterial(modal.item, f, actor); else await data.addMaterial(f, actor);
      }} />}
    </>
  );
}

function MaterialModal({ item, copy, customCats, onClose, onSave }: { item?: Material; copy?: boolean; customCats: string[]; onClose: () => void; onSave: (f: MaterialInput) => Promise<void> }) {
  const { t } = useT();
  const editing = !!item && !copy;
  const pre = buyLocationPrefill(item);
  const [name, setName] = useState(item?.name ?? "");
  const [catSel, setCatSel] = useState(!item?.category ? "" : isKnownCategory(item.category) ? item.category : CUSTOM);
  const [catCustom, setCatCustom] = useState(item?.category && !isKnownCategory(item.category) ? item.category : "");
  const [spec, setSpec] = useState(item?.spec ?? "");
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : "");
  const [currency, setCurrency] = useState<Currency>(item?.currency === "USD" ? "USD" : "VND");
  const [locName, setLocName] = useState(pre.name);
  const [locUrl, setLocUrl] = useState(pre.url);
  const [image, setImage] = useState(item?.imageUrl ?? "");
  const [err, setErr] = useState<"name" | "price" | null>(null);
  const [saveErr, setSaveErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const bad = validateMaterial(name, price);
    setErr(bad);
    if (bad) return;
    setBusy(true); setSaveErr("");
    try {
      await onSave({
        name: name.trim(), category: catSel === CUSTOM ? catCustom.trim() : catSel, spec: spec.trim(),
        price: Number(price.trim().replace(",", ".")), currency, buyLocationName: locName.trim(), buyLocationUrl: locUrl.trim(), imageUrl: image.trim(),
      });
      onClose();
    } catch (e) {
      setSaveErr(t("materials.saveError", { msg: e instanceof Error ? e.message : String(e) }));
      setBusy(false);
    }
  };

  return (
    <Modal title={editing ? t("materials.edit") : t("materials.add")} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>{t("common.cancel")}</button>
      <button className="btn btn-primary" disabled={busy} onClick={() => void submit()}>{t("common.save")}</button>
    </>}>
      <div className="grid gap-3">
        <TextInput label={t("materials.name")} value={name} autoFocus onChange={(e) => setName(e.target.value)} error={err === "name" ? t("materials.nameRequired") : undefined} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label={t("materials.category")} value={catSel} onChange={(e) => setCatSel(e.target.value)}>
            <option value="">—</option>
            {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{t(`materials.cat.${c}`)}</option>)}
            <option value={CUSTOM}>{t("materials.otherCustom")}</option>
          </Select>
          {catSel === CUSTOM && (
            <div>
              <TextInput label={t("materials.customCategory")} value={catCustom} list="materials-cats" onChange={(e) => setCatCustom(e.target.value)} />
              <datalist id="materials-cats">{customCats.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          )}
        </div>
        <TextInput label={t("materials.spec")} value={spec} placeholder={t("materials.specPlaceholder")} onChange={(e) => setSpec(e.target.value)} />
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <NumberInput label={t("materials.price")} min={0} value={price} onChange={(e) => setPrice(e.target.value)} error={err === "price" ? t("materials.priceRequired") : undefined} />
          <Select label={t("materials.currency")} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            <option value="VND">VND</option><option value="USD">USD</option>
          </Select>
        </div>
        <TextInput label={t("materials.buyName")} value={locName} placeholder={t("materials.buyNamePlaceholder")} onChange={(e) => setLocName(e.target.value)} />
        <TextInput label={t("materials.buyUrl")} value={locUrl} placeholder="https://maps.app.goo.gl/..." onChange={(e) => setLocUrl(e.target.value)} />
        <TextInput label={t("materials.imageUrl")} value={image} placeholder="https://drive.google.com/..." onChange={(e) => setImage(e.target.value)} />
        {saveErr && <p className="text-sm text-danger" role="alert">{saveErr}</p>}
      </div>
    </Modal>
  );
}
