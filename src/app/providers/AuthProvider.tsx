import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updateProfile,
  updatePassword, reauthenticateWithCredential, EmailAuthProvider, type User,
} from "firebase/auth";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import type { UserProfile } from "@/types";

interface Ctx {
  loading: boolean;
  user: User | null;
  profile: UserProfile | null; // null = chưa có hồ sơ (đang khởi tạo)
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
}
const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const registering = useRef(false);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      unsubProfile?.();
      unsubProfile = null;
      setUser(u);
      if (!u) { setProfile(null); setLoading(false); return; }
      setLoading(true);
      unsubProfile = onSnapshot(
        doc(db, "users", u.uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setProfile({ uid: u.uid, name: d.name ?? u.displayName ?? u.email ?? "", email: d.email ?? u.email ?? "", role: d.role === "admin" ? "admin" : "engineer", status: d.status ?? "pending", createdAt: d.createdAt ?? null });
            setLoading(false);
          } else {
            setProfile(null);
            // Tài khoản Auth tồn tại nhưng chưa có hồ sơ (VD đăng ký bị gián đoạn) -> tạo hồ sơ CHỜ DUYỆT.
            // Rules ép buộc: role = engineer, status = pending.
            if (!registering.current && !snap.metadata.fromCache) {
              setDoc(doc(db, "users", u.uid), {
                name: u.displayName || u.email || "", email: u.email, role: "engineer", status: "pending", createdAt: serverTimestamp(),
              }).catch((e) => console.warn("ensure profile failed", e));
            }
            if (!registering.current) setLoading(false);
          }
        },
        (err) => { console.warn("profile listener error", err); setProfile(null); setLoading(false); },
      );
    });
    return () => { unsubProfile?.(); unsubAuth(); };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    registering.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await setDoc(doc(db, "users", cred.user.uid), {
        name, email, role: "engineer", status: "pending", createdAt: serverTimestamp(),
      });
    } finally {
      registering.current = false;
    }
  }, []);

  const logout = useCallback(async () => { await signOut(auth); }, []);

  const changePassword = useCallback(async (current: string, next: string) => {
    const u = auth.currentUser;
    if (!u || !u.email) throw new Error("not signed in");
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
    await updatePassword(u, next);
  }, []);

  const value = useMemo<Ctx>(() => ({ loading, user, profile, login, register, logout, changePassword }), [loading, user, profile, login, register, logout, changePassword]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth phải nằm trong AuthProvider");
  return c;
}
