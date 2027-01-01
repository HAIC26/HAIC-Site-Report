import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { TextInput } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { titleFor } from "./logic";
import { moveItem, stepItem } from "./tocOps";
import type { GuideMode, TocItem } from "./types";

export const FRAME_INTRO = "intro";
export const FRAME_FOOTER = "footer";

interface Props {
  toc: TocItem[]; current: string; mode: GuideMode; busy: boolean;
  onSelect: (id: string) => void;
  onToc: (toc: TocItem[], label: string) => void;
  onAdd: (kind: TocItem["kind"], parent?: string) => void;
  onDelete: (id: string) => void;
}

/** Quản lý mục lục cho Admin: kéo-thả (hoặc nút ▲▼), đổi tên EN/VI, số mục, ẩn/hiện, thêm mục/phụ lục/mục con, xóa. */
export function SectionManager({ toc, current, mode, busy, onSelect, onToc, onAdd, onDelete }: Props) {
  const { t } = useT();
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; where: "before" | "after" } | null>(null);
  const [edit, setEdit] = useState<{ id: string; num: string; en: string; vi: string } | null>(null);
  const top = toc.find((i) => i.id === current && !i.parent) ?? toc.find((i) => i.id === (toc.find((x) => x.id === current)?.parent));
  const label = (i: TocItem) => titleFor(i.title, mode === "both" ? "en" : mode) || i.title.en || i.title.vi || "—";

  const drop = (targetId: string, where: "before" | "after") => {
    const a = toc.find((i) => i.id === drag), b = toc.find((i) => i.id === targetId);
    setDrag(null); setOver(null);
    if (!a || !b || a.id === b.id || a.kind !== b.kind || a.parent !== b.parent) return;   // chỉ đổi chỗ cùng loại và cùng cấp (cùng cha)
    const next = moveItem(toc, a.id, b.id, where);
    if (next !== toc) onToc(next, `${a.num} ${label(a)}`);
  };
  const saveEdit = () => {
    if (!edit) return;
    const it = toc.find((i) => i.id === edit.id); if (!it) return;
    onToc(toc.map((i) => (i.id === edit.id ? { ...i, num: edit.num.trim().slice(0, 8), title: { en: edit.en.trim(), vi: edit.vi.trim() } } : i)), `${edit.num} ${edit.en || edit.vi}`);
    setEdit(null);
  };
  const frame = (id: string, text: string) => (
    <button onClick={() => onSelect(id)} aria-current={current === id ? "true" : undefined}
      className={`flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm ${current === id ? "bg-accent-soft text-accent" : "text-fg hover:bg-hover"}`}>{text}</button>
  );

  const group = (kind: TocItem["kind"], head: string) => (
    <div key={kind}>
      <div className="mb-1 mt-3 flex items-center justify-between">
        <span className="font-mono text-[11px] tracking-widest text-muted">{head}</span>
        <button className="btn btn-ghost btn-sm !px-1.5" disabled={busy} onClick={() => onAdd(kind)} title={t(kind === "procedure" ? "guide.ed.addSection" : "guide.ed.addAppendix")} aria-label={t(kind === "procedure" ? "guide.ed.addSection" : "guide.ed.addAppendix")}><Plus size={14} /></button>
      </div>
      {toc.filter((i) => i.kind === kind).map((i) => {
        const same = toc.filter((x) => x.kind === kind && !!x.parent === !!i.parent && x.parent === i.parent);
        const pos = same.findIndex((x) => x.id === i.id);
        const mark = over?.id === i.id ? (over.where === "before" ? "border-t-2 border-t-accent" : "border-b-2 border-b-accent") : "";
        return (
          <div key={i.id} draggable={!busy}
            onDragStart={(e) => { setDrag(i.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", i.id); }}
            onDragEnd={() => { setDrag(null); setOver(null); }}
            onDragOver={(e) => { if (!drag) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); setOver({ id: i.id, where: e.clientY < r.top + r.height / 2 ? "before" : "after" }); }}
            onDrop={(e) => { e.preventDefault(); if (over) drop(i.id, over.where); }}
            className={`group flex items-start gap-1 rounded-md ${i.parent ? "ml-5" : ""} ${drag === i.id ? "opacity-40" : ""} ${mark} ${current === i.id ? "bg-accent-soft" : "hover:bg-hover"}`}>
            <span className="mt-1.5 cursor-grab text-muted" aria-hidden><GripVertical size={14} /></span>
            <button className="flex min-w-0 flex-1 items-start gap-2 py-1.5 text-left text-sm" onClick={() => onSelect(i.id)} aria-current={current === i.id ? "true" : undefined}>
              <span className="shrink-0 font-mono text-accent">{i.num}</span>
              <span className={`min-w-0 ${current === i.id ? "text-accent" : "text-fg"} ${i.visible ? "" : "opacity-50"}`}>{label(i)}</span>
            </button>
            <div className="flex shrink-0 items-center opacity-70 group-hover:opacity-100 group-focus-within:opacity-100">
              <button className="btn btn-ghost btn-sm !px-1" disabled={busy || pos === 0} onClick={() => onToc(stepItem(toc, i.id, -1), label(i))} title={t("guide.ed.up")} aria-label={t("guide.ed.up")}><ArrowUp size={13} /></button>
              <button className="btn btn-ghost btn-sm !px-1" disabled={busy || pos === same.length - 1} onClick={() => onToc(stepItem(toc, i.id, 1), label(i))} title={t("guide.ed.down")} aria-label={t("guide.ed.down")}><ArrowDown size={13} /></button>
              <button className="btn btn-ghost btn-sm !px-1" disabled={busy} onClick={() => onToc(toc.map((x) => (x.id === i.id ? { ...x, visible: !x.visible } : x)), label(i))} title={t(i.visible ? "guide.ed.hide" : "guide.ed.show")} aria-label={t(i.visible ? "guide.ed.hide" : "guide.ed.show")}>{i.visible ? <Eye size={13} /> : <EyeOff size={13} />}</button>
              <button className="btn btn-ghost btn-sm !px-1" disabled={busy} onClick={() => setEdit({ id: i.id, num: i.num, en: i.title.en, vi: i.title.vi })} title={t("guide.ed.rename")} aria-label={t("guide.ed.rename")}><Pencil size={13} /></button>
              <button className="btn btn-ghost btn-sm !px-1 text-danger" disabled={busy} onClick={() => onDelete(i.id)} title={t("common.delete")} aria-label={t("common.delete")}><Trash2 size={13} /></button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <nav aria-label={t("guide.toc")}>
      {frame(FRAME_INTRO, t("guide.overview"))}
      {group("procedure", t("guide.procedure"))}
      {group("appendix", t("guide.reference"))}
      <div className="mt-2 flex flex-wrap gap-1">
        <button className="btn btn-secondary btn-sm" disabled={busy || !top} onClick={() => top && onAdd(top.kind, top.id)}>+ {t("guide.ed.addSub")}</button>
      </div>
      <div className="mt-3 border-t border-line pt-2">{frame(FRAME_FOOTER, t("guide.ed.footerEdit"))}</div>

      {edit && (
        <Modal title={t("guide.ed.rename")} onClose={() => setEdit(null)}
          footer={<><button className="btn btn-secondary" onClick={() => setEdit(null)}>{t("common.cancel")}</button><button className="btn btn-primary" disabled={!edit.en.trim() && !edit.vi.trim()} onClick={saveEdit}>{t("common.save")}</button></>}>
          <div className="flex flex-col gap-3">
            <TextInput label={t("guide.ed.num")} value={edit.num} maxLength={8} onChange={(e) => setEdit({ ...edit, num: e.target.value })} />
            <TextInput label={t("guide.ed.titleEn")} value={edit.en} maxLength={160} onChange={(e) => setEdit({ ...edit, en: e.target.value })} />
            <TextInput label={t("guide.ed.titleVi")} value={edit.vi} maxLength={160} onChange={(e) => setEdit({ ...edit, vi: e.target.value })} />
            <p className="text-xs text-muted">{t("guide.ed.renameHint")}</p>
          </div>
        </Modal>
      )}
    </nav>
  );
}
