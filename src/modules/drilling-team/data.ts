import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import { normTeamKey, pickOpenSheet } from "./calc";
import type { DrillTeamPayment, SheetData } from "./types";

const col = (pid: string) => collection(db, "projects", pid, "drillTeamPayments");

/** Phiếu "đang mở" gần nhất của đội (lấy 1 lần, không realtime — để không ghi đè nội dung đang gõ dở). */
export async function getOpenPayment(pid: string, team: string): Promise<DrillTeamPayment | null> {
  const snap = await getDocs(query(col(pid), where("status", "==", "open")));
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DrillTeamPayment).filter((d) => normTeamKey(d.team) === normTeamKey(team));
  return pickOpenSheet(docs, team);
}

/** Lưu tiến độ: tạo phiếu mới hoặc cập nhật phiếu đang mở (luôn đặt status "open", như app cũ). Trả về id. */
export async function saveProgress(pid: string, id: string | null, data: SheetData, actor: Actor): Promise<string> {
  let target = id;
  if (!target) target = (await getOpenPayment(pid, data.team))?.id ?? null; // tránh tạo phiếu trùng cho cùng đội
  if (target) {
    await updateDoc(doc(db, "projects", pid, "drillTeamPayments", target), { ...data, status: "open", updatedAt: serverTimestamp(), updatedBy: actor.name });
    await logActivity(pid, actor, "updated", "drillTeamPayment", data.team);
    return target;
  }
  const ref = await addDoc(col(pid), { ...data, status: "open", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: actor.name });
  await logActivity(pid, actor, "created", "drillTeamPayment", data.team);
  return ref.id;
}

/** Xuất PDF = lưu lần cuối + đánh dấu hoàn thành. */
export async function finalizePayment(pid: string, id: string | null, data: SheetData, actor: Actor): Promise<string> {
  const finalId = await saveProgress(pid, id, data, actor);
  await updateDoc(doc(db, "projects", pid, "drillTeamPayments", finalId), { status: "completed" });
  await logActivity(pid, actor, "updated", "drillTeamPayment", data.team);
  return finalId;
}

/** Đóng phiếu (không xuất PDF): chuyển sang completed, giữ dữ liệu. */
export async function closePayment(pid: string, id: string, team: string, actor: Actor) {
  await updateDoc(doc(db, "projects", pid, "drillTeamPayments", id), { status: "completed", updatedAt: serverTimestamp(), updatedBy: actor.name });
  await logActivity(pid, actor, "updated", "drillTeamPayment", team);
}

export async function deletePayment(pid: string, id: string, team: string, actor: Actor) {
  await deleteDoc(doc(db, "projects", pid, "drillTeamPayments", id));
  await logActivity(pid, actor, "deleted", "drillTeamPayment", team);
}
