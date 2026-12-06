import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";

// Mỗi module được tải riêng (lazy) — chỉ tải khi người dùng mở tới.
const Dashboard = lazy(() => import("@/modules/dashboard/DashboardPage"));
const ProjectsPage = lazy(() => import("@/modules/projects/ProjectsPage"));
const ProjectDetailPage = lazy(() => import("@/modules/projects/ProjectDetailPage"));
const DailyReportPage = lazy(() => import("@/modules/daily-report/DailyReportPage"));
const ActivityPage = lazy(() => import("@/modules/activity-log/ActivityPage"));
const SettingsPage = lazy(() => import("@/modules/settings/SettingsPage"));
const ComingSoon = lazy(() => import("@/modules/coming-soon/ComingSoonPage"));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
        <Route path="/daily-report" element={<DailyReportPage />} />
        <Route path="/drilling-log" element={<ComingSoon titleKey="nav.drillingLog" />} />
        <Route path="/equipment" element={<ComingSoon titleKey="nav.equipment" />} />
        <Route path="/drilling-team" element={<ComingSoon titleKey="nav.drillingTeam" />} />
        <Route path="/materials" element={<ComingSoon titleKey="nav.materials" />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
