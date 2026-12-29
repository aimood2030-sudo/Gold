import { AlertPanel } from "@/components/market/AlertPanel";
import { MarketFreshnessBadge, Movement, SectionHeading, Sparkline } from "@/components/market/MarketAtoms";
import { useMarketPrices } from "@/hooks/useMarketPrices";
import type { MarketPriceRow } from "@shared/marketPrices";
import {
  Activity,
  Calculator,
  Check,
  ChevronLeft,
  CircleDollarSign,
  Clock3,
  Globe2,
  Landmark,
  RefreshCw,
  Scale,
  Signal,
  Wifi,
} from "lucide-react";
import { Suspense, lazy, useEffect, useMemo, useState } from "react";

// recharts ثقيلة (~600KB) → تُحمَّل عند الحاجة فقط بدل تأخير أول رسم للصفحة
const PriceHistoryPanel = lazy(() =>
  import("@/components/market/PriceHistoryPanel").then(module => ({ default: module.PriceHistoryPanel }))
);

const numberFormatter = new Intl.NumberFormat("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function money(value: number) {
  return numberFormatter.format(value);
}

function updatedLabel(value: string) {
  return new Intl.DateTimeFormat("ar-EG", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "long" }).format(new Date(value));
}

function changeLabel(row?: MarketPriceRow) {
  if (!row) return "—";
  if (!row.change) return "—";
  return `${row.up ? "+" : "−"}${Math.abs(row.change).toFixed(2)}%`;
}


