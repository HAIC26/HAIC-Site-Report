import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, type DocumentData, type QueryConstraint, query } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface Live<T> { data: T; loading: boolean; error: boolean }

/** Nghe realtime một collection (đường dẫn dạng "projects/ID/boreholes"). Chỉ nghe khi `enabled`. */
export function useCollection<T extends { id: string }>(path: string | null, constraints: QueryConstraint[] = [], deps: unknown[] = []): Live<T[]> {
  const [state, setState] = useState<Live<T[]>>({ data: [], loading: !!path, error: false });
  useEffect(() => {
    if (!path) { setState({ data: [], loading: false, error: false }); return; }
    setState((s) => ({ ...s, loading: true }));
    const q = query(collection(db, path), ...constraints);
    return onSnapshot(
      q,
      (snap) => setState({ data: snap.docs.map((d) => ({ id: d.id, ...(d.data() as DocumentData) }) as T), loading: false, error: false }),
      (e) => { console.warn("collection listener", path, e); setState({ data: [], loading: false, error: true }); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  return state;
}

/** Nghe realtime một document. data = null nếu chưa tồn tại. */
export function useDocument<T>(path: string | null): Live<T | null> {
  const [state, setState] = useState<Live<T | null>>({ data: null, loading: !!path, error: false });
  useEffect(() => {
    if (!path) { setState({ data: null, loading: false, error: false }); return; }
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      doc(db, path),
      (snap) => setState({ data: snap.exists() ? (snap.data() as T) : null, loading: false, error: false }),
      (e) => { console.warn("doc listener", path, e); setState({ data: null, loading: false, error: true }); },
    );
  }, [path]);
  return state;
}
