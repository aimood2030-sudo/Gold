import compression from "compression";
import express, { type Express, type Request } from "express";
import fs from "node:fs";
import helmet from "helmet";
import path from "node:path";
import { publicOrigin, withOrigin } from "./origin";
import { pricePageSlugs } from "./seoPages";

/** رؤوس أمان + ضغط. التضمين في iframe مسموح (معاينات/بوابات) عن قصد. */
export function applySecurity(app: Express): void {
  const isProduction = process.env.NODE_ENV === "production";

  app.use(
    helmet({
      // التضمين مسموح: بعض البيئات تعرض الموقع داخل iframe
      frameguard: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              // بعض المكوّنات (recharts) تكتب style مباشرة على العناصر
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", "data:"],
              fontSrc: ["'self'"],
              connectSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
            },
          }
        : false,
      hsts: isProduction ? { maxAge: 60 * 60 * 24 * 180, includeSubDomains: true } : false,
    })
  );
  app.use(compression());
}

function cacheControlFor(filePath: string): string {
  const normalized = filePath.replaceAll(path.sep, "/");
  if (/\/assets\/.*-[A-Za-z0-9_-]{6,}\.(?:js|css|woff2?)$/.test(normalized)) {
    return "public, max-age=31536000, immutable";
  }
  if (normalized.endsWith("/sw.js")) return "no-cache";
  if (normalized.endsWith("manifest.webmanifest")) return "public, max-age=3600";
  return "public, max-age=3600";
}

/**
 * يقدّم ملفات البناء مع كاش طويل للأصول المُبصَّمة، و`index.html` بدون كاش
 * (مع استبدال `%PUBLIC_ORIGIN%` وقت الطلب)، و404 حقيقي للمسارات غير الموجودة.
 */
export function serveStatic(app: Express): void {
  const distPath = path.resolve(import.meta.dirname, "public");
  const indexPath = path.resolve(distPath, "index.html");

  if (!fs.existsSync(indexPath)) {
    console.error(`[Static] لم يتم العثور على البناء في ${distPath} — نفّذ pnpm build أولًا.`);
  }

  app.use(
    express.static(distPath, {
      index: false,
      setHeaders: (res, filePath) => {
        res.setHeader("Cache-Control", cacheControlFor(filePath));
      },
    })
  );

  app.get(["/", "/404"], (req, res) => {
    const status = req.path === "/404" ? 404 : 200;
    res.status(status).set("Cache-Control", "no-cache").type("html");
    res.send(withOrigin(fs.readFileSync(indexPath, "utf8"), publicOrigin(req)));
  });

  // أي مسار آخر: صفحة NotFound من التطبيق مع حالة 404 حقيقية (بدل 200 مضللة)
  app.use((req, res) => {
    if (!fs.existsSync(indexPath)) {
      res.status(503).type("text/plain").send("الموقع قيد البناء");
      return;
    }
    res.status(404).set("Cache-Control", "no-cache").type("html");
    res.send(withOrigin(fs.readFileSync(indexPath, "utf8"), publicOrigin(req)));
  });
}

export function robotsTxt(req: Request): string {
  const origin = publicOrigin(req);
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

export function sitemapXml(req: Request): string {
  const origin = publicOrigin(req);
  const today = new Date().toISOString().slice(0, 10);
  const pages = pricePageSlugs().map(slug => [
    "  <url>",
    `    <loc>${origin}/${slug}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    "    <changefreq>hourly</changefreq>",
    "    <priority>0.8</priority>",
    "  </url>",
  ]);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    "  <url>",
    `    <loc>${origin}/</loc>`,
    `    <lastmod>${today}</lastmod>`,
    "    <changefreq>hourly</changefreq>",
    "    <priority>1.0</priority>",
    "  </url>",
    ...pages.flat(),
    "</urlset>",
    "",
  ].join("\n");
}

export type Diagnostics = {
  dataDirWritable: boolean;
  providerConfigured: boolean;
  publicOrigin: string | null;
  production: boolean;
};

/** فحوصات بدء التشغيل: تفشل بصوت عالٍ بدل سلوك غامض بعد النشر. */
export function runStartupChecks(dataDir: string): Diagnostics {
  const diagnostics: Diagnostics = {
    dataDirWritable: false,
    providerConfigured: Boolean(process.env.DAHAB_ELYOUM_API_KEY),
    publicOrigin: process.env.PUBLIC_ORIGIN?.replace(/\/+$/, "") ?? null,
    production: process.env.NODE_ENV === "production",
  };

  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const probe = path.join(dataDir, ".write-probe");
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    diagnostics.dataDirWritable = true;
  } catch (error) {
    console.error(`[Startup] مجلد البيانات غير قابل للكتابة (${dataDir}):`, error instanceof Error ? error.message : error);
    console.error("[Startup] سجل الأسعار والتنبيهات لن يعمل — اربط volume أو اضبط DATA_DIR.");
  }

  if (!diagnostics.providerConfigured) {
    console.warn("[Startup] DAHAB_ELYOUM_API_KEY غير مضبوط — ستُعرض بيانات تجريبية فقط.");
  }
  if (diagnostics.production && !diagnostics.publicOrigin) {
    console.warn("[Startup] PUBLIC_ORIGIN غير مضبوط — canonical وsitemap سيُستنتجان من رأس الطلب.");
  }

  return diagnostics;
}
