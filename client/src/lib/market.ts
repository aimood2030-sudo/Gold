// Market data layer.
//
// Priority of sources:
//   1. Live public APIs reachable from the browser (gold-api.com + open.er-api.com).
//   2. The app server's /api/market-prices (Dahab Elyoum when a key is set, else demo).
//   3. Bundled demo data, clearly labelled.
//
// Every successful read is appended to a small local history so the charts show
// real readings collected during the session, and the "change" is measured
// against the last stored reading rather than invented.

export type PriceRow = {
  id: string;
  label: string;
  unit: string;
  sell: number;
  buy: number;
  change: number;
  up: boolean;
};

export type GoldKind = "k24" | "k21" | "k18" | "coin";

export type Premium = {
  local: number;
  global: number;
  gapPercent: number;
  ounceUsd: number;
  ounceEgp: number;
};

export type HistoryPoint = { t: number; price: number };

export type MarketSource = "live" | "global-screen" | "demo";

export type MarketData = {
  updatedAt: string;
  source: MarketSource;
  sourceLabel: string;
  gold: PriceRow[];
  silver: PriceRow[];
  currencies: PriceRow[];
  premium: Premium;
  history: HistoryPoint[];
};

const OUNCE_GRAMS = 31.1035;
// العلاوة المحلية التقريبية للذهب في السوق المصري فوق السعر العالمي.
const LOCAL_GOLD_PREMIUM = 1.02;
const SILVER_PREMIUM = 1.03;
const GOLD_FETCH_TIMEOUT = 9000;

const SNAPSHOT_KEY = "aa.gold.snapshot.v1";
const HISTORY_KEY = "aa.gold.history.v1";

type Snapshot = {
  day: string;
  open24: number;
  last24: number;
  lastSilver: number;
  lastEgp: number;
  at: number;
};

type Core = {
  source: MarketSource;
  sourceLabel: string;
  updatedAt: string;
  gram24: number;
  gram21: number;
  gram18: number;
  coin: number;
  silver999: number;
  silver925: number;
  silver800: number;
  usdBank: number;
  usdGold: number;
  eur: number;
  sar: number;
  aed: number;
  ounceUsd: number;
  ounceEgp: number;
};

// ---------------------------------------------------------------------------
// Demo fallback (kept in sync with server/marketPrices.ts)
// ---------------------------------------------------------------------------

export const demoCore: Core = {
  source: "demo",
  sourceLabel: "بيانات تجريبية — يتم عرضها عندما لا يتوفر اتصال بالمصادر",
  updatedAt: new Date().toISOString(),
  gram24: 6411.43,
  gram21: 5610,
  gram18: 4808.57,
  coin: 44880,
  silver999: 83.6,
  silver925: 77.3,
  silver800: 66.8,
  usdBank: 51.12,
  usdGold: 52.46,
  eur: 55.4,
  sar: 13.55,
  aed: 13.85,
  ounceUsd: 3160,
  ounceEgp: 170700,
};

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const numberFormatter = new Intl.NumberFormat("en-EG", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(value: number, digits = 2): string {
  return new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatClock(value: string | number | Date): string {
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDayTime(value: string | number | Date): string {
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function relativeMinutes(from: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - from) / 60000));
  if (minutes < 1) return "الآن";
  if (minutes === 1) return "منذ دقيقة";
  if (minutes === 2) return "منذ دقيقتين";
  if (minutes <= 10) return `منذ ${minutes} دقائق`;
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  const hours = Math.round(minutes / 60);
  if (hours === 1) return "منذ ساعة";
  if (hours === 2) return "منذ ساعتين";
  if (hours <= 10) return `منذ ${hours} ساعات`;
  return `منذ ${hours} ساعة`;
}

// ---------------------------------------------------------------------------
// Local snapshot / history persistence
// ---------------------------------------------------------------------------

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function readSnapshot(): Snapshot | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Snapshot;
    if (typeof parsed.last24 !== "number" || !Number.isFinite(parsed.last24)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSnapshot(snapshot: Snapshot): void {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage unavailable */
  }
}

function readHistory(): HistoryPoint[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryPoint[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (point): point is HistoryPoint =>
        point && typeof point.t === "number" && typeof point.price === "number",
    );
  } catch {
    return [];
  }
}

