import {
  DEMO_PRICES,
  OUNCE_GRAMS,
  demoMarketPrices,
  type MarketFreshnessStatus,
  type MarketPriceRow,
  type MarketPricesPayload,
} from "@shared/marketPrices";

/**
 * مزوّد الأسعار (الذهب اليوم) + طبقة كاش صغيرة تحمي الكوتة وتضمن إن الصفحة
 * ما تفضلش فاضية لو المزوّد وقع.
 *
 * السياسة:
 * - قراءة حديثة أقل من TTL → تخدم من الكاش بدون أي نداء خارجي.
 * - قراءة قديمة → تخدمها فورًا (stale) وتحدّث في الخلفية (single-flight).
 * - فشل المزوّد → نرجع آخر قراءة ناجحة، ولو مفيش، بيانات تجريبية واضحة.
 */

const DEFAULT_BASE_URL = "https://api.dahabelyoum.top";
const REQUEST_TIMEOUT_MS = 8_000;
const RETRY_DELAY_MS = 250;
const DEFAULT_TTL_SECONDS = 45;
const HISTORY_LIMIT = 30;
/** لا نسجّل نقطة جديدة إلا لو السعر اتغير أو عدّت المدة دي. */
const HISTORY_MIN_GAP_MS = 5 * 60 * 1000;
/** بعد فشل متكرر، نمنع «عاصفة» نداءات على مزوّد واقع: نتوقف عن المحاولة للمدة دي. */
const FAILURE_COOLDOWN_MS = 15_000;
/** أقصى تهدئة تصاعدية عند استمرار الفشل (10 دقائق). */
const MAX_FAILURE_COOLDOWN_MS = 10 * 60 * 1000;
/**
 * أقل فاصل بين أي قراءتين متتاليتين من المزوّد، مهما طلب العميل `?refresh=1`.
 * حماية مباشرة لكوتة المزوّد من أي بوت أو زر تحديث متكرر.
 */
const DEFAULT_PROVIDER_MIN_GAP_SECONDS = 15;
/** نقاء عيار 21 (875/1000) — للمقارنة العادلة مع الأوقية العالمية (عيار 24). */
const KARAT_21_PURITY = 0.875;
/** أقصى عدد طلبات مزوّد في الساعة (شبكة أمان إضافية للكوتة). */
const PROVIDER_HOURLY_LIMIT = 240;

type CacheState = {
  payload: MarketPricesPayload;
  fetchedAt: number;
  lastSuccessAt: number;
};

type Bucket = "gold" | "silver" | "currencies";

type ProviderSnapshot = Omit<MarketPricesPayload, "freshness">;

let cache: CacheState | null = null;
let inflight: Promise<CacheState | null> | null = null;
let lastError: string | null = null;
let lastFailureAt = 0;
let consecutiveFailures = 0;
let providerRequests = 0;
let providerFailures = 0;
let lastProviderStatus: number | null = null;

const history = new Map<string, number[]>();
const historyStamps = new Map<string, number>();

/** مستمعون يُبلَّغون بكل قراءة ناجحة جديدة (السجل السعري + تنبيهات الأسعار). */
type FreshListener = (payload: MarketPricesPayload) => void;
const freshListeners = new Set<FreshListener>();
let lastRequestAt = 0;
let lastProviderCallAt = 0;
let providerCallsThisHour: number[] = [];
/** آخر قراءة ناجحة لكل مؤشر — تُستخدم لحساب التغير لو المزوّد مابعتش نسبة. */
let previousSells = new Map<string, number>();

export function onFreshReading(listener: FreshListener): () => void {
  freshListeners.add(listener);
  return () => freshListeners.delete(listener);
}

/** لتتبع وجود نشاط فعلي على الموقع قبل استهلاك كوتة المزوّد. */
export function notePriceRequest(): void {
  lastRequestAt = Date.now();
}

export function msSinceLastPriceRequest(): number {
  return lastRequestAt ? Date.now() - lastRequestAt : Number.POSITIVE_INFINITY;
}

function notifyFresh(payload: MarketPricesPayload): void {
  for (const listener of freshListeners) {
    try {
      listener(payload);
    } catch (error) {
      console.warn("[MarketPrices] fresh listener failed:", error instanceof Error ? error.message : error);
    }
  }
}

function hasApiKey(): boolean {
  return Boolean(process.env.DAHAB_ELYOUM_API_KEY);
}

