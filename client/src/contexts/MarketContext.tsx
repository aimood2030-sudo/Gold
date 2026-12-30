import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  assemble,
  demoCore,
  fetchMarketData,
  type MarketData,
} from "@/lib/market";
import { useAlerts, type PriceAlert } from "@/hooks/useAlerts";

const AUTO_REFRESH_KEY = "aa.gold.autorefresh.v1";
const AUTO_REFRESH_MS = 60_000;

type MarketContextValue = {
  data: MarketData;
  refreshing: boolean;
  lastSyncedAt: number;
  autoRefresh: boolean;
  setAutoRefresh: (value: boolean) => void;
  refresh: () => Promise<void>;
  alerts: PriceAlert[];
  addAlert: (alert: Omit<PriceAlert, "id" | "createdAt" | "triggeredAt">) => PriceAlert;
  removeAlert: (id: string) => void;
  clearTriggered: () => void;
  priceOf: (rowId: string) => number | undefined;
};

const MarketContext = createContext<MarketContextValue | undefined>(undefined);

function initialData(): MarketData {
  return assemble({ ...demoCore, updatedAt: new Date().toISOString() });
}

function readAutoRefresh(): boolean {
  try {
    return localStorage.getItem(AUTO_REFRESH_KEY) !== "0";
  } catch {
    return true;
  }
}

export function MarketProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MarketData>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [autoRefresh, setAutoRefreshState] = useState(readAutoRefresh);
  const { alerts, addAlert, removeAlert, clearTriggered, checkAlerts } = useAlerts();
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const priceOf = useCallback(
    (rowId: string) => {
      const all = [...data.gold, ...data.silver, ...data.currencies];
      return all.find((row) => row.id === rowId)?.buy;
    },
    [data],
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await fetchMarketData();
      if (!mounted.current) return;
      setData(next);
      setLastSyncedAt(Date.now());
      const fired = checkAlerts((rowId) => {
        const all = [...next.gold, ...next.silver, ...next.currencies];
        return all.find((row) => row.id === rowId)?.buy;
      });
      for (const alert of fired) {
        toast.success(`تنبيه: ${alert.label} ${alert.direction === "above" ? "≥" : "≤"} ${alert.target}`, {
          description: `السعر الحالي ${priceOf(alert.rowId) ?? "—"} ج.م`,
        });
      }
    } catch {
      if (mounted.current) {
        toast.error("تعذر تحديث الأسعار — يتم عرض آخر قراءة متاحة");
      }
    } finally {
      if (mounted.current) setRefreshing(false);
    }
  }, [checkAlerts, priceOf]);

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => void refresh(), AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [autoRefresh, refresh]);

  const setAutoRefresh = useCallback((value: boolean) => {
    setAutoRefreshState(value);
    try {
      localStorage.setItem(AUTO_REFRESH_KEY, value ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const value = useMemo<MarketContextValue>(
    () => ({
      data,
      refreshing,
      lastSyncedAt,
      autoRefresh,
      setAutoRefresh,
      refresh,
      alerts,
      addAlert,
      removeAlert,
      clearTriggered,
      priceOf,
    }),
    [
      data,
      refreshing,
      lastSyncedAt,
      autoRefresh,
      setAutoRefresh,
      refresh,
      alerts,
      addAlert,
      removeAlert,
      clearTriggered,
      priceOf,
    ],
  );

  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket(): MarketContextValue {
  const context = useContext(MarketContext);
  if (!context) throw new Error("useMarket must be used within MarketProvider");
  return context;
}
