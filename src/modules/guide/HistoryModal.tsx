import { useEffect, useState } from "react";
import { useT } from "@/app/providers/LanguageProvider";
import { ErrorState, LoadingState } from "@/components/ui/Display";
import { Modal } from "@/components/ui/Modal";
import type { TranslationKey } from "@/i18n";
import { loadHistory } from "./data";
import type { HistoryEntry } from "./types";

/** Lịch sử chỉnh sửa của hướng dẫn (chỉ Admin; đọc theo yêu cầu khi mở hộp thoại, tối đa 100 dòng mới nhất). */
export function HistoryModal({ pid, onClose }: { pid: string; onClose: () => void }) {
  const { t, lang } = useT();
  const [rows, setRows] = useState<HistoryEntry[] | null>(null);
  const [err, setErr] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => { let live = true; setErr(false); setRows(null); loadHistory(pid).then((r) => live && setRows(r)).catch((e) => { console.warn(e); if (live) setErr(true); }); return () => { live = false; }; }, [pid, n]);
  const when = (e: HistoryEntry) => (e.at?.toDate ? e.at.toDate().toLocaleString(lang === "vi" ? "vi-VN" : "en-GB") : "—");
  const known = ["section", "toc", "frame", "add", "delete", "version", "delete-version", "publish", "archive", "create"];
  return (
    <Modal title={t("guide.hist.title")} onClose={onClose} footer={<button className="btn btn-secondary" onClick={onClose}>{t("common.close")}</button>}>
      {err ? <ErrorState text={t("guide.loadError")} onRetry={() => setN((x) => x + 1)} /> : !rows ? <LoadingState /> : rows.length === 0 ? <p className="text-sm text-muted">{t("guide.hist.empty")}</p> : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((r) => (
            <li key={r.id} className="py-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <b className="text-fg">{known.includes(r.action) ? t(`guide.hist.${r.action}` as TranslationKey) : r.action}</b>
                <span className="font-mono text-xs text-muted">v{r.versionNumber}</span>
                <span className="text-xs text-muted">{when(r)} · {r.by?.name}</span>
              </div>
              {r.label && <div className="truncate text-xs text-muted">{r.label}</div>}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
