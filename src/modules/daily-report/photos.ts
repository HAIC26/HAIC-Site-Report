import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { compressImage } from "@/core/images";

const col = (projectId: string) => collection(db, "projects", projectId, "reportPhotos");

/** Ảnh lưu thẳng trong Firestore (không dùng Storage) nên nén nhỏ: ≤ ~160 KB/ảnh, 1 document/ảnh. */
export const PHOTO_OPT = { maxWidth: 1100, maxHeight: 900, type: "image/jpeg" as const, quality: 0.74, maxBytes: 160_000 };

export async function addPhoto(projectId: string, dKey: string, file: File, order: number, caption = "") {
  const image = await compressImage(file, PHOTO_OPT);
  await addDoc(col(projectId), { dKey, image, caption, order, createdAt: serverTimestamp() });
}
export const setCaption = (projectId: string, id: string, caption: string) => updateDoc(doc(db, "projects", projectId, "reportPhotos", id), { caption });
export const removePhoto = (projectId: string, id: string) => deleteDoc(doc(db, "projects", projectId, "reportPhotos", id));
/** Đổi chỗ hai ảnh liền kề bằng cách hoán đổi trường order. */
export async function swapOrder(projectId: string, a: { id: string; order: number }, b: { id: string; order: number }) {
  const batch = writeBatch(db);
  batch.update(doc(db, "projects", projectId, "reportPhotos", a.id), { order: b.order });
  batch.update(doc(db, "projects", projectId, "reportPhotos", b.id), { order: a.order });
  await batch.commit();
}
