import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Mountain, Route } from "lucide-react";
import { useT } from "@/app/providers/LanguageProvider";
import { useProjects } from "@/app/providers/ProjectProvider";
import { useCollection } from "@/lib/useFirestore";
import { dateKey, displayDate } from "@/core/dates";
import { EmptyState, ErrorState, LoadingState, PageHeader, PctBadge, StatCard, Tabs } from "@/components/ui/Display";
import { DateInput } from "@/components/ui/Form";
import type { Borehole, SurveyItem } from "@/types";
import { buildRows, computeSummary } from "./progress";
import { ProjectCharts } from "./ProjectCharts";
import { surveyLabel, unitLabel, useSummarySync } from "./shared";

type Tab = "bh" | "sv";

/** Một dòng thông tin dự án (nhãn + giá trị). */
function Info({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted">{label}</div>
      <div className="truncate font-semibold text-fg">{value || "—"}</div>
    </div>
  );
}

/**
 * Trang Dự án: CHỈ XEM — thông tin dự án và bảng tổng quát tiến độ.
 * Việc nhập liệu (thêm/sửa hố khoan, nhập khối lượng theo ngày, dán từ Excel) nằm ở trang Báo cáo ngày.
 */
export default function ProjectDetailPage() {
  const { t } = useT();
  const { id = "" } = useParams();
  const { projects, loading: pLoading } = useProjects();
  const project = projects.find((p) => p.id === id) ?? null;

  const [dKey, setDKey] = useState(dateKey());
  const [tab, setTab] = useState<Tab>("bh");

  const bhs = useCollection<Borehole>(id ? `projects/${id}/boreholes` : null);
  const svs = useCollection<SurveyItem>(id ? `projects/${id}/surveyItems` : null);

  const rows = useMemo(() => buildRows(bhs.data, svs.data, dKey, surveyLabel(t), unitLabel(t)), [bhs.data, svs.data, dKey, t]);
  const summary = useMemo(() => computeSummary(rows), [rows]);
  useSummarySync(project, rows, !bhs.loading && !svs.loading && !bhs.error && !svs.error);

  if (pLoading) return <LoadingState />;
  if (!project) return <ErrorState text={t("project.empty")} />;

  const geoRows = rows.filter((r) => r.kind === "soil");
  const svRows = rows.filter((r) => r.kind === "survey");
  const geoDone = geoRows.filter((r) => r.pct >= 100).length;
  const shown = tab === "bh" ? geoRows : svRows;
  const loading = bhs.loading || svs.loading;
  const error = bhs.error || svs.error;

  return (
    <>
      <PageHeader
        title={project.name}
        subtitle={<Link to="/projects" className="inline-flex items-center gap-1 text-accent hover:underline"><ArrowLeft size={14} /> {t("project.title")}</Link>}
        actions={<DateInput aria-label={t("common.date")} value={dKey} onChange={(e) => e.target.value && setDKey(e.target.value)} className="w-44" />}
      />

      <div className="card mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Info label={t("project.location")} value={project.location} />
        <Info label={t("project.siteEngineer")} value={project.siteEngineer} />
        <Info label={t("project.manager")} value={project.manager} />
        <Info label={`${t("project.startDate")} → ${t("project.endDate")}`} value={project.startDateSite || project.endDateSite ? `${project.startDateSite ? displayDate(project.startDateSite) : "—"} → ${project.endDateSite ? displayDate(project.endDateSite) : "—"}` : ""} />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard value={`${summary.pctAvg.toFixed(1)}%`} label={t("dash.avgProgress")} />
        <StatCard value={`${summary.itemsDone}/${summary.itemsTotal}`} label={t("dash.itemsDone")} tone="success" />
        <StatCard value={`${geoDone}/${geoRows.length}`} label={t("project.soil")} tone="teal" />
        <StatCard value={svRows.length} label={t("project.survey")} tone="warning" />
      </div>

      {!loading && !error && <ProjectCharts rows={rows} boreholes={bhs.data} />}

      <div className="card">
        <Tabs<Tab> value={tab} onChange={setTab} tabs={[
          { id: "bh", label: t("bh.title"), icon: <Mountain size={16} /> },
          { id: "sv", label: t("sv.title"), icon: <Route size={16} /> },
        ]} />
        <div className="p-3">
          {loading ? <LoadingState /> : error ? <ErrorState /> : shown.length === 0 ? <EmptyState text={tab === "bh" ? t("bh.empty") : t("sv.empty")} /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr>
                  <th>{tab === "bh" ? t("bh.name") : t("rp.col.item")}</th>
                  <th>{tab === "bh" ? t("bh.team") : t("sv.assignee")}</th>
                  {tab === "sv" && <th>{t("sv.unit")}</th>}
                  <th className="num">{t("qty.contract")}{tab === "bh" ? " (m)" : ""}</th>
                  <th className="num">{t("qty.today")}</th><th className="num">{t("qty.total")}</th><th className="num">{t("qty.remaining")}</th><th>{t("qty.progress")}</th>
                </tr></thead>
                <tbody>{shown.map((r) => (
                  <tr key={`${r.kind}:${r.id}`}>
                    <td className="font-semibold">{r.label}</td><td>{r.assignee || "—"}</td>
                    {tab === "sv" && <td>{r.unit || "—"}</td>}
                    <td className="num">{r.contract}</td><td className="num">{r.today || "—"}</td><td className="num">{r.total}</td><td className="num">{r.remaining}</td>
                    <td><PctBadge pct={r.pct} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
