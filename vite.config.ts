import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

// ملاحظة: لا يوجد هنا أي زرع لمفاتيح أو إعدادات سرية داخل الحزمة.
// قيم مثل PUBLIC_ORIGIN تُستبدل وقت التشغيل على السيرفر (راجع server/_core/origin.ts).

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    host: true,
    allowedHosts: [".e2b.app", "localhost", "127.0.0.1"],
    fs: {
      strict: true,
      // Setting deny replaces Vite's defaults, so they are repeated here first, then dotfiles.
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.*"],
    },
  },
});
