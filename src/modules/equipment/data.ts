import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import type { CheckinItem, Consumable, EquipmentLog, LogItem, MaterialLite } from "./types";
import { itemLabel, planConsumableSync } from "./logic";

const logsCol = (pid: string) => collection(db, "projects", pid, "equipmentLogs");
const consCol = (pid: string) => collection(db, "projects", pid, "consumables");
const who = (a: Actor) => a.name || "—";

// ---------- Phiếu xuất / nhập kho ----------
export async function createCheckout(projectId: string, items: LogItem[], actor: Actor): Promise<string> {
  const ref = await addDoc(logsCol(projectId), { items, createdAt: serverTimestamp(), createdBy: who(actor), checkin: null });
  await logActivity(projectId, actor, "created", "equipmentLog", `${items.length}`);
  return ref.id;
}

/** Khi sửa phiếu xuất: đồng bộ lại "Đã xuất" của vật tư tiêu hao đang theo dõi phiếu này. */
export async function updateCheckout(projectId: string, logId: string, items: LogItem[], actor: Actor) {
  await updateDoc(doc(db, "projects", projectId, "equipmentLogs", logId), { items });
  await logActivity(projectId, actor, "updated", "equipmentLog", `${items.length}`);
  try {
    const snap = await getDocs(query(consCol(projectId), where("sourceLogId", "==", logId)));
    const cons = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Consumable);
    const plan = planConsumableSync(cons, items);
    await Promise.all(plan.map((p) => updateDoc(doc(db, "projects", projectId, "consumables", p.id), p.patch)));
  } catch (e) {
    console.warn("failed to sync consumables issuedQty", e);
  }
}

export async function saveCheckin(projectId: string, logId: string, items: CheckinItem[], actor: Actor) {
  await updateDoc(doc(db, "projects", projectId, "equipmentLogs", logId), {
    checkin: { items, checkedInAt: serverTimestamp(), checkedInBy: who(actor) },
  });
  await logActivity(projectId, actor, "updated", "equipmentLog", `${items.length}`);
}

export async function deleteLog(projectId: string, logId: string, actor: Actor) {
  await deleteDoc(doc(db, "projects", projectId, "equipmentLogs", logId));
  await logActivity(projectId, actor, "deleted", "equipmentLog", "");
}

/** Phiếu xuất gần nhất của MỘT dự án bất kỳ — dùng cho "Lặp lại dự án trước". */
export async function getLatestLog(projectId: string): Promise<EquipmentLog | null> {
  const snap = await getDocs(query(logsCol(projectId), orderBy("createdAt", "desc"), limit(1)));
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() } as EquipmentLog;
}

/** Ghi "còn lại" (sau khấu trừ tiêu hao) vào dòng tương ứng của phiếu xuất gốc. */
export async function updateLogItemRemaining(projectId: string, logId: string, itemIndex: number, remainingQty: number, actor: Actor) {
  const ref = doc(db, "projects", projectId, "equipmentLogs", logId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const items = [...((snap.data().items as LogItem[]) || [])];
  if (!items[itemIndex]) return;
  items[itemIndex] = { ...items[itemIndex], remainingQty };
  await updateDoc(ref, { items });
  await logActivity(projectId, actor, "updated", "equipmentLog", itemLabel(items[itemIndex], "vi"));
}

// ---------- Vật tư tiêu hao ----------
export interface NewConsumable { name: string; unit: string; sourceLogId?: string; sourceItemIndex?: number; issuedQty?: number }
export async function addConsumable(projectId: string, data: NewConsumable, actor: Actor) {
  await addDoc(consCol(projectId), { ...data, dailyLog: {}, createdAt: serverTimestamp() });
  await logActivity(projectId, actor, "created", "consumable", data.name);
}
export async function setConsumableDay(projectId: string, itemId: string, dKey: string, qty: number, actor: Actor, label: string) {
  await updateDoc(doc(db, "projects", projectId, "consumables", itemId), { [`dailyLog.${dKey}`]: qty });
  await logActivity(projectId, actor, "updated", "consumable", `${label} (${dKey})`);
}
export async function deleteConsumable(projectId: string, itemId: string, actor: Actor, label: string) {
  await deleteDoc(doc(db, "projects", projectId, "consumables", itemId));
  await logActivity(projectId, actor, "deleted", "consumable", label);
}

// ---------- Bảng giá vật tư (đọc 1 lần để chọn thiết bị) ----------
export async function getMaterialsOnce(): Promise<MaterialLite[]> {
  const snap = await getDocs(query(collection(db, "materials"), orderBy("name")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MaterialLite);
}
