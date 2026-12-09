import { useEffect } from "react";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/app/providers/AuthProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { clearLast, readUserPrefs, systemMode, writeUserPrefs } from "./apply";
import { normalizePrefs } from "./themes";

/**
 * Đồng bộ tùy chọn giao diện THEO TÀI KHOẢN: users/{uid}/preferences/theme.
 *  - Đăng nhập: áp ngay bản cache của chính uid này, rồi đọc Firestore 1 lần (getDoc) để cập nhật.
 *  - Chỉ ghi khi người dùng bấm Áp dụng / Đặt lại / đổi sáng-tối. Không có thay đổi -> không ghi.
 *  - Đăng xuất: về giao diện mặc định để tài khoản kế tiếp không thấy theme của người trước.
 *  - Mất mạng / lỗi rules: giữ nguyên cache cục bộ, không báo lỗi.
 */
export function ThemePrefsSync() {
  const { user, loading } = useAuth();
  const { hydrate, setPersist } = useTheme();
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (loading) return; // chờ Firebase xác định đăng nhập, tránh nháy về mặc định
    if (!uid) {
      setPersist(null);
      clearLast();
      hydrate(normalizePrefs({ mode: systemMode() }));
      return;
    }
    let alive = true;
    const cached = readUserPrefs(uid);
    if (cached) hydrate(cached);
    else hydrate(normalizePrefs({ mode: systemMode() })); // chưa có cache của uid này: không dùng theme của người khác
    const ref = doc(db, "users", uid, "preferences", "theme");
    getDoc(ref).then((snap) => {
      if (!alive) return;
      if (snap.exists()) { const p = normalizePrefs(snap.data(), systemMode()); writeUserPrefs(uid, p); hydrate(p); }
    }).catch((e) => console.warn("theme prefs load failed (dùng cache)", e));

    setPersist((p) => {
      writeUserPrefs(uid, p);
      if (!p) { deleteDoc(ref).catch((e) => console.warn("theme prefs reset failed", e)); return; }
      setDoc(ref, { ...p, updatedAt: serverTimestamp() }).catch((e) => console.warn("theme prefs save failed (đã lưu cục bộ)", e));
    });
    return () => { alive = false; setPersist(null); };
  }, [uid, loading, hydrate, setPersist]);

  return null;
}
