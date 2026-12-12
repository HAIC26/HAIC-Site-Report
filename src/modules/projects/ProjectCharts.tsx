import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/app/providers/LanguageProvider";
import { displayDate } from "@/core/dates";
import type { Borehole } from "@/types";
import { averagePct, type ProgressRow } from "./progress";
import { byTeam, dailySeries, niceMax, soilRock, statusCounts } from "./charts";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));
const pctColor = (p: number) => (p >= 100 ? "var(--c-success)" : p > 0 ? "var(--c-accent)" : "var(--c-border)");

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card min-w-0 p-4 ${className}`}>
      <h3 className="mb-3 text-sm font-semibold text-fg">{title}</h3>
      {children}
    </section>
  );
}

/** Vòng tròn trạng thái hạng mục + % trung bình ở giữa. */
function Donut({ rows }: { rows: ProgressRow[] }) {
  const { t } = useT();
  const c = statusCounts(rows);
  const total = rows.length || 1;
  const avg = averagePct(rows);
  const R = 52, C = 2 * Math.PI * R;
  const segs = [
    { n: c.done, color: "var(--c-success)", label: t("dash.completed") },
    { n: c.inProgress, color: "var(--c-accent)", label: t("dash.inProgress") },
    { n: c.notStarted, color: "var(--c-border)", label: t("dash.notStarted") },
  ];
  let off = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label={`${avg.toFixed(1)}%`}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="var(--c-border)" strokeWidth="14" opacity=".45" />
        {segs.map((s, i) => {
          if (!s.n) return null;
          const len = (s.n / total) * C;
          const el = <circle key={i} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth="14" strokeDasharray={`${Math.max(0, len - (segs.filter((x) => x.n).length > 1 ? 2 : 0))} ${C}`} strokeDashoffset={-off} transform="rotate(-90 70 70)"><title>{`${s.label}: ${s.n}`}</title></circle>;
          off += len; return el;
        })}
        <text x="70" y="68" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--c-text)">{avg.toFixed(1)}%</text>
        <text x="70" y="86" textAnchor="middle" fontSize="9" fill="var(--c-text-2)">{t("dash.avgProgress")}</text>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {segs.map((s) => (
          <li key={s.label} className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: s.color }} /><span className="text-fg-muted">{s.label}</span><b className="ml-auto pl-3 tabular-nums text-fg">{s.n}</b></li>
        ))}
      </ul>
    </div>
  );
}

/** Tiến độ từng hạng mục dạng thanh ngang (hợp đồng = 100%). */
function ItemBars({ rows }: { rows: ProgressRow[] }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 8);
  return (
    <div>
      <ul className="space-y-2.5">
        {shown.map((r) => (
          <li key={`${r.kind}:${r.id}`}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="min-w-0 truncate font-medium text-fg">{r.label}</span>
              <span className="shrink-0 tabular-nums text-fg-muted"><b className="text-fg">{fmt(r.total)}</b>/{fmt(r.contract)} {r.unit} · {r.pct.toFixed(0)}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--c-border) 60%, transparent)" }}>
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.pct)}%`, background: pctColor(r.pct), minWidth: r.pct > 0 ? 4 : 0 }} />
            </div>
          </li>
        ))}
      </ul>
      {rows.length > 8 && <button type="button" className="mt-3 text-sm font-medium text-accent hover:underline" onClick={() => setAll(!all)}>{all ? t("chart.showLess") : t("chart.showAll", { n: rows.length })}</button>}
    </div>
  );
}

