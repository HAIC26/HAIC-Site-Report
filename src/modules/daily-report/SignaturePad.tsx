import { useEffect, useRef, useState } from "react";
import { useT } from "@/app/providers/LanguageProvider";

/** Khung ký tay bằng chuột/cảm ứng. Kết quả: PNG nền trong suốt, đã cắt sát nét ký. */
export function SignaturePad({ onApply }: { onApply: (dataUrl: string) => void }) {
  const { t } = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = ref.current!;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    c.width = 480 * ratio; c.height = 160 * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1d3f8f";
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 480, y: ((e.clientY - r.top) / r.height) * 160 };
  };
  const down = (e: React.PointerEvent) => { drawing.current = true; ref.current!.setPointerCapture(e.pointerId); const p = pos(e); const ctx = ref.current!.getContext("2d")!; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.01, p.y); ctx.stroke(); setEmpty(false); };
  const move = (e: React.PointerEvent) => { if (!drawing.current) return; const p = pos(e); const ctx = ref.current!.getContext("2d")!; ctx.lineTo(p.x, p.y); ctx.stroke(); };
  const up = () => { drawing.current = false; };
  const clear = () => { const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setEmpty(true); };

  const apply = () => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const { width: w, height: h } = c;
    const img = ctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (img[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return;
    const pad = 6;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad); y1 = Math.min(h, y1 + pad);
    const out = document.createElement("canvas");
    out.width = x1 - x0; out.height = y1 - y0;
    out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    onApply(out.toDataURL("image/png"));
  };

  return (
    <div>
      <p className="mb-2 text-sm text-muted">{t("rp.signHint")}</p>
      <canvas ref={ref} className="w-full touch-none rounded-md border border-dashed border-line bg-white" style={{ aspectRatio: "3 / 1" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label={t("rp.signDraw")} />
      <div className="mt-2 flex gap-2">
        <button className="btn btn-secondary btn-sm" onClick={clear} disabled={empty}>{t("rp.signClear")}</button>
        <button className="btn btn-primary btn-sm" onClick={apply} disabled={empty}>{t("rp.signApply")}</button>
      </div>
    </div>
  );
}
