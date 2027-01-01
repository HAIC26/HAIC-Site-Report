import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import { nextVersionNumber } from "./logic";
import type { Bi, Guide, GuideAsset, GuideSection, GuideVersion, HistoryEntry, TocItem } from "./types";

/**
 * Cấu trúc (nằm dưới dự án CÓ SẴN, không tạo bộ sưu tập dự án thứ hai):
 *   projects/{pid}/guides/borehole-guide                       thông tin chung + cờ hasPublished
 *   projects/{pid}/guides/borehole-guide/versions/{vid}        mục lục, phần đầu/chân, trạng thái, người/ngày
 *   projects/{pid}/guides/borehole-guide/versions/{vid}/sections/{sid}   HTML từng mục (tải khi mở mục đó)
 * Mỗi dự án đúng MỘT hướng dẫn (id cố định) nên không thể tạo trùng.
 */
export const GUIDE_ID = "borehole-guide";
const guideRef = (pid: string) => doc(db, "projects", pid, "guides", GUIDE_ID);
const versionsCol = (pid: string) => collection(db, "projects", pid, "guides", GUIDE_ID, "versions");
const sectionsCol = (pid: string, vid: string) => collection(db, "projects", pid, "guides", GUIDE_ID, "versions", vid, "sections");

const isDenied = (e: unknown) => (e as { code?: string })?.code === "permission-denied";
const who = (a: Actor) => ({ uid: a.uid, name: a.name });

// ---- Bộ nhớ đệm trong phiên: không đọc lại cùng một mục nhiều lần ----
const sectionCache = new Map<string, GuideSection>();
const allLoaded = new Set<string>();
const key = (pid: string, vid: string, sid: string) => `${pid}/${vid}/${sid}`;
export function clearGuideCache(pid?: string) {
  for (const k of [...sectionCache.keys()]) if (!pid || k.startsWith(`${pid}/`)) sectionCache.delete(k);
  for (const k of [...allLoaded]) if (!pid || k.startsWith(`${pid}/`)) allLoaded.delete(k);
}

/**
 * Hướng dẫn của dự án. Người dùng thường: nếu chưa có bản xuất bản, Rules trả permission-denied -> coi như "chưa có".
 */
export async function loadGuide(pid: string): Promise<Guide | null> {
  try {
    const s = await getDoc(guideRef(pid));
    return s.exists() ? ({ id: s.id, ...(s.data() as Omit<Guide, "id">) }) : null;
  } catch (e) { if (isDenied(e)) return null; throw e; }
}

/** Các phiên bản. Admin: tất cả. Người dùng thường: chỉ bản đã xuất bản/lưu trữ (Rules bắt buộc có điều kiện lọc này). */
export async function loadVersions(pid: string, isAdmin: boolean): Promise<GuideVersion[]> {
  const q = isAdmin ? query(versionsCol(pid)) : query(versionsCol(pid), where("status", "in", ["published", "archived"]));
  try {
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GuideVersion, "id">) }));
    return list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (e) { if (isDenied(e)) return []; throw e; }
}

export async function loadSection(pid: string, vid: string, sid: string, isAdmin: boolean): Promise<GuideSection | null> {
  const k = key(pid, vid, sid);
  const hit = sectionCache.get(k);
  if (hit) return hit;
  const s = await getDoc(doc(sectionsCol(pid, vid), sid));
  if (!s.exists()) return null;
  const v = { id: s.id, ...(s.data() as Omit<GuideSection, "id">) };
  if (!isAdmin && !v.published) return null;
  sectionCache.set(k, v);
  return v;
}

/** Tải mọi mục của một phiên bản (chỉ dùng khi tìm kiếm). Người dùng thường phải lọc published == true theo Rules. */
export async function loadAllSections(pid: string, vid: string, isAdmin: boolean): Promise<Record<string, GuideSection>> {
  const base = `${pid}/${vid}`;
  if (!allLoaded.has(base)) {
    const q = isAdmin ? query(sectionsCol(pid, vid)) : query(sectionsCol(pid, vid), where("published", "==", true));
    const snap = await getDocs(q);
    snap.docs.forEach((d) => sectionCache.set(key(pid, vid, d.id), { id: d.id, ...(d.data() as Omit<GuideSection, "id">) }));
    allLoaded.add(base);
  }
  const out: Record<string, GuideSection> = {};
  for (const [k, v] of sectionCache) if (k.startsWith(`${base}/`)) out[v.id] = v;
  return out;
}