/** Khối lượng theo ngày (cột) + lũy kế (đường) + đường hợp đồng (nét đứt). */
function Timeline({ boreholes, contract }: { boreholes: Borehole[]; contract: number }) {
  const { t } = useT();
  const pts = useMemo(() => dailySeries(boreholes), [boreholes]);
  // Đo bề rộng thật để chữ trục luôn đủ lớn trên điện thoại (không bị co theo viewBox)
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const upd = () => setW(Math.max(260, Math.round(el.clientWidth)));
    upd();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(upd); ro.observe(el); return () => ro.disconnect();
  }, [pts.length]);
  if (!pts.length) return <p className="py-6 text-center text-sm text-fg-muted">{t("chart.noData")}</p>;
  const H = W < 420 ? 210 : 230, L = 38, Rr = 10, T = 12, B = 26;
  const pw = W - L - Rr, ph = H - T - B;
  const maxCum = Math.max(pts[pts.length - 1].cum, contract);
  const yMax = niceMax(maxCum);
  const dMax = niceMax(Math.max(...pts.map((p) => p.v)) * 3.2); // cột thấp hơn đường lũy kế để không chồng nhau
  const x = (i: number) => L + (pts.length === 1 ? pw / 2 : (i / (pts.length - 1)) * pw);
  const bw = Math.max(2, Math.min(18, pw / pts.length - 2));
  const yC = (v: number) => T + ph - (v / yMax) * ph;
  const yB = (v: number) => T + ph - (v / dMax) * ph;
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yC(p.cum).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts.length - 1).toFixed(1)},${T + ph} L${x(0).toFixed(1)},${T + ph} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
  const xl = [0, Math.floor((pts.length - 1) / 2), pts.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  const short = (d: string) => d.slice(8, 10) + "/" + d.slice(5, 7);
  return (
    <div ref={box}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block max-w-full" role="img" aria-label={t("chart.timeline")}>
        <defs><linearGradient id="tl-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--c-teal)" stopOpacity=".35" /><stop offset="1" stopColor="var(--c-teal)" stopOpacity="0" /></linearGradient></defs>
        {ticks.map((v, i) => (
          <g key={i}><line x1={L} x2={W - Rr} y1={yC(v)} y2={yC(v)} stroke="var(--c-border)" strokeDasharray={i ? "3 4" : undefined} /><text x={L - 6} y={yC(v) + 3} textAnchor="end" fontSize="11" fill="var(--c-text-2)">{fmt(v)}</text></g>
        ))}
        {contract > 0 && <g><line x1={L} x2={W - Rr} y1={yC(contract)} y2={yC(contract)} stroke="var(--c-warning)" strokeWidth="1.5" strokeDasharray="6 4" /><text x={W - Rr} y={yC(contract) - 4} textAnchor="end" fontSize="11" fill="var(--c-warning)">{t("chart.contract")} {fmt(contract)}</text></g>}
        {pts.map((p, i) => p.v > 0 && <rect key={p.d} x={x(i) - bw / 2} y={yB(p.v)} width={bw} height={T + ph - yB(p.v)} rx="2" fill="var(--c-accent)" opacity=".85"><title>{`${displayDate(p.d)}: +${fmt(p.v)} m`}</title></rect>)}
        <path d={area} fill="url(#tl-area)" />
        <path d={line} fill="none" stroke="var(--c-teal)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.length <= 31 && pts.map((p, i) => <circle key={p.d} cx={x(i)} cy={yC(p.cum)} r="2.5" fill="var(--c-teal)"><title>{`${displayDate(p.d)}: ${fmt(p.cum)} m`}</title></circle>)}
        {xl.map((i) => <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--c-text-2)">{short(pts[i].d)}</text>)}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--c-accent)" }} />{t("chart.daily")}</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-4" style={{ background: "var(--c-teal)" }} />{t("chart.cumulative")}</span>
        {contract > 0 && <span className="inline-flex items-center gap-1.5"><i className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: "var(--c-warning)" }} />{t("chart.contract")}</span>}
      </div>
    </div>
  );
}

function TeamBars({ rows }: { rows: ProgressRow[] }) {
  const { t } = useT();
  const teams = byTeam(rows);
  const max = Math.max(1, ...teams.map((x) => Math.max(x.total, x.contract)));
  return (
    <ul className="space-y-2.5">
      {teams.map((x) => (
        <li key={x.team || "—"}>
          <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-medium text-fg">{x.team || t("chart.noTeam")}</span><span className="shrink-0 tabular-nums text-fg-muted"><b className="text-fg">{fmt(x.total)}</b> / {fmt(x.contract)} m</span></div>
          <div className="relative h-2.5 overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--c-border) 60%, transparent)" }}>
            <div className="absolute inset-y-0 left-0 rounded-full opacity-40" style={{ width: `${(x.contract / max) * 100}%`, background: "var(--c-teal)" }} />
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(x.total / max) * 100}%`, background: "var(--c-teal)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function SoilRock({ boreholes }: { boreholes: Borehole[] }) {
  const { t } = useT();
  const { soil, rock } = soilRock(boreholes);
  const sum = soil + rock;
  if (!sum) return null;
  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="mb-2 text-sm font-semibold text-fg">{t("chart.soilRock")}</div>
      <div className="flex h-4 overflow-hidden rounded-full">
        <div style={{ width: `${(soil / sum) * 100}%`, background: "var(--c-warning)" }} title={`${t("chart.soil")}: ${fmt(soil)} m`} />
        <div style={{ width: `${(rock / sum) * 100}%`, background: "var(--c-primary, var(--c-accent))" }} title={`${t("chart.rock")}: ${fmt(rock)} m`} />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-fg-muted">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--c-warning)" }} />{t("chart.soil")} <b className="text-fg">{fmt(soil)} m</b> ({((soil / sum) * 100).toFixed(0)}%)</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--c-primary, var(--c-accent))" }} />{t("chart.rock")} <b className="text-fg">{fmt(rock)} m</b> ({((rock / sum) * 100).toFixed(0)}%)</span>
      </div>
    </div>
  );
}

/** Biểu đồ chi tiết của dự án: màu lấy từ biến theme nên tự đổi theo theme (sáng/tối). */
export function ProjectCharts({ rows, boreholes }: { rows: ProgressRow[]; boreholes: Borehole[] }) {
  const { t } = useT();
  if (!rows.length) return null;
  const geo = rows.filter((r) => r.kind === "soil");
  const contract = geo.reduce((a, r) => a + r.contract, 0);
  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-2">
      <Panel title={t("chart.status")}><Donut rows={rows} /></Panel>
      <Panel title={t("chart.timeline")}><Timeline boreholes={boreholes} contract={contract} /></Panel>
      <Panel title={t("chart.byItem")}><ItemBars rows={rows} /></Panel>
      {geo.length > 0 && <Panel title={t("chart.byTeam")}><TeamBars rows={geo} /><SoilRock boreholes={boreholes} /></Panel>}
    </div>
  );
}
