import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/app/providers/AuthProvider";
import { can } from "@/core/permissions";
import { LoadingState } from "@/components/ui/Display";
import { AppHeader } from "./AppHeader";
import { Sidebar } from "./Sidebar";

const KEY = "haic_sidebar";

export function AppLayout() {
  const { profile } = useAuth();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => { setMobileOpen(false); }, [loc.pathname]);

  // Huy hiệu số tài khoản chờ duyệt — chỉ admin mới nghe (rules cũng chỉ cho admin đọc danh sách).
  const isAdmin = can(profile?.role, "users.manage");
  useEffect(() => {
    if (!isAdmin) { setPendingCount(0); return; }
    return onSnapshot(query(collection(db, "users"), where("status", "==", "pending")), (s) => setPendingCount(s.size), () => setPendingCount(0));
  }, [isAdmin]);

  const toggle = () => setCollapsed((c) => { const n = !c; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* bỏ qua */ } return n; });

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader onMenu={() => setMobileOpen(true)} />
      <div className="flex flex-1">
        <Sidebar collapsed={collapsed} onToggle={toggle} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} pendingCount={pendingCount} />
        <main className="min-w-0 flex-1 p-3 sm:p-4 lg:p-5">
          <Suspense fallback={<LoadingState />}><Outlet /></Suspense>
        </main>
      </div>
    </div>
  );
}
