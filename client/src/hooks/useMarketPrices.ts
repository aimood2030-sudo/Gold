import { demoMarketPrices, type MarketPricesPayload } from "@shared/marketPrices";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const STORAGE_KEY = "abdullahgold:auto-refresh";
const FALLBACK_INTERVAL_SECONDS = 60;

function readAutoRefreshPreference(): boolean {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === null ? true : saved === "1";
  } catch {
    return true;
  }
}

function saveAutoRefreshPreference(value: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    /* التخزين الممنوع ما يكسرش الصفحة */
  }
}

export type UseMarketPricesResult = {
  prices: MarketPricesPayload;
  /** أول تحميل فقط — تُستخدم لهيكل التحميل */
  loading: boolean;
  /** تحديث جارٍ (يدوي أو تلقائي) بعد أول تحميل */
  refreshing: boolean;
  error: string | null;
  lastFetchedAt: number | null;
  autoRefresh: boolean;
  setAutoRefresh: (value: boolean) => void;
  refresh: () => void;
};

/**
 * يجيب الأسعار من `/api/market-prices`، ويحدّثها تلقائيًا كل المدة اللي
 * يوصي بها الخادم، ويتوقف عن الطلب لما التاب يكون في الخلفية.
 */
export function useMarketPrices(): UseMarketPricesResult {
  const [prices, setPrices] = useState<MarketPricesPayload>(() => demoMarketPrices());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);
  const [autoRefresh, setAutoRefreshState] = useState(readAutoRefreshPreference);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const load = useCallback(async (force = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRefreshing(true);

    try {
      const response = await fetch(`/api/market-prices${force ? "?refresh=1" : ""}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (response.headers.get("X-Refresh-Throttled") === "1") {
        const seconds = Number(response.headers.get("Retry-After") || "0") || 0;
        toast.info(`الأسعار محدّثة للتو — جرّب التحديث بعد ${seconds || 15} ثانية`, { id: "refresh-throttled" });
      }
      const payload = (await response.json()) as MarketPricesPayload;
      if (!mountedRef.current || controller.signal.aborted) return;
      setPrices(payload);
      setError(null);
      setLastFetchedAt(Date.now());
    } catch (cause) {
      if (controller.signal.aborted || !mountedRef.current) return;
      setError(cause instanceof Error ? cause.message : "تعذر تحميل الأسعار");
    } finally {
      if (mountedRef.current && !controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, [load]);

  // التحديث التلقائي: يتخطى الطلب لو التاب مخفي، ويعوّض عند الرجوع.
  useEffect(() => {
    if (!autoRefresh) return;
    const intervalSeconds = prices.freshness.autoRefreshSeconds || FALLBACK_INTERVAL_SECONDS;
    const intervalMs = Math.max(30, intervalSeconds) * 1000;
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [autoRefresh, prices.freshness.autoRefreshSeconds, load]);

  const setAutoRefresh = useCallback((value: boolean) => {
    setAutoRefreshState(value);
    saveAutoRefreshPreference(value);
  }, []);

  const refresh = useCallback(() => {
    void load(true);
  }, [load]);

  return { prices, loading, refreshing, error, lastFetchedAt, autoRefresh, setAutoRefresh, refresh };
}
