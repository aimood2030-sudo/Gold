import { useCallback, useEffect, useState } from "react";

export type HistoryRange = "1d" | "7d" | "30d";

export type HistoryPoint = {
  t: number;
  k24: number | null;
  k21: number | null;
  k18: number | null;
  coin: number | null;
  usd: number | null;
};

export type HistorySeries = {
  range: HistoryRange;
  bucketMs: number;
  points: HistoryPoint[];
  sampleCount: number;
  firstAt: string | null;
  lastAt: string | null;
  sampleIntervalSeconds: number;
};

export type HistorySeriesKey = "k24" | "k21" | "k18" | "coin" | "usd";

const EMPTY: HistorySeries = {
  range: "1d",
  bucketMs: 3_600_000,
  points: [],
  sampleCount: 0,
  firstAt: null,
  lastAt: null,
  sampleIntervalSeconds: 0,
};

export function usePriceHistory(range: HistoryRange, refreshToken?: number) {
  const [series, setSeries] = useState<HistorySeries>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      try {
        const response = await fetch(`/api/market-prices/history?range=${range}`, { cache: "no-store", signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = (await response.json()) as HistorySeries;
        if (signal.aborted) return;
        setSeries(data);
        setError(null);
      } catch (cause) {
        if (signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "تعذر تحميل السجل");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [range]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, refreshToken]);

  return { series, loading, error };
}