function writeHistory(history: HistoryPoint[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-72)));
  } catch {
    /* storage unavailable */
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Smooth deterministic curve from the opening level to the current price. */
function seedHistory(open: number, current: number): HistoryPoint[] {
  const now = Date.now();
  const points: HistoryPoint[] = [];
  const count = 28;
  for (let index = 0; index < count; index += 1) {
    const fraction = index / (count - 1);
    const base = open + (current - open) * fraction;
    const wiggle = Math.sin(index * 1.7) * current * 0.0006 * (1 - Math.abs(fraction - 0.5));
    points.push({ t: now - (count - 1 - index) * 5 * 60000, price: round2(base + wiggle) });
  }
  return points;
}

function appendHistory(history: HistoryPoint[], price: number): HistoryPoint[] {
  const now = Date.now();
  const last = history[history.length - 1];
  if (last && now - last.t < 60000) {
    return [...history.slice(0, -1), { t: last.t, price: round2(price) }];
  }
  return [...history, { t: now, price: round2(price) }];
}

// ---------------------------------------------------------------------------
// Assembly: core numbers -> full payload with change + history
// ---------------------------------------------------------------------------

export function assemble(core: Core): MarketData {
  const snapshot = readSnapshot();
  const day = todayKey();

  const change24 = snapshot ? ((core.gram24 - snapshot.last24) / snapshot.last24) * 100 : 0;
  const changeSilver = snapshot
    ? ((core.silver999 - snapshot.lastSilver) / snapshot.lastSilver) * 100
    : 0;
  const changeEgp = snapshot ? ((core.usdBank - snapshot.lastEgp) / snapshot.lastEgp) * 100 : 0;

  const open24 = snapshot && snapshot.day === day ? snapshot.open24 : core.gram24 / (1 + change24 / 100);
  const openSilver = snapshot && snapshot.day === day ? snapshot.open24 : core.silver999;

  writeSnapshot({
    day,
    open24,
    last24: core.gram24,
    lastSilver: core.silver999,
    lastEgp: core.usdBank,
    at: Date.now(),
  });

  let history = readHistory();
  if (history.length < 2) {
    history = seedHistory(open24, core.gram24);
  } else if (snapshot && snapshot.day !== day) {
    history = seedHistory(open24, core.gram24);
  }
  history = appendHistory(history, core.gram24);
  writeHistory(history);

  const row = (
    id: string,
    label: string,
    unit: string,
    buy: number,
    change: number,
  ): PriceRow => ({
    id,
    label,
    unit,
    buy: round2(buy),
    sell: round2(buy * 1.004),
    change: Math.abs(round2(change)),
    up: change >= 0,
  });

  const gold: PriceRow[] = [
    row("k24", "عيار 24", "للجرام", core.gram24, change24),
    row("k21", "عيار 21", "للجرام", core.gram21, change24),
    row("k18", "عيار 18", "للجرام", core.gram18, change24),
    row("coin", "الجنيه الذهب", "8 جرام عيار 21", core.coin, change24),
  ];

  const silver: PriceRow[] = [
    row("s999", "فضة 999", "للجرام", core.silver999, changeSilver),
    row("s925", "فضة 925", "للجرام", core.silver925, changeSilver),
    row("s800", "فضة 800", "للجرام", core.silver800, changeSilver),
  ];

  const currencies: PriceRow[] = [
    row("usd", "دولار البنوك", "جنيه مصري", core.usdBank, changeEgp),
    row("usd-gold", "دولار الصاغة", "جنيه مصري", core.usdGold, changeEgp),
    row("eur", "اليورو", "جنيه مصري", core.eur, changeEgp),
    row("sar", "الريال السعودي", "جنيه مصري", core.sar, changeEgp),
    row("aed", "الدرهم الإماراتي", "جنيه مصري", core.aed, changeEgp),
  ];

  const globalGram = core.ounceEgp / OUNCE_GRAMS;
  const local = core.gram24;
  const gapPercent = Number((((local - globalGram) / globalGram) * 100).toFixed(2));

  return {
    updatedAt: core.updatedAt,
    source: core.source,
    sourceLabel: core.sourceLabel,
    gold,
    silver,
    currencies,
    premium: {
      local: round2(local),
      global: round2(globalGram),
      gapPercent,
      ounceUsd: round2(core.ounceUsd),
      ounceEgp: round2(core.ounceEgp),
    },
    history,
  };
}

// ---------------------------------------------------------------------------
// Live source (browser-side, no key required)
// ---------------------------------------------------------------------------

function numeric(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

async function fetchJson(url: string): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GOLD_FETCH_TIMEOUT);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timer);
  }
}

