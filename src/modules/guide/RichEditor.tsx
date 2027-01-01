import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AlertTriangle, AlignCenter, AlignLeft, AlignRight, Bold, Code2, Eraser, Image as ImageIcon, Info, Italic, Languages, Link2, List, ListOrdered, Sigma, Table2, Trash2, Underline } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useFeedback } from "@/app/providers/FeedbackProvider";
import { compressImage, ImageTooBigError } from "@/core/images";
import type { Actor } from "@/core/activity";
import { hydrateAssets } from "./assets";
import { uploadAsset } from "./data";
import { sanitizeGuideHtml } from "./sanitize";
import { cleanPasted, safeUrl, serializeEditor } from "./serialize";
import * as tb from "./tableOps";
import { applyTranslation, collectJobs, markAfterEdit, TranslateLimitError, translateText } from "./langSync";
import type { GuideMode } from "./types";
import "./guide.css";

export interface EditorHandle { getHtml: () => string }
interface Props { resetKey: string; html: string; mode: GuideMode; pid: string; actor: Actor; onDirty: () => void }
type Cell = HTMLTableCellElement;

const BTN = "btn btn-secondary btn-sm !px-2";
const keep = (e: React.MouseEvent) => e.preventDefault();      // giữ vùng chọn khi bấm nút công cụ
const MAX_RAW = 30 * 1024 * 1024;

