import { demoMarketPrices } from "@shared/marketPrices";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getMarketPrices,
  getMarketPricesDebug,
  providerGapRemainingSeconds,
  resetMarketPricesForTests,
} from "./marketPrices";

type Fixture = Record<string, unknown>;

function buildFixture(goldSell = 6400): Fixture {
  return {
    "/v1/gold": {
      data: {
        prices: {
          k24: { sell: goldSell, buy: goldSell - 30, change_percent: 0.5 },
          k21: { sell: goldSell - 800, buy: goldSell - 830, change_percent: 0.42 },
          k18: { sell: goldSell - 1600, buy: goldSell - 1640, change_percent: 0.31 },
          coin: { sell: goldSell * 7, buy: goldSell * 6.9, change_percent: -0.12 },
        },
      },
      meta: { updated_at: "2026-12-29T09:00:00.000Z" },
    },
    "/v1/silver": {
      data: { prices: { s999: { sell: 84, buy: 82, change_percent: 0.2 }, s925: { sell: 78, buy: 76 }, s800: { sell: 67, buy: 65 } } },
    },
    "/v1/currencies": {
      data: {
        currencies: {
          USD: { sell: 51.2, buy: 51.1, change_percent: 0.05 },
          EUR: { sell: 55.4, buy: 55.1, change_percent: 0.1 },
          SAR: { sell: 13.6, buy: 13.5, change_percent: 0.02 },
          AED: { sell: 13.9, buy: 13.8, change_percent: 0.03 },
        },
      },
    },
    "/v1/gold/world": { data: { ask: 3160 } },
  };
}

/** يسمح بنداءات مزوّد متتالية في الاختبارات التي تختبر منطق المزوّد نفسه. */
function allowProviderBurst() {
  vi.stubEnv("PROVIDER_MIN_GAP_SECONDS", "0");
}

