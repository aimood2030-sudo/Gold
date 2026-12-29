import "dotenv/config";
import express from "express";
import { createServer } from "http";
import path from "node:path";
import { alertsStatus, evaluateAlerts, registerAlertRoutes } from "../alerts";
import { getMarketPrices, getMarketPricesDebug, msSinceLastPriceRequest, notePriceRequest, onFreshReading } from "../marketPrices";
import { getHistory, getHistoryStatus, historyDir, recordSample } from "../priceHistory";
import { applySecurity, robotsTxt, runStartupChecks, serveStatic, sitemapXml, type Diagnostics } from "./http";

const isDevelopment = process.env.NODE_ENV === "development";

function dataDir(): string {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

/**
 * المزوّد يُستقصى كل فترة فقط أثناء وجود نشاط على الموقع، حتى لا تُستهلك الكوتة
 * أثناء عدم وجود زوار. القيمة بالدقائق ويمكن تعطيلها بـ 0.
 */
function startPriceSampler(): void {
  const minutes = Number(process.env.HISTORY_SAMPLE_MINUTES ?? 10);
  if (!Number.isFinite(minutes) || minutes <= 0) return;
  const intervalMs = Math.max(1, minutes) * 60_000;

  const timer = setInterval(() => {
    if (msSinceLastPriceRequest() > 2 * intervalMs) return;
    void getMarketPrices();
  }, intervalMs);
  timer.unref();
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  const diagnostics: Diagnostics = runStartupChecks(dataDir());

  // خلف Nginx/Caddy: نثق ببروكسي واحد حتى يصل IP الحقيقي للـ rate limit والسجلات
  if (process.env.TRUST_PROXY !== "0") app.set("trust proxy", 1);

  applySecurity(app);
  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ limit: "256kb", extended: true }));

  // كل قراءة جديدة من المزوّد تُحفظ في السجل وتُقيَّم عليها التنبيهات
  onFreshReading(payload => {
    void recordSample(payload);
    void evaluateAlerts(payload);
  });

  app.get("/api/health", async (_req, res) => {
    const prices = getMarketPricesDebug();
    const history = await getHistoryStatus();
    res.set("Cache-Control", "no-store").json({
      status: diagnostics.dataDirWritable || !diagnostics.production ? "ok" : "degraded",
      uptimeSeconds: Math.round(process.uptime()),
      checks: {
        dataDirWritable: diagnostics.dataDirWritable,
        historyDir: historyDir(),
        publicOrigin: diagnostics.publicOrigin,
        trustProxy: app.get("trust proxy") ?? false,
      },
      prices: {
        providerConfigured: prices.providerConfigured,
        hasCachedReading: prices.hasCachedReading,
        cacheAgeSeconds: prices.cacheAgeSeconds,
        lastError: prices.lastError,
        failureCooldownSeconds: prices.failureCooldownSeconds,
      },
      history: { totalSamples: history.totalSamples, daysStored: history.daysStored, lastSampleAt: history.lastSampleAt },
      alerts: alertsStatus(),
    });
  });

  // ?refresh=1 يتجاهل الكاش الحديث (زر التحديث اليدوي) · ?debug=1 يضيف تشخيص المزوّد
  app.get("/api/market-prices", async (req, res) => {
    res.set("Cache-Control", "no-store");
    notePriceRequest();
    try {
      const payload = await getMarketPrices({ force: req.query.refresh === "1" });
      if (req.query.debug === "1") {
        res.json({ ...payload, debug: getMarketPricesDebug() });
        return;
      }
      res.json(payload);
    } catch (error) {
      console.error("[MarketPrices] request failed:", error);
      res.status(503).json({ error: "market-prices-unavailable" });
    }
  });

  // سجل الأسعار للشارتات: ?range=1d | 7d | 30d
  app.get("/api/market-prices/history", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const range = typeof req.query.range === "string" ? req.query.range : "1d";
      res.json(await getHistory(range));
    } catch (error) {
      console.error("[PriceHistory] request failed:", error);
      res.status(500).json({ error: "history-unavailable" });
    }
  });

  registerAlertRoutes(app);

  // SEO: يُولَّد وقت الطلب حتى يعمل مع أي دومين بدون إعادة بناء
  app.get("/robots.txt", (req, res) => {
    res.type("text/plain").set("Cache-Control", "public, max-age=3600").send(robotsTxt(req));
  });
  app.get("/sitemap.xml", (req, res) => {
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(sitemapXml(req));
  });

  if (isDevelopment) {
    // تحميل كسول: Vite وأدوات البناء موجودة في devDependencies فقط،
    // فلا يجب أن تظهر في استيرادات صورة الإنتاج.
    const { setupVite } = await import("./vite");
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");

  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on port ${port} (${isDevelopment ? "development" : "production"})`);
    startPriceSampler();
  });

  // إغلاق لطيف: نترك الطلبات الجارية تنتهي قبل الخروج (مهم مع Docker/Kubernetes)
  const shutdown = (signal: string) => {
    console.log(`[Server] ${signal} — إغلاق تدريجي...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

startServer().catch(error => {
  console.error(error);
  process.exit(1);
});