export default function Home() {
  const { prices, loading, refreshing, error, lastFetchedAt, autoRefresh, setAutoRefresh, refresh } = useMarketPrices();
  const [menuOpen, setMenuOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [barWeight, setBarWeight] = useState("10");
  const [barType, setBarType] = useState<"bar" | "coin">("bar");
  const [making, setMaking] = useState("80");
  const [stamp, setStamp] = useState("15");
  const [tax, setTax] = useState("14");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [calcMode, setCalcMode] = useState<"weight" | "budget">("weight");
  const [budgetInput, setBudgetInput] = useState("25000");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const featured = useMemo(() => prices.gold.slice(0, 4), [prices.gold]);
  const heroRow = prices.gold[1] ?? prices.gold[0];
  const lastUpdated = updatedLabel(prices.updatedAt);
  // الحاسبة: سعر البيع للجمهور عند الشراء، وسعر الشراء عند إعادة البيع من العميل
  const baseRow =
    barType === "coin" ? prices.gold.find(row => row.label === "الجنيه الذهب") ?? prices.gold[1] : prices.gold[0];
  // الجنيه الذهب = 8 جرام عيار 21، فنسعّر الجرام بسعر الجنيه ÷ 8
  const gramDivisor = barType === "coin" ? 8 : 1;
  const unitPrice = ((side === "buy" ? baseRow?.sell : baseRow?.buy) ?? 0) / gramDivisor;
  const perGramMaking = (Number(making) || 0) + (Number(stamp) || 0);
  const taxRate = (Number(tax) || 0) / 100;
  const weight = Number(barWeight) || 0;
  const budget = Number(budgetInput) || 0;
  // الضريبة في مصر تُحسب على المصنعية والدمغة، وليس على قيمة المعدن
  const payablePerGram = side === "buy" ? unitPrice + perGramMaking * (1 + taxRate) : unitPrice;
  const metalValue = unitPrice * weight;
  const extrasValue = side === "buy" ? perGramMaking * weight : 0;
  const vatValue = side === "buy" ? extrasValue * taxRate : 0;
  const finalEstimate = side === "buy" ? metalValue + extrasValue + vatValue : metalValue;
  const gramsForBudget = payablePerGram > 0 ? budget / payablePerGram : 0;
  const selectedCurrency = prices.currencies.filter(row => !row.label.includes("الصاغة"));
  const intervalMinutes = Math.round(Math.max(30, prices.freshness.autoRefreshSeconds || 60) / 60);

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
            <a href="#history" onClick={() => setMenuOpen(false)}>حركة السعر</a>
            <a href="#alerts" onClick={() => setMenuOpen(false)}>التنبيهات</a>
            <a href="#gap" onClick={() => setMenuOpen(false)}>الفجوة السعرية</a>
            <a href="#ounce" onClick={() => setMenuOpen(false)}>الأوقية</a>
            <a href="#calculator" onClick={() => setMenuOpen(false)}>الحاسبة</a>
            <a href="#banks" onClick={() => setMenuOpen(false)}>البنوك</a>
          </nav>
          <button className={`refresh-button ${refreshing ? "is-loading" : ""}`} onClick={refresh} disabled={refreshing}>
            <RefreshCw size={16} />
            {refreshing ? "جارِ التحديث" : "تحديث الأسعار"}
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
              <span className="source-status"><Wifi size={15} /> {prices.source === "dahab-elyoum" ? "متصل بالذهب اليوم API" : "وضع المعاينة"}</span>
            </div>
          </div>
          <div className="hero-orbit" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="gold-disc"><span>Au</span><small>24K</small></div>
            <div className="orbit-label label-top"><span>سعر الآن · عيار 21</span><strong>{money(heroRow?.sell ?? 0)}</strong></div>
            <div className="orbit-label label-bottom">
              <span>حركة اليوم</span>
              <strong className={heroRow?.up ? "is-up" : "is-down"}>{changeLabel(heroRow)}</strong>
            </div>
          </div>
        </section>

        <section className="market-strip container">
          <div className="strip-source"><span className="live-pulse" /> <div><strong>السوق مفتوح للقراءة</strong><small>{prices.sourceLabel}</small></div></div>
          <div className="strip-note">
            <Signal size={16} />
            <span>كل الأسعار بالجنيه المصري</span>
            <button
              type="button"
              className={`auto-refresh ${autoRefresh ? "is-on" : ""}`}
              onClick={() => setAutoRefresh(!autoRefresh)}
              aria-pressed={autoRefresh}
              title="التحديث التلقائي للأسعار"
            >
              <span className="auto-refresh-dot" />
              {autoRefresh ? `تحديث تلقائي · كل ${intervalMinutes} د` : "التحديث التلقائي متوقف"}
            </button>
            <ChevronLeft size={16} />
          </div>
        </section>

        {(error || prices.freshness.status !== "live") && (
          <div className="container">
            <div className={`data-banner ${error ? "data-banner-error" : "data-banner-info"}`}>
              <Wifi size={15} />
              <span>
                {error
                  ? "تعذر تحديث الأسعار الآن — تُعرض آخر قراءة متاحة. جرّب زر التحديث أو أعد المحاولة بعد قليل."
                  : prices.freshness.status === "stale"
                    ? "المصدر لم يستجب للتحديث الأخير — تُعرض آخر قراءة ناجحة."
                    : "الأسعار المعروضة تجريبية للتوضيح حتى يتم ربط مزوّد الأسعار."}
              </span>
              {lastFetchedAt ? <small>آخر محاولة: {updatedLabel(new Date(lastFetchedAt).toISOString())}</small> : null}
            </div>
          </div>
        )}

        <section className="container featured-grid" aria-label="أهم الأسعار">
          {featured.map((row, index) => (
            <article className={`featured-card ${index === 1 ? "featured-card-main" : ""}`} key={row.label}>
              <div className="card-topline"><span>{row.label}</span><Movement row={row} compact /></div>
              <span className="price-label">سعر الشراء</span>
              <span className="unit-label">{row.unit}</span>
              <strong className="featured-price">{money(row.buy)}</strong>
              <div className="featured-bottom"><span>سعر البيع <b>{money(row.sell)}</b></span><Sparkline points={row.spark} up={row.up} /></div>
            </article>
          ))}
        </section>

        <section id="gold" className="container content-section">
          <SectionHeading kicker="01 / الذهب" title="أسعار الذهب اليوم" hint="سعر البيع والشراء للجرام" freshness={prices.freshness} now={now} />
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
          <div className="table-footnote">
            <span><Check size={14} /> الأسعار استرشادية للذهب الخام</span>
            <span>{loading ? "جارِ تحميل الأسعار..." : `آخر مزامنة: ${lastUpdated}`}</span>
          </div>
        </section>

        <Suspense
          fallback={
            <div className="container history-section">
              <div className="chart-empty">
                <strong>جارِ تحميل الشارت...</strong>
              </div>
            </div>
          }
        >
          <PriceHistoryPanel refreshToken={lastFetchedAt ?? undefined} />
        </Suspense>

        <section className="container split-section">
          <div id="silver" className="sub-panel">
            <SectionHeading kicker="02 / الفضة" title="أسعار الفضة" hint="للجرام" freshness={prices.freshness} now={now} />
            <div className="mini-list">
              {prices.silver.map(row => <div className="mini-row" key={row.label}><div><strong>{row.label}</strong><small>{row.unit}</small></div><strong>{money(row.sell)}</strong><Movement row={row} compact /></div>)}
            </div>
          </div>
          <div id="currencies" className="sub-panel">
            <SectionHeading kicker="03 / العملات" title="الدولار" hint="مقابل الجنيه المصري" freshness={prices.freshness} now={now} />
            <div className="currency-feature"><div className="currency-icon"><CircleDollarSign size={23} /></div><div><span>السعر الأكثر متابعة</span><strong>{money(prices.currencies[1]?.sell ?? 0)}</strong><small>دولار الصاغة · سعر البيع</small></div><Sparkline points={prices.currencies[1]?.spark} up={prices.currencies[1]?.up ?? true} /></div>
            <div className="currency-pair">{prices.currencies.map(row => <div key={row.label}><span>{row.label}</span><strong>{money(row.sell)}</strong><Movement row={row} compact /></div>)}</div>
          </div>
        </section>

        <section className="container tools-grid">
          <div id="ounce" className="tool-panel ounce-panel">
            <div className="tool-heading"><div><span className="section-kicker">05 / العالمي</span><h2>الأوقية العالمية</h2><p>مقارنة السعر العالمي بالسعر المحلي لعيار 21.</p></div><Globe2 size={28} /></div>
            <div className="ounce-values"><div><span>بالدولار</span><strong>${money(prices.premium.ounceUsd)}</strong><small>للأوقية · 31.1035 جرام</small></div><div><span>بالجنيه المصري</span><strong>{money(prices.premium.ounceEgp)} <i>ج.م</i></strong><small>تحويل بسعر الدولار الحالي</small></div></div>
            <div className="ounce-compare"><span>المحلي مقابل العالمي</span><strong>{prices.premium.gapPercent > 0 ? "+" : ""}{prices.premium.gapPercent.toFixed(2)}%</strong><small>{prices.premium.gapPercent > 0 ? "السعر المحلي أعلى من العالمي" : "السعر المحلي أقل من العالمي"}</small></div>
            <MarketFreshnessBadge freshness={prices.freshness} now={now} />
          </div>
          <div id="calculator" className="tool-panel calculator-panel">
            <div className="tool-heading"><div><span className="section-kicker">06 / الحاسبة</span><h2>حاسبة الجنيه والسبائك</h2><p>المصنعية والدمغة تُضاف للجرام، والضريبة على المصنعية فقط.</p></div><Calculator size={28} /></div>

            <div className="calc-tabs" role="group" aria-label="نوع الذهب">
              <button type="button" aria-pressed={barType === "bar"} className={barType === "bar" ? "active" : ""} onClick={() => setBarType("bar")}>سبيكة 24K</button>
              <button type="button" aria-pressed={barType === "coin"} className={barType === "coin" ? "active" : ""} onClick={() => setBarType("coin")}>جنيه 21K</button>
            </div>
            <div className="calc-tabs calc-tabs-side" role="group" aria-label="نوع العملية">
              <button type="button" aria-pressed={side === "buy"} className={side === "buy" ? "active" : ""} onClick={() => setSide("buy")}>أنا بشتري</button>
              <button type="button" aria-pressed={side === "sell"} className={side === "sell" ? "active" : ""} onClick={() => setSide("sell")}>أنا ببيع</button>
            </div>

            <div className="calc-tabs calc-tabs-side" role="group" aria-label="طريقة الحساب">
              <button type="button" aria-pressed={calcMode === "weight"} className={calcMode === "weight" ? "active" : ""} onClick={() => setCalcMode("weight")}>عندي وزن</button>
              <button type="button" aria-pressed={calcMode === "budget"} className={calcMode === "budget" ? "active" : ""} onClick={() => setCalcMode("budget")}>عندي مبلغ</button>
            </div>

            {calcMode === "weight" ? (
              <label className="field-label">الوزن
                <select value={barWeight} onChange={event => setBarWeight(event.target.value)}>
                  <option value="1">1 جرام</option>
                  <option value="2.5">2.5 جرام</option>
                  <option value="5">5 جرام</option>
                  <option value="10">10 جرام</option>
                  <option value="20">20 جرام</option>
                  <option value="50">50 جرام</option>
                  <option value="100">100 جرام</option>
                </select>
              </label>
            ) : (
              <label className="field-label">المبلغ المتاح (ج.م)
                <input value={budgetInput} onChange={event => setBudgetInput(event.target.value)} inputMode="decimal" placeholder="مثال: 25000" />
              </label>
            )}

            {side === "buy" && (
              <div className="calc-fields">
                <label className="field-label">مصنعية / جرام<input value={making} onChange={event => setMaking(event.target.value)} inputMode="decimal" /></label>
                <label className="field-label">دمغة / جرام<input value={stamp} onChange={event => setStamp(event.target.value)} inputMode="decimal" /></label>
                <label className="field-label">ضريبة على المصنعية %<input value={tax} onChange={event => setTax(event.target.value)} inputMode="decimal" /></label>
              </div>
            )}

            {calcMode === "weight" ? (
              <div className="calc-result">
                <span>{side === "buy" ? "إجمالي الشراء التقديري" : "المتوقع عند البيع"}</span>
                <strong>{money(finalEstimate)} <i>ج.م</i></strong>
                <small>
                  {side === "buy"
                    ? `المعدن ${money(metalValue)} + مصنعية ودمغة ${money(extrasValue)} + ضريبة ${money(vatValue)}`
                    : `${money(weight)} جرام × سعر الشراء ${money(unitPrice)}`}
                </small>
              </div>
            ) : (
              <div className="calc-result">
                <span>{side === "buy" ? "تقدر تشتري بـ" : "تقدر تبيع مقابل"}</span>
                <strong>{gramsForBudget.toFixed(2)} <i>جرام</i></strong>
                <small>
                  {side === "buy"
                    ? `بعد إضافة ${money(perGramMaking)} ج.م/جرام مصنعية ودمغة وضريبة على ${money(budget)} ج.م`
                    : `بسعر الشراء الحالي ${money(unitPrice)} ج.م/جرام مقابل ${money(budget)} ج.م`}
                </small>
              </div>
            )}
          </div>
        </section>

        <section id="banks" className="container banks-section">
          <SectionHeading kicker="07 / العملات" title="مقارنة أسعار البنوك" hint="أفضل قراءة متاحة من المصدر" freshness={prices.freshness} now={now} />
          <div className="bank-table"><div className="bank-header"><span>العملة</span><span>سعر البيع</span><span>سعر الشراء</span><span>الحركة</span></div>{selectedCurrency.map(row => <div className="bank-row" key={row.label}><div><Landmark size={16} /><strong>{row.label}</strong></div><strong>{money(row.sell)}</strong><span>{money(row.buy)}</span><Movement row={row} compact /></div>)}</div>
          <div className="bank-note"><Scale size={14} /> المقارنة استرشادية، وتختلف الأسعار حسب البنك ووقت التنفيذ.</div>
        </section>

        <AlertPanel priceRows={[...prices.gold, ...prices.silver, ...prices.currencies]} />


        <section id="gap" className="container gap-section">
          <div className="gap-copy"><span className="section-kicker">04 / قراءة السوق</span><h2>الفجوة السعرية</h2><p>مقارنة سريعة بين سعر الذهب المحلي والسعر العالمي المحسوب بالجنيه المصري.</p><div className="gap-number"><strong>{prices.premium.gapPercent.toFixed(2)}%</strong><span>فجوة محلية</span></div></div>
          <div className="gap-visual"><div className="gap-line"><span className="gap-dot dot-global" /><span className="gap-fill" /><span className="gap-dot dot-local" /></div><div className="gap-legend"><div><span className="legend-dot global" /><small>السعر العالمي</small><strong>{money(prices.premium.global)} <i>ج.م</i></strong></div><div><span className="legend-dot local" /><small>السعر المحلي</small><strong>{money(prices.premium.local)} <i>ج.م</i></strong></div></div></div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-legal">
          <div>
            <h3>خصوصية الموقع</h3>
            <p>لا نطلب تسجيل دخول ولا نجمع بيانات شخصية. الاشتراك في التنبيهات يحفظ عنوان الاشتراك (endpoint) على سيرفر الموقع فقط لإرسال إشعار عند بلوغ السعر، ويمكنك إلغاء الاشتراك من زر «إلغاء التنبيهات» أو من إعدادات المتصفح. لا نستخدم أي أدوات تتبع إعلانية.</p>
          </div>
          <div>
            <h3>إخلاء مسؤولية</h3>
            <p>الأسعار معروضة للاسترشاد فقط وقد تتأخر أو تختلف عن السوق المحلي، وليست نصيحة استثمارية أو عرضًا ملزمًا للبيع أو الشراء. تأكد من السعر النهائي والمصنعية والدمغة مع التاجر قبل أي عملية.</p>
          </div>
        </div>
<div className="container footer-pages">
          <span>صفحات الأسعار:</span>
          <a href="/gold-24">عيار 24</a>
          <a href="/gold-21">عيار 21</a>
          <a href="/gold-18">عيار 18</a>
          <a href="/gold-coin">الجنيه الذهب</a>
          <a href="/dollar">الدولار</a>
        </div>
        <div className="container footer-inner"><div className="footer-brand"><span className="brand-mark"><span>ع</span></span><div><strong>عبدالله عباس</strong><small>لوحة أسعار واضحة للسوق</small></div></div><div className="footer-right"><span><Activity size={15} /> تحديث مستمر</span><span>© 2026 عبدالله عباس</span></div></div></footer>
    </div>
  );
}
