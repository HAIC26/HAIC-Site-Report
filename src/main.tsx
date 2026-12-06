import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./design-system/index.css";
import App from "./app/App";

const root = createRoot(document.getElementById("root")!);
const harness = import.meta.env.DEV ? new URLSearchParams(location.search).get("harness") : null;

if (harness) {
  // Chỉ có khi phát triển: trang kiểm tra giao diện với dữ liệu mẫu.
  void Promise.all([import("./dev/Harness"), import("./app/providers/ThemeProvider"), import("./app/providers/LanguageProvider")]).then(([h, th, lg]) =>
    root.render(<th.ThemeProvider><lg.LanguageProvider><h.Harness mode={harness} /></lg.LanguageProvider></th.ThemeProvider>));
} else {
  root.render(<StrictMode><App /></StrictMode>);
}
