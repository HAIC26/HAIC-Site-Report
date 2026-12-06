import { useCallback, useEffect, useMemo, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { RefreshCw } from "lucide-react";
import { db } from "@/lib/firebase";
import { useT } from "@/app/providers/LanguageProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/Display";
import type { ActivityEntry } from "@/types";
import type { TranslationKey } from "@/i18n";

type Scope = "project" | "all";
interface Row extends ActivityEntry { projectName?: string; ms: number }
const STEP = 50;

/** Đọc có giới hạn (limit) — không tải toàn bộ lịch sử; "Tất cả" chỉ lấy các bản ghi mới nhất của từng dự án + nhật ký chung. */
export default function ActivityPage() {
  const { t, lang } = useT();
  const { projects, selected } = useProjects();
  const [scope, setScope] = useState<Scope>("project");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [user, setUser] = useState("");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(STEP);

  const load = useCallback(async () => {
    setLoading(true); setError(false);
    try {
      const out: Row[] = [];
      const read = async (path: string[], projectName?: string, n = 100) => {
        const snap = await getDocs(query(collection(db, path.join("/")), orderBy("ts", "desc"), limit(n)));
        snap.docs.forEach((d) => { const x = d.data(); out.push({ id: d.id, ...(x as Omit<ActivityEntry, "id">), projectName, ms: x.ts?.toMillis?.() ?? 0 }); });
      };
      if (scope === "project") { if (selected) await read(["projects", selected.id, "activity"], selected.name, 150); }
      else {
        await read(["globalActivity"], undefined, 50);
        await Promise.all(projects.map((p) => read(["projects", p.id, "activity"], p.name, 40)));
      }
      out.sort((a, b) => b.ms - a.ms);
      setRows(out); setShown(STEP);
    } catch (e) { console.warn(e); setError(true); }
    finally { setLoading(false); }
  }, [scope, selected, projects]);

  useEffect(() => { void load(); }, [load]);

  const users = useMemo(() => [...new Set(rows.map((r) => r.userName).filter(Boolean))].sort(), [rows]);
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return rows.filter((r) => (!user || r.userName === user) && (!k || `${r.itemLabel ?? ""} ${r.userName} ${r.projectName ?? ""}`.toLowerCase().includes(k)));
  }, [rows, user, q]);

  const when = (ms: number) => (ms ? new Date(ms).toLocaleString(lang === "vi" ? "vi-VN" : "en-GB", { dateStyle: "short", timeStyle: "short" }) : "—");
  const act = (r: Row) => (r.actionCode ? t(`act.${r.actionCode}` as TranslationKey) : "");
  const ent = (r: Row) => (r.entityType ? t(`entity.${r.entityType}` as TranslationKey) : "");

  return (
    <>
      <PageHeader title={t("act.title")} actions={<button className="btn btn-secondary btn-sm" onClick={() => void load()} aria-label={t("common.retry")}><RefreshCw size={15} /></button>} />
      <div className="mb-3 flex flex-wrap gap-2">
        <select className="ctl !w-auto" value={scope} onChange={(e) => setScope(e.target.value as Scope)} aria-label={t("nav.projects")}>
          <option value="project">{selected?.name ?? t("header.noProject")}</option><option value="all">{t("common.all")}</option>
        </select>
        <select className="ctl !w-auto" value={user} onChange={(e) => setUser(e.target.value)} aria-label={t("act.user")}>
          <option value="">{t("act.allUsers")}</option>{users.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
        <input className="ctl max-w-xs" placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("common.search")} />
      </div>
      {loading ? <LoadingState /> : error ? <ErrorState onRetry={() => void load()} /> : list.length === 0 ? <div className="card"><EmptyState text={t("act.empty")} /></div> : (
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>{t("act.time")}</th><th>{t("act.user")}</th><th>{t("act.action")}</th><th>{t("act.object")}</th>{scope === "all" && <th>{t("nav.projects")}</th>}</tr></thead>
            <tbody>{list.slice(0, shown).map((r) => (
              <tr key={`${r.projectName}-${r.id}`}>
                <td className="whitespace-nowrap">{when(r.ms)}</td><td>{r.userName}</td>
                <td><span className="badge badge-info">{act(r) || "—"}</span></td>
                <td>{ent(r)}{r.itemLabel ? ` — ${r.itemLabel}` : ""}</td>
                {scope === "all" && <td>{r.projectName ?? "—"}</td>}
              </tr>
            ))}</tbody>
          </table>
          {list.length > shown && <div className="p-3 text-center"><button className="btn btn-secondary btn-sm" onClick={() => setShown((n) => n + STEP)}>{t("common.next")}</button></div>}
        </div>
      )}
    </>
  );
}
