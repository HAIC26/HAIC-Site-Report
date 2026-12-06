import { useEffect, useRef } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/app/providers/AuthProvider";
import { can } from "@/core/permissions";
import type { Project, SurveyItem } from "@/types";
import type { TranslationKey } from "@/i18n";
import { computeSummary, sameSummary, type ProgressRow } from "./progress";
import { saveSummary } from "./data";

type T = (k: TranslationKey, p?: Record<string, string | number>) => string;

export const surveyLabel = (t: T) => (s: SurveyItem): string =>
  s.type === "custom" ? s.customLabel || "—" : t(`sv.type.${s.type}` as TranslationKey);

export const unitLabel = (t: T) => (u: string): string => (u === "mốc" ? t("unit.benchmark") : u);

/**
 * Tự đồng bộ số liệu tổng hợp lên tài liệu dự án khi dữ liệu thay đổi (Dashboard đọc số này).
 * Chỉ người có quyền ghi mới cập nhật; chỉ ghi khi số liệu thật sự khác để tránh vòng lặp/ghi thừa.
 */
export function useSummarySync(project: Project | null | undefined, rows: ProgressRow[], ready: boolean) {
  const { profile } = useAuth();
  const last = useRef<string>("");
  const writable = can(profile?.role, "data.write");
  useEffect(() => {
    if (!project || !ready || !writable) return;
    const next = computeSummary(rows);
    if (sameSummary(project.summary, next)) return;
    const sig = `${project.id}:${next.itemsTotal}:${next.itemsDone}:${next.pctAvg}`;
    if (last.current === sig) return;
    last.current = sig;
    saveSummary(project.id, next).catch((e) => console.warn("summary sync", e));
  }, [project, rows, ready, writable]);
}

const imgCache = new Map<string, string | null>();
/** Đọc ảnh vị trí dự án (tài liệu riêng), có nhớ tạm để không đọc lại. */
export async function loadSiteImage(projectId: string): Promise<string | null> {
  if (imgCache.has(projectId)) return imgCache.get(projectId)!;
  try {
    const snap = await getDoc(doc(db, "projects", projectId, "assets", "siteImage"));
    const v = snap.exists() ? (snap.data().dataUrl as string) : null;
    imgCache.set(projectId, v);
    return v;
  } catch { return null; }
}
export function invalidateSiteImage(projectId: string) { imgCache.delete(projectId); }
