import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { getMarketPrices, getMarketPricesDebug } from "../marketPrices";

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => {
    const prices = getMarketPricesDebug();
    res.json({
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      prices: {
        providerConfigured: prices.providerConfigured,
        hasCachedReading: prices.hasCachedReading,
        cacheAgeSeconds: prices.cacheAgeSeconds,
        lastError: prices.lastError,
      },
    });
  });
  // ?refresh=1 يتجاهل الكاش الحديث (زر التحديث اليدوي)
  // ?debug=1 يضيف تشخيص المزوّد: هل المفتاح مضبوط، عمر الكاش، آخر خطأ
  app.get("/api/market-prices", async (req, res) => {
    res.set("Cache-Control", "no-store");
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
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
