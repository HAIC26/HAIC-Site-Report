import { useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot, type DocumentData, type QueryConstraint, query } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface Live<T> { data: T; loading: boolean; error: boolean }

/**
 * Trạng thái của hook gắn với ĐƯỜNG DẪN đã tải nó. Khi path đổi (VD đổi dự án), kết quả của path cũ
 * KHÔNG được trả ra dù chỉ một lần render — nếu không, trang sẽ coi dữ liệu dự án cũ là của dự án mới
 * rồi ghi nhầm vào dự án mới.
 */
interface Keyed<S> { path: string | null; s: S }

/** Nghe realtime một collection (đường dẫn dạng "projects/ID/boreholes"). Chỉ nghe khi `enabled`. */
export function useCollection<T extends { id: string }>(path: string | null, constraints: QueryConstraint[] = [], deps: unknown[] = []): Live<T[]> {
  const [state, setState] = useState<Keyed<Live<T[]>>>({ path, s: { data: [], loading: !!path, error: false } });
  useEffect(() => {
    if (!path) { setState({ path, s: { data: [], loading: false, error: false } }); return; }
    setState((st) => (st.path === path ? { path, s: { ...st.s, loading: true } } : { path, s: { data: [], loading: true, error: false } }));
    const q = query(collection(db, path), ...constraints);
    return onSnapshot(
      q,
      (snap) => setState({ path, s: { data: snap.docs.map((d) => ({ id: d.id, ...(d.data() as DocumentData) }) as T), loading: false, error: false } }),
      (e) => { console.warn("collection listener", path, e); setState({ path, s: { data: [], loading: false, error: true } }); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  const empty = useMemo<Live<T[]>>(() => ({ data: [], loading: !!path, error: false }), [path]);
  return state.path === path ? state.s : empty;
}

/** Nghe realtime một document. data = null nếu chưa tồn tại. */
export function useDocument<T>(path: string | null): Live<T | null> {
  const [state, setState] = useState<Keyed<Live<T | null>>>({ path, s: { data: null, loading: !!path, error: false } });
  useEffect(() => {
    if (!path) { setState({ path, s: { data: null, loading: false, error: false } }); return; }
    setState((st) => (st.path === path ? { path, s: { ...st.s, loading: true } } : { path, s: { data: null, loading: true, error: false } }));
    return onSnapshot(
      doc(db, path),
      (snap) => setState({ path, s: { data: snap.exists() ? (snap.data() as T) : null, loading: false, error: false } }),
      (e) => { console.warn("doc listener", path, e); setState({ path, s: { data: null, loading: false, error: true } }); },
    );
  }, [path]);
  const empty = useMemo<Live<T | null>>(() => ({ data: null, loading: !!path, error: false }), [path]);
  return state.path === path ? state.s : empty;
}
