import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { alertsStatus, evaluateAlerts, registerAlertRoutes } from "../alerts";
import { getHistory, getHistoryStatus, recordSample } from "../priceHistory";
import { getMarketPrices, getMarketPricesDebug, msSinceLastPriceRequest, notePriceRequest, onFreshReading } from "../marketPrices";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { serveStatic, setupVite } from "./vite";

/**
 * المزوّد يتحقق كل فترة فقط إذا كان فيه نشاط على الموقع، حتى لا نستهلك الكوتة
 * أثناء عدم وجود زوار. القيمة بالدقائق ويمكن تعطيلها بـ 0.
 */
function startPriceSampler(): void {
  const minutes = Number(process.env.HISTORY_SAMPLE_MINUTES ?? 10);
  if (!Number.isFinite(minutes) || minutes <= 0) return;
  const intervalMs = Math.max(1, minutes) * 60_000;

  const timer = setInterval(() => {
    // لا نشاط في آخر دورتين → لا داعي لنداء المزوّد
    if (msSinceLastPriceRequest() > 2 * intervalMs) return;
    void getMarketPrices();
  }, intervalMs);
  timer.unref();
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ limit: "1mb", extended: true }));

  // كل قراءة جديدة من المزوّد تُسجَّل في السجل وتُقيَّم عليها تنبيهات الأسعار
  onFreshReading(payload => {
    void recordSample(payload);
    void evaluateAlerts(payload);
  });

  app.get("/api/health", async (_req, res) => {
    const prices = getMarketPricesDebug();
    const history = await getHistoryStatus();
    res.json({
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      prices: {
        providerConfigured: prices.providerConfigured,
        hasCachedReading: prices.hasCachedReading,
        cacheAgeSeconds: prices.cacheAgeSeconds,
        lastError: prices.lastError,
      },
      history: { totalSamples: history.totalSamples, lastSampleAt: history.lastSampleAt },
      alerts: alertsStatus(),
    });
  });

  // ?refresh=1 يتجاهل الكاش الحديث (زر التحديث اليدوي)
  // ?debug=1 يضيف تشخيص المزوّد: هل المفتاح مضبوط، عمر الكاش، آخر خطأ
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

  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on port ${port}`);
    startPriceSampler();
  });
}

startServer().catch(error => { console.error(error); process.exit(1); });
