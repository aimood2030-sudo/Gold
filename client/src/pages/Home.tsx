import {
  Activity,
  ArrowDownLeft,
  ArrowUpLeft,
  BarChart3,
  Calculator,
  Check,
  ChevronLeft,
  CircleDollarSign,
  Clock3,
  Coins,
  Globe2,
  Landmark,
  Newspaper,
  RefreshCw,
  Scale,
  Signal,
  Sparkles,
  TrendingUp,
  Wifi,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type PriceRow = {
  label: string;
  unit: string;
  sell: number;
  buy: number;
  change: number;
  up: boolean;
};

type MarketPrices = {
  updatedAt: string;
  source: "demo" | "global-screen";
  sourceLabel: string;
  gold: PriceRow[];
  silver: PriceRow[];
  currencies: PriceRow[];
  premium: { local: number; global: number; gapPercent: number; ounceUsd: number; ounceEgp: number };
};

const fallbackPrices: MarketPrices = {
  updatedAt: new Date().toISOString(),
  source: "demo",
  sourceLabel: "بيانات تجريبية — جاهزة للربط بالشاشة العالمية",
  gold: [
    { label: "عيار 24", unit: "للجرام", sell: 6411.43, buy: 6377.14, change: 0.84, up: true },
    { label: "عيار 21", unit: "للجرام", sell: 5610, buy: 5580, change: 0.62, up: true },
    { label: "عيار 18", unit: "للجرام", sell: 4808.57, buy: 4782.86, change: 0.41, up: true },
    { label: "الجنيه الذهب", unit: "8 جرام عيار 21", sell: 44880, buy: 44640, change: 0.62, up: true },
  ],
  silver: [
    { label: "فضة 999", unit: "للجرام", sell: 83.6, buy: 82.4, change: 0.28, up: true },
    { label: "فضة 925", unit: "للجرام", sell: 77.3, buy: 76.2, change: 0.18, up: true },
    { label: "فضة 800", unit: "للجرام", sell: 66.8, buy: 65.7, change: -0.09, up: false },
  ],
  currencies: [
    { label: "دولار البنوك", unit: "جنيه مصري", sell: 51.12, buy: 51.02, change: 0.04, up: true },
    { label: "دولار الصاغة", unit: "جنيه مصري", sell: 52.46, buy: 52.18, change: 0.31, up: true },
  ],
  premium: { local: 5610, global: 5485, gapPercent: 2.28, ounceUsd: 3160, ounceEgp: 170700 },
};

const numberFormatter = new Intl.NumberFormat("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentFormatter = new Intl.NumberFormat("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function money(value: number) {
  return numberFormatter.format(value);
}

function updatedLabel(value: string) {
  return new Intl.DateTimeFormat("ar-EG", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "long" }).format(new Date(value));
}

function Sparkline({ positive = true }: { positive?: boolean }) {
  return (
    <svg className={`sparkline ${positive ? "sparkline-positive" : "sparkline-negative"}`} viewBox="0 0 140 42" role="img" aria-label="حركة السعر">
      <defs>
        <linearGradient id={positive ? "spark-gold" : "spark-red"} x1="0" x2="1">
          <stop offset="0%" stopColor={positive ? "#a87424" : "#a94747"} stopOpacity=".25" />
          <stop offset="100%" stopColor={positive ? "#efc96a" : "#df7777"} stopOpacity=".8" />
        </linearGradient>
      </defs>
      <path d="M2 35 C17 31 18 25 29 28 S40 33 51 22 S68 26 76 17 S91 22 100 12 S116 18 138 4 L138 42 L2 42Z" fill={`url(#${positive ? "spark-gold" : "spark-red"})`} opacity=".35" />
      <path d="M2 35 C17 31 18 25 29 28 S40 33 51 22 S68 26 76 17 S91 22 100 12 S116 18 138 4" fill="none" stroke={positive ? "#e2b75b" : "#df7777"} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function Movement({ row, compact = false }: { row: PriceRow; compact?: boolean }) {
  return (
    <span className={`movement ${row.up ? "movement-up" : "movement-down"} ${compact ? "movement-compact" : ""}`}>
      {row.up ? <ArrowUpLeft size={14} /> : <ArrowDownLeft size={14} />}
      {Math.abs(row.change).toFixed(2)}%
    </span>
  );
}

function MarketFreshness({ updatedAt, source, now }: { updatedAt: string; source: MarketPrices["source"]; now: number }) {
  const ageMinutes = Math.max(0, Math.floor((now - new Date(updatedAt).getTime()) / 60000));
  const isDemo = source !== "global-screen";
  const isLate = !isDemo && ageMinutes > 10;
  const label = isDemo ? "مصدر غير متاح" : isLate ? "المصدر متأخر" : "متصل بالمصدر";
  return <span className={`freshness ${isDemo ? "freshness-demo" : isLate ? "freshness-late" : "freshness-live"}`}><span className="freshness-dot" />{label} · محدث منذ {ageMinutes} د</span>;
}

function SectionHeading({ kicker, title, hint, updatedAt, source, now }: { kicker: string; title: string; hint?: string; updatedAt: string; source: MarketPrices["source"]; now: number }) {
  return (
    <div className="section-heading">
      <div>
        <span className="section-kicker">{kicker}</span>
        <h2>{title}</h2>
      </div>
      <div className="section-meta">{hint && <span className="section-hint">{hint}</span>}<MarketFreshness updatedAt={updatedAt} source={source} now={now} /></div>
    </div>
  );
}

const newsItems = [
  { tag: "تحليل السوق", title: "الفجوة بين السعر المحلي والعالمي تظل المؤشر الأوضح لحركة الذهب", time: "منذ 18 دقيقة", impact: "تأثير محايد" },
  { tag: "ذهب عالمي", title: "الأوقية العالمية تتحرك مع الدولار والعوائد قبل افتتاح الأسواق", time: "منذ 42 دقيقة", impact: "تأثير صاعد" },
  { tag: "نصيحة اليوم", title: "قبل شراء سبيكة، قارن سعر الجرام بالمصنعية وسهولة إعادة البيع", time: "اليوم", impact: "للقراءة" },
];

export default function Home() {
  const [prices, setPrices] = useState<MarketPrices>(fallbackPrices);
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [barWeight, setBarWeight] = useState("10");
  const [barType, setBarType] = useState<"bar" | "coin">("bar");
  const [making, setMaking] = useState("80");
  const [stamp, setStamp] = useState("15");
  const [tax, setTax] = useState("14");

  const loadPrices = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/market-prices", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load prices");
      setPrices(await response.json() as MarketPrices);
    } catch {
      setPrices(current => ({ ...current, sourceLabel: "تعذر الاتصال — يتم عرض آخر قراءة متاحة" }));
    } finally {
      window.setTimeout(() => setLoading(false), 450);
    }
  };

  useEffect(() => {
    void loadPrices();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const featured = useMemo(() => prices.gold.slice(0, 4), [prices.gold]);
  const lastUpdated = updatedLabel(prices.updatedAt);
  const weight = Number(barWeight) || 0;
  const baseRow = barType === "coin" ? prices.gold.find(row => row.label === "الجنيه الذهب") ?? prices.gold[1] : prices.gold[0];
  const gramPrice = barType === "coin" ? (baseRow?.buy ?? 0) / 8 : baseRow?.buy ?? 0;
  const metalValue = barType === "coin" ? (baseRow?.buy ?? 0) * (weight / 8) : gramPrice * weight;
  const extras = barType === "coin" ? 0 : (Number(making) + Number(stamp)) * weight;
  const totalBeforeTax = metalValue + extras;
  const finalEstimate = totalBeforeTax * (1 + (Number(tax) || 0) / 100);
  const selectedCurrency = prices.currencies.filter(row => !row.label.includes("الصاغة"));

  return (
    <div className="site-shell" dir="rtl">
      <div className="top-line" />
      <header className="site-header">
        <div className="container header-inner">
          <a href="#top" className="brand" aria-label="عبدالله عباس - الرئيسية">
            <span className="brand-mark"><span>ع</span></span>
            <span className="brand-copy"><strong>عبدالله عباس</strong><small>أسعار السوق</small></span>
          </a>
          <button className="mobile-toggle" aria-label="فتح القائمة" onClick={() => setMenuOpen(value => !value)}><span /><span /><span /></button>
          <nav className={`main-nav ${menuOpen ? "main-nav-open" : ""}`}>
            <a href="#gold" onClick={() => setMenuOpen(false)}>الذهب</a>
            <a href="#silver" onClick={() => setMenuOpen(false)}>الفضة</a>
            <a href="#currencies" onClick={() => setMenuOpen(false)}>العملات</a>
            <a href="#gap" onClick={() => setMenuOpen(false)}>الفجوة السعرية</a>
            <a href="#ounce" onClick={() => setMenuOpen(false)}>الأوقية</a>
            <a href="#calculator" onClick={() => setMenuOpen(false)}>الحاسبة</a>
            <a href="#banks" onClick={() => setMenuOpen(false)}>البنوك</a>
            <a href="#news" onClick={() => setMenuOpen(false)}>الأخبار</a>
          </nav>
          <button className={`refresh-button ${loading ? "is-loading" : ""}`} onClick={() => void loadPrices()} disabled={loading}>
            <RefreshCw size={16} />
            {loading ? "جارِ التحديث" : "تحديث الأسعار"}
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero container">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> منصة أسعار السوق المصري</div>
            <h1>السوق في لحظته.<br /><em>قرارك أوضح.</em></h1>
            <p>متابعة دقيقة وسريعة لأسعار الذهب والفضة والعملات — في شاشة واحدة، بدون زحام.</p>
            <div className="hero-meta">
              <span><Clock3 size={15} /> آخر تحديث {lastUpdated}</span>
              <span className="source-status"><Wifi size={15} /> {prices.source === "global-screen" ? "متصل بالذهب اليوم API" : "وضع المعاينة"}</span>
            </div>
          </div>
          <div className="hero-orbit" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="gold-disc"><span>Au</span><small>24K</small></div>
            <div className="orbit-label label-top"><span>السعر الآن</span><strong>{money(prices.gold[0]?.sell ?? 0)}</strong></div>
            <div className="orbit-label label-bottom"><span>حركة اليوم</span><strong>+{prices.gold[0]?.change.toFixed(2)}%</strong></div>
          </div>
        </section>

        <section className="market-strip container">
          <div className="strip-source"><span className="live-pulse" /> <div><strong>السوق مفتوح للقراءة</strong><small>{prices.sourceLabel}</small></div></div>
          <div className="strip-note"><Signal size={16} /><span>كل الأسعار بالجنيه المصري</span><ChevronLeft size={16} /></div>
        </section>

        <section className="container featured-grid" aria-label="أهم الأسعار">
          {featured.map((row, index) => {
            return (
              <article className={`featured-card ${index === 1 ? "featured-card-main" : ""}`} key={row.label}>
                <div className="card-topline"><span>{row.label}</span><Movement row={row} compact /></div>
                <span className="price-label">سعر الشراء</span>
                <span className="unit-label">{row.unit}</span>
                <strong className="featured-price">{money(row.buy)}</strong>
                <div className="featured-bottom"><span>سعر البيع <b>{money(row.sell)}</b></span><Sparkline positive={row.up} /></div>
              </article>
            );
          })}
        </section>

        <section id="gold" className="container content-section">
          <SectionHeading kicker="01 / الذهب" title="أسعار الذهب اليوم" hint="سعر البيع والشراء للجرام" updatedAt={prices.updatedAt} source={prices.source} now={now} />
          <div className="gold-table-wrap">
            <div className="table-labels"><span>النوع</span><span>سعر البيع</span><span>سعر الشراء</span><span>التغير</span></div>
            {prices.gold.map((row, index) => (
              <div className={`price-row ${index === 1 ? "price-row-highlight" : ""}`} key={row.label}>
                <div className="row-name"><span className="row-index">0{index + 1}</span><div><strong>{row.label}</strong><small>{row.unit}</small></div></div>
                <strong className="row-price">{money(row.sell)} <small>ج.م</small></strong>
                <span className="row-buy">{money(row.buy)} <small>ج.م</small></span>
                <Movement row={row} />
              </div>
            ))}
          </div>
          <div className="table-footnote"><span><Check size={14} /> الأسعار استرشادية للذهب الخام</span><span>آخر مزامنة: {lastUpdated}</span></div>
        </section>

        <section className="container split-section">
          <div id="silver" className="sub-panel">
            <SectionHeading kicker="02 / الفضة" title="أسعار الفضة" hint="للجرام" updatedAt={prices.updatedAt} source={prices.source} now={now} />
            <div className="mini-list">
              {prices.silver.map(row => <div className="mini-row" key={row.label}><div><strong>{row.label}</strong><small>{row.unit}</small></div><strong>{money(row.sell)}</strong><Movement row={row} compact /></div>)}
            </div>
          </div>
          <div id="currencies" className="sub-panel">
            <SectionHeading kicker="03 / العملات" title="الدولار" hint="مقابل الجنيه المصري" updatedAt={prices.updatedAt} source={prices.source} now={now} />
            <div className="currency-feature"><div className="currency-icon"><CircleDollarSign size={23} /></div><div><span>السعر الأكثر متابعة</span><strong>{money(prices.currencies[1]?.sell ?? 0)}</strong><small>دولار الصاغة · سعر البيع</small></div><Sparkline /></div>
            <div className="currency-pair">{prices.currencies.map(row => <div key={row.label}><span>{row.label}</span><strong>{money(row.sell)}</strong><Movement row={row} compact /></div>)}</div>
          </div>
        </section>

        <section className="container tools-grid">
          <div id="ounce" className="tool-panel ounce-panel">
            <div className="tool-heading"><div><span className="section-kicker">05 / العالمي</span><h2>الأوقية العالمية</h2><p>مقارنة السعر العالمي بالسعر المحلي لعيار 21.</p></div><Globe2 size={28} /></div>
            <div className="ounce-values"><div><span>بالدولار</span><strong>${money(prices.premium.ounceUsd)}</strong><small>للأوقية · 31.1035 جرام</small></div><div><span>بالجنيه المصري</span><strong>{money(prices.premium.ounceEgp)} <i>ج.م</i></strong><small>تحويل بسعر الدولار الحالي</small></div></div>
            <div className="ounce-compare"><span>المحلي مقابل العالمي</span><strong>{prices.premium.gapPercent > 0 ? "+" : ""}{prices.premium.gapPercent.toFixed(2)}%</strong><small>{prices.premium.gapPercent > 0 ? "السعر المحلي أعلى من العالمي" : "السعر المحلي أقل من العالمي"}</small></div>
            <MarketFreshness updatedAt={prices.updatedAt} source={prices.source} now={now} />
          </div>
          <div id="calculator" className="tool-panel calculator-panel">
            <div className="tool-heading"><div><span className="section-kicker">06 / الحاسبة</span><h2>حاسبة الجنيه والسبائك</h2><p>احسب قيمة الوزن قبل المصنعية والضريبة.</p></div><Calculator size={28} /></div>
            <div className="calc-tabs"><button className={barType === "bar" ? "active" : ""} onClick={() => setBarType("bar")}>سبيكة 24K</button><button className={barType === "coin" ? "active" : ""} onClick={() => setBarType("coin")}>جنيه 21K</button></div>
            <label className="field-label">الوزن <select value={barWeight} onChange={event => setBarWeight(event.target.value)}><option value="1">1 جرام</option><option value="2.5">2.5 جرام</option><option value="5">5 جرام</option><option value="10">10 جرام</option><option value="20">20 جرام</option><option value="50">50 جرام</option><option value="100">100 جرام</option></select></label>
            <div className="calc-fields"><label className="field-label">مصنعية / جرام<input value={making} onChange={event => setMaking(event.target.value)} inputMode="decimal" /></label><label className="field-label">دمغة / جرام<input value={stamp} onChange={event => setStamp(event.target.value)} inputMode="decimal" /></label><label className="field-label">ضريبة %<input value={tax} onChange={event => setTax(event.target.value)} inputMode="decimal" /></label></div>
            <div className="calc-result"><span>السعر التقديري النهائي</span><strong>{money(finalEstimate)} <i>ج.م</i></strong><small>قيمة الذهب {money(metalValue)} + الإضافات والضريبة</small></div>
          </div>
        </section>

        <section id="banks" className="container banks-section">
          <SectionHeading kicker="07 / العملات" title="مقارنة أسعار البنوك" hint="أفضل قراءة متاحة من المصدر" updatedAt={prices.updatedAt} source={prices.source} now={now} />
          <div className="bank-table"><div className="bank-header"><span>العملة</span><span>سعر البيع</span><span>سعر الشراء</span><span>الحركة</span></div>{selectedCurrency.map(row => <div className="bank-row" key={row.label}><div><Landmark size={16} /><strong>{row.label}</strong></div><strong>{money(row.sell)}</strong><span>{money(row.buy)}</span><Movement row={row} compact /></div>)}</div>
          <div className="bank-note"><Scale size={14} /> المقارنة استرشادية، وتختلف الأسعار حسب البنك ووقت التنفيذ.</div>
        </section>

        <section id="news" className="container news-section">
          <SectionHeading kicker="08 / الأخبار" title="أخبار الذهب" hint="ملخصات قصيرة لحركة السوق" updatedAt={prices.updatedAt} source={prices.source} now={now} />
          <div className="news-grid">{newsItems.map((item, index) => <article className="news-card" key={item.title}><div className="news-icon">{index === 0 ? <BarChart3 size={18} /> : index === 1 ? <TrendingUp size={18} /> : <Newspaper size={18} />}</div><span className="news-tag">{item.tag}</span><h3>{item.title}</h3><div className="news-meta"><span>{item.time}</span><b>{item.impact}</b></div></article>)}</div>
          <p className="news-disclaimer">الأخبار الحالية ملخصات تحريرية توضيحية. عند إضافة مصدر أخبار رسمي سيتم عرض الرابط وتاريخ النشر لكل خبر.</p>
        </section>

        <section id="gap" className="container gap-section">
          <div className="gap-copy"><span className="section-kicker">04 / قراءة السوق</span><h2>الفجوة السعرية</h2><p>مقارنة سريعة بين سعر الذهب المحلي والسعر العالمي المحسوب بالجنيه المصري.</p><div className="gap-number"><strong>{prices.premium.gapPercent.toFixed(2)}%</strong><span>فجوة محلية</span></div></div>
          <div className="gap-visual"><div className="gap-line"><span className="gap-dot dot-global" /><span className="gap-fill" /><span className="gap-dot dot-local" /></div><div className="gap-legend"><div><span className="legend-dot global" /><small>السعر العالمي</small><strong>{money(prices.premium.global)} <i>ج.م</i></strong></div><div><span className="legend-dot local" /><small>السعر المحلي</small><strong>{money(prices.premium.local)} <i>ج.م</i></strong></div></div></div>
        </section>
      </main>

      <footer className="site-footer"><div className="container footer-inner"><div className="footer-brand"><span className="brand-mark"><span>ع</span></span><div><strong>عبدالله عباس</strong><small>لوحة أسعار واضحة للسوق</small></div></div><div className="footer-right"><span><Activity size={15} /> تحديث مستمر</span><span>© 2026 عبدالله عباس</span></div></div></footer>
    </div>
  );
}
