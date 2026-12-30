import { useMemo, useState } from "react";
import {
  Banknote,
  ChevronDown,
  Coins,
  Gem,
  RefreshCw,
} from "lucide-react";
import { useMarket } from "@/contexts/MarketContext";
import { money, type MarketData, type PriceRow } from "@/lib/market";
import PriceChart from "@/components/PriceChart";
import ChangeBadge from "@/components/ChangeBadge";

type TabId = "gold" | "silver" | "currencies";

const TABS: Array<{ id: TabId; label: string; icon: typeof Coins }> = [
  { id: "gold", label: "الذهب", icon: Coins },
  { id: "silver", label: "الفضة", icon: Gem },
  { id: "currencies", label: "العملات", icon: Banknote },
];

const CURRENCY_SYMBOL: Record<string, string> = {
  usd: "$",
  "usd-gold": "$",
  eur: "€",
  sar: "﷼",
  aed: "د.إ",
};

function spread(row: PriceRow): number {
  return Math.max(0, row.sell - row.buy);
}

function PriceCard({
  row,
  data,
  highlighted,
}: {
  row: PriceRow;
  data: MarketData;
  highlighted: boolean;
}) {
  const [open, setOpen] = useState(false);
  const chartPoints = useMemo(() => {
    const base = data.gold[0]?.buy ?? 1;
    const ratio = base > 0 ? row.buy / base : 1;
    return data.history.map((point) => ({ t: point.t, price: point.price * ratio }));
  }, [data.history, data.gold, row.buy]);

  const spreadPercent = row.buy > 0 ? (spread(row) / row.buy) * 100 : 0;

  return (
    <article className={`price-card ${highlighted ? "price-card-highlight" : ""} ${open ? "price-card-open" : ""}`}>
      <button className="price-card-main" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <div className="price-card-identity">
          <span className="price-card-index">{row.id === "coin" ? "عملة" : row.label}</span>
          <strong>{row.label}</strong>
          <small>{row.unit}</small>
        </div>
        <div className="price-card-values">
          <div className="price-cell">
            <span>شراء</span>
            <strong>{money(row.buy)}</strong>
          </div>
          <div className="price-cell">
            <span>بيع</span>
            <strong>{money(row.sell)}</strong>
          </div>
          <ChangeBadge change={row.change} up={row.up} compact />
          <span className={`chevron ${open ? "chevron-open" : ""}`}>
            <ChevronDown size={16} />
          </span>
        </div>
      </button>
      {open && (
        <div className="price-card-detail">
          <PriceChart points={chartPoints} positive={row.up} height={92} showLabels={false} />
          <div className="detail-grid">
            <div>
              <span>الفارق (بيع − شراء)</span>
              <strong>{money(spread(row))} ج.م</strong>
            </div>
            <div>
              <span>نسبة الفارق</span>
              <strong>{spreadPercent.toFixed(2)}%</strong>
            </div>
            <div>
              <span>التغير</span>
              <strong className={row.up ? "text-up" : "text-down"}>
                {row.up ? "+" : "−"}
                {row.change.toFixed(2)}%
              </strong>
            </div>
            <div>
              <span>السعر لكل جرام</span>
              <strong>{money(row.buy)} ج.م</strong>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function SimpleRow({ row, symbol }: { row: PriceRow; symbol?: string }) {
  return (
    <div className="simple-row">
      <div className="simple-identity">
        {symbol ? <span className="currency-symbol">{symbol}</span> : null}
        <div>
          <strong>{row.label}</strong>
          <small>{row.unit}</small>
        </div>
      </div>
      <div className="simple-values">
        <div>
          <span>شراء</span>
          <strong>{money(row.buy)}</strong>
        </div>
        <div>
          <span>بيع</span>
          <strong>{money(row.sell)}</strong>
        </div>
        <ChangeBadge change={row.change} up={row.up} compact />
      </div>
    </div>
  );
}

export default function Prices() {
  const { data, refreshing, refresh } = useMarket();
  const [tab, setTab] = useState<TabId>("gold");

  return (
    <div className="page page-prices">
      <div className="page-title-row">
        <div>
          <span className="panel-kicker">جداول السوق</span>
          <h1>الأسعار بالتفصيل</h1>
        </div>
        <button className="icon-button" onClick={() => void refresh()} disabled={refreshing} aria-label="تحديث">
          <RefreshCw size={16} className={refreshing ? "is-spinning" : ""} />
        </button>
      </div>

      <div className="segmented" role="tablist" aria-label="تصنيف الأسعار">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={tab === item.id}
              className={`segment ${tab === item.id ? "segment-active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={16} />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "gold" && (
        <section className="card-stack">
          {data.gold.map((row) => (
            <PriceCard key={row.id} row={row} data={data} highlighted={row.id === "k21"} />
          ))}
        </section>
      )}

      {tab === "silver" && (
        <section className="card-stack">
          {data.silver.map((row) => (
            <SimpleRow key={row.id} row={row} />
          ))}
        </section>
      )}

      {tab === "currencies" && (
        <section className="card-stack">
          {data.currencies.map((row) => (
            <SimpleRow key={row.id} row={row} symbol={CURRENCY_SYMBOL[row.id]} />
          ))}
        </section>
      )}

      <p className="disclaimer">{data.sourceLabel} · الأسعار استرشادية وتختلف المصنعية من تاجر إلى آخر.</p>
    </div>
  );
}
