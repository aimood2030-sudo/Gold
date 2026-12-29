import type { MarketPriceRow } from "@shared/marketPrices";
import { BellRing, BellOff, Loader2, Send, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "abdullahgold:alert-id";

type Direction = "above" | "below";
type Rule = { label: string; direction: Direction; target: number };

type ApiConfig = { enabled: boolean; publicKey: string | null };

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}

function readStoredId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeId(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* التخزين الممنوع لا يكسر الصفحة */
  }
}

const numberFormatter = new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 });

export function AlertPanel({ priceRows }: { priceRows: MarketPriceRow[] }) {
  const [supported, setSupported] = useState(true);
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [label, setLabel] = useState("عيار 21");
  const [direction, setDirection] = useState<Direction>("above");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const currentPrice = useMemo(
    () => priceRows.find(row => row.label === label)?.sell ?? null,
    [priceRows, label]
  );

  useEffect(() => {
    const ok = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
    setSupported(ok);
    const stored = readStoredId();
    if (!stored) return;
    setSubscriptionId(stored);
    fetch(`/api/alerts/${stored}`)
      .then(response => (response.ok ? (response.json() as Promise<{ rules: Rule[] }>) : null))
      .then(data => {
        if (data) setRules(data.rules);
        else storeId(null);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (currentPrice !== null && target === "") setTarget(String(Math.round(currentPrice)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPrice]);

  const persistRules = useCallback(
    async (id: string, next: Rule[]) => {
      const response = await fetch(`/api/alerts/${id}/rules`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules: next }),
      });
      if (!response.ok) throw new Error("rules-failed");
      setRules(next);
    },
    []
  );

  const enable = useCallback(async (): Promise<string | null> => {
    if (!supported) return null;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setMessage({ kind: "error", text: "المتصفح رفض إذن الإشعارات. فعّلها من إعدادات الموقع ثم جرّب تاني." });
      return null;
    }

    const config = (await fetch("/api/alerts/config").then(response => response.json())) as ApiConfig;
    if (!config.publicKey) {
      setMessage({ kind: "error", text: "التنبيهات غير مهيأة على الخادم (مفاتيح VAPID)." });
      return null;
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.publicKey) as BufferSource,
      }));

    const response = await fetch("/api/alerts/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint, keys: subscription.toJSON().keys, rules: [] }),
    });
    if (!response.ok) {
      setMessage({ kind: "error", text: "تعذر تسجيل الجهاز في التنبيهات." });
      return null;
    }
    const data = (await response.json()) as { id: string; rules: Rule[] };
    storeId(data.id);
    setSubscriptionId(data.id);
    setRules(data.rules);
    setMessage({ kind: "ok", text: "تم تفعيل التنبيهات على هذا الجهاز." });
    return data.id;
  }, [supported]);

  const addRule = useCallback(async () => {
    const value = Number(target);
    if (!Number.isFinite(value) || value <= 0) {
      setMessage({ kind: "error", text: "اكتب سعرًا صحيحًا للتنبيه." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const id = subscriptionId ?? (await enable());
      if (!id) return;
      const next = [...rules.filter(rule => !(rule.label === label && rule.direction === direction)), { label, direction, target: value }];
      await persistRules(id, next);
      setMessage({ kind: "ok", text: "تم حفظ التنبيه. هيوصلك إشعار لما السعر يوصل الهدف." });
    } catch {
      setMessage({ kind: "error", text: "تعذر حفظ التنبيه — جرّب تاني." });
    } finally {
      setBusy(false);
    }
  }, [target, subscriptionId, enable, rules, label, direction, persistRules]);

  const removeRule = useCallback(
    async (rule: Rule) => {
      if (!subscriptionId) return;
      setBusy(true);
      try {
        await persistRules(subscriptionId, rules.filter(item => item !== rule));
      } catch {
        setMessage({ kind: "error", text: "تعذر حذف التنبيه." });
      } finally {
        setBusy(false);
      }
    },
    [subscriptionId, rules, persistRules]
  );

  const sendTest = useCallback(async () => {
    if (!subscriptionId) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/alerts/${subscriptionId}/test`, { method: "POST" });
      setMessage(
        response.ok
          ? { kind: "ok", text: "تم إرسال إشعار تجريبي — شوف الإشعارات على جهازك." }
          : { kind: "error", text: "الإرسال فشل. جرّب تعيد تفعيل التنبيهات." }
      );
    } catch {
      setMessage({ kind: "error", text: "تعذر إرسال الإشعار التجريبي." });
    } finally {
      setBusy(false);
    }
  }, [subscriptionId]);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      if (subscriptionId) await fetch(`/api/alerts/${subscriptionId}`, { method: "DELETE" });
      const registration = await navigator.serviceWorker.getRegistration("/sw.js");
      const subscription = await registration?.pushManager.getSubscription();
      await subscription?.unsubscribe();
      storeId(null);
      setSubscriptionId(null);
      setRules([]);
      setMessage({ kind: "ok", text: "تم إيقاف التنبيهات على هذا الجهاز." });
    } finally {
      setBusy(false);
    }
  }, [subscriptionId]);

  return (
    <section id="alerts" className="container alerts-section" aria-label="تنبيهات الأسعار">
      <div className="section-heading">
        <div>
          <span className="section-kicker">10 / التنبيهات</span>
          <h2>نبّهني لما السعر يوصل</h2>
        </div>
        <div className="section-meta">
          <span className="section-hint">إشعار على جهازك بدون حساب أو بريد</span>
        </div>
      </div>

      <div className="alert-panel">
        {!supported ? (
          <div className="alert-note">
            <BellOff size={18} />
            <div>
              <strong>المتصفح ده مش داعم للتنبيهات</strong>
              <p>على iPhone لازم تضيف الموقع للشاشة الرئيسية (Add to Home Screen) من iOS 16.4 وبعدها تفتحه من الأيقونة.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="alert-form">
              <label className="field-label">
                المؤشر
                <select value={label} onChange={event => setLabel(event.target.value)}>
                  {priceRows.map(row => (
                    <option key={row.label} value={row.label}>
                      {row.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                الاتجاه
                <select value={direction} onChange={event => setDirection(event.target.value as Direction)}>
                  <option value="above">يوصل أو يزيد عن</option>
                  <option value="below">ينزل إلى أو أقل من</option>
                </select>
              </label>
              <label className="field-label">
                السعر المستهدف (ج.م)
                <input
                  value={target}
                  onChange={event => setTarget(event.target.value)}
                  inputMode="decimal"
                  placeholder={currentPrice ? numberFormatter.format(Math.round(currentPrice)) : "مثال: 5700"}
                />
              </label>
              <button type="button" className="alert-primary" onClick={() => void addRule()} disabled={busy}>
                {busy ? <Loader2 size={16} className="spin" /> : <BellRing size={16} />}
                {subscriptionId ? "أضف التنبيه" : "فعّل وأضف التنبيه"}
              </button>
            </div>

            {currentPrice !== null && (
              <p className="alert-current">
                السعر الحالي لـ{label}: <strong>{numberFormatter.format(currentPrice)}</strong> ج.م
              </p>
            )}

            {rules.length > 0 && (
              <ul className="alert-list">
                {rules.map(rule => (
                  <li key={`${rule.label}-${rule.direction}-${rule.target}`}>
                    <span className="alert-rule">
                      <BellRing size={14} />
                      {rule.label} {rule.direction === "above" ? "≥" : "≤"} {numberFormatter.format(rule.target)} ج.م
                    </span>
                    <button type="button" onClick={() => void removeRule(rule)} aria-label="حذف التنبيه" disabled={busy}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {subscriptionId && (
              <div className="alert-actions">
                <button type="button" onClick={() => void sendTest()} disabled={busy}>
                  <Send size={14} /> إشعار تجريبي
                </button>
                <button type="button" className="is-muted" onClick={() => void disable()} disabled={busy}>
                  إيقاف التنبيهات على هذا الجهاز
                </button>
              </div>
            )}

            {message && <p className={`alert-message ${message.kind === "ok" ? "is-ok" : "is-error"}`}>{message.text}</p>}
          </>
        )}
      </div>
    </section>
  );
}
