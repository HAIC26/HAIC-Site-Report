import {
  addDoc, collection, deleteDoc, deleteField, doc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import type { Borehole, Project, ProjectSummary, SurveyItem } from "@/types";

/** Các trường thông tin dự án người dùng nhập (không gồm summary/ảnh). */
export interface ProjectForm {
  name: string; location: string; siteEngineer: string; manager: string;
  startDateSite: string; endDateSite: string; workTypes: { soil: boolean; survey: boolean };
}

export async function createProject(form: ProjectForm, actor: Actor): Promise<string> {
  const ref = await addDoc(collection(db, "projects"), {
    ...form, createdBy: actor.uid, createdByName: actor.name, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  await logActivity(ref.id, actor, "created", "project", form.name);
  return ref.id;
}

export async function updateProject(id: string, form: Partial<ProjectForm>, actor: Actor, label: string) {
  await updateDoc(doc(db, "projects", id), { ...form, updatedAt: serverTimestamp() });
  await logActivity(id, actor, "updated", "project", label);
}

/** Ảnh vị trí dự án nằm ở tài liệu riêng để danh sách dự án không phải tải ảnh. */
export async function saveSiteImage(projectId: string, dataUrl: string | null) {
  const ref = doc(db, "projects", projectId, "assets", "siteImage");
  if (dataUrl) await setDoc(ref, { dataUrl, updatedAt: serverTimestamp() });
  else await deleteDoc(ref);
}

/** Cập nhật số liệu tổng hợp (Dashboard đọc trường này thay vì tải toàn bộ hố khoan/hạng mục). */
export async function saveSummary(projectId: string, summary: ProjectSummary) {
  await updateDoc(doc(db, "projects", projectId), { summary });
}

const CHILD_COLLECTIONS = ["boreholes", "surveyItems", "reports", "reportPhotos", "assets", "drillingMachines", "drillChecklists", "equipmentLogs", "consumables", "drillTeamPayments"] as const;

import { deleteGuideTree } from "@/modules/guide/data";

/** Xóa dự án + các tài liệu con (trừ nhật ký hoạt động — rules không cho xóa nhật ký). */
export async function deleteProject(project: Project, actor: Actor) {
  for (const sub of CHILD_COLLECTIONS) {
    const snap = await getDocs(collection(db, "projects", project.id, sub));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  await deleteGuideTree(project.id); // hướng dẫn lấy mẫu (guides/versions/sections) nằm lồng nhiều tầng nên xóa riêng
  await deleteDoc(doc(db, "projects", project.id));
  await logActivity(null, actor, "deleted", "project", project.name);
}

/** Nhân bản dự án: thông tin + hố khoan + hạng mục + ảnh + cấu hình báo cáo. KHÔNG sao chép khối lượng theo ngày. */
export async function duplicateProject(src: Project, suffix: string, actor: Actor): Promise<string> {
  const { id: _id, createdAt: _c, updatedAt: _u, createdBy: _cb, createdByName: _cn, summary: _s, nextDayPlan: _n, ...rest } = src;
  const ref = await addDoc(collection(db, "projects"), {
    ...rest, name: `${src.name} ${suffix}`.trim(), createdBy: actor.uid, createdByName: actor.name, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  for (const sub of ["boreholes", "surveyItems"] as const) {
    const snap = await getDocs(collection(db, "projects", src.id, sub));
    for (const d of snap.docs) {
      const data = { ...d.data() } as Record<string, unknown>;
      delete data.dailyLog; delete data.createdAt; delete data.updatedAt;
      await addDoc(collection(db, "projects", ref.id, sub), { ...data, dailyLog: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  }
  const assets = await getDocs(collection(db, "projects", src.id, "assets"));
  for (const d of assets.docs) await setDoc(doc(db, "projects", ref.id, "assets", d.id), d.data());
  await logActivity(ref.id, actor, "created", "project", `${src.name} → ${src.name} ${suffix}`);
  return ref.id;
}

// ---------- Hố khoan ----------
export type BoreholeForm = Omit<Borehole, "id" | "dailyLog">;
/** Firestore không nhận giá trị undefined: bỏ các trường không nhập (ví dụ Đất/Đá để trống). */
const dropUndefined = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export async function addBorehole(projectId: string, form: BoreholeForm, actor: Actor) {
  await addDoc(collection(db, "projects", projectId, "boreholes"), { ...dropUndefined(form), dailyLog: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await logActivity(projectId, actor, "created", "borehole", form.name);
}
export async function addBoreholesBulk(projectId: string, forms: BoreholeForm[], actor: Actor) {
  for (let i = 0; i < forms.length; i += 400) {
    const batch = writeBatch(db);
    forms.slice(i, i + 400).forEach((f) => batch.set(doc(collection(db, "projects", projectId, "boreholes")), { ...dropUndefined(f), dailyLog: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await batch.commit();
  }
  await logActivity(projectId, actor, "created", "borehole", `${forms.length} ×`);
}
export async function updateBorehole(projectId: string, id: string, form: Partial<BoreholeForm>, actor: Actor, label: string) {
  const patch: Record<string, unknown> = { ...dropUndefined(form), updatedAt: serverTimestamp() };
  for (const k of ["soilM", "rockM", "actualN", "actualE", "startDate", "endDate"] as const) if (k in form && form[k] === undefined) patch[k] = deleteField(); // ô để trống = xóa giá trị cũ
  await updateDoc(doc(db, "projects", projectId, "boreholes", id), patch);
  await logActivity(projectId, actor, "updated", "borehole", label);
}
export async function deleteBorehole(projectId: string, id: string, actor: Actor, label: string) {
  await deleteDoc(doc(db, "projects", projectId, "boreholes", id));
  await logActivity(projectId, actor, "deleted", "borehole", label);
}

// ---------- Hạng mục địa hình ----------
export type SurveyForm = Omit<SurveyItem, "id" | "dailyLog">;
export async function addSurveyItem(projectId: string, form: SurveyForm, actor: Actor, label: string) {
  await addDoc(collection(db, "projects", projectId, "surveyItems"), { ...form, dailyLog: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await logActivity(projectId, actor, "created", "surveyItem", label);
}
export async function updateSurveyItem(projectId: string, id: string, form: Partial<SurveyForm>, actor: Actor, label: string) {
  await updateDoc(doc(db, "projects", projectId, "surveyItems", id), { ...form, updatedAt: serverTimestamp() });
  await logActivity(projectId, actor, "updated", "surveyItem", label);
}
export async function deleteSurveyItem(projectId: string, id: string, actor: Actor, label: string) {
  await deleteDoc(doc(db, "projects", projectId, "surveyItems", id));
  await logActivity(projectId, actor, "deleted", "surveyItem", label);
}

// ---------- Khối lượng theo ngày (ghi theo đường dẫn trường nên nhiều người nhập không ghi đè nhau) ----------
export type QtyCollection = "boreholes" | "surveyItems";
export async function setDailyQty(projectId: string, col: QtyCollection, id: string, dKey: string, value: number | null, actor: Actor, label: string) {
  const ref = doc(db, "projects", projectId, col, id);
  if (value === null) await updateDoc(ref, { [`dailyLog.${dKey}`]: deleteField(), updatedAt: serverTimestamp() });
  else await updateDoc(ref, { [`dailyLog.${dKey}`]: value, updatedAt: serverTimestamp() });
  await logActivity(projectId, actor, "updated", "dailyQty", `${label} (${dKey})`);
}

export async function saveNextDayPlan(projectId: string, dKey: string, text: string, actor: Actor) {
  await updateDoc(doc(db, "projects", projectId), { [`nextDayPlan.${dKey}`]: text, updatedAt: serverTimestamp() });
  await logActivity(projectId, actor, "updated", "nextPlan", dKey);
}
