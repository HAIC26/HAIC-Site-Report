import { collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logActivity, type Actor } from "@/core/activity";
import { nextVersionNumber } from "./logic";
import type { Guide, GuideSection, GuideVersion } from "./types";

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
}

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
}

/** Admin: lưu trữ cả hướng dẫn — người dùng thường không còn thấy (Rules chặn đọc khi hasPublished = false). */
export async function archiveGuide(pid: string, actor: Actor, projectName: string): Promise<void> {
  await writeBatch(db).update(guideRef(pid), { hasPublished: false, archived: true, updatedBy: who(actor), updatedAt: serverTimestamp() }).commit();
  clearGuideCache(pid);
  await logActivity(pid, actor, "updated", "guide", `${projectName} · archived`);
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
  }
  await del(guides.docs);
  clearGuideCache(pid);
}

export { nextVersionNumber };