/** Admin: tạo hướng dẫn bản nháp v1.0 từ nội dung mẫu Techo (nạp theo yêu cầu, không nằm trong gói chính). */
export async function createGuideFromTemplate(pid: string, projectName: string, actor: Actor): Promise<void> {
  if ((await getDoc(guideRef(pid))).exists()) throw new Error("guide-exists");
  const seed = (await import("./seed/techoSeed.json")).default as unknown as {
    intro: string; footer: string; sections: { id: string; kind: "procedure" | "appendix"; num: string; title: { en: string; vi: string }; html: string }[];
    reviewFlags: GuideVersion["reviewFlags"]; reviewNote: GuideVersion["reviewNote"];
  };
  const vid = "v1";
  const batch = writeBatch(db);
  batch.set(guideRef(pid), {
    title: { en: "Borehole Sampling & Logging Guide", vi: "Hướng dẫn Lấy mẫu & Ghi nhật ký Hố khoan" },
    hasPublished: false, archived: false, latestVersionId: vid,
    createdBy: who(actor), createdAt: serverTimestamp(), updatedBy: who(actor), updatedAt: serverTimestamp(),
  });
  batch.set(doc(versionsCol(pid), vid), {
    versionNumber: "1.0", status: "draft", changeSummary: "Initial version from the Techo field guide template",
    toc: seed.sections.map((s) => ({ id: s.id, kind: s.kind, num: s.num, title: s.title, visible: true })),
    intro: seed.intro, footer: seed.footer, reviewFlags: seed.reviewFlags ?? [], reviewNote: seed.reviewNote ?? { en: "", vi: "" },
    createdBy: who(actor), createdAt: serverTimestamp(), updatedBy: who(actor), updatedAt: serverTimestamp(),
  });
  for (const s of seed.sections) batch.set(doc(sectionsCol(pid, vid), s.id), { html: s.html, published: false, updatedBy: who(actor), updatedAt: serverTimestamp() });
  await batch.commit();
  clearGuideCache(pid);
  await logActivity(pid, actor, "created", "guide", `${projectName} · v1.0`);
  await addHistory(pid, { id: vid, versionNumber: "1.0" }, actor, "create", projectName);
}

// =====================  CHỈNH SỬA (chỉ Admin; Rules cũng chặn phía máy chủ)  =====================
const stamp = (a: Actor) => ({ updatedBy: who(a), updatedAt: serverTimestamp() });
const assetsCol = (pid: string) => collection(db, "projects", pid, "guides", GUIDE_ID, "assets");
const historyCol = (pid: string) => collection(db, "projects", pid, "guides", GUIDE_ID, "history");

/** Ghi nhật ký chỉnh sửa (chỉ thêm). Lỗi ghi nhật ký không làm hỏng thao tác chính. */
export async function addHistory(pid: string, v: Pick<GuideVersion, "id" | "versionNumber">, actor: Actor, action: string, label: string): Promise<void> {
  try { await addDoc(historyCol(pid), { versionId: v.id, versionNumber: v.versionNumber, action, label: label.slice(0, 200), by: who(actor), at: serverTimestamp() }); } catch { /* bỏ qua */ }
}
export async function loadHistory(pid: string, max = 100): Promise<HistoryEntry[]> {
  const snap = await getDocs(query(historyCol(pid), orderBy("at", "desc"), limit(max)));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HistoryEntry, "id">) }));
}

/** Lưu nội dung một mục. Bản đã xuất bản sửa trực tiếp thì thay đổi có hiệu lực ngay (được ghi nhật ký). */
export async function saveSection(pid: string, v: GuideVersion, sid: string, html: string, actor: Actor, title: string): Promise<void> {
  await updateDoc(doc(sectionsCol(pid, v.id), sid), { html, ...stamp(actor) });
  const hit = sectionCache.get(key(pid, v.id, sid));
  sectionCache.set(key(pid, v.id, sid), { id: sid, html, published: hit?.published ?? v.status === "published" });
  await updateDoc(doc(versionsCol(pid), v.id), stamp(actor));
  await addHistory(pid, v, actor, "section", title);
}

/** Lưu mục lục (thứ tự, tên EN/VI, số mục, hiện/ẩn, mục con). */
export async function saveToc(pid: string, v: GuideVersion, toc: TocItem[], actor: Actor, label = "toc"): Promise<void> {
  await updateDoc(doc(versionsCol(pid), v.id), { toc, ...stamp(actor) });
  await addHistory(pid, v, actor, "toc", label);
}