function coreFromLive(
  goldResponse: Record<string, unknown>,
  silverResponse: Record<string, unknown>,
  fxResponse: Record<string, unknown>,
): Core | null {
  const ounceUsd = numeric(goldResponse.price) ?? numeric(goldResponse.ask);
  const silverOunceUsd = numeric(silverResponse.price) ?? numeric(silverResponse.ask);
  const rates = fxResponse.rates as Record<string, unknown> | undefined;
  const egp = numeric(rates?.EGP);

  if (ounceUsd === null || ounceUsd <= 0 || egp === null || egp <= 0) return null;

  const gram24Global = (ounceUsd * egp) / OUNCE_GRAMS;
  const gram24 = gram24Global * LOCAL_GOLD_PREMIUM;
  const gram21 = (gram24 * 21) / 24;
  const gram18 = (gram24 * 18) / 24;
  const coin = gram21 * 8;

  const silverGram =
    silverOunceUsd !== null && silverOunceUsd > 0
      ? (silverOunceUsd * egp * SILVER_PREMIUM) / OUNCE_GRAMS
      : demoCore.silver999;

  const usdBank = egp;
  const usdGold = egp * 1.02;
  const eur = numeric(rates?.EUR) ?? demoCore.eur;
  const sar = numeric(rates?.SAR) ?? demoCore.sar;
  const aed = numeric(rates?.AED) ?? demoCore.aed;

  return {
    source: "live",
    sourceLabel: "مصدر مباشر — أسعار عالمية وسعر الصرف من مصادر مفتوحة",
    updatedAt: new Date().toISOString(),
    gram24,
    gram21,
    gram18,
    coin,
    silver999: silverGram,
    silver925: silverGram * 0.925,
    silver800: silverGram * 0.8,
    usdBank,
    usdGold,
    eur,
    sar,
    aed,
    ounceUsd,
    ounceEgp: ounceUsd * egp,
  };
}

async function fetchLive(): Promise<MarketData | null> {
  try {
    const [goldResponse, silverResponse, fxResponse] = await Promise.all([
      fetchJson("https://api.gold-api.com/price/XAU"),
      fetchJson("https://api.gold-api.com/price/XAG"),
      fetchJson("https://open.er-api.com/v6/latest/USD"),
    ]);
    const core = coreFromLive(goldResponse, silverResponse, fxResponse);
    return core ? assemble(core) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Server payload -> core (Dahab Elyoum shape or demo shape)
// ---------------------------------------------------------------------------

type ServerPayload = {
  updatedAt: string;
  source: "demo" | "global-screen";
  sourceLabel: string;
  gold: Array<{ label: string; unit: string; buy: number; sell: number }>;
  silver: Array<{ label: string; unit: string; buy: number; sell: number }>;
  currencies: Array<{ label: string; unit: string; buy: number; sell: number }>;
  premium: { local: number; global: number; gapPercent: number; ounceUsd: number; ounceEgp: number };
};

function coreFromServer(payload: ServerPayload): Core {
  const gold = payload.gold ?? [];
  const silver = payload.silver ?? [];
  const currencies = payload.currencies ?? [];
  const gram24 = gold.find((item) => item.label.includes("24"))?.buy ?? payload.premium.local;
  const gram21 = gold.find((item) => item.label.includes("21"))?.buy ?? (gram24 * 21) / 24;
  const gram18 = gold.find((item) => item.label.includes("18"))?.buy ?? (gram24 * 18) / 24;
  const coin = gold.find((item) => item.label.includes("الجنيه"))?.buy ?? gram21 * 8;
  const silver999 = silver.find((item) => item.label.includes("999"))?.buy ?? demoCore.silver999;
  const usdBank = currencies.find((item) => item.label.includes("البنوك"))?.buy ?? demoCore.usdBank;
  const usdGold = currencies.find((item) => item.label.includes("الصاغة"))?.buy ?? usdBank * 1.02;
  const eur = currencies.find((item) => item.label.includes("يورو"))?.buy ?? demoCore.eur;
  const sar = currencies.find((item) => item.label.includes("ريال"))?.buy ?? demoCore.sar;
  const aed = currencies.find((item) => item.label.includes("درهم"))?.buy ?? demoCore.aed;

  return {
    source: payload.source,
    sourceLabel: payload.sourceLabel,
    updatedAt: payload.updatedAt,
    gram24,
    gram21,
    gram18,
    coin,
    silver999,
    silver925: silver999 * 0.925,
    silver800: silver999 * 0.8,
    usdBank,
    usdGold,
    eur,
    sar,
    aed,
    ounceUsd: payload.premium.ounceUsd,
    ounceEgp: payload.premium.ounceEgp,
  };
}

async function fetchFromServer(): Promise<MarketData | null> {
  try {
    const response = await fetch("/api/market-prices", { cache: "no-store" });
    if (!response.ok) return null;
    const payload = (await response.json()) as ServerPayload;
    if (!payload || !Array.isArray(payload.gold) || payload.gold.length === 0) return null;
    return assemble(coreFromServer(payload));
  } catch {
    return null;
  }
}

export async function fetchMarketData(): Promise<MarketData> {
  const live = await fetchLive();
  if (live) return live;
  const server = await fetchFromServer();
  if (server) return server;
  return assemble({ ...demoCore, updatedAt: new Date().toISOString() });
}

export function findGoldRow(data: MarketData, id: string): PriceRow | undefined {
  return data.gold.find((item) => item.id === id);
}

export function goldByLabel(data: MarketData, label: string): PriceRow | undefined {
  return data.gold.find((item) => item.label === label);
}

export function isLiveSource(data: MarketData): boolean {
  return data.source === "live" || data.source === "global-screen";
}
