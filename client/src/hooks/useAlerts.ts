import { useCallback, useEffect, useState } from "react";

export type PriceAlert = {
  id: string;
  rowId: string;
  label: string;
  direction: "above" | "below";
  target: number;
  createdAt: number;
  triggeredAt: number | null;
};

const STORAGE_KEY = "aa.gold.alerts.v1";

function readAlerts(): PriceAlert[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PriceAlert[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((alert) => alert && typeof alert.target === "number");
  } catch {
    return [];
  }
}

function writeAlerts(alerts: PriceAlert[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  } catch {
    /* storage unavailable */
  }
}

export function useAlerts() {
  const [alerts, setAlerts] = useState<PriceAlert[]>(readAlerts);

  useEffect(() => {
    writeAlerts(alerts);
  }, [alerts]);

  const addAlert = useCallback((alert: Omit<PriceAlert, "id" | "createdAt" | "triggeredAt">) => {
    const entry: PriceAlert = {
      ...alert,
      id: `alert-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
      createdAt: Date.now(),
      triggeredAt: null,
    };
    setAlerts((current) => [entry, ...current]);
    return entry;
  }, []);

  const removeAlert = useCallback((id: string) => {
    setAlerts((current) => current.filter((alert) => alert.id !== id));
  }, []);

  const clearTriggered = useCallback(() => {
    setAlerts((current) => current.filter((alert) => alert.triggeredAt === null));
  }, []);

  /** Mark matching alerts as triggered; returns the ones that fired this call. */
  const checkAlerts = useCallback((priceOf: (rowId: string) => number | undefined) => {
    const fired: PriceAlert[] = [];
    setAlerts((current) => {
      let changed = false;
      const next = current.map((alert) => {
        if (alert.triggeredAt !== null) return alert;
        const price = priceOf(alert.rowId);
        if (price === undefined) return alert;
        const hit =
          alert.direction === "above" ? price >= alert.target : price <= alert.target;
        if (!hit) return alert;
        changed = true;
        const triggered = { ...alert, triggeredAt: Date.now() };
        fired.push(triggered);
        return triggered;
      });
      return changed ? next : current;
    });
    return fired;
  }, []);

  return { alerts, addAlert, removeAlert, clearTriggered, checkAlerts };
}
