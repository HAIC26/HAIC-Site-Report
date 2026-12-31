import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type ActionCode = "created" | "updated" | "deleted" | "approved" | "rejected" | "imported";
export type EntityType = "project" | "borehole" | "surveyItem" | "dailyQty" | "nextPlan" | "report" | "user" | "company"
  | "drillMachine" | "drillLog" | "checklist" | "equipmentLog" | "consumable" | "drillTeamPayment" | "material" | "guide";

export interface Actor { uid: string; name: string }

/**
 * Ghi nhật ký. Rules bắt buộc uid = người đang đăng nhập và ts = giờ server, nên không giả mạo được.
 * projectId = null -> ghi vào nhật ký chung (globalActivity).
 */
export async function logActivity(projectId: string | null, actor: Actor, actionCode: ActionCode, entityType: EntityType, label: string) {
  try {
    const col = projectId ? collection(db, "projects", projectId, "activity") : collection(db, "globalActivity");
    await addDoc(col, {
      uid: actor.uid,
      userName: actor.name,
      actionCode,
      entityType,
      itemLabel: label || "",
      ts: serverTimestamp(),
    });
  } catch (e) {
    console.warn("activity log failed", e);
  }
}
