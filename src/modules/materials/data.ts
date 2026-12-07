import { addDoc, collection, deleteDoc, deleteField, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import type { Material, MaterialInput } from "./types";

/** Bảng giá vật tư dùng chung toàn hệ thống: collection top-level `materials`, nhật ký ghi vào globalActivity. */
export async function addMaterial(data: MaterialInput, actor: Actor): Promise<string> {
  const ref = await addDoc(collection(db, "materials"), {
    ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: actor.name, updatedBy: actor.name,
  });
  await logActivity(null, actor, "created", "material", data.name);
  return ref.id;
}

/** Mỗi lần lưu cập nhật updatedAt/updatedBy = thời điểm xác nhận giá. Trường `buyLocation` cũ đã được tách vào form nên xóa đi để khỏi hiện lại khi người dùng xóa ô nơi mua. */
export async function updateMaterial(old: Material, data: MaterialInput, actor: Actor) {
  const patch: Record<string, unknown> = { ...data, updatedAt: serverTimestamp(), updatedBy: actor.name };
  if (old.buyLocation !== undefined) patch.buyLocation = deleteField();
  await updateDoc(doc(db, "materials", old.id), patch);
  await logActivity(null, actor, "updated", "material", data.name);
}

export async function deleteMaterial(m: Material, actor: Actor) {
  await deleteDoc(doc(db, "materials", m.id));
  await logActivity(null, actor, "deleted", "material", m.name || "—");
}
