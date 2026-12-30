import { useEffect, useMemo, useState } from "react";
import { Bell, CirclePlus, Gauge, Trash2 } from "lucide-react";
import { useMarket } from "@/contexts/MarketContext";
import { money } from "@/lib/market";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const DIRECTIONS: Array<{ id: "above" | "below"; label: string; hint: string }> = [
  { id: "above", label: "يصل إلى أو يزيد", hint: "السعر ≥ الهدف" },
  { id: "below", label: "ينزل إلى أو أقل", hint: "السعر ≤ الهدف" },
];

function targetSuggestion(buy: number): number {
  const round = Math.ceil(buy / 50) * 50;
  return round > buy ? round : round + 50;
}

export default function AlertDialog({ open, onOpenChange }: Props) {
  const { data, addAlert, alerts, removeAlert } = useMarket();
  const [rowId, setRowId] = useState(data.gold[0]?.id ?? "k21");
  const [target, setTarget] = useState<string>("");

  useEffect(() => {
    if (open) {
      const current = data.gold.find((row) => row.id === rowId);
      setTarget(String(current ? targetSuggestion(current.buy) : 6000));
    }
  }, [open, rowId, data.gold]);

  const currentBuy = useMemo(
    () => [...data.gold, ...data.silver, ...data.currencies].find((row) => row.id === rowId)?.buy ?? 0,
    [data, rowId],
  );

  const targetNumber = Number(target);
  const valid = Number.isFinite(targetNumber) && targetNumber > 0;
  const myAlerts = alerts.filter((alert) => alert.rowId === rowId);

  const submit = () => {
    if (!valid) return;
    const goldRow = data.gold.find((row) => row.id === rowId);
    addAlert({
      rowId,
      label: goldRow?.label ?? rowId,
      direction: targetNumber >= currentBuy ? "above" : "below",
      target: targetNumber,
    });
    onOpenChange(false);
  };

  return (
    <div
      className={`sheet-backdrop ${open ? "sheet-backdrop-open" : ""}`}
      onClick={() => onOpenChange(false)}
      role="presentation"
    >
      <div className="sheet" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <div className="sheet-head-icon">
            <Bell size={18} />
          </div>
          <h2 className="sheet-title">تنبيه سعري</h2>
          <button className="icon-button" onClick={() => onOpenChange(false)} aria-label="إغلاق">✕</button>
        </div>

        <div className="sheet-body">
          <div className="field-block">
            <span className="field-label">المنتج</span>
            <div className="chip-row">
              {data.gold.map((row) => (
                <button
                  key={row.id}
                  className={`chip ${row.id === rowId ? "chip-active" : ""}`}
                  onClick={() => setRowId(row.id)}
                >
                  <span className="chip-label">{row.label}</span>
                  <strong className="chip-value">{money(row.buy, 0)}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="field-block">
            <span className="field-label">السعر الآن</span>
            <div className="alert-current">
              <strong>{money(currentBuy)}</strong>
              <small>ج.م</small>
            </div>
          </div>

          <div className="field-block">
            <span className="field-label">سعر التنبيه</span>
            <div className="number-input-wrap">
              <input
                className="number-input"
                type="number"
                min={1}
                step={10}
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                inputMode="numeric"
              />
              <span className="number-unit">ج.م</span>
            </div>
          </div>

          <div className="field-block">
            <span className="field-label">الاتجاه</span>
            <div className="segmented">
              {DIRECTIONS.map((item) => {
                const active = (targetNumber >= currentBuy && item.id === "above") || (targetNumber < currentBuy && item.id === "below");
                return (
                  <button
                    key={item.id}
                    className={`segment ${active ? "segment-active" : ""}`}
                    onClick={() => setTarget(String(targetSuggestion(currentBuy)))}
                  >
                    <Gauge size={15} />
                    {item.label}
                    <small className="segment-hint">{item.hint}</small>
                  </button>
                );
              })}
            </div>
          </div>

          {myAlerts.length > 0 && (
            <div className="alert-list-inline">
              <span className="field-label">تنبيهاتك لهذا المنتج</span>
              {myAlerts.map((alert) => (
                <div key={alert.id} className="alert-item">
                  <div>
                    <strong>{alert.direction === "above" ? "≥" : "≤"} {money(alert.target)} ج.م</strong>
                    <small>{alert.triggeredAt ? "تم تفعيلها" : "قيد الانتظار"}</small>
                  </div>
                  <button className="icon-button alert-remove" onClick={() => removeAlert(alert.id)} aria-label="حذف">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sheet-foot">
          <button className="ghost-button" onClick={() => onOpenChange(false)}>إلغاء</button>
          <button className="primary-button" onClick={submit} disabled={!valid}>
            <CirclePlus size={16} />
            إنشاء التنبيه
          </button>
        </div>
      </div>
    </div>
  );
}
