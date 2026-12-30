import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  Calculator,
  ChevronLeft,
  Globe2,
  Newspaper,
  Scale,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useMarket } from "@/contexts/MarketContext";
import { useNews } from "@/hooks/useNews";
import { formatClock, money, relativeMinutes, type PriceRow } from "@/lib/market";
import PriceChart from "@/components/PriceChart";
import ChangeBadge from "@/components/ChangeBadge";

function MiniStat({
  label,
  value,
  unit,
  row,
}: {
  label: string;
  value: string;
  unit: string;
  row?: PriceRow;
}) {
  return (
    <div className="mini-card">
      <span className="mini-label">{label}</span>
      <strong className="mini-value">
        {value} <small>{unit}</small>
      </strong>
      {row ? <ChangeBadge change={row.change} up={row.up} compact /> : null}
    </div>
  );
}

export default function Home() {
  const { data, refreshing, refresh } = useMarket();
  const { items: news } = useNews();
  const [selectedId, setSelectedId] = useState("k24");

  const selected = data.gold.find((row) => row.id === selectedId) ?? data.gold[0];
  const silver = data.silver[0];
  const dollar = data.currencies.find((row) => row.id === "usd-gold") ?? data.currencies[0];
  const ounce = data.currencies.length > 0 ? data.premium : null;

  const chartPoints = useMemo(() => {
    const base = data.gold[0]?.buy ?? 1;
    const ratio = base > 0 ? (selected.buy ?? 1) / base : 1;
    return data.history.map((point) => ({ t: point.t, price: point.price * ratio }));
  }, [data.history, data.gold, selected.buy]);

  const gapPositive = data.premium.gapPercent >= 0;
  const gapWidth = Math.min(100, Math.abs(data.premium.gapPercent) * 20);

  return (
    <div className="page page-home">
      <section className="hero-card">
        <div className="hero-topline">
          <span className="hero-kicker">الذهب الآن</span>
          <ChangeBadge change={selected.change} up={selected.up} />
        </div>
        <div className="hero-price-row">
          <div>
            <span className="hero-label">سعر الشراء · {selected.label}</span>
            <strong className="hero-price">
              {money(selected.buy)} <small>ج.م</small>
            </strong>
            <span className="hero-unit">{selected.unit}</span>
          </div>
          <div className="hero-sell">
            <span>سعر البيع</span>
            <strong>{money(selected.sell)}</strong>
          </div>
        </div>
        <PriceChart points={chartPoints} positive={selected.up} height={126} />
        <div className="hero-foot">
          <span>آخر قراءة {formatClock(data.updatedAt)}</span>
          <button className="link-button" onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? "جارِ التحديث…" : "تحديث الآن"}
          </button>
        </div>
      </section>

      <div className="chip-row" role="tablist" aria-label="اختيار النوع">
        {data.gold.map((row) => (
          <button
            key={row.id}
            role="tab"
            aria-selected={row.id === selected.id}
            className={`chip ${row.id === selected.id ? "chip-active" : ""}`}
            onClick={() => setSelectedId(row.id)}
          >
            <span className="chip-label">{row.label}</span>
            <strong className="chip-value">{money(row.buy, 0)}</strong>
          </button>
        ))}
      </div>

      <section className="mini-grid">
        <MiniStat
          label="فضة 999"
          value={money(silver?.buy ?? 0)}
          unit="ج.م / جرام"
          row={silver}
        />
        <MiniStat
          label="دولار الصاغة"
          value={money(dollar?.buy ?? 0)}
          unit="ج.م"
          row={dollar}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">الأوقية العالمية</span>
            <h2>السعر العالمي</h2>
          </div>
          <Globe2 className="panel-icon" size={22} />
        </div>
        <div className="ounce-grid">
          <div>
            <span>بالدولار</span>
            <strong>${money(ounce?.ounceUsd ?? 0)}</strong>
            <small>للأوقية · 31.1035 جرام</small>
          </div>
          <div>
            <span>بالجنيه المصري</span>
            <strong>{money(ounce?.ounceEgp ?? 0)}</strong>
            <small>تحويل بسعر الصرف الحالي</small>
          </div>
        </div>
        <div className="gap-bar-block">
          <div className="gap-bar-head">
            <span>الفجوة المحلية مقابل العالمي</span>
            <strong className={`gap-pct ${gapPositive ? "gap-pct-up" : "gap-pct-down"}`}>
              {gapPositive ? "+" : ""}
              {data.premium.gapPercent.toFixed(2)}%
            </strong>
          </div>
          <div className="gap-bar">
            <span
              className={`gap-fill ${gapPositive ? "gap-fill-up" : "gap-fill-down"}`}
              style={{ width: `${Math.max(8, gapWidth)}%` }}
            />
          </div>
          <div className="gap-legend">
            <span>العالمي {money(data.premium.global)}</span>
            <span>المحلي {money(data.premium.local)}</span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">سريع</span>
            <h2>اطلب سعرك</h2>
          </div>
          <Link href="/calculator" className="panel-action">
            <Calculator size={18} />
            فتح الحاسبة
            <ArrowLeft size={14} />
          </Link>
        </div>
        <p className="panel-note">
          احسب قيمة السبيكة أو الجنيه قبل المصنعية والدمغة والضريبة، لتعرف السعر الحقيقي للقطعة.
        </p>
      </section>

      <section className="news-preview">
        <div className="section-head">
          <div>
            <span className="panel-kicker">آخر المستجدات</span>
            <h2>أخبار الذهب</h2>
          </div>
          <Link href="/news" className="section-link">
            عرض الكل
            <ChevronLeft size={15} />
          </Link>
        </div>
        <div className="news-list">
          {news.slice(0, 3).map((item) => (
            <Link href="/news" className="news-row" key={item.id}>
              <span className="news-row-icon">
                {item.tag === "ذهب" ? <TrendingUp size={16} /> : item.tag === "اقتصاد" ? <Scale size={16} /> : <Newspaper size={16} />}
              </span>
              <span className="news-row-body">
                <span className="news-row-title">{item.title}</span>
                <span className="news-row-meta">
                  <span className={`news-tag ${item.impact === "صاعد" ? "tag-up" : item.impact === "هابط" ? "tag-down" : ""}`}>
                    {item.tag}
                  </span>
                  <span>{relativeMinutes(Date.now() - item.offsetMinutes * 60000)}</span>
                </span>
              </span>
            </Link>
          ))}
        </div>
        <p className="disclaimer">{data.sourceLabel}</p>
      </section>

      <div className="trend-strip">
        <TrendingUp size={16} />
        <span>السوق في لحظته — قرارك أوضح</span>
        <TrendingDown size={16} className="trend-strip-fade" />
      </div>
    </div>
  );
}
