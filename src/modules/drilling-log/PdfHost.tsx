import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { exportPdf } from "@/modules/daily-report/export";

interface Job { node: ReactNode; filename: string; resolve: () => void; reject: (e: unknown) => void }

/** Dựng tài liệu A4 ngoài màn hình rồi xuất PDF (jsPDF + html-to-image tải động khi bấm xuất). */
export function usePdfExport() {
  const [job, setJob] = useState<Job | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const run = useCallback((node: ReactNode, filename: string) => new Promise<void>((resolve, reject) => setJob({ node, filename, resolve, reject })), []);

  useEffect(() => {
    if (!job) return;
    let cancelled = false;
    (async () => {
      try {
        await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
        try { await document.fonts?.ready; } catch { /* bỏ qua */ }
        if (cancelled || !root.current) return;
        await exportPdf(root.current, job.filename);
        job.resolve();
      } catch (e) { job.reject(e); } finally { if (!cancelled) setJob(null); }
    })();
    return () => { cancelled = true; };
  }, [job]);

  const host = job ? <div ref={root} className="offscreen" aria-hidden="true">{job.node}</div> : null;
  return { run, host };
}
