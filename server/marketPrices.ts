export type MarketPriceRow = {
  label: string;
  unit: string;
  sell: number;
  buy: number;
  change: number;
  up: boolean;
};

export type MarketPricesPayload = {
  updatedAt: string;
  source: "demo" | "global-screen";
  sourceLabel: string;
  gold: MarketPriceRow[];
  silver: MarketPriceRow[];
  currencies: MarketPriceRow[];
  premium: {
    local: number;
    global: number;
    gapPercent: number;
    ounceUsd: number;
    ounceEgp: number;
  };
};

const demoPrices: Omit<MarketPricesPayload, "updatedAt"> = {
  source: "demo",
  sourceLabel: "بيانات تجريبية — جاهزة للربط بالشاشة العالمية",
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
};

export function demoMarketPrices(): MarketPricesPayload {
  return { ...demoPrices, updatedAt: new Date().toISOString() };
}

function numberValue(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function readRow(prices: Record<string, unknown>, key: string, label: string, unit: string): MarketPriceRow | null {
  const raw = prices[key] as Record<string, unknown> | undefined;
  if (!raw) return null;
  const buy = numberValue(raw.buy);
  const sell = numberValue(raw.sell);
  if (buy === null || sell === null) return null;
  const change = numberValue(raw.change_percent) ?? numberValue(raw.change) ?? 0;
  return { label, unit, buy, sell, change: Math.abs(change), up: change >= 0 };
}

export async function fetchMarketPrices(): Promise<MarketPricesPayload> {
  const apiKey = process.env.DAHAB_ELYOUM_API_KEY;
  const baseUrl = process.env.DAHAB_ELYOUM_API_URL || "https://api.dahabelyoum.top";
  if (!apiKey) return demoMarketPrices();

  try {
    const request = async (path: string) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(`${baseUrl}${path}`, {
          signal: controller.signal,
          headers: { Accept: "application/json", "X-API-Key": apiKey },
        });
        if (!response.ok) throw new Error(`Dahab Elyoum returned ${response.status}`);
        return await response.json() as Record<string, unknown>;
      } finally {
        clearTimeout(timeout);
      }
    };

    const [goldResponse, silverResponse, currenciesResponse, worldResponse] = await Promise.all([
      request("/v1/gold"),
      request("/v1/silver"),
      request("/v1/currencies"),
      request("/v1/gold/world"),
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
    const worldData = worldResponse.data as Record<string, unknown>;
    const ounceUsd = numberValue(worldData?.ask) ?? numberValue(worldData?.bid) ?? numberValue(worldData?.price) ?? numberValue(worldData?.ounce_usd) ?? numberValue(worldData?.usd) ?? demoPrices.premium.ounceUsd;
    const localGold = gold.find(row => row.label === "عيار 21")?.sell ?? demoPrices.premium.local;
    if (gold.length < 4 || silver.length < 3 || currencies.length < 1) throw new Error("Dahab Elyoum response shape changed");
    const updatedAt = ((goldResponse.meta as Record<string, unknown>)?.updated_at as string | undefined) ?? new Date().toISOString();
    const usd = currencies.find(row => row.label === "دولار البنوك") ?? currencies[0];
    const ounceEgp = ounceUsd * (usd?.sell ?? 1);
    const globalGramEgp = ounceEgp / 31.1035;
    return {
      updatedAt,
      source: "global-screen",
      sourceLabel: "الذهب اليوم API — اتصال مباشر",
      gold,
      silver,
      currencies: [...currencies, { label: "دولار الصاغة", unit: "جنيه مصري", sell: usd.sell, buy: usd.buy, change: usd.change, up: usd.up }],
      premium: { local: localGold, global: globalGramEgp, gapPercent: Number((((localGold - globalGramEgp) / globalGramEgp) * 100).toFixed(2)), ounceUsd, ounceEgp },
    };
  } catch (error) {
    console.warn("[MarketPrices] Falling back to demo data:", error instanceof Error ? error.message : error);
    return demoMarketPrices();
  }
}
