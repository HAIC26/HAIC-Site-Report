import { addDoc, collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import { convertLegacyBackup, isLegacyBackup, type LegacyResult } from "./legacy";

/**
 * Sao lưu/nhập MỘT dự án ra JSON (project + hố khoan + hạng mục + báo cáo ngày + ảnh/cấu hình).
 * Định dạng riêng của app mới: {"format":"haic-site-report/project","version":1,...}
 * Nhập luôn TẠO DỰ ÁN MỚI, không ghi đè dự án nào.
 */
export const BACKUP_FORMAT = "haic-site-report/project";
const SUBS = ["boreholes", "surveyItems", "reports", "assets"] as const;

type Plain = Record<string, unknown>;
/** Chuyển Timestamp của Firestore thành số mili-giây để lưu JSON. */
function plain(v: unknown): unknown {
  if (v && typeof v === "object") {
    const o = v as { toMillis?: () => number };
    if (typeof o.toMillis === "function") return { __ts: o.toMillis() };
    if (Array.isArray(v)) return v.map(plain);
    return Object.fromEntries(Object.entries(v as Plain).map(([k, x]) => [k, plain(x)]));
  }
  return v;
}
function revive(v: unknown): unknown {
  if (v && typeof v === "object") {
    if (Array.isArray(v)) return v.map(revive);
    const o = v as Plain;
    if (typeof o.__ts === "number" && Object.keys(o).length === 1) return new Date(o.__ts);
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, revive(x)]));
  }
  return v;
}

export async function exportProject(projectId: string): Promise<{ name: string; json: string }> {
  const p = await getDoc(doc(db, "projects", projectId));
  if (!p.exists()) throw new Error("project not found");
  const out: Plain = { format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), project: plain(p.data()) };
  for (const sub of SUBS) {
    const snap = await getDocs(collection(db, "projects", projectId, sub));
    out[sub] = snap.docs.map((d) => ({ id: d.id, data: plain(d.data()) }));
  }
  return { name: String((p.data() as Plain).name ?? "project"), json: JSON.stringify(out) };
}

export class InvalidBackupError extends Error {}

export interface ImportResult { id: string; legacy: boolean; warnings: string[]; counts?: LegacyResult["counts"] }

/** Nhập file sao lưu — tự nhận ra file của app cũ và chuyển đổi trước khi nhập. Luôn tạo dự án MỚI. */
export async function importProject(text: string, actor: Actor): Promise<ImportResult> {
  let obj: Plain;
  try { obj = JSON.parse(text) as Plain; } catch { throw new InvalidBackupError("json"); }
  let legacy: LegacyResult | null = null;
  if (isLegacyBackup(obj)) { legacy = convertLegacyBackup(obj, BACKUP_FORMAT); obj = legacy.backup; }
  if (obj.format !== BACKUP_FORMAT || typeof obj.project !== "object" || !obj.project) throw new InvalidBackupError("format");
  const proj = revive(obj.project) as Plain;
  delete proj.createdAt; delete proj.updatedAt; delete proj.createdBy; delete proj.createdByName;
  const ref = await addDoc(collection(db, "projects"), { ...proj, createdBy: actor.uid, createdByName: actor.name, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  for (const sub of SUBS) {
    const list = (obj[sub] as { id: string; data: unknown }[] | undefined) ?? [];
    for (const item of list) {
      const data = revive(item.data) as Plain;
      if (sub === "reports" || sub === "assets") await setDoc(doc(db, "projects", ref.id, sub, item.id), data);
      else await addDoc(collection(db, "projects", ref.id, sub), data);
    }
  }
  await logActivity(ref.id, actor, "imported", "project", String(proj.name ?? ""));
  return { id: ref.id, legacy: !!legacy, warnings: legacy?.warnings ?? [], counts: legacy?.counts };
}
