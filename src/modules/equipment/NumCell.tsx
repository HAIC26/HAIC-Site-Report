import { useEffect, useState } from "react";

/** Ô nhập số: giữ chuỗi cục bộ để gõ được ô trống/dấu thập phân; báo giá trị số (>= 0) ngay khi gõ. */
export function NumCell({ value, onChange, label, className = "", disabled }: { value: number; onChange: (n: number) => void; label: string; className?: string; disabled?: boolean }) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => { setTxt((cur) => (Math.max(0, Number(cur.replace(",", ".")) || 0) === value ? cur : String(value))); }, [value]);
  return (
    <input className={`ctl !h-8 w-24 text-right tabular-nums ${className}`} inputMode="decimal" aria-label={label} disabled={disabled} value={txt}
      onChange={(e) => { setTxt(e.target.value); onChange(Math.max(0, Number(e.target.value.replace(",", ".")) || 0)); }}
      onBlur={() => setTxt(String(value))} />
  );
}