/** Trình soạn thảo: vùng contentEditable + thanh công cụ. Nội dung là HTML song ngữ (khối class="en"/"vi") nên KHÔNG dùng bộ soạn theo schema (sẽ làm mất sơ đồ SVG và các khối tùy biến). */
export const RichEditor = forwardRef<EditorHandle, Props>(function RichEditor({ resetKey, html, mode, pid, actor, onDirty }, handle) {
  const { t } = useT();
  const { toast, confirm } = useFeedback();
  const root = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);              // != null: chế độ mã HTML
  const [cell, setCell] = useState<Cell | null>(null);
  const [fig, setFig] = useState<HTMLElement | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [tbl, setTbl] = useState<{ r: number; c: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [stale, setStale] = useState(0);          // số đoạn cần cập nhật ở ngôn ngữ còn lại
  const consented = useRef(false);

  const getHtml = useCallback(() => (src !== null ? sanitizeGuideHtml(src) : root.current ? serializeEditor(root.current) : ""), [src]);
  useImperativeHandle(handle, () => ({ getHtml }), [getHtml]);

  // Nạp nội dung khi đổi mục (không nạp lại mỗi lần gõ để không mất con trỏ)
  useEffect(() => {
    if (!root.current) return;
    root.current.innerHTML = sanitizeGuideHtml(html);
    setSrc(null); setCell(null); setFig(null); setStale(0);
    const h = hydrateAssets(root.current, pid, false);
    return h.stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  // Theo dõi vùng chọn: ô bảng / hình đang chọn
  useEffect(() => {
    const on = () => {
      const s = document.getSelection();
      if (!s || !s.rangeCount || !root.current || !root.current.contains(s.anchorNode)) return;
      range.current = s.getRangeAt(0).cloneRange();
      const el = (s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement) ?? null;
      setCell((el?.closest("td,th") as Cell | null) ?? null);
      const f = el?.closest("figure") as HTMLElement | null;
      if (f) setFig(f);
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);
  useEffect(() => { root.current?.querySelectorAll("figure.g-sel").forEach((f) => { if (f !== fig) f.classList.remove("g-sel"); }); fig?.classList.add("g-sel"); }, [fig]);

  const countStale = () => setStale(collectJobs(root.current ?? document.createElement("div")).length);
  const dirty = () => onDirty();
  const onInput = () => {
    dirty();
    const s = document.getSelection();
    if (root.current && s?.anchorNode) { markAfterEdit(s.anchorNode, root.current); countStale(); }
  };
  // Dịch các đoạn cần cập nhật sang ngôn ngữ còn lại (dịch vụ miễn phí bên ngoài); kết quả là bản nháp cần xem lại
  const translateStale = async () => {
    if (!root.current) return;
    const jobs = collectJobs(root.current);
    if (!jobs.length) { toast("info", t("guide.ed.tr.none")); return; }
    if (!consented.current) {
      if (!(await confirm({ message: t("guide.ed.tr.consent", { n: jobs.length }), confirmLabel: t("guide.ed.tr.go") }))) return;
      consented.current = true;
    }
    let done = 0, failed = 0;
    for (const j of jobs.slice(0, 60)) {
      setBusy(t("guide.ed.tr.progress", { i: done + failed + 1, n: Math.min(jobs.length, 60) }));
      try { applyTranslation(j, await translateText(j.text, j.from, j.to)); done++; }
      catch (e) { failed++; if (e instanceof TranslateLimitError) { toast("error", t("guide.ed.tr.limit")); break; } }
    }
    setBusy(null); countStale();
    if (done) dirty();
    if (done) toast("success", t("guide.ed.tr.done", { n: done })); else if (failed) toast("error", t("guide.ed.tr.fail"));
    if (jobs.length > 60) toast("info", t("guide.ed.tr.more", { n: jobs.length - 60 }));
  };
  const restore = () => {
    root.current?.focus();
    const s = document.getSelection();
    if (range.current && s) { s.removeAllRanges(); s.addRange(range.current); }
    else if (root.current && s) { const r = document.createRange(); r.selectNodeContents(root.current); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
  };
  const exec = (cmd: string, arg?: string) => { restore(); document.execCommand(cmd, false, arg); dirty(); };
  const insert = (h: string) => { restore(); document.execCommand("insertHTML", false, h); dirty(); };

  // Đổi kiểu khối nhưng giữ class en/vi của khối cũ
  const setBlock = (tag: "p" | "h3" | "h4") => {
    restore();
    const s = document.getSelection(); const el = (s?.anchorNode instanceof Element ? s.anchorNode : s?.anchorNode?.parentElement) ?? null;
    const blk = el?.closest("p,h2,h3,h4,div.en,div.vi,div") as HTMLElement | null;
    const cls = blk && blk !== root.current ? blk.className : "";
    document.execCommand("formatBlock", false, tag);
    if (cls) { const s2 = document.getSelection(); const e2 = (s2?.anchorNode instanceof Element ? s2.anchorNode : s2?.anchorNode?.parentElement) ?? null; const nb = e2?.closest(tag) as HTMLElement | null; if (nb && !nb.className) nb.className = cls; }
    dirty();
  };

  const callout = (kind: "warn" | "info") =>
    insert(`<div class="callout${kind === "info" ? " info" : ""}"><span class="mark">${kind === "info" ? "i" : "!"}</span><div><span class="en">${t("guide.ed.sampleEn")}</span><span class="vi">${t("guide.ed.sampleVi")}</span></div></div><p><br></p>`);

  const tableOp = (fn: (c: Cell) => boolean | void) => { if (!cell) return; const ok = fn(cell); if (ok !== false) { dirty(); setCell(null); } };

  // ---- Ảnh ----
  const addImages = async (files: File[], opts: { replace?: HTMLImageElement } = {}) => {
    const imgs = files.filter((f) => /^image\/(png|jpe?g|webp|gif|bmp)$/i.test(f.type));
    if (!imgs.length) { toast("error", t("guide.ed.imgType")); return; }
    const figures: string[] = [];
    for (let i = 0; i < imgs.length; i++) {
      const f = imgs[i];
      if (f.size > MAX_RAW) { toast("error", t("guide.ed.imgHuge", { name: f.name })); continue; }
      setBusy(t("guide.ed.uploading", { i: i + 1, n: imgs.length }));
      try {
        const dataUrl = await compressImage(f, { maxWidth: 1800, maxHeight: 1800, type: "image/jpeg", quality: 0.85, maxBytes: 650_000 });
        const dim = await new Promise<{ w: number; h: number }>((res, rej) => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = rej; im.src = dataUrl; });
        const a = await uploadAsset(pid, { dataUrl, fileName: f.name.slice(0, 120), fileType: "image/jpeg", width: dim.w, height: dim.h, bytes: Math.ceil(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4) }, actor);
        if (opts.replace) { opts.replace.setAttribute("data-asset", a.id); opts.replace.src = a.dataUrl; opts.replace.dataset.ready = "1"; dirty(); }
        else figures.push(`<figure style="width:100%"><img data-asset="${a.id}" alt="${f.name.replace(/[^\w .-]/g, "").slice(0, 80)}"><figcaption><span class="en">${t("guide.ed.captionEn")}</span><span class="vi">${t("guide.ed.captionVi")}</span></figcaption></figure>`);
      } catch (e) {
        console.warn(e);
        toast("error", e instanceof ImageTooBigError ? t("guide.ed.imgTooBig", { name: f.name }) : t("guide.ed.imgFail", { name: f.name }));
      }
    }
    setBusy(null);
    if (!figures.length) return;
    insert(figures.length > 1 ? `<div class="img-grid">${figures.join("").replace(/width:100%/g, "width:auto")}</div><p><br></p>` : `${figures[0]}<p><br></p>`);
    if (root.current) hydrateAssets(root.current, pid, true);          // ảnh mới chèn: gán src ngay (đã có trong bộ nhớ đệm)
  };

  const figImg = fig?.querySelector("img") as HTMLImageElement | null;
  const setWidth = (w: string) => { if (!fig) return; fig.style.width = w; dirty(); };
  const setFigAlign = (a: "left" | "center" | "right") => { if (!fig) return; fig.style.marginLeft = a === "left" ? "0" : "auto"; fig.style.marginRight = a === "right" ? "0" : "auto"; dirty(); };
  const groupNext = () => {
    if (!fig) return;
    const next = fig.nextElementSibling;
    if (fig.parentElement?.classList.contains("img-grid")) { // tách nhóm
      const g = fig.parentElement; const kids = Array.from(g.children); kids.forEach((k) => { (k as HTMLElement).style.width = "100%"; g.before(k); }); g.remove(); dirty(); return;
    }
    if (!next || next.tagName !== "FIGURE") { toast("info", t("guide.ed.noNextFig")); return; }
    const g = document.createElement("div"); g.className = "img-grid"; fig.before(g); [fig, next].forEach((f) => { (f as HTMLElement).style.width = "auto"; g.appendChild(f); }); dirty();
  };
  const delFig = async () => {
    if (!fig || !(await confirm({ message: t("guide.ed.delFigConfirm"), danger: true, confirmLabel: t("common.delete") }))) return;
    const g = fig.parentElement; fig.remove(); if (g?.classList.contains("img-grid") && !g.children.length) g.remove(); setFig(null); dirty();
  };

  const onClick = (e: React.MouseEvent) => {
    const el = e.target as HTMLElement;
    const f = el.closest("figure") as HTMLElement | null;
    setFig(f);
    if (el.tagName === "IMG") { const r = document.createRange(); r.selectNode(el); const s = document.getSelection(); s?.removeAllRanges(); s?.addRange(r); }
  };
  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files);
    if (files.length) { e.preventDefault(); void addImages(files); return; }
    const h = e.clipboardData.getData("text/html");
    if (h) { e.preventDefault(); document.execCommand("insertHTML", false, cleanPasted(h)); dirty(); }
  };
  const onDrop = (e: React.DragEvent) => {
    if (e.dataTransfer.files.length) { e.preventDefault(); void addImages(Array.from(e.dataTransfer.files)); }
  };

  const toggleSrc = () => {
    if (src === null) { setSrc(getHtml()); return; }
    if (root.current) { root.current.innerHTML = sanitizeGuideHtml(src); hydrateAssets(root.current, pid, false); }
    setSrc(null); setCell(null); setFig(null); dirty();
  };
  const addLink = () => {
    const u = safeUrl(link ?? ""); if (!u) { toast("error", t("guide.ed.badUrl")); return; }
    exec("createLink", u); setLink(null);
  };

  const Btn = ({ title, onClick: oc, children, active, disabled }: { title: string; onClick: () => void; children: React.ReactNode; active?: boolean; disabled?: boolean }) => (
    <button type="button" className={`${BTN} ${active ? "!bg-accent-soft !text-accent" : ""}`} title={title} aria-label={title} onMouseDown={keep} onClick={oc} disabled={disabled}>{children}</button>
  );
  const Sep = () => <span className="mx-1 h-5 w-px self-center bg-line" aria-hidden />;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="sticky top-0 z-10 flex flex-col gap-1 rounded-md border border-line bg-card p-1.5" role="toolbar" aria-label={t("guide.ed.toolbar")}>
        <div className="flex flex-wrap items-center gap-1">
          <Btn title={t("guide.ed.bold")} onClick={() => exec("bold")}><Bold size={15} /></Btn>
          <Btn title={t("guide.ed.italic")} onClick={() => exec("italic")}><Italic size={15} /></Btn>
          <Btn title={t("guide.ed.underline")} onClick={() => exec("underline")}><Underline size={15} /></Btn>
          <Btn title={t("guide.ed.sub")} onClick={() => exec("subscript")}><span className="text-xs">x₂</span></Btn>
          <Btn title={t("guide.ed.sup")} onClick={() => exec("superscript")}><span className="text-xs">x²</span></Btn>
          <Sep />
          <Btn title={t("guide.ed.h3")} onClick={() => setBlock("h3")}><span className="text-xs font-bold">H3</span></Btn>
          <Btn title={t("guide.ed.h4")} onClick={() => setBlock("h4")}><span className="text-xs font-bold">H4</span></Btn>
          <Btn title={t("guide.ed.para")} onClick={() => setBlock("p")}><span className="text-xs">¶</span></Btn>
          <Btn title={t("guide.ed.ul")} onClick={() => exec("insertUnorderedList")}><List size={15} /></Btn>
          <Btn title={t("guide.ed.ol")} onClick={() => exec("insertOrderedList")}><ListOrdered size={15} /></Btn>
          <Btn title={t("guide.ed.link")} onClick={() => setLink(link === null ? "https://" : null)} active={link !== null}><Link2 size={15} /></Btn>
          <Btn title={t("guide.ed.clear")} onClick={() => exec("removeFormat")}><Eraser size={15} /></Btn>
          <Sep />
          <Btn title={t("guide.ed.pair")} onClick={() => insert(`<p class="en">${t("guide.ed.sampleEn")}</p><p class="vi">${t("guide.ed.sampleVi")}</p>`)}><span className="font-mono text-[11px]">EN|VI</span></Btn>
          <Btn title={t("guide.ed.warn")} onClick={() => callout("warn")}><AlertTriangle size={15} /></Btn>
          <Btn title={t("guide.ed.infoBox")} onClick={() => callout("info")}><Info size={15} /></Btn>
          <Btn title={t("guide.ed.formula")} onClick={() => insert(`<div class="formula-box">TCR (%) = L<sub>core</sub> / L<sub>run</sub> × 100</div><p><br></p>`)}><Sigma size={15} /></Btn>
          <Btn title={t("guide.ed.table")} onClick={() => setTbl(tbl ? null : { r: 3, c: 3 })} active={!!tbl}><Table2 size={15} /></Btn>
          <Btn title={t("guide.ed.image")} onClick={() => fileRef.current?.click()} disabled={!!busy}><ImageIcon size={15} /></Btn>
          <Sep />
          <button type="button" className={`${BTN} gap-1 ${stale ? "!border-warning !text-warning" : ""}`} title={t("guide.ed.tr.title")} aria-label={t("guide.ed.tr.title")} onMouseDown={keep} onClick={() => void translateStale()} disabled={!!busy}>
            <Languages size={15} />{stale > 0 && <span className="text-xs font-semibold">{stale}</span>}
          </button>
          <Btn title={t("guide.ed.source")} onClick={toggleSrc} active={src !== null}><Code2 size={15} /></Btn>
          {busy && <span className="ml-2 text-xs text-muted" role="status">{busy}</span>}
        </div>

        {link !== null && (
          <div className="flex items-center gap-2">
            <input className="ctl !py-1" aria-label="URL" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }} />
            <button type="button" className="btn btn-primary btn-sm" onMouseDown={keep} onClick={addLink}>{t("guide.ed.apply")}</button>
          </div>
        )}
        {tbl && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label>{t("guide.ed.rows")} <input type="number" min={1} max={40} className="ctl !w-16 !py-1" value={tbl.r} onChange={(e) => setTbl({ ...tbl, r: +e.target.value })} /></label>
            <label>{t("guide.ed.cols")} <input type="number" min={1} max={12} className="ctl !w-16 !py-1" value={tbl.c} onChange={(e) => setTbl({ ...tbl, c: +e.target.value })} /></label>
            <button type="button" className="btn btn-primary btn-sm" onMouseDown={keep} onClick={() => { insert(`${tb.buildTableHtml(tbl.r, tbl.c)}<p><br></p>`); setTbl(null); }}>{t("guide.ed.insertTable")}</button>
          </div>
        )}
        {cell && src === null && (
          <div className="flex flex-wrap items-center gap-1 border-t border-line pt-1" role="toolbar" aria-label={t("guide.ed.tableTools")}>
            <span className="mr-1 text-xs text-muted">{t("guide.ed.tableTools")}:</span>
            <Btn title={t("guide.ed.rowAbove")} onClick={() => tableOp((c) => tb.insertRow(c, false))}>↑+{t("guide.ed.rowShort")}</Btn>
            <Btn title={t("guide.ed.rowBelow")} onClick={() => tableOp((c) => tb.insertRow(c, true))}>↓+{t("guide.ed.rowShort")}</Btn>
            <Btn title={t("guide.ed.rowDel")} onClick={() => tableOp(tb.deleteRow)}>−{t("guide.ed.rowShort")}</Btn>
            <Btn title={t("guide.ed.colLeft")} onClick={() => tableOp((c) => tb.insertCol(c, false))}>←+{t("guide.ed.colShort")}</Btn>
            <Btn title={t("guide.ed.colRight")} onClick={() => tableOp((c) => tb.insertCol(c, true))}>→+{t("guide.ed.colShort")}</Btn>
            <Btn title={t("guide.ed.colDel")} onClick={() => tableOp(tb.deleteCol)}>−{t("guide.ed.colShort")}</Btn>
            <Sep />
            <Btn title={t("guide.ed.mergeRight")} onClick={() => tableOp(tb.mergeRight)}>⇥</Btn>
            <Btn title={t("guide.ed.mergeDown")} onClick={() => tableOp(tb.mergeDown)}>⤓</Btn>
            <Btn title={t("guide.ed.split")} onClick={() => tableOp(tb.splitCell)}>⊟</Btn>
            <Btn title={t("guide.ed.headRow")} onClick={() => tableOp(tb.toggleHeaderRow)}>TH</Btn>
            <Sep />
            <Btn title={t("guide.ed.alignL")} onClick={() => tableOp((c) => tb.setAlign(c, "col", "left"))}><AlignLeft size={14} /></Btn>
            <Btn title={t("guide.ed.alignC")} onClick={() => tableOp((c) => tb.setAlign(c, "col", "center"))}><AlignCenter size={14} /></Btn>
            <Btn title={t("guide.ed.alignR")} onClick={() => tableOp((c) => tb.setAlign(c, "col", "right"))}><AlignRight size={14} /></Btn>
            <Sep />
            <Btn title={t("guide.ed.tableDel")} onClick={async () => { const tab = cell.closest("table"); if (tab && (await confirm({ message: t("guide.ed.tableDelConfirm"), danger: true, confirmLabel: t("common.delete") }))) { tab.remove(); setCell(null); dirty(); } }}><Trash2 size={14} /></Btn>
          </div>
        )}
        {fig && src === null && figImg && (
          <div className="flex flex-wrap items-center gap-1 border-t border-line pt-1" role="toolbar" aria-label={t("guide.ed.figTools")}>
            <span className="mr-1 text-xs text-muted">{t("guide.ed.figTools")}:</span>
            {["25%", "50%", "75%", "100%"].map((w) => <Btn key={w} title={`${t("guide.ed.width")} ${w}`} onClick={() => setWidth(w)} active={fig.style.width === w}><span className="text-xs">{w}</span></Btn>)}
            <Btn title={t("guide.ed.alignL")} onClick={() => setFigAlign("left")}><AlignLeft size={14} /></Btn>
            <Btn title={t("guide.ed.alignC")} onClick={() => setFigAlign("center")}><AlignCenter size={14} /></Btn>
            <Btn title={t("guide.ed.alignR")} onClick={() => setFigAlign("right")}><AlignRight size={14} /></Btn>
            <Btn title={t("guide.ed.grid")} onClick={groupNext}><span className="text-xs">▦</span></Btn>
            <Btn title={t("guide.ed.replaceImg")} onClick={() => replaceRef.current?.click()}><span className="text-xs">⟳</span></Btn>
            <input className="ctl !w-56 !py-1" aria-label={t("guide.ed.alt")} placeholder={t("guide.ed.alt")} defaultValue={figImg.getAttribute("alt") ?? ""} key={figImg.getAttribute("data-asset") ?? "x"}
              onChange={(e) => { figImg.setAttribute("alt", e.target.value.slice(0, 200)); dirty(); }} />
            <Btn title={t("common.delete")} onClick={delFig}><Trash2 size={14} /></Btn>
          </div>
        )}
      </div>

      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void addImages(f); }} />
      <input ref={replaceRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f && figImg) void addImages([f], { replace: figImg }); }} />

      {src !== null && (
        <textarea className="ctl min-h-[420px] font-mono text-xs" spellCheck={false} aria-label={t("guide.ed.source")} value={src} onChange={(e) => { setSrc(e.target.value); dirty(); }} />
      )}
      <div className={`guide-doc g-editor mode-${mode} ${src !== null ? "hidden" : ""}`}>
        <div ref={root} contentEditable suppressContentEditableWarning spellCheck className="g-editor-area min-h-[320px] outline-none" role="textbox" aria-multiline="true" aria-label={t("guide.ed.area")}
          onInput={onInput} onClick={onClick} onPaste={onPaste} onDrop={onDrop} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }} />
      </div>
      <p className="text-xs text-muted">{t("guide.ed.tokenHint")}</p>
    </div>
  );
});
