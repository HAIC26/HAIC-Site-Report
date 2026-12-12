import type { Borehole } from "@/types";
import type { ProgressRow } from "./progress";

export interface StatusCounts { done: number; inProgress: number; notStarted: number }
export function statusCounts(rows: { pct: number }[]): StatusCounts {
  const c = { done: 0, inProgress: 0, notStarted: 0 };
  for (const r of rows) r.pct >= 100 ? c.done++ : r.pct > 0 ? c.inProgress++ : c.notStarted++;
  return c;
}

export interface DayPoint { d: string; v: number; cum: number }
const addDay = (d: string) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };

/** Khối lượng khoan (m) theo ngày + lũy kế, từ dailyLog của các hố khoan. Ngày không có số liệu được điền 0; chỉ giữ `maxDays` ngày gần nhất. */
export function dailySeries(boreholes: Pick<Borehole, "dailyLog">[], maxDays = 45): DayPoint[] {
  const byDay = new Map<string, number>();
  for (const b of boreholes) for (const [d, q] of Object.entries(b.dailyLog ?? {})) {
    const n = Number(q) || 0;
    if (n) byDay.set(d, (byDay.get(d) ?? 0) + n);
  }
  const days = [...byDay.keys()].sort();
  if (!days.length) return [];
  const out: DayPoint[] = [];
  let cum = 0;
  for (let d = days[0]; d <= days[days.length - 1] && out.length < 2000; d = addDay(d)) {
    const v = Math.round((byDay.get(d) ?? 0) * 1e6) / 1e6;
    cum = Math.round((cum + v) * 1e6) / 1e6;
    out.push({ d, v, cum });
  }
  return out.slice(-maxDays); // lũy kế giữ nguyên giá trị thật (không tính lại theo cửa sổ)
}

export interface TeamBar { team: string; total: number; contract: number }
export function byTeam(rows: ProgressRow[]): TeamBar[] {
  const m = new Map<string, TeamBar>();
  for (const r of rows) {
    if (r.kind !== "soil") continue;
    const k = r.assignee && r.assignee !== "—" ? r.assignee : "";
    const e = m.get(k) ?? { team: k, total: 0, contract: 0 };
    e.total += r.total; e.contract += r.contract; m.set(k, e);
  }
  return [...m.values()].map((e) => ({ ...e, total: Math.round(e.total * 100) / 100 })).sort((a, b) => b.total - a.total);
}

export function soilRock(boreholes: Pick<Borehole, "soilM" | "rockM">[]) {
  const soil = boreholes.reduce((a, b) => a + (Number(b.soilM) || 0), 0);
  const rock = boreholes.reduce((a, b) => a + (Number(b.rockM) || 0), 0);
  return { soil, rock };
}

/** Số "đẹp" cho trục: làm tròn lên 1/2/5 × 10^n. */
export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
