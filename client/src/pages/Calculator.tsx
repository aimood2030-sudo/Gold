import { useMemo, useState } from "react";
import { Calculator as CalculatorIcon, RotateCcw } from "lucide-react";
import { useMarket } from "@/contexts/MarketContext";
import { money, type GoldKind, type PriceRow } from "@/lib/market";

const KINDS: Array<{ id: GoldKind; label: string; unit: string }> = [
  { id: "k24", label: "عيار 24", unit: "جرام" },
  { id: "k21", label: "جنيه 21", unit: "جنيه" },
  { id: "k18", label: "عيار 18", unit: "جرام" },
  { id: "coin", label: "عملة 8 جم", unit: "عملة" },
];

const TAKES: Array<{ id: string; label: string }> = [
  { id: "buy", label: "شراء" },
  { id: "sell", label: "بيع" },
];

export default function Calculator() {
  const { data } = useMarket();
  const [kind, setKind] = useState<GoldKind>("k21");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [grams, setGrams] = useState(10);
  const [making, setMaking] = useState(35);
  const [tax, setTax] = useState(3);

  const row = useMemo<PriceRow | undefined>(
    () => data.gold.find((item) => item.id === kind),
    [data.gold, kind],
  );

  const result = useMemo(() => {
    const unitRate = kind === "coin" ? row?.buy ?? 0 : row?.buy ?? 0;
    const unitPrice = kind === "coin" ? row?.buy ?? 0 : unitRate;
    const base = kind === "coin" ? unitPrice * grams : unitPrice * grams;
    const makingTotal = making * grams;
    const taxTotal = tax * 0.01 * (base + makingTotal);
    const total = base + makingTotal + taxTotal;
    return { unitPrice, base, makingTotal, taxTotal, total };
  }, [kind, row, grams, making, tax]);

  const itemUnit = kind === "coin" ? "عملة" : "جرام";

  return (
    <div className="page page-calculator">
      <div className="page-title-row">
        <div>
          <span className="panel-kicker">أدوات السوق</span>
          <h1>حاسبة الذهب</h1>
        </div>
        <span className="panel-icon"><CalculatorIcon size={20} /></span>
      </div>

      <section className="panel calculator-panel">
        <div className="calc-fields">
          <div>
            <span className="field-label">النوع</span>
            <div className="seg-vertical">
              {KINDS.map((item) => (
                <button
                  key={item.id}
                  className={`calc-kind ${kind === item.id ? "calc-kind-active" : ""}`}
                  onClick={() => setKind(item.id)}
                >
                  <span>{item.label}</span>
                  <small>{item.unit}</small>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="field-label">الكمية ({itemUnit})</span>
            <div className="number-input-wrap">
              <input
                className="number-input"
                type="number"
                min={1}
                max={100000}
                step={kind === "coin" ? 1 : 0.5}
                value={grams}
                onChange={(event) => setGrams(Math.max(1, Number(event.target.value) || 1))}
              />
              <span className="number-unit">{itemUnit}</span>
            </div>
          </div>

          <div>
            <span className="field-label">المصنعية (ج.م لكل {itemUnit})</span>
            <div className="slider-wrap">
              <input
                className="slider"
                type="range"
                min={0}
                max={150}
                step={1}
                value={making}
                onChange={(event) => setMaking(Number(event.target.value))}
              />
              <strong className="slider-value">{money(making, 0)}</strong>
            </div>
          </div>

          <div>
            <span className="field-label">الدمغة والضريبة</span>
            <div className="slider-wrap">
              <input
                className="slider"
                type="range"
                min={0}
                max={12}
                step={0.1}
                value={tax}
                onChange={(event) => setTax(Number(event.target.value))}
              />
              <strong className="slider-value">{tax.toFixed(1)}%</strong>
            </div>
          </div>

          <div>
            <span className="field-label">العملية</span>
            <div className="segmented">
              {TAKES.map((item) => (
                <button
                  key={item.id}
                  className={`segment ${side === item.id ? "segment-active" : ""}`}
                  onClick={() => setSide(item.id as "buy" | "sell")}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button className="reset-line" onClick={() => { setGrams(10); setMaking(35); setTax(3); setKind("k21"); }}>
          <RotateCcw size={14} />
          إعادة الضبط
        </button>
      </section>

      <section className="panel result-panel">
        <span className="panel-kicker">{side === "buy" ? "سعر الشراء المتوقع" : "سعر البيع المتوقع"}</span>
        <strong className="result-price">{money(result.total)}</strong>
        <span className="result-unit">
          {side === "buy" ? "تدفعها" : "تستلمها"} · {itemUnit} {grams} {side === "buy" ? "للشراء" : "للبيع"}
        </span>

        <div className="breakdown">
          <div className="breakdown-row">
            <span>سعر {row?.label} × {grams}</span>
            <strong>{money(result.base)}</strong>
          </div>
          <div className="breakdown-row">
            <span>المصنعية</span>
            <strong>{money(result.makingTotal)}</strong>
          </div>
          <div className="breakdown-row">
            <span>دمغة وضريبة {tax.toFixed(1)}%</span>
            <strong>{money(result.taxTotal)}</strong>
          </div>
          <div className="breakdown-row breakdown-total">
            <span>الإجمالي</span>
            <strong>{money(result.total)} ج.م</strong>
          </div>
        </div>

        <div className="calc-note">
          الحاسبة تقديرية فقط. السعر يتغير خلال اليوم، والمصنعية والضريبة تختلف حسب التاجر والمكان.
        </div>
      </section>
    </div>
  );
}