/** Lưu phần mở đầu/chân trang và ghi chú phiên bản. */
export async function saveFrame(pid: string, v: GuideVersion, patch: { intro?: string; footer?: string; changeSummary?: string }, actor: Actor): Promise<void> {
  await updateDoc(doc(versionsCol(pid), v.id), { ...patch, ...stamp(actor) });
  await addHistory(pid, v, actor, "frame", Object.keys(patch).join(", "));
}

/** Thêm một mục mới (mục lục + tài liệu nội dung trong cùng một lô). */
export async function addSection(pid: string, v: GuideVersion, toc: TocItem[], item: TocItem, html: string, actor: Actor): Promise<void> {
  const b = writeBatch(db);
  b.set(doc(sectionsCol(pid, v.id), item.id), { html, published: v.status === "published", ...stamp(actor) });
  b.update(doc(versionsCol(pid), v.id), { toc, ...stamp(actor) });
  await b.commit();
  sectionCache.set(key(pid, v.id, item.id), { id: item.id, html, published: v.status === "published" });
  await addHistory(pid, v, actor, "add", `${item.num} ${item.title.en || item.title.vi}`);
}

/** Xóa các mục (kèm mục con) khỏi phiên bản. */
export async function deleteSections(pid: string, v: GuideVersion, toc: TocItem[], ids: string[], actor: Actor, label: string): Promise<void> {
  const b = writeBatch(db);
  ids.forEach((id) => b.delete(doc(sectionsCol(pid, v.id), id)));
  b.update(doc(versionsCol(pid), v.id), { toc, ...stamp(actor) });
  await b.commit();
  ids.forEach((id) => sectionCache.delete(key(pid, v.id, id)));
  await addHistory(pid, v, actor, "delete", label);
}

/** Tạo phiên bản nháp mới bằng cách sao chép toàn bộ phiên bản nguồn (bản đã xuất bản giữ nguyên cho tới khi xuất bản bản mới). */
export async function createNewVersion(pid: string, guide: Guide, source: GuideVersion, existingNumbers: string[], summary: string, actor: Actor): Promise<GuideVersion> {
  const sections = await loadAllSections(pid, source.id, true);
  const vref = doc(versionsCol(pid));                                  // id tự sinh, không trùng
  const entries = source.toc.map((t) => [t.id, sections[t.id]?.html ?? ""] as const);
  for (let i = 0; i < entries.length; i += 25) {                       // chia lô để không vượt giới hạn kích thước một yêu cầu
    const b = writeBatch(db);
    entries.slice(i, i + 25).forEach(([sid, html]) => b.set(doc(sectionsCol(pid, vref.id), sid), { html, published: false, ...stamp(actor) }));
    await b.commit();
  }
  const number = nextVersionNumber(existingNumbers);
  const b = writeBatch(db);
  b.set(vref, {
    versionNumber: number, status: "draft", changeSummary: summary.trim(), toc: source.toc, intro: source.intro, footer: source.footer,
    reviewFlags: source.reviewFlags ?? [], reviewNote: source.reviewNote ?? { en: "", vi: "" },
    createdBy: who(actor), createdAt: serverTimestamp(), ...stamp(actor),
  });
  b.update(guideRef(pid), { latestVersionId: vref.id, ...stamp(actor) });
  await b.commit();
  clearGuideCache(pid);
  const created = { ...source, id: vref.id, versionNumber: number, status: "draft" as const, changeSummary: summary.trim() };
  await addHistory(pid, created, actor, "version", `v${number} ← v${source.versionNumber}`);
  return created;
}

