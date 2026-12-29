import type { Express } from "express";
import fs from "node:fs";
import type { Server } from "http";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";
import { publicOrigin, withOrigin } from "./origin";

/** وضع التطوير فقط: Vite في الـ middleware مع HMR وتقديم index.html. */
export async function setupVite(app: Express, server: Server) {
  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: { ...viteConfig.server, middlewareMode: true, hmr: { server }, allowedHosts: true },
    appType: "custom",
  });

  app.use(vite.middlewares);

  app.use("*", async (req, res, next) => {
    try {
      // يصلح للتشغيل المباشر (server/_core) وللبناء المجمّع (dist)
      const candidates = [
        path.resolve(process.cwd(), "client", "index.html"),
        path.resolve(import.meta.dirname, "..", "..", "client", "index.html"),
      ];
      const templatePath = candidates.find(candidate => fs.existsSync(candidate)) ?? candidates[0];
      const template = withOrigin(await fs.promises.readFile(templatePath, "utf-8"), publicOrigin(req));
      const page = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).set({ "Content-Type": "text/html", "Cache-Control": "no-cache" }).end(page);
    } catch (error) {
      vite.ssrFixStacktrace(error as Error);
      next(error);
    }
  });
}
