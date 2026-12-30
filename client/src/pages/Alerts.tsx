import { useState } from "react";
import { Bell, BellRing, CirclePlus, Power, RefreshCw, Trash2 } from "lucide-react";
import { useMarket } from "@/contexts/MarketContext";
import { money, relativeMinutes } from "@/lib/market";
import AlertDialog from "@/components/AlertDialog";

export default function Alerts({ compact = false }: { compact?: boolean }) {
  const {
    data,
    alerts,
    removeAlert,
    clearTriggered,
    autoRefresh,
    setAutoRefresh,
    refresh,
    refreshing,
  } = useMarket();
  const [dialogOpen, setDialogOpen] = useState(false);

  const currentPrice = (rowId: string) => {
    const all = [...data.gold, ...data.silver, ...data.currencies];
    return all.find((row) => row.id === rowId)?.buy;
  };

  return (
    <div className={compact ? "alerts-body" : "page page-alerts"}>
      {!compact && (
        <div className="page-title-row">
          <div>
            <span className="panel-kicker">متابعة</span>
            <h1>التنبيهات</h1>
          </div>
          <button className="icon-button" onClick={() => void refresh()} disabled={refreshing} aria-label="تحديث">
            <RefreshCw size={16} className={refreshing ? "is-spinning" : ""} />
          </button>
        </div>
      )}

      <button className="primary-button primary-wide" onClick={() => setDialogOpen(true)}>
        <CirclePlus size={16} />
        تنبيه سعر جديد
      </button>

      <div className="panel autorefresh-panel">
        <div>
          <strong>التحديث التلقائي</strong>
          <span>{autoRefresh ? "تحديث كل 60 ثانية" : "مُعطَّل"}</span>
        </div>
        <button
          className={`toggle ${autoRefresh ? "toggle-on" : ""}`}
          onClick={() => setAutoRefresh(!autoRefresh)}
          role="switch"
          aria-checked={autoRefresh}
          aria-label="تحديث تلقائي"
        >
          <span className="toggle-knob" />
        </button>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">{alerts.length} تنبيه</span>
            <h2>تنبيهاتك</h2>
          </div>
          <Bell size={20} />
        </div>

        {alerts.length === 0 ? (
          <div className="empty-state">
            <BellRing size={26} />
            <p>لا توجد تنبيهات بعد</p>
            <small>أنشئ تنبيهًا وسيعلمك التطبيق عندما يصل السعر إلى هدفك.</small>
          </div>
        ) : (
          <div className="alert-list">
            {alerts.map((alert) => {
              const price = currentPrice(alert.rowId);
              const progress =
                alert.direction === "above"
                  ? price && price > 0
                    ? Math.min(100, (price / alert.target) * 100)
                    : 0
                  : price && price > 0
                    ? Math.min(100, (alert.target / price) * 100)
                    : 0;
              return (
                <div key={alert.id} className={`alert-item ${alert.triggeredAt ? "alert-fired" : ""}`}>
                  <div className="alert-main">
                    <span className="alert-label">{alert.label}</span>
                    <strong className="alert-target">
                      {alert.direction === "above" ? "يصل إلى" : "ينزل إلى"} {money(alert.target)} ج.م
                    </strong>
                    <span className="alert-meta">
                      السعر الحالي {price ? money(price) : "—"} ·
                      {alert.triggeredAt ? relativeMinutes(alert.triggeredAt) : "قيد الانتظار"}
                    </span>
                  </div>
                  <div className="alert-progress">
                    <span
                      className={`gap-fill ${alert.triggeredAt ? "gap-fill-up" : "gap-fill-soft"}`}
                      style={{ width: `${Math.min(100, Math.max(6, progress))}%` }}
                    />
                  </div>
                  <button className="icon-button alert-remove" onClick={() => removeAlert(alert.id)} aria-label="حذف التنبيه">
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
            {alerts.some((alert) => alert.triggeredAt !== null) && (
              <button className="ghost-button ghost-wide" onClick={clearTriggered}>
                مسح التنبيهات المُفعَّلة
              </button>
            )}
          </div>
        )}
      </section>

      <div className="trend-strip">
        <Power size={15} />
        <span>التنبيهات تعمل بين التحديثات، وتبقى على جهازك</span>
      </div>

      <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
