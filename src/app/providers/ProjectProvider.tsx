import { createContext, useContext, useEffect, useMemo, useState, useCallback, type ReactNode } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Project } from "@/types";

const KEY = "haic_project";
interface Ctx {
  projects: Project[];
  loading: boolean;
  error: boolean;
  selectedId: string | null;
  selected: Project | null;
  select: (id: string) => void;
}
const ProjectContext = createContext<Ctx | null>(null);

/**
 * Nguồn dữ liệu dự án DUY NHẤT cho toàn app (không module nào tự tải danh sách dự án riêng).
 * Tài liệu dự án chỉ chứa thông tin nhẹ — ảnh được tách sang projects/{id}/assets nên danh sách tải nhanh.
 */
export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    try { return localStorage.getItem(KEY); } catch { return null; }
  });

  useEffect(() => {
    const q = query(collection(db, "projects"), orderBy("createdAt", "desc"));
    return onSnapshot(
      q,
      (snap) => {
        setProjects(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Project, "id">) })));
        setLoading(false);
        setError(false);
      },
      (e) => { console.warn("projects listener", e); setError(true); setLoading(false); },
    );
  }, []);

  // Nếu dự án đang chọn không còn tồn tại (bị xóa) hoặc chưa chọn -> chọn dự án đầu tiên.
  useEffect(() => {
    if (loading) return;
    if (projects.length === 0) { if (selectedId) setSelectedId(null); return; }
    if (!selectedId || !projects.some((p) => p.id === selectedId)) setSelectedId(projects[0].id);
  }, [projects, loading, selectedId]);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    try { localStorage.setItem(KEY, id); } catch { /* bỏ qua */ }
  }, []);

  const selected = useMemo(() => projects.find((p) => p.id === selectedId) ?? null, [projects, selectedId]);
  const value = useMemo(() => ({ projects, loading, error, selectedId, selected, select }), [projects, loading, error, selectedId, selected, select]);
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProjects() {
  const c = useContext(ProjectContext);
  if (!c) throw new Error("useProjects phải nằm trong ProjectProvider");
  return c;
}
