/**
 * Shared contract for the market prices feed.
 *
 * Both sides import this module:
 * - `server/marketPrices.ts` builds the payload (provider fetch + cache + history).
 * - `client/src/hooks/useMarketPrices.ts` consumes it and drives the UI.
 *
 * Keeping the types, the demo fallback and the labels in one place means the
 * browser never drifts from the server when the provider changes shape.
 */

export type MarketPriceRow = {
  label: string;
  unit: string;
  /** سعر البيع للجمهور */
  sell: number;
  /** سعر الشراء من الجمهور */
  buy: number;
  /** نسبة التغير (قيمة مطلقة دائمًا) */
  change: number;
  up: boolean;
  /**
   * آخر نقاط سعرية حقيقية (الأقدم أولًا) تُستخدم للشارت الصغير.
   * تكون فاضية أو غير موجودة في أول دقائق تشغيل الخادم.
   */
  spark?: number[];
};

export type MarketPricesSource = "demo" | "dahab-elyoum";

export type MarketFreshnessStatus = "live" | "stale" | "demo";

export type MarketFreshness = {
  /** live = قراءة حديثة من المصدر، stale = آخر قراءة ناجحة قديمة، demo = بيانات تجريبية */
  status: MarketFreshnessStatus;
  /** عمر القراءة المعروضة بالثواني */
  cacheAgeSeconds: number;
  /** وقت آخر نجاح فعلي مع المصدر (ISO) */
  lastSuccessAt: string | null;
  provider: "dahab-elyoum" | "none";
  /** الفاصل الذي ينصح به الخادم للتحديث التلقائي في المتصفح */
  autoRefreshSeconds: number;
};

export type MarketPremium = {
  local: number;
  global: number;
  gapPercent: number;
  ounceUsd: number;
  ounceEgp: number;
};

export type MarketPricesPayload = {
  updatedAt: string;
  source: MarketPricesSource;
  sourceLabel: string;
  gold: MarketPriceRow[];
  silver: MarketPriceRow[];
  currencies: MarketPriceRow[];
  premium: MarketPremium;
  freshness: MarketFreshness;
};

export const OUNCE_GRAMS = 31.1035;

/** بيانات تجريبية آمنة: تُعرض عند غياب المفتاح أو فشل المصدر بدل صفحة فارغة. */
export const DEMO_PRICES = {
  gold: [
    { label: "عيار 24", unit: "للجرام", sell: 6411.43, buy: 6377.14, change: 0.84, up: true },
    { label: "عيار 21", unit: "للجرام", sell: 5610, buy: 5580, change: 0.62, up: true },
    { label: "عيار 18", unit: "للجرام", sell: 4808.57, buy: 4782.86, change: 0.41, up: true },
    { label: "الجنيه الذهب", unit: "8 جرام عيار 21", sell: 44880, buy: 44640, change: 0.62, up: true },
  ],
  silver: [
    { label: "فضة 999", unit: "للجرام", sell: 83.6, buy: 82.4, change: 0.28, up: true },
    { label: "فضة 925", unit: "للجرام", sell: 77.3, buy: 76.2, change: 0.18, up: true },
    { label: "فضة 800", unit: "للجرام", sell: 66.8, buy: 65.7, change: -0.09, up: false },
  ],
  currencies: [
    { label: "دولار البنوك", unit: "جنيه مصري", sell: 51.12, buy: 51.02, change: 0.04, up: true },
    { label: "دولار الصاغة", unit: "جنيه مصري", sell: 52.46, buy: 52.18, change: 0.31, up: true },
  ],
  premium: { local: 5610, global: 5485, gapPercent: 2.28, ounceUsd: 3160, ounceEgp: 170700 },
} satisfies {
  gold: MarketPriceRow[];
  silver: MarketPriceRow[];
  currencies: MarketPriceRow[];
  premium: MarketPremium;
};

export const DEMO_SOURCE_LABEL = "بيانات تجريبية — بانتظار اتصال مزوّد الأسعار";

/** وصف مختصر لكل حالة، يستخدمه الواجهة والشعارات. */
export const FRESHNESS_LABELS: Record<MarketFreshnessStatus, string> = {
  live: "متصل بالمصدر",
  stale: "آخر قراءة ناجحة",
  demo: "بيانات تجريبية",
};

export function demoMarketPrices(overrides: Partial<MarketFreshness> = {}): MarketPricesPayload {
  const autoRefreshSeconds = overrides.autoRefreshSeconds ?? 60;
  return {
    updatedAt: new Date().toISOString(),
    source: "demo",
    sourceLabel: DEMO_SOURCE_LABEL,
    gold: DEMO_PRICES.gold.map(row => ({ ...row })),
    silver: DEMO_PRICES.silver.map(row => ({ ...row })),
    currencies: DEMO_PRICES.currencies.map(row => ({ ...row })),
    premium: { ...DEMO_PRICES.premium },
    freshness: {
      status: "demo",
      cacheAgeSeconds: 0,
      lastSuccessAt: null,
      provider: "none",
      autoRefreshSeconds,
      ...overrides,
    },
  };
}
