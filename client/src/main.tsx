import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// تسجيل الـ service worker دائمًا: التنبيهات + إمكانية العمل بدون شبكة لاحقًا
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(error => {
      console.warn("[PWA] تعذر تسجيل service worker:", error instanceof Error ? error.message : error);
    });
  });
}
