import { HashRouter } from "react-router-dom";
import { ThemeProvider } from "./providers/ThemeProvider";
import { LanguageProvider } from "./providers/LanguageProvider";
import { AuthProvider, useAuth } from "./providers/AuthProvider";
import { FeedbackProvider } from "./providers/FeedbackProvider";
import { ProjectProvider } from "./providers/ProjectProvider";
import { ThemePrefsSync } from "@/theme/ThemePrefsSync";
import { AppRoutes } from "./routes";
import { AuthPage, PendingPage } from "@/modules/auth/AuthPages";
import { LoadingState } from "@/components/ui/Display";

function Gate() {
  const { loading, user, profile } = useAuth();
  if (loading) return <div className="flex min-h-full items-center justify-center"><LoadingState /></div>;
  if (!user) return <AuthPage />;
  // Chưa duyệt / bị từ chối / bị khóa: chỉ thấy màn hình trạng thái, KHÔNG gắn ProjectProvider
  // (nên không phát sinh truy vấn dữ liệu nghiệp vụ; rules phía server cũng chặn).
  if (!profile || profile.status !== "active") return <PendingPage />;
  return (
    <ProjectProvider>
      <HashRouter><AppRoutes /></HashRouter>
    </ProjectProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <FeedbackProvider>
          <AuthProvider>
            <ThemePrefsSync />
            <Gate />
          </AuthProvider>
        </FeedbackProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