/** Xóa một bản nháp (không xóa được bản đã xuất bản/lưu trữ). */
export async function deleteDraftVersion(pid: string, guide: Guide, v: GuideVersion, actor: Actor): Promise<void> {
  if (v.status !== "draft") throw new Error("not-draft");
  const secs = await getDocs(sectionsCol(pid, v.id));
  for (let i = 0; i < secs.docs.length; i += 400) { const b = writeBatch(db); secs.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
  await deleteDoc(doc(versionsCol(pid), v.id));
  if (guide.latestVersionId === v.id) await updateDoc(guideRef(pid), { latestVersionId: guide.publishedVersionId ?? "", ...stamp(actor) });
  clearGuideCache(pid);
  await addHistory(pid, v, actor, "delete-version", `v${v.versionNumber}`);
}

// ---- Ảnh: nén ở trình duyệt, lưu dataURL trong Firestore (mỗi ảnh một tài liệu < 1 MiB); nội dung chỉ giữ data-asset="id" ----
const assetCache = new Map<string, GuideAsset>();
export async function uploadAsset(pid: string, a: Omit<GuideAsset, "id" | "uploadedBy" | "uploadedAt">, actor: Actor): Promise<GuideAsset> {
  const ref = doc(assetsCol(pid));
  await setDoc(ref, { ...a, uploadedBy: who(actor), uploadedAt: serverTimestamp() });
  const full: GuideAsset = { ...a, id: ref.id };
  assetCache.set(`${pid}/${ref.id}`, full);
  return full;
}
export async function loadAsset(pid: string, id: string): Promise<GuideAsset | null> {
  const k = `${pid}/${id}`, hit = assetCache.get(k);
  if (hit) return hit;
  try {
    const s = await getDoc(doc(assetsCol(pid), id));
    if (!s.exists()) return null;
    const v = { id: s.id, ...(s.data() as Omit<GuideAsset, "id">) };
    assetCache.set(k, v); return v;
  } catch (e) { if (isDenied(e)) return null; throw e; }
}
export async function deleteAsset(pid: string, id: string): Promise<void> { await deleteDoc(doc(assetsCol(pid), id)); assetCache.delete(`${pid}/${id}`); }
/** Mọi id ảnh còn được dùng trong các mục (để dọn ảnh mồ côi). */
export const assetIdsIn = (html: string): string[] => Array.from(html.matchAll(/data-asset="([^"]+)"/g), (m) => m[1]);

/** Admin: xuất bản một phiên bản (bản đã xuất bản trước đó chuyển sang "lưu trữ" nhưng vẫn xem được như phiên bản cũ). */
export async function publishVersion(pid: string, guide: Guide, version: GuideVersion, summary: string, actor: Actor, projectName: string): Promise<void> {
  const batch = writeBatch(db);
  if (guide.publishedVersionId && guide.publishedVersionId !== version.id) {
    batch.update(doc(versionsCol(pid), guide.publishedVersionId), { status: "archived", updatedBy: who(actor), updatedAt: serverTimestamp() });
  }
  for (const it of version.toc) batch.update(doc(sectionsCol(pid, version.id), it.id), { published: true });
  batch.update(doc(versionsCol(pid), version.id), {
    status: "published", changeSummary: summary.trim() || version.changeSummary,
    publishedBy: who(actor), publishedAt: serverTimestamp(), updatedBy: who(actor), updatedAt: serverTimestamp(),
  });
  batch.update(guideRef(pid), { hasPublished: true, archived: false, publishedVersionId: version.id, updatedBy: who(actor), updatedAt: serverTimestamp() });
  await batch.commit();
  clearGuideCache(pid);
  await logActivity(pid, actor, "updated", "guide", `${projectName} · v${version.versionNumber} published`);
  await addHistory(pid, version, actor, "publish", summary.trim() || projectName);
}

/** Admin: lưu trữ cả hướng dẫn — người dùng thường không còn thấy (Rules chặn đọc khi hasPublished = false). */
export async function archiveGuide(pid: string, guide: Guide, actor: Actor, projectName: string): Promise<void> {
  await writeBatch(db).update(guideRef(pid), { hasPublished: false, archived: true, updatedBy: who(actor), updatedAt: serverTimestamp() }).commit();
  clearGuideCache(pid);
  await logActivity(pid, actor, "updated", "guide", `${projectName} · archived`);
  await addHistory(pid, { id: guide.latestVersionId ?? "", versionNumber: "" }, actor, "archive", projectName);
}

/** Dùng khi xóa dự án: xóa toàn bộ guides/versions/sections của dự án đó. */
export async function deleteGuideTree(pid: string): Promise<void> {
  const del = async (refs: { ref: import("firebase/firestore").DocumentReference }[]) => {
    for (let i = 0; i < refs.length; i += 400) { const b = writeBatch(db); refs.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
  };
  const guides = await getDocs(collection(db, "projects", pid, "guides"));
  for (const g of guides.docs) {
    const versions = await getDocs(collection(g.ref, "versions"));
    for (const v of versions.docs) await del((await getDocs(collection(v.ref, "sections"))).docs);
    await del(versions.docs);
    await del((await getDocs(collection(g.ref, "assets"))).docs);
    await del((await getDocs(collection(g.ref, "history"))).docs);
  }
  await del(guides.docs);
  clearGuideCache(pid);
}

export { nextVersionNumber };
export type { Bi };
