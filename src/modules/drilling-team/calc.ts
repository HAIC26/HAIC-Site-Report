/**
 * Phần TÍNH TOÁN thuần của "Khối lượng đội khoan" — port nguyên văn từ app cũ (js/main.js 2425-2562, js/store.js normTeamKey,
 * js/report.js dtpTeamBodyHtml / buildDrillTeamCombinedPdfHTML). Không phụ thuộc React/Firebase.
 *
 * Các điểm khác trực giác nhưng GIỮ NGUYÊN như app cũ:
 *  - Hố khoan "hoàn thành" khi lũy kế/hợp đồng*100 >= 100 và hợp đồng > 0 (không dung sai).
 *  - Khối lượng tính tiền lấy từ soilM/rockM của hố khoan (không phải lũy kế nhật ký).
 *  - Tổng tiền KHÔNG làm tròn khi cộng (chỉ làm tròn khi hiển thị: VND tối đa 3 chữ số thập phân, USD tối đa 2).
 *  - Ngày có ghi đè (dailyOverrides) giữ ghi đè từng trường; đổi số/đơn giá chung sau đó không đổi ngày đã ghi đè.
 *  - Khoảng ngày tối đa 400 ngày (vượt thì bị cắt).
 *  - Tiền tệ khác nhau được cộng riêng theo từng loại tiền, không quy đổi.
 *  - Tổng hiển thị: bỏ loại tiền có tổng bằng 0 nếu còn loại khác; nếu chỉ có 1 loại thì hiện cả 0.
 *  - Phiếu thanh toán trực tiếp (computeTotals) bỏ qua khoản phụ cấp/ứng không có loại tiền; phiếu tổng hợp (totalsFromSheet) coi phụ cấp thiếu loại tiền là USD.
 */
import { sumDailyLog } from "@/modules/projects/progress";
import type { Borehole } from "@/types";
import type { DailyOverrides, DateRange, DayRow, DrillTeamPayment, MoneyItem, PayMethod, SheetData, Totals } from "./types";

