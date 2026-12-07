import { addDoc, collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import type { DayLog, DayLogField, DrillChecklist, DrillMachine } from "./types";
import { checklistDocId } from "./logic";

// Tên collection/trường giữ NGUYÊN như app cũ: projects/{id}/drillingMachines (dailyLogs.{yyyy-mm-dd}.{field}),
// projects/{id}/drillChecklists/{machineId}_{dKey}.

export const machinesPath = (projectId: string) => `projects/${projectId}/drillingMachines`;

export async function addMachine(projectId: string, name: string, actor: Actor) {
  await addDoc(collection(db, "projects", projectId, "drillingMachines"), {
    name, dailyLogs: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  await logActivity(projectId, actor, "created", "drillMachine", name);
}

export async function updateMachine(projectId: string, id: string, name: string, actor: Actor) {
  await updateDoc(doc(db, "projects", projectId, "drillingMachines", id), { name, updatedAt: serverTimestamp() });
  await logActivity(projectId, actor, "updated", "drillMachine", name);
}

/** Xóa máy (toàn bộ nhật ký các ngày nằm trong tài liệu nên mất theo; checklist giữ nguyên như app cũ). */
export async function deleteMachine(projectId: string, id: string, actor: Actor, label: string) {
  await deleteDoc(doc(db, "projects", projectId, "drillingMachines", id));
  await logActivity(projectId, actor, "deleted", "drillMachine", label);
}

/** Lưu cả nhật ký của 1 ngày (dùng để lưu bản kế thừa từ ngày trước) — không đụng các ngày khác. */
export async function saveDayLog(projectId: string, id: string, dKey: string, log: DayLog, actor: Actor, label: string) {
  await updateDoc(doc(db, "projects", projectId, "drillingMachines", id), {
    [`dailyLogs.${dKey}`]: log,
    updatedAt: serverTimestamp(),
  });
  await logActivity(projectId, actor, "updated", "drillLog", `${label} (${dKey})`);
}

/** Lưu đúng MỘT trường của nhật ký 1 ngày (đường dẫn trường) để nhiều người sửa không ghi đè nhau. */
export async function updateMachineField(
  projectId: string, id: string, dKey: string, field: DayLogField, value: DayLog[DayLogField], actor: Actor, label: string,
) {
  await updateDoc(doc(db, "projects", projectId, "drillingMachines", id), {
    [`dailyLogs.${dKey}.${field}`]: value,
    updatedAt: serverTimestamp(),
  });
  await logActivity(projectId, actor, "updated", "drillLog", `${label} (${dKey})`);
}

export type MachineRef = Pick<DrillMachine, "id" | "name">;

// ---------- Check list công việc: 1 tài liệu cố định cho mỗi máy + ngày, đọc 1 lần theo ID ----------
export async function getChecklist(projectId: string, machineId: string, dKey: string): Promise<DrillChecklist | null> {
  const snap = await getDoc(doc(db, "projects", projectId, "drillChecklists", checklistDocId(machineId, dKey)));
  return snap.exists() ? (snap.data() as DrillChecklist) : null;
}

export async function saveChecklist(
  projectId: string, machine: MachineRef, dKey: string,
  data: { items: Record<string, boolean>; otherEnabled: boolean; customTasks: { text: string; done: boolean }[] },
  actor: Actor, isNew: boolean,
) {
  const payload: Record<string, unknown> = {
    ...data,
    machineId: machine.id,
    teamName: machine.name || "",
    dKey,
    updatedAt: serverTimestamp(),
    updatedBy: actor.name || "—",
    updatedByUid: actor.uid,
  };
  if (isNew) { payload.createdAt = serverTimestamp(); payload.createdBy = actor.name || "—"; }
  await setDoc(doc(db, "projects", projectId, "drillChecklists", checklistDocId(machine.id, dKey)), payload, { merge: true });
  await logActivity(projectId, actor, "updated", "checklist", `${machine.name || "—"} (${dKey})`);
}