function mockProvider(fixture: Fixture) {
  const fetchMock = vi.fn(async (input: string | URL) => {
    const path = new URL(String(input)).pathname;
    const body = fixture[path];
    if (!body) return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function failingProvider() {
  const fetchMock = vi.fn(async () => {
    throw new Error("network down");
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("market prices provider", () => {
  beforeEach(() => {
    resetMarketPricesForTests();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetMarketPricesForTests();
  });

  it("returns clearly labelled demo data when no API key is configured", async () => {
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "");
    const fetchMock = mockProvider(buildFixture());

    const payload = await getMarketPrices();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(payload.source).toBe("demo");
    expect(payload.freshness.status).toBe("demo");
    expect(payload.freshness.provider).toBe("none");
    expect(payload.sourceLabel).toContain("مفتاح");
    expect(payload.gold).toHaveLength(demoMarketPrices().gold.length);
  });

  it("maps the provider payload into the shared contract", async () => {
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    mockProvider(buildFixture(6400));

    const payload = await getMarketPrices();

    expect(payload.source).toBe("dahab-elyoum");
    expect(payload.freshness.status).toBe("live");
    expect(payload.gold.map(row => row.label)).toEqual(["عيار 24", "عيار 21", "عيار 18", "الجنيه الذهب"]);
    expect(payload.gold[0]).toMatchObject({ sell: 6400, buy: 6370, up: true });
    // التغير السالب في المصدر يُحوّل إلى قيمة مطلقة + اتجاه هابط
    expect(payload.gold[3]).toMatchObject({ change: 0.12, up: false });
    expect(payload.silver).toHaveLength(3);
    expect(payload.currencies.map(row => row.label)).toContain("دولار الصاغة");
    expect(payload.premium.ounceUsd).toBe(3160);
    expect(payload.premium.ounceEgp).toBeCloseTo(3160 * 51.2, 5);
    expect(payload.premium.gapPercent).toBeGreaterThan(0);
    expect(payload.updatedAt).toBe("2026-12-29T09:00:00.000Z");
  });

  it("serves repeated requests from cache instead of hammering the provider", async () => {
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    const fetchMock = mockProvider(buildFixture());

    await getMarketPrices();
    await getMarketPrices();
    await getMarketPrices();

    // طلب واحد = 4 نداءات للمزوّد فقط، والباقي من الكاش
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(getMarketPricesDebug().providerRequests).toBe(1);
  });

  it("bypasses the cache when a manual refresh is requested", async () => {
    allowProviderBurst();
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    mockProvider(buildFixture());

    await getMarketPrices();
    await getMarketPrices({ force: true });

    expect(getMarketPricesDebug().providerRequests).toBe(2);
  });

  it("keeps the last good reading (stale) when the provider goes down", async () => {
    allowProviderBurst();
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    mockProvider(buildFixture(6400));
    const good = await getMarketPrices();

    failingProvider();
    const stale = await getMarketPrices({ force: true });

    expect(stale.source).toBe("dahab-elyoum");
    expect(stale.freshness.status).toBe("stale");
    expect(stale.gold[0].sell).toBe(good.gold[0].sell);
    expect(getMarketPricesDebug().lastError).toContain("network down");
  });

  it("falls back to demo data with an explicit message when it has nothing cached", async () => {
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    failingProvider();

    const payload = await getMarketPrices();

    expect(payload.source).toBe("demo");
    expect(payload.freshness.status).toBe("demo");
    expect(payload.sourceLabel).toContain("تعذر");
  });

  it("stops hammering a failing provider until the cooldown expires", async () => {
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    const fetchMock = failingProvider();

    const first = await getMarketPrices();
    const callsAfterFirstAttempt = fetchMock.mock.calls.length;
    const second = await getMarketPrices();

    expect(first.source).toBe("demo");
    expect(second.source).toBe("demo");
    expect(callsAfterFirstAttempt).toBeGreaterThan(0);
    // الطلب الثاني خلال مهلة التهدئة لا ينادي المزوّد إطلاقًا
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirstAttempt);
    expect(getMarketPricesDebug().failureCooldownSeconds).toBeGreaterThan(0);
    expect(getMarketPricesDebug().providerRequests).toBe(1);
  });

  it("backs off exponentially while the provider keeps failing", async () => {
    allowProviderBurst();
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    failingProvider();

    await getMarketPrices();
    const first = getMarketPricesDebug();
    expect(first.consecutiveFailures).toBe(1);
    expect(first.failureCooldownSeconds).toBeGreaterThan(0);

    // المحاولات القسرية تتجاوز التهدئة لكنها تزيدها للمرات القادمة
    await getMarketPrices({ force: true });
    await getMarketPrices({ force: true });
    const third = getMarketPricesDebug();

    expect(third.consecutiveFailures).toBe(3);
    expect(third.failureCooldownSeconds).toBeGreaterThanOrEqual(first.failureCooldownSeconds);
  });

  it("builds a real spark series from successive successful readings", async () => {
    allowProviderBurst();
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    mockProvider(buildFixture(6400));
    const first = await getMarketPrices();
    expect(first.gold[0].spark).toBeUndefined();

    mockProvider(buildFixture(6450));
    const second = await getMarketPrices({ force: true });

    expect(second.gold[0].spark).toEqual([6400, 6450]);
    // الفضة ما اتغيرتش، فنقطة واحدة لا تكفي لرسم شارت
    expect(second.silver[0].spark).toBeUndefined();
  });

  it("throttles manual refreshes inside the mandatory provider gap", async () => {
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    const fetchMock = mockProvider(buildFixture(6400));

    const first = await getMarketPrices();
    const throttled = await getMarketPrices({ force: true });

    // نفس قراءة المزوّد رغم طلب التحديث القسري
    expect(getMarketPricesDebug().providerRequests).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(throttled.freshness.status).toBe("stale");
    expect(throttled.gold[0].sell).toBe(first.gold[0].sell);
    expect(providerGapRemainingSeconds()).toBeGreaterThan(0);
  });

  it("allows a provider call again once the gap elapses", async () => {
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    vi.stubEnv("PROVIDER_MIN_GAP_SECONDS", "15");
    mockProvider(buildFixture(6400));
    await getMarketPrices();

    vi.useFakeTimers();
    try {
      vi.setSystemTime(Date.now() + 16_000);
      expect(providerGapRemainingSeconds()).toBe(0);
      mockProvider(buildFixture(6500));
      const refreshed = await getMarketPrices({ force: true });
      expect(getMarketPricesDebug().providerRequests).toBe(2);
      expect(refreshed.gold[0].sell).toBe(6500);
    } finally {
      vi.useRealTimers();
    }
  });

  it("orders sell above buy regardless of the provider's field naming", async () => {
    allowProviderBurst();
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    // المزوّد يسمّي السعرين من منظور العميل: sell أقل من buy
    mockProvider({
      "/v1/gold": {
        data: {
          prices: {
            k24: { sell: 6377, buy: 6400 },
            k21: { sell: 5580, buy: 5600 },
            k18: { sell: 4783, buy: 4800 },
            coin: { sell: 44640, buy: 44800 },
          },
        },
        meta: { updated_at: "2026-12-29T09:00:00.000Z" },
      },
      "/v1/silver": { data: { prices: { s999: { sell: 75.5, buy: 76.5 }, s925: { sell: 69.9, buy: 70.85 }, s800: { sell: 60.45, buy: 61.25 } } } },
      "/v1/currencies": { data: { currencies: { USD: { sell: 53.83, buy: 53.93 } } } },
      "/v1/gold/world": { data: { ask: 3591.5 } },
    });

    const payload = await getMarketPrices();

    expect(payload.gold[0]).toMatchObject({ sell: 6400, buy: 6377 });
    expect(payload.silver[0]).toMatchObject({ sell: 76.5, buy: 75.5 });
    expect(payload.currencies[0]).toMatchObject({ sell: 53.93, buy: 53.83 });
  });

  it("compares the local 21K gram with the global 21K gram, not 24K", async () => {
    allowProviderBurst();
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    mockProvider({
      ...buildFixture(6400),
      "/v1/gold/world": { data: { ask: 3591.5 } },
      "/v1/currencies": { data: { currencies: { USD: { sell: 53.93, buy: 53.83 } } } },
    });

    const payload = await getMarketPrices();
    const global24 = (3591.5 * 53.93) / 31.1035;
    const global21 = global24 * 0.875;
    const local21 = 5600; // من fixture: k21 sell

    expect(payload.premium.global).toBeCloseTo(global21, 2);
    expect(payload.premium.local).toBe(local21);
    expect(payload.premium.gapPercent).toBeCloseTo(((local21 - global21) / global21) * 100, 1);
  });

  it("derives the change percentage from our previous reading when the provider omits it", async () => {
    allowProviderBurst();
    vi.stubEnv("DAHAB_ELYOUM_API_KEY", "test-key");
    mockProvider(buildFixture(6400));
    await getMarketPrices();

    mockProvider({
      "/v1/gold": {
        data: {
          prices: {
            k24: { sell: 6464, buy: 6430 },
            k21: { sell: 5656, buy: 5620 },
            k18: { sell: 4840, buy: 4810 },
            coin: { sell: 45120, buy: 44860 },
          },
        },
        meta: { updated_at: "2026-12-29T09:05:00.000Z" },
      },
      "/v1/silver": { data: { prices: { s999: { sell: 84, buy: 82 }, s925: { sell: 78, buy: 76 }, s800: { sell: 67, buy: 65 } } } },
      "/v1/currencies": { data: { currencies: { USD: { sell: 51.2, buy: 51.1 } } } },
      "/v1/gold/world": { data: { ask: 3160 } },
    });
    const second = await getMarketPrices({ force: true });

    // 6400 → 6464 = +1.00%
    expect(second.gold[0].change).toBeCloseTo(1, 2);
    expect(second.gold[0].up).toBe(true);
  });
});
