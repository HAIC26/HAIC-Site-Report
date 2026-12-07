import { useRef, useState, type ReactNode } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { CompanySettings } from "@/types";
import { exportPdf } from "@/modules/daily-report/export";
import { EquipmentPdf, type PdfData } from "./EquipmentPdf";

/** Xuất PDF theo yêu cầu: dựng bản A4 ngoài màn hình, chụp rồi gỡ đi. `busy` = khóa của nút đang xuất. */
export function usePdfExport(): { busy: string | null; node: ReactNode; run: (key: string, make: (company: CompanySettings) => PdfData, filename: string) => Promise<boolean> } {
  const [job, setJob] = useState<PdfData | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const run = async (key: string, make: (c: CompanySettings) => PdfData, filename: string) => {
    if (busy) return false;
    setBusy(key);
    try {
      let company: CompanySettings = {};
      try { const s = await getDoc(doc(db, "settings", "company")); if (s.exists()) company = s.data() as CompanySettings; } catch { /* không có logo vẫn xuất được */ }
      setJob(make(company));
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const el = root.current;
      if (!el) return false;
      await Promise.all(Array.from(el.querySelectorAll("img")).map((i) => i.decode().catch(() => undefined)));
      await exportPdf(el, filename);
      return true;
    } catch (e) { console.warn("pdf export", e); return false; }
    finally { setJob(null); setBusy(null); }
  };
  const node = job ? <div ref={root} className="offscreen" aria-hidden="true"><EquipmentPdf data={job} /></div> : null;
  return { busy, node, run };
}
