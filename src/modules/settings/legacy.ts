import { SURVEY_TYPES } from "@/types";

/**
 * Bộ chuyển đổi file sao lưu JSON của app cũ (HAIC MANAGEMENT PRO / Daily Report) sang định dạng của app mới.
 * File cũ có dạng: { project, boreholes: [{id,...}], surveyItems: [{id,...}] }, không có trường "format".
 * Hàm thuần (không gọi Firebase) để kiểm thử được. Chỉ ĐỌC file người dùng chọn — không đụng tới dữ liệu app cũ.
 */
type Plain = Record<string, unknown>;
const isObj = (v: unknown): v is Plain => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const DKEY = /^\d{4}-\d{2}-\d{2}$/;

export function isLegacyBackup(obj: unknown): boolean {
  return isObj(obj) && obj.format === undefined && isObj(obj.project) && (Array.isArray(obj.boreholes) || Array.isArray(obj.surveyItems));
}

/** Timestamp của Firestore khi qua JSON.stringify thành {seconds, nanoseconds} (hoặc {_seconds,...}). */
function tsMillis(v: unknown): number | null {
  if (!isObj(v)) return null;
  const s = v.seconds ?? v._seconds;
  return typeof s === "number" ? s * 1000 + Math.floor(num(v.nanoseconds ?? v._nanoseconds) / 1e6) : null;
}

function dailyLog(v: unknown, warn: (m: string) => void, label: string): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, x] of Object.entries(v)) {
    if (!DKEY.test(k)) { warn(`${label}: bỏ ngày không hợp lệ "${k}"`); continue; }
    const n = Number(x);
    if (!Number.isFinite(n)) { warn(`${label}: bỏ giá trị không phải số ở ngày ${k}`); continue; }
    out[k] = n;
  }
  return out;
}

export interface LegacyResult {
  backup: Plain;                       // đúng định dạng haic-site-report/project v1
  warnings: string[];
  counts: { boreholes: number; surveyItems: number; days: number };
}

export function convertLegacyBackup(obj: unknown, format: string): LegacyResult {
  if (!isLegacyBackup(obj)) throw new Error("not legacy");
  const src = obj as Plain;
  const warnings: string[] = [];
  const warn = (m: string) => warnings.push(m);
  const p = src.project as Plain;

  const project: Plain = {
    name: str(p.name).trim() || "Dự án nhập từ app cũ",
    location: str(p.location), siteEngineer: str(p.siteEngineer), manager: str(p.manager),
    startDateSite: str(p.startDateSite), endDateSite: str(p.endDateSite),
    workTypes: { soil: isObj(p.workTypes) ? p.workTypes.soil !== false : true, survey: isObj(p.workTypes) ? p.workTypes.survey !== false : true },
  };
  if (isObj(p.nextDayPlan)) {
    const plan: Record<string, string> = {};
    for (const [k, v] of Object.entries(p.nextDayPlan)) if (DKEY.test(k) && typeof v === "string") plan[k] = v;
    project.nextDayPlan = plan;
  }

  // createdAt giữ thứ tự cũ (app mới sắp theo createdAt); thiếu thì đánh số theo thứ tự trong file.
  const base = Date.UTC(2000, 0, 1);
  const created = (row: Plain, i: number) => ({ __ts: tsMillis(row.createdAt) ?? base + i * 1000 });

  let days = 0;
  const boreholes = (Array.isArray(src.boreholes) ? src.boreholes : []).filter(isObj).map((b, i) => {
    const label = `Hố khoan ${str(b.name) || i + 1}`;
    const log = dailyLog(b.dailyLog, warn, label); days += Object.keys(log).length;
    return {
      id: str(b.id) || `bh${i}`,
      data: {
        name: str(b.name), team: str(b.team), contractVolume: num(b.contractVolume),
        coordN: str(b.coordN), coordE: str(b.coordE), elevation: str(b.elevation), waterLevel: str(b.waterLevel),
        soilM: num(b.soilM), rockM: num(b.rockM), note: str(b.note), dailyLog: log, createdAt: created(b, i),
      },
    };
  });

  const known = new Set<string>(SURVEY_TYPES as readonly string[]);
  const surveyItems = (Array.isArray(src.surveyItems) ? src.surveyItems : []).filter(isObj).map((s, i) => {
    let type = str(s.type), customLabel = str(s.customLabel);
    if (type !== "custom" && !known.has(type)) { warn(`Hạng mục "${type}" không có trong danh mục mới — chuyển thành hạng mục tự nhập`); customLabel = customLabel || type; type = "custom"; }
    const label = `Hạng mục ${customLabel || type}`;
    const log = dailyLog(s.dailyLog, warn, label); days += Object.keys(log).length;
    return { id: str(s.id) || `sv${i}`, data: { type, customLabel, unit: str(s.unit), contractQty: num(s.contractQty), assignee: str(s.assignee), dailyLog: log, createdAt: created(s, i) } };
  });

  // Ảnh vị trí: app cũ lưu thẳng trong tài liệu dự án (siteImageUrl), app mới tách riêng sang assets/siteImage.
  const assets: { id: string; data: Plain }[] = [];
  if (typeof p.siteImageUrl === "string" && p.siteImageUrl.startsWith("data:image/")) assets.push({ id: "siteImage", data: { dataUrl: p.siteImageUrl } });

  return {
    backup: { format, version: 1, exportedAt: new Date().toISOString(), convertedFrom: "legacy-daily-report", project, boreholes, surveyItems, reports: [], assets },
    warnings,
    counts: { boreholes: boreholes.length, surveyItems: surveyItems.length, days },
  };
}