// ---------- Chuẩn hóa tên đội ----------
/** Bỏ khoảng trắng thừa, không phân biệt hoa/thường và dấu (store.js normTeamKey). */
export function normTeamKey(s: unknown): string {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

// ---------- Tiền ----------
export function formatMoney(val: unknown, currency: string): string {
  const n = Number(val) || 0;
  if (currency === "USD") return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toLocaleString("vi-VN") + " ₫";
}

/** Các dòng tổng cuối cùng (dtpFormatTotals / dtpFormatTotalsReport — hai hàm giống hệt nhau trong app cũ). */
export function formatTotals(totals: Totals): string[] {
  const keys = Object.keys(totals);
  const entries = Object.entries(totals).filter(([, v]) => Math.abs(v) > 1e-9 || keys.length === 1);
  if (!entries.length) return [formatMoney(0, "VND")];
  return entries.map(([cur, v]) => formatMoney(v, cur));
}

/** Làm tròn 2 chữ số thập phân (dùng ở phiếu tổng hợp). */
export const round2 = (x: number) => Math.round(x * 100) / 100;

// ---------- Hố khoan ----------
export function boreholePct(b: Pick<Borehole, "dailyLog" | "contractVolume">): number {
  const total = sumDailyLog(b.dailyLog);
  const contract = Number(b.contractVolume) || 0;
  return contract > 0 ? (total / contract) * 100 : 0;
}

/** Gộp các tên đội chỉ khác hoa/thường/dấu thành 1; nhãn ưu tiên bản có chữ hoa; sắp xếp tự nhiên. */
export function teamsList(boreholes: Pick<Borehole, "team">[]): string[] {
  const map = new Map<string, string>();
  boreholes.forEach((b) => {
    const label = (b.team || "").trim();
    const k = normTeamKey(label);
    if (!k) return;
    const cur = map.get(k);
    if (!cur || (cur === cur.toLowerCase() && label !== label.toLowerCase())) map.set(k, label);
  });
  return [...map.values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
}

/** Hố khoan đã hoàn thành (>= 100%) của đội. */
export function doneBoreholes<T extends Borehole>(boreholes: T[], team: string): T[] {
  if (!team) return [];
  const k = normTeamKey(team);
  return boreholes.filter((b) => normTeamKey(b.team) === k && boreholePct(b) >= 100);
}

/** Hố khoan đã hoàn thành nhưng thuộc đội khác / chưa gán đội (để cảnh báo khi đội đang chọn không có hố nào khớp). */
export function otherCompleted<T extends Borehole>(boreholes: T[], team: string): T[] {
  return boreholes.filter((b) => boreholePct(b) >= 100 && normTeamKey(b.team) !== normTeamKey(team));
}

export const sumSoil = (mb: Pick<Borehole, "soilM">[]) => mb.reduce((s, b) => s + (Number(b.soilM) || 0), 0);
export const sumRock = (mb: Pick<Borehole, "rockM">[]) => mb.reduce((s, b) => s + (Number(b.rockM) || 0), 0);

// ---------- Ngày ----------
/** Danh sách yyyy-mm-dd từ start đến end (gồm 2 đầu), tối đa 400 ngày; sai/đảo ngược -> []. Tính theo UTC nên không lệch giờ mùa hè. */
export function dateRangeArray(startStr: string, endStr: string): string[] {
  const parse = (s: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    if (!m) return null;
    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    const d = new Date(ms);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? ms : null;
  };
  const a = parse(startStr), b = parse(endStr);
  if (a == null || b == null || a > b) return [];
  const out: string[] = [];
  for (let cur = a, guard = 0; cur <= b && guard < 400; cur += 86400000, guard++) {
    const d = new Date(cur);
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`);
  }
  return out;
}

// ---------- Phiếu ----------
/** Danh sách phụ cấp; phiếu cũ chỉ có 1 ô phụ cấp -> chuyển thành 1 khoản. */
export function allowancesOf(sh: Partial<DrillTeamPayment>): MoneyItem[] {
  if (Array.isArray(sh.allowances)) return sh.allowances;
  if (Number(sh.allowanceAmount) > 0) return [{ date: "", amount: Number(sh.allowanceAmount), currency: sh.allowanceCurrency || "USD", note: sh.allowanceNote || "" }];
  return [];
}

type DayInput = { startDate?: string; endDate?: string; extraRanges?: DateRange[]; dailyOverrides?: DailyOverrides; workerCount?: number; laborCount?: number; workerRate?: number; laborRate?: number };

/** Từng ngày với số thợ/công nhân/đơn giá (ghi đè theo ngày ưu tiên). Số lượng mặc định 1, đơn giá mặc định 0. */
/** Mọi khoảng ngày của phiếu: khoảng đầu + các khoảng bổ sung (bỏ khoảng trống). */
export function rangesOf(sh: { startDate?: string; endDate?: string; extraRanges?: DateRange[] }): DateRange[] {
  const first = { startDate: sh.startDate || "", endDate: sh.endDate || "" };
  const extra = (Array.isArray(sh.extraRanges) ? sh.extraRanges : []).map((r) => ({ startDate: r?.startDate || "", endDate: r?.endDate || "" }));
  return [first, ...extra].filter((r) => r.startDate || r.endDate);
}

/** Các ngày làm việc: hợp của mọi khoảng, bỏ trùng, sắp xếp tăng dần. */
export function workDays(sh: { startDate?: string; endDate?: string; extraRanges?: DateRange[] }): string[] {
  const set = new Set<string>();
  for (const r of rangesOf(sh)) for (const d of dateRangeArray(r.startDate, r.endDate)) set.add(d);
  return [...set].sort();
}

export function daysFromSheet(sh: DayInput): DayRow[] {
  return workDays(sh).map((dKey) => {
    const o = (sh.dailyOverrides || {})[dKey] || {};
    return {
      dKey,
      workerCount: o.workerCount ?? (sh.workerCount ?? 1),
      laborCount: o.laborCount ?? (sh.laborCount ?? 1),
      workerRate: o.workerRate ?? (sh.workerRate || 0),
      laborRate: o.laborRate ?? (sh.laborRate || 0),
    };
  });
}

export const dayTotal = (d: DayRow) => d.workerCount * d.workerRate + d.laborCount * d.laborRate;

/** Dữ liệu form đang sửa (phiếu đang mở trên màn hình). */
export type SheetForm = Omit<SheetData, "team" | "boreholeIds">;

export function emptyForm(team = ""): SheetForm {
  return {
    method: "contract", drillTeamRep: team,
    soilRate: 0, soilCurrency: "USD", rockRate: 0, rockCurrency: "USD",
    startDate: "", endDate: "", extraRanges: [],
    workerRate: 0, workerCurrency: "USD", laborRate: 0, laborCurrency: "USD", workerCount: 1, laborCount: 1,
    dailyOverrides: {}, allowances: [], advances: [],
  };
}

/** Nạp phiếu đã lưu vào form (applyLoadedPayment). `selectedTeam` làm mặc định cho người đại diện. */
export function formFromPayment(p: DrillTeamPayment | null, selectedTeam: string): SheetForm {
  if (!p) return emptyForm(selectedTeam);
  return {
    method: (p.method as PayMethod) || "contract",
    soilRate: p.soilRate || 0, soilCurrency: p.soilCurrency || "USD",
    rockRate: p.rockRate || 0, rockCurrency: p.rockCurrency || "USD",
    startDate: p.startDate || "", endDate: p.endDate || "",
    extraRanges: Array.isArray(p.extraRanges) ? p.extraRanges.map((r) => ({ startDate: r.startDate || "", endDate: r.endDate || "" })) : [],
    workerRate: p.workerRate || 0, workerCurrency: p.workerCurrency || "USD",
    laborRate: p.laborRate || 0, laborCurrency: p.laborCurrency || "USD",
    workerCount: p.workerCount ?? 1, laborCount: p.laborCount ?? 1,
    dailyOverrides: p.dailyOverrides ? Object.fromEntries(Object.entries(p.dailyOverrides).map(([k, v]) => [k, { ...v }])) : {},
    allowances: allowancesOf(p).map((a) => ({ ...a })),
    advances: p.advances ? p.advances.map((a) => ({ ...a })) : [],
    drillTeamRep: p.drillTeamRep || selectedTeam,
  };
}

function adder(totals: Totals) {
  return (cur: string | undefined, amt: number) => { if (!cur) return; totals[cur] = (totals[cur] || 0) + amt; };
}

/** Tổng tiền của phiếu đang sửa (computeTotals). `matched` = hố khoan đã hoàn thành của đội. */
export function computeTotals(f: SheetForm, matched: Pick<Borehole, "soilM" | "rockM">[]): Totals {
  const totals: Totals = {};
  const add = adder(totals);
  if (f.method === "contract") {
    add(f.soilCurrency, sumSoil(matched) * f.soilRate);
    add(f.rockCurrency, sumRock(matched) * f.rockRate);
  } else {
    daysFromSheet(f).forEach((d) => {
      add(f.workerCurrency, d.workerCount * d.workerRate);
      add(f.laborCurrency, d.laborCount * d.laborRate);
    });
  }
  f.allowances.forEach((a) => add(a.currency, Number(a.amount) || 0));
  f.advances.forEach((a) => add(a.currency, -(Number(a.amount) || 0)));
  return totals;
}

/** Tổng tiền tính lại từ 1 phiếu đã lưu (dtpTotalsFromSheet) — dùng cho phiếu tổng hợp. Phiếu rỗng {} cho tổng 0 USD. */
export function totalsFromSheet(sh: Partial<DrillTeamPayment>, mb: Pick<Borehole, "soilM" | "rockM">[], days: DayRow[]): Totals {
  const totals: Totals = {};
  const add = adder(totals);
  if ((sh.method || "contract") === "contract") {
    add(sh.soilCurrency || "USD", sumSoil(mb) * (sh.soilRate || 0));
    add(sh.rockCurrency || "USD", sumRock(mb) * (sh.rockRate || 0));
  } else {
    days.forEach((d) => {
      add(sh.workerCurrency || "USD", d.workerCount * d.workerRate);
      add(sh.laborCurrency || "USD", d.laborCount * d.laborRate);
    });
  }
  allowancesOf(sh).forEach((a) => add(a.currency || "USD", Number(a.amount) || 0));
  (sh.advances || []).forEach((a) => add(a.currency as string, -(Number(a.amount) || 0)));
  return totals;
}

/** Phiếu ưu tiên của 1 đội trong danh sách phiếu: phiếu đang mở mới nhất, nếu không có thì phiếu mới nhất (teamSheetFor). */
export function teamSheetFor(sheets: DrillTeamPayment[], label: string): DrillTeamPayment | null {
  const k = normTeamKey(label);
  const list = sheets.filter((s) => normTeamKey(s.team) === k);
  if (!list.length) return null;
  const ms = (s: DrillTeamPayment) => s.updatedAt?.toMillis?.() || s.createdAt?.toMillis?.() || 0;
  const open = list.filter((s) => s.status !== "completed").sort((a, b) => ms(b) - ms(a));
  if (open.length) return open[0];
  return [...list].sort((a, b) => ms(b) - ms(a))[0];
}

/** Phiếu đang mở gần nhất (theo updatedAt) của đội, chọn từ danh sách phiếu "open" (getOpenDrillTeamPayment). */
export function pickOpenSheet(openSheets: DrillTeamPayment[], team: string): DrillTeamPayment | null {
  const docs = openSheets.filter((d) => normTeamKey(d.team) === normTeamKey(team));
  if (!docs.length) return null;
  docs.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
  return docs[0];
}

// ---------- Mô hình thân phiếu (PDF) ----------
/** Tổng theo loại tiền của một danh sách khoản (phụ cấp / ứng) — KHÔNG ép loại tiền thiếu thành USD, đúng như dtpTeamBodyHtml. */
export function sumByCurrency(items: Pick<MoneyItem, "amount" | "currency">[] | undefined): Totals {
  const out: Totals = {};
  (items || []).forEach((a) => { const c = String(a.currency); out[c] = (out[c] || 0) + (Number(a.amount) || 0); });
  return out;
}

export interface TeamBodyInput {
  method: PayMethod | string;
  boreholes: Pick<Borehole, "name" | "soilM" | "rockM">[];
  days: DayRow[];
  soilRate: number; soilCurrency: string; rockRate: number; rockCurrency: string;
  workerCurrency: string; laborCurrency: string;
  startDate: string; endDate: string;
  /** Mọi khoảng ngày (khoảng đầu + bổ sung) để in lên phiếu; thiếu -> chỉ dùng startDate/endDate. */
  ranges?: DateRange[];
  allowances: MoneyItem[]; advances: MoneyItem[]; totals: Totals;
}
export interface ContractRow { name: string; soilM: number; soilMoney: number; rockM: number; rockMoney: number }
export interface DailyRow extends DayRow { workerMoney: number; laborMoney: number }
export interface TeamBodyModel {
  contractRows: ContractRow[]; dailyRows: DailyRow[];
  totalSoilM: number; totalRockM: number; totalSoilMoney: number; totalRockMoney: number;
  totalWorkerMoney: number; totalLaborMoney: number;
  /** "Tổng tiền khối lượng": 1 dòng nếu cùng loại tiền, 2 dòng nếu khác. */
  volumeTotalsLine: string[];
  sortedAllowances: MoneyItem[]; sortedAdvances: MoneyItem[];
  totalAllowance: Totals; totalAdvance: Totals;
}

const byDate = (a: MoneyItem, b: MoneyItem) => (a.date || "").localeCompare(b.date || "");

export function buildTeamBody(i: TeamBodyInput): TeamBodyModel {
  const totalAllowance = sumByCurrency(i.allowances);
  const totalAdvance = sumByCurrency(i.advances);
  const sortedAllowances = [...(i.allowances || [])].sort(byDate);
  const sortedAdvances = [...(i.advances || [])].sort(byDate);
  const base = { sortedAllowances, sortedAdvances, totalAllowance, totalAdvance };
  if (i.method === "contract") {
    const totalSoilM = sumSoil(i.boreholes), totalRockM = sumRock(i.boreholes);
    const totalSoilMoney = totalSoilM * i.soilRate, totalRockMoney = totalRockM * i.rockRate;
    const contractRows = (i.boreholes || []).map((b) => {
      const soilM = Number(b.soilM) || 0, rockM = Number(b.rockM) || 0;
      return { name: b.name || "—", soilM, soilMoney: soilM * i.soilRate, rockM, rockMoney: rockM * i.rockRate };
    });
    const volumeTotalsLine = i.soilCurrency === i.rockCurrency
      ? [formatMoney(totalSoilMoney + totalRockMoney, i.soilCurrency)]
      : [formatMoney(totalSoilMoney, i.soilCurrency), formatMoney(totalRockMoney, i.rockCurrency)];
    return { ...base, contractRows, dailyRows: [], totalSoilM, totalRockM, totalSoilMoney, totalRockMoney, totalWorkerMoney: 0, totalLaborMoney: 0, volumeTotalsLine };
  }
  const dailyRows = (i.days || []).map((d) => ({ ...d, workerMoney: d.workerCount * d.workerRate, laborMoney: d.laborCount * d.laborRate }));
  const totalWorkerMoney = (i.days || []).reduce((s, d) => s + d.workerCount * d.workerRate, 0);
  const totalLaborMoney = (i.days || []).reduce((s, d) => s + d.laborCount * d.laborRate, 0);
  const volumeTotalsLine = i.workerCurrency === i.laborCurrency
    ? [formatMoney(totalWorkerMoney + totalLaborMoney, i.workerCurrency)]
    : [formatMoney(totalWorkerMoney, i.workerCurrency), formatMoney(totalLaborMoney, i.laborCurrency)];
  return { ...base, contractRows: [], dailyRows, totalSoilM: 0, totalRockM: 0, totalSoilMoney: 0, totalRockMoney: 0, totalWorkerMoney, totalLaborMoney, volumeTotalsLine };
}

// ---------- Phiếu tổng hợp ----------
export interface CombinedTeam extends TeamBodyInput {
  team: string; hasSheet: boolean; drillTeamRep: string;
}

/** Dữ liệu 1 đội cho phiếu tổng hợp từ phiếu đã lưu của đội (hoặc null) và hố khoan hoàn thành. */
export function buildCombinedTeam(label: string, sheet: DrillTeamPayment | null, mb: Borehole[]): CombinedTeam & { totals: Totals } {
  const sh: Partial<DrillTeamPayment> = sheet || {};
  const days = sh.method === "daily" ? daysFromSheet(sh) : [];
  return {
    team: label, hasSheet: !!sheet, drillTeamRep: sh.drillTeamRep || label, method: sh.method || "contract",
    boreholes: mb, days,
    soilRate: sh.soilRate || 0, soilCurrency: sh.soilCurrency || "USD", rockRate: sh.rockRate || 0, rockCurrency: sh.rockCurrency || "USD",
    workerCurrency: sh.workerCurrency || "USD", laborCurrency: sh.laborCurrency || "USD",
    startDate: sh.startDate || "", endDate: sh.endDate || "", ranges: rangesOf(sh),
    allowances: allowancesOf(sh),
    advances: sh.advances || [],
    totals: totalsFromSheet(sh, mb, days),
  };
}

export interface CombinedVolumeRow {
  team: string; name: string; soilM: number; rockM: number; isContract: boolean;
  soilRate: number; soilCurrency: string; rockRate: number; rockCurrency: string; soilMoney: number; rockMoney: number;
}
export interface CombinedModel {
  grand: Totals;
  summaryRows: { team: string; method: string; soilTotal: number; rockTotal: number; vol: { days?: number; m?: number }; totals: Totals }[];
  volRows: CombinedVolumeRow[];
  soilMoneyTot: Totals; rockMoneyTot: Totals; allMoneyTot: Totals;
  sumSoilM: number; sumRockM: number;
}

export function buildCombinedModel(teams: (CombinedTeam & { totals: Totals })[]): CombinedModel {
  const grand: Totals = {};
  teams.forEach((tm) => Object.entries(tm.totals || {}).forEach(([c, v]) => { grand[c] = (grand[c] || 0) + v; }));
  const summaryRows = teams.map((tm) => {
    const soilTotal = sumSoil(tm.boreholes || []), rockTotal = sumRock(tm.boreholes || []);
    return {
      team: tm.team, method: String(tm.method), soilTotal: round2(soilTotal), rockTotal: round2(rockTotal),
      vol: tm.method === "daily" ? { days: (tm.days || []).length } : { m: round2(soilTotal + rockTotal) },
      totals: tm.totals,
    };
  });
  const addCur = (obj: Totals, cur: string, v: number) => { obj[cur] = (obj[cur] || 0) + v; };
  const soilMoneyTot: Totals = {}, rockMoneyTot: Totals = {}, allMoneyTot: Totals = {};
  const volRows: CombinedVolumeRow[] = [];
  teams.forEach((tm) => (tm.boreholes || []).forEach((b) => {
    const soilM = Number(b.soilM) || 0, rockM = Number(b.rockM) || 0;
    const isContract = tm.method !== "daily";
    const soilMoney = isContract ? soilM * tm.soilRate : 0, rockMoney = isContract ? rockM * tm.rockRate : 0;
    if (isContract) {
      addCur(soilMoneyTot, String(tm.soilCurrency), soilMoney); addCur(rockMoneyTot, String(tm.rockCurrency), rockMoney);
      addCur(allMoneyTot, String(tm.soilCurrency), soilMoney); addCur(allMoneyTot, String(tm.rockCurrency), rockMoney);
    }
    volRows.push({ team: tm.team, name: b.name || "—", soilM, rockM, isContract, soilRate: tm.soilRate, soilCurrency: String(tm.soilCurrency), rockRate: tm.rockRate, rockCurrency: String(tm.rockCurrency), soilMoney, rockMoney });
  }));
  return { grand, summaryRows, volRows, soilMoneyTot, rockMoneyTot, allMoneyTot, sumSoilM: round2(volRows.reduce((s, r) => s + r.soilM, 0)), sumRockM: round2(volRows.reduce((s, r) => s + r.rockM, 0)) };
}