function baseUrl(): string {
  return (process.env.DAHAB_ELYOUM_API_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export function cacheTtlSeconds(): number {
  const raw = Number(process.env.MARKET_CACHE_TTL_SECONDS);
  if (!Number.isFinite(raw) || raw < 5) return DEFAULT_TTL_SECONDS;
  return Math.min(Math.round(raw), 600);
}

/** الفاصل اللي بننصح بيه المتصفح: مش أقل من 30 ثانية حتى لا يضرب الكاش بلا فايدة. */
export function autoRefreshSeconds(): number {
  return Math.max(30, cacheTtlSeconds());
}

export function providerMinGapSeconds(): number {
  const raw = Number(process.env.PROVIDER_MIN_GAP_SECONDS);
  if (!Number.isFinite(raw) || raw < 0) return DEFAULT_PROVIDER_MIN_GAP_SECONDS;
  return Math.min(Math.round(raw), 300);
}

function providerGapMs(): number {
  return providerMinGapSeconds() * 1000;
}

/** الثواني المتبقية قبل السماح بنداء جديد للمزوّد (0 = مسموح الآن). */
export function providerGapRemainingSeconds(): number {
  if (!lastProviderCallAt) return 0;
  const remaining = providerGapMs() - (Date.now() - lastProviderCallAt);
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

function hourlyBudgetLeft(now: number): number {
  providerCallsThisHour = providerCallsThisHour.filter(stamp => now - stamp < 60 * 60 * 1000);
  return PROVIDER_HOURLY_LIMIT - providerCallsThisHour.length;
}

/** حجز مكان لنداء مزوّد: يفشل لو الفاصل الزمني أو الحد الساعي لم يُستوفَ. */
function reserveProviderCall(): boolean {
  const now = Date.now();
  if (lastProviderCallAt && now - lastProviderCallAt < providerGapMs()) return false;
  if (hourlyBudgetLeft(now) <= 0) return false;
  lastProviderCallAt = now;
  providerCallsThisHour.push(now);
  return true;
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function numberValue(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * المزوّد يسمّي السعرين من منظور العميل (sell = سعر بيع العميل للذهب، buy = سعر شرائه)،
 * أو قد يعطينا bid/ask. موقعنا يعرض من منظور المحل: «سعر البيع للجمهور» دائمًا أعلى من
 * «سعر الشراء من الجمهور». لذلك نرتّب القيمتين: الأعلى = sell، الأقل = buy.
 */
function readRow(prices: Record<string, unknown>, key: string, label: string, unit: string): MarketPriceRow | null {
  const raw = prices[key] as Record<string, unknown> | undefined;
  if (!raw) return null;
  const first = numberValue(raw.sell) ?? numberValue(raw.ask);
  const second = numberValue(raw.buy) ?? numberValue(raw.bid);
  if (first === null || second === null) return null;
  const sell = Math.max(first, second);
  const buy = Math.min(first, second);
  const change =
    numberValue(raw.change_percent) ??
    numberValue(raw.changePercent) ??
    numberValue(raw.percent_change) ??
    numberValue(raw.daily_change_percent) ??
    numberValue(raw.change) ??
    numberValue(raw.pct) ??
    0;
  return { label, unit, buy, sell, change: Math.abs(change), up: change >= 0 };
}

async function requestJson(path: string, apiKey: string): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl()}${path}`, {
      signal: controller.signal,
      headers: { Accept: "application/json", "X-API-Key": apiKey },
    });
    lastProviderStatus = response.status;
    if (!response.ok) throw new Error(`Dahab Elyoum returned ${response.status} on ${path}`);
    return (await response.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

/** محاولة + إعادة محاولة واحدة للأخطاء المؤقتة (5xx، network، timeout). */
async function requestJsonWithRetry(path: string, apiKey: string): Promise<Record<string, unknown>> {
  try {
    return await requestJson(path, apiKey);
  } catch (error) {
    const retryable = !lastProviderStatus || lastProviderStatus >= 500 || lastProviderStatus === 429;
    if (!retryable) throw error;
    await sleep(RETRY_DELAY_MS);
    return requestJson(path, apiKey);
  }
}

function recordHistory(bucket: Bucket, rows: MarketPriceRow[], at: number): void {
  for (const row of rows) {
    const key = `${bucket}|${row.label}`;
    const points = history.get(key) ?? [];
    const lastPoint = points[points.length - 1];
    const lastStamp = historyStamps.get(key) ?? 0;
    if (lastPoint === row.sell && at - lastStamp < HISTORY_MIN_GAP_MS) continue;
    points.push(row.sell);
    history.set(key, points.slice(-HISTORY_LIMIT));
    historyStamps.set(key, at);
  }
}

function withSpark(bucket: Bucket, rows: MarketPriceRow[]): MarketPriceRow[] {
  return rows.map(row => {
    const points = history.get(`${bucket}|${row.label}`);
    return points && points.length > 1 ? { ...row, spark: [...points] } : { ...row };
  });
}

async function fetchFromProvider(): Promise<ProviderSnapshot> {
  const apiKey = process.env.DAHAB_ELYOUM_API_KEY;
  if (!apiKey) throw new Error("DAHAB_ELYOUM_API_KEY is not configured");
  providerRequests += 1;

  const [goldResponse, silverResponse, currenciesResponse, worldResponse] = await Promise.all([
    requestJsonWithRetry("/v1/gold", apiKey),
    requestJsonWithRetry("/v1/silver", apiKey),
    requestJsonWithRetry("/v1/currencies", apiKey),
    requestJsonWithRetry("/v1/gold/world", apiKey),
  ]);

  const goldPrices = (goldResponse.data as Record<string, unknown>)?.prices as Record<string, unknown> | undefined;
  const silverPrices = (silverResponse.data as Record<string, unknown>)?.prices as Record<string, unknown> | undefined;
  const currencyPrices = (currenciesResponse.data as Record<string, unknown>)?.currencies as Record<string, unknown> | undefined;
  if (!goldPrices || !silverPrices || !currencyPrices) throw new Error("Dahab Elyoum response is missing prices");

  const gold = [
    readRow(goldPrices, "k24", "عيار 24", "للجرام"),
    readRow(goldPrices, "k21", "عيار 21", "للجرام"),
    readRow(goldPrices, "k18", "عيار 18", "للجرام"),
    readRow(goldPrices, "coin", "الجنيه الذهب", "8 جرام عيار 21"),
  ].filter((row): row is MarketPriceRow => row !== null);

  const silver = [
    readRow(silverPrices, "s999", "فضة 999", "للجرام"),
    readRow(silverPrices, "s925", "فضة 925", "للجرام"),
    readRow(silverPrices, "s800", "فضة 800", "للجرام"),
  ].filter((row): row is MarketPriceRow => row !== null);

  const currencies = [
    readRow(currencyPrices, "USD", "دولار البنوك", "جنيه مصري"),
    readRow(currencyPrices, "EUR", "اليورو", "جنيه مصري"),
    readRow(currencyPrices, "SAR", "الريال السعودي", "جنيه مصري"),
    readRow(currencyPrices, "AED", "الدرهم الإماراتي", "جنيه مصري"),
  ].filter((row): row is MarketPriceRow => row !== null);

  if (gold.length < 4 || silver.length < 3 || currencies.length < 1) {
    throw new Error("Dahab Elyoum response shape changed");
  }

  const worldData = (worldResponse.data ?? {}) as Record<string, unknown>;
  const ounceUsd =
    numberValue(worldData.ask) ??
    numberValue(worldData.bid) ??
    numberValue(worldData.price) ??
    numberValue(worldData.ounce_usd) ??
    numberValue(worldData.usd) ??
    DEMO_PRICES.premium.ounceUsd;

  const usd = currencies.find(row => row.label === "دولار البنوك") ?? currencies[0];
  const localGold = gold.find(row => row.label === "عيار 21")?.sell ?? DEMO_PRICES.premium.local;
  const ounceEgp = ounceUsd * (usd?.sell ?? 1);
  // المقارنة لازم تكون بنفس العيار: الأوقية عالميًا عيار 24، والمحلي هنا عيار 21
  const globalGram24Egp = ounceEgp / OUNCE_GRAMS;
  const globalGramEgp = globalGram24Egp * KARAT_21_PURITY;
  const gapPercent = globalGramEgp > 0 ? Number((((localGold - globalGramEgp) / globalGramEgp) * 100).toFixed(2)) : 0;

  const meta = (goldResponse.meta ?? {}) as Record<string, unknown>;
  const providerUpdatedAt = typeof meta.updated_at === "string" ? new Date(meta.updated_at) : null;
  const updatedAt = providerUpdatedAt && !Number.isNaN(providerUpdatedAt.getTime()) ? providerUpdatedAt.toISOString() : new Date().toISOString();

  // لو المزوّد مابعتش نسبة تغير، نحسبها من قراءتنا الناجحة السابقة (حركة حقيقية مش مُختلقة)
  const withChange = (rows: MarketPriceRow[], bucket: string): MarketPriceRow[] =>
    rows.map(row => {
      const key = `${bucket}|${row.label}`;
      const previous = previousSells.get(key);
      const known = row.change !== 0;
      const computed = previous && previous > 0 ? Number((((row.sell - previous) / previous) * 100).toFixed(2)) : 0;
      const change = known ? row.change : Math.abs(computed);
      const up = known ? row.up : computed >= 0;
      return { ...row, change, up };
    });

  const goldWithChange = withChange(gold, "gold");
  const silverWithChange = withChange(silver, "silver");
  const currenciesWithChange = withChange(currencies, "currencies");
  for (const [bucket, rows] of [
    ["gold", goldWithChange],
    ["silver", silverWithChange],
    ["currencies", currenciesWithChange],
  ] as const) {
    for (const row of rows) previousSells.set(`${bucket}|${row.label}`, row.sell);
  }

  return {
    updatedAt,
    source: "dahab-elyoum",
    sourceLabel: "الذهب اليوم API — اتصال مباشر",
    gold: goldWithChange,
    silver: silverWithChange,
    currencies: [
      ...currenciesWithChange,
      {
        label: "دولار الصاغة",
        unit: "جنيه مصري",
        sell: usd.sell,
        buy: usd.buy,
        change: usd.change,
        up: usd.up,
      },
    ],
    premium: { local: localGold, global: globalGramEgp, gapPercent, ounceUsd, ounceEgp },
  };
}

async function revalidate(): Promise<CacheState | null> {
  if (inflight) return inflight;
  // لا نبدأ إلا بعد استحقاق الفاصل الزمني والحد الساعي (النداء يتخطى الكاش فقط، لا الحماية)
  if (!reserveProviderCall()) return cache;
  inflight = (async (): Promise<CacheState | null> => {
    try {
      const snapshot = await fetchFromProvider();
      const now = Date.now();
      recordHistory("gold", snapshot.gold, now);
      recordHistory("silver", snapshot.silver, now);
      recordHistory("currencies", snapshot.currencies, now);
      cache = {
        payload: { ...snapshot, freshness: freshnessFor(now, now, "live") },
        fetchedAt: now,
        lastSuccessAt: now,
      };
      lastError = null;
      lastFailureAt = 0;
      consecutiveFailures = 0;
      notifyFresh(cache.payload);
      return cache;
    } catch (error) {
      providerFailures += 1;
      consecutiveFailures += 1;
      lastFailureAt = Date.now();
      lastError = error instanceof Error ? error.message : String(error);
      // نتجنب إغراق السجل: أول فشل ثم كل 10 محاولات
      if (consecutiveFailures === 1 || consecutiveFailures % 10 === 0) {
        console.warn(`[MarketPrices] provider refresh failed (x${consecutiveFailures}):`, lastError);
      }
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function freshnessFor(fetchedAt: number, lastSuccessAt: number, status: MarketFreshnessStatus) {
  return {
    status,
    cacheAgeSeconds: Math.max(0, Math.round((Date.now() - fetchedAt) / 1000)),
    lastSuccessAt: new Date(lastSuccessAt).toISOString(),
    provider: "dahab-elyoum" as const,
    autoRefreshSeconds: autoRefreshSeconds(),
  };
}

function decorate(state: CacheState, status: MarketFreshnessStatus): MarketPricesPayload {
  const { payload } = state;
  return {
    ...payload,
    gold: withSpark("gold", payload.gold),
    silver: withSpark("silver", payload.silver),
    currencies: withSpark("currencies", payload.currencies),
    freshness: freshnessFor(state.fetchedAt, state.lastSuccessAt, status),
  };
}

function demoFallback(reason: "unconfigured" | "unavailable"): MarketPricesPayload {
  return demoMarketPrices({
    status: "demo",
    provider: reason === "unconfigured" ? "none" : "dahab-elyoum",
    lastSuccessAt: cache ? new Date(cache.lastSuccessAt).toISOString() : null,
    autoRefreshSeconds: autoRefreshSeconds(),
  });
}

export type GetMarketPricesOptions = {
  /** تجاهل الكاش الحديث واطلب قراءة جديدة الآن (زر التحديث اليدوي). */
  force?: boolean;
};

/** تهدئة تصاعدية: 15 ث → 30 → 60 … بحد أقصى 10 دقائق. */
export function failureBackoffMs(): number {
  const exponent = Math.min(6, Math.max(0, consecutiveFailures - 1));
  return Math.min(MAX_FAILURE_COOLDOWN_MS, FAILURE_COOLDOWN_MS * 2 ** exponent);
}

function inFailureCooldown(): boolean {
  return lastFailureAt > 0 && Date.now() - lastFailureAt < failureBackoffMs();
}

export async function getMarketPrices(options: GetMarketPricesOptions = {}): Promise<MarketPricesPayload> {
  if (!hasApiKey()) {
    const payload = demoFallback("unconfigured");
    return { ...payload, sourceLabel: "بيانات تجريبية — أضف مفتاح الذهب اليوم لتشغيل الأسعار الحقيقية" };
  }

  const ttl = cacheTtlSeconds() * 1000;
  const age = cache ? Date.now() - cache.fetchedAt : Infinity;

  if (cache && !options.force && age < ttl) return decorate(cache, "live");

  // مزوّد واقع حديثًا: لا نعيد المحاولة في كل طلب (الزر اليدوي يتجاوز المهلة).
  if (inFailureCooldown() && !options.force) {
    if (cache) return decorate(cache, "stale");
    const payload = demoFallback("unavailable");
    return { ...payload, sourceLabel: "تعذر الاتصال بمزوّد الأسعار — تُعرض بيانات تجريبية" };
  }

  // حتى مع ?refresh=1: لا نداء مزوّد قبل انتهاء الفاصل الزمني أو نفاد الحد الساعي
  if (providerGapRemainingSeconds() > 0 || hourlyBudgetLeft(Date.now()) <= 0) {
    if (cache) return decorate(cache, "stale");
    return { ...demoFallback("unavailable"), sourceLabel: "الأسعار قيد التحديث — أعد المحاولة بعد لحظات" };
  }

  if (cache) {
    // عندنا بيانات صالحة للعرض: نخدمها فورًا ونحدّث في الخلفية بدون تعطيل المستخدم.
    const pending = revalidate();
    if (options.force) {
      const refreshed = await pending;
      if (refreshed) return decorate(refreshed, "live");
    } else {
      void pending;
    }
    return decorate(cache, "stale");
  }

  const first = await revalidate();
  if (first) return decorate(first, "live");

  const payload = demoFallback("unavailable");
  return { ...payload, sourceLabel: "تعذر الاتصال بمزوّد الأسعار — تُعرض بيانات تجريبية" };
}

export type MarketPricesDebug = {
  providerConfigured: boolean;
  providerBaseUrl: string;
  cacheTtlSeconds: number;
  hasCachedReading: boolean;
  cacheAgeSeconds: number | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  lastProviderStatus: number | null;
  providerRequests: number;
  providerFailures: number;
  historyPoints: number;
  /** الثواني المتبقية قبل السماح بمحاولة جديدة بعد فشل متكرر (0 = لا يوجد توقف) */
  failureCooldownSeconds: number;
  consecutiveFailures: number;
  /** أقل فاصل مسموح بين قراءتين من المزوّد */
  providerMinGapSeconds: number;
  /** الثواني المتبقية قبل السماح بنداء مزوّد جديد */
  providerGapRemainingSeconds: number;
  /** عدد نداءات المزوّد في آخر ساعة (الحد 240) */
  providerCallsLastHour: number;
};

export function getMarketPricesDebug(): MarketPricesDebug {
  return {
    providerConfigured: hasApiKey(),
    providerBaseUrl: baseUrl(),
    cacheTtlSeconds: cacheTtlSeconds(),
    hasCachedReading: Boolean(cache),
    cacheAgeSeconds: cache ? Math.max(0, Math.round((Date.now() - cache.fetchedAt) / 1000)) : null,
    lastSuccessAt: cache ? new Date(cache.lastSuccessAt).toISOString() : null,
    lastError,
    lastProviderStatus,
    providerRequests,
    providerFailures,
    historyPoints: [...history.values()].reduce((total, points) => total + points.length, 0),
    failureCooldownSeconds:
      lastFailureAt > 0 && inFailureCooldown() ? Math.max(0, Math.ceil((failureBackoffMs() - (Date.now() - lastFailureAt)) / 1000)) : 0,
    consecutiveFailures,
    providerMinGapSeconds: providerMinGapSeconds(),
    providerGapRemainingSeconds: providerGapRemainingSeconds(),
    providerCallsLastHour: PROVIDER_HOURLY_LIMIT - hourlyBudgetLeft(Date.now()),
  };
}

/** يُستخدم في الاختبارات فقط لتصفير حالة المزوّد والكاش. */
export function resetMarketPricesForTests(): void {
  cache = null;
  inflight = null;
  lastError = null;
  lastFailureAt = 0;
  lastRequestAt = 0;
  lastProviderCallAt = 0;
  providerCallsThisHour = [];
  previousSells = new Map();
  consecutiveFailures = 0;
  providerRequests = 0;
  providerFailures = 0;
  lastProviderStatus = null;
  history.clear();
  historyStamps.clear();
}
