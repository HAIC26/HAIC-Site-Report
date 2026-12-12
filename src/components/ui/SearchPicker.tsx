import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";

export interface PickerOption { id: string; label: string; sub?: string }
interface Props {
  label?: ReactNode;
  /** Chữ đang gõ / nhãn của mục đã chọn. */
  query: string;
  onQuery: (q: string) => void;
  options: PickerOption[];
  selectedId: string;
  onPick: (id: string) => void;
  onClear: () => void;
  placeholder?: string;
  loading?: boolean;
  loadingText?: string;
  emptyText: string;
  /** Hàng cuối khi không có kết quả (vd. "Dùng làm tên tự nhập"). */
  onUseTyped?: (q: string) => void;
  useTypedText?: (q: string) => string;
  moreText?: (hidden: number) => string;
  max?: number;
  className?: string;
}

/**
 * Ô tìm kiếm có danh sách kết quả xổ xuống để chọn (combobox): gõ là lọc ngay, bấm hoặc ↑↓ + Enter để chọn, Esc đóng.
 * Chỉ là giao diện; việc lọc do nơi gọi làm (options đã lọc sẵn).
 */
export function SearchPicker({ label, query, onQuery, options, selectedId, onPick, onClear, placeholder, loading, loadingText, emptyText, onUseTyped, useTypedText, moreText, max = 50, className }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => options.slice(0, max), [options, max]);
  const hidden = options.length - shown.length;

  useEffect(() => { setActive(0); }, [query, options.length]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent | TouchEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("touchstart", away);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("touchstart", away); };
  }, [open]);
  useEffect(() => { document.getElementById(`${id}-o${active}`)?.scrollIntoView({ block: "nearest" }); }, [active, id]);

  const pick = (o: PickerOption) => { onPick(o.id); setOpen(false); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, Math.max(shown.length - 1, 0))); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && open && shown[active]) { e.preventDefault(); pick(shown[active]); }
    else if (e.key === "Escape") { setOpen(false); }
  };
  const typed = query.trim();

  return (
    <div className={className} ref={root}>
      {label && <label htmlFor={id} className="lbl">{label}</label>}
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input id={id} className="ctl pl-8 pr-8" role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" autoComplete="off"
          aria-activedescendant={open && shown[active] ? `${id}-o${active}` : undefined}
          value={query} placeholder={placeholder}
          onChange={(e) => { onQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
        {(query || selectedId) && (
          <button type="button" className="icon-btn absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2" aria-label="Clear" onClick={() => { onClear(); setOpen(true); }}><X size={14} /></button>
        )}
        {open && (
          <ul id={`${id}-list`} role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-md border border-line bg-card py-1 shadow-pop">
            {loading ? <li className="px-3 py-2 text-sm text-muted">{loadingText}</li>
              : shown.length ? shown.map((o, i) => (
                <li key={o.id} id={`${id}-o${i}`} role="option" aria-selected={o.id === selectedId}
                  className={`cursor-pointer px-3 py-1.5 text-sm ${i === active ? "bg-hover" : ""} ${o.id === selectedId ? "font-semibold text-accent" : "text-fg"}`}
                  onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(o); }}>
                  <div className="truncate">{o.label}</div>
                  {o.sub && <div className="truncate text-xs text-muted">{o.sub}</div>}
                </li>))
                : <li className="px-3 py-2 text-sm text-muted">{emptyText}</li>}
            {hidden > 0 && moreText && <li className="px-3 py-1 text-xs text-muted">{moreText(hidden)}</li>}
            {!loading && typed && onUseTyped && useTypedText && !selectedId && (
              <li role="option" aria-selected={false} className="cursor-pointer border-t border-line px-3 py-2 text-sm font-medium text-accent hover:bg-hover"
                onMouseDown={(e) => { e.preventDefault(); onUseTyped(typed); setOpen(false); }}>{useTypedText(typed)}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
