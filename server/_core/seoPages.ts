import type { MarketPricesPayload, MarketPriceRow } from "@shared/marketPrices";

/**
 * صفحات أسعار ثابتة (Server-rendered) لكل مؤشر رئيسي.
 *
 * السبب: الموقع كان صفحة واحدة، وجوجل يحتاج عنوانًا ووصفًا ومحتوى مستقلًا لكل سعر
 * ("سعر الذهب عيار 21 النهاردة"). الصفحات تُبنى على السيرفر من نفس بيانات المزوّد
 * والمحتوى فيها حقيقي (لا أخبار أو أرقام مُختلقة)، وتتحدّث تلقائيًا عبر
 * /price-page.js كل دقيقة، وتُكاش 60 ثانية على السيرفر.
 */

export type PricePageBucket = "gold" | "silver" | "currencies";

export type PricePage = {
  slug: string;
  /** اسم المؤشر كما يظهر في العنوان */
  label: string;
  bucket: PricePageBucket;
  rowLabel: string;
  unit: string;
  title: string;
  h1: string;
  description: string;
  intro: string[];
  faq: { question: string; answer: string }[];
};

export const PRICE_PAGES: PricePage[] = [
  {
    slug: "gold-24",
    label: "عيار 24",
    bucket: "gold",
    rowLabel: "عيار 24",
    unit: "للجرام",
    title: "سعر الذهب عيار 24 اليوم في مصر | عبدالله عباس",
    h1: "سعر الذهب عيار 24 اليوم في مصر",
    description:
      "سعر جرام الذهب عيار 24 اليوم بالجنيه المصري: سعر البيع للجمهور وسعر الشراء، مع تغيّر السعر ووقت آخر تحديث، وحاسبة للمصنعية والضريبة.",
    intro: [
      "عيار 24 هو الذهب الخالص (نقاء 999)، ويُستخدم أساسًا في السبائك والاستثمار، وأسعاره تتحرك مع سعر الأوقية العالمية وسعر الدولار في مصر.",
      "السعر المعروض هنا لجرام الذهب من السبائك، ولا يشمل المصنعية أو الدمغة أو ضريبة القيمة المضافة التي تُضاف عند الشراء من محل.",
    ],
    faq: [
      {
        question: "هل سعر عيار 24 هو نفسه سعر السبيكة؟",
        answer:
          "سعر المعدن نعم، لكن السبيكة تُباع بمصنعية ودمغة تُضاف على سعر الجرام، وتختلف من تاجر لآخر حسب وزن السبيكة والماركة.",
      },
      {
        question: "ليه سعر الشراء أقل من سعر البيع؟",
        answer:
          "لأن المحل يبيعك بسعر أعلى ويشتري منك بسعر أقل، والفرق بينهما هو هامش التاجر. في الحاسبة نستخدم سعر البيع عند الشراء وسعر الشراء عند إعادة البيع.",
      },
      {
        question: "هل السعر شامل الضريبة؟",
        answer:
          "لا. ضريبة القيمة المضافة في مصر تُحسب على المصنعية والدمغة وليس على قيمة المعدن، والحاسبة توضح التفصيل قبل ما تشتري.",
      },
    ],
  },
  {
    slug: "gold-21",
    label: "عيار 21",
    bucket: "gold",
    rowLabel: "عيار 21",
    unit: "للجرام",
    title: "سعر الذهب عيار 21 اليوم في مصر | عبدالله عباس",
    h1: "سعر الذهب عيار 21 اليوم في مصر",
    description:
      "سعر جرام الذهب عيار 21 اليوم بالجنيه المصري (الأكثر تداولًا في مصر) مع سعر البيع والشراء والتغير اليومي وحاسبة المصنعية والضريبة.",
    intro: [
      "عيار 21 هو الأكثر تداولًا في مصر في المشغولات الذهبية، ونقاؤه 875 من 1000، أي أن سعر الجرام أقل من عيار 24 بنحو 12.5% تقريبًا.",
      "سعر الجرام هنا لسعر المعدن فقط؛ المشغولات تُضاف عليها مصنعية ودمغة وضريبة على المصنعية بحسب نوع الشغل والمحل.",
    ],
    faq: [
      {
        question: "إزاي أحسب سعر جرام عيار 21 من عيار 24؟",
        answer: "اضرب سعر عيار 24 في 0.875 (875 ÷ 1000). العكس: سعر عيار 24 = سعر عيار 21 ÷ 0.875.",
      },
      {
        question: "المصنعية كام في المتوسط؟",
        answer:
          "تختلف بحسب الشغل: السبائك أقل مصنعية، والمشغولات المخرطة أو اليدوية أعلى. اكتب الرقم اللي قاله المحل في الحاسبة عشان تشوف الإجمالي قبل الدفع.",
      },
      {
        question: "هل السعر ده مناسب لإعادة البيع؟",
        answer:
          "عند إعادة البيع استخدم سعر الشراء (بيع المحل منك) وليس سعر البيع للجمهور، وده اللي بتعمله حاسبة الموقع عند اختيار «أنا ببيع».",
      },
    ],
  },
  {
    slug: "gold-18",
    label: "عيار 18",
    bucket: "gold",
    rowLabel: "عيار 18",
    unit: "للجرام",
    title: "سعر الذهب عيار 18 اليوم في مصر | عبدالله عباس",
    h1: "سعر الذهب عيار 18 اليوم في مصر",
    description:
      "سعر جرام الذهب عيار 18 اليوم بالجنيه المصري مع سعر البيع والشراء والتغير، وشرح الفرق بين العيارات وحساب المصنعية.",
    intro: [
      "عيار 18 نقاؤه 750 من 1000، ويُستخدم كثيرًا في المشغولات والأطقم لأنه أصلب وأخف سعرًا، وسعر جرامه يعادل نحو 75% من سعر عيار 24.",
      "لو بتشتري مشغولات عيار 18، انتبه إن المصنعية تكون نسبة أكبر من قيمة المعدن، فقارن الإجمالي قبل الشراء.",
    ],
    faq: [
      {
        question: "هل عيار 18 مناسب للاستثمار؟",
        answer:
          "للاستثمار الخالص، السبائك عيار 24 عادة أفضل لأن المصنعية أقل والفرق بين سعر البيع والشراء أصغر. عيار 18 أنسب للاستخدام اليومي.",
      },
      {
        question: "إزاي أحسب سعر عيار 18 من عيار 21؟",
        answer: "اضرب سعر عيار 21 في (750 ÷ 875) أي تقريبًا 0.857.",
      },
      {
        question: "هل سعر الشراء يفرق عن البيع؟",
        answer: "نعم، الفرق عادة بين 1% و3% في المتوسط، ويزيد في المشغولات. الحاسبة توضح الفرقين.",
      },
    ],
  },
  {
    slug: "gold-coin",
    label: "الجنيه الذهب",
    bucket: "gold",
    rowLabel: "الجنيه الذهب",
    unit: "للجنيه (8 جرام عيار 21)",
    title: "سعر الجنيه الذهب اليوم في مصر | عبدالله عباس",
    h1: "سعر الجنيه الذهب اليوم في مصر",
    description:
      "سعر الجنيه الذهب اليوم في مصر (8 جرام عيار 21) مع سعر البيع والشراء والتغير، وحساب قيمته بالمصنعية والضريبة.",
    intro: [
      "الجنيه الذهب يزن 8 جرام من عيار 21، وهو من أشهر أدوات الادخار في مصر لأن وزنه ثابت وسعره سهل المقارنة بين التجار.",
      "السعر هنا للجنيه كاملًا، ولو حابب تعرف سعر الجرام اقسمه على 8، والحاسبة عندنا بتعمل ده تلقائيًا.",
    ],
    faq: [
      {
        question: "الجنيه الذهب كام جرام؟",
        answer: "8 جرام من عيار 21 (نقاء 875). توجد أيضًا أنصاف وأرباع جنيه بنفس النسب.",
      },
      {
        question: "هل الجنيه أفضل من السبيكة للادخار؟",
        answer:
          "الجنيه سهل البيع وسعره معروف عند كل تاجر، والسبيكة مصنعيتها أقل غالبًا. الأفضل ما تشتريش إلا بسعر قريب من سعر المعدن.",
      },
      {
        question: "ليه سعر الجنيه أغلى من 8 × سعر الجرام؟",
        answer: "لأنه يُضاف عليه مصنعية ودمغة، وأحيانًا طلب أعلى في مواسم معينة.",
      },
    ],
  },
  {
    slug: "dollar",
    label: "الدولار",
    bucket: "currencies",
    rowLabel: "دولار الصاغة",
    unit: "جنيه مصري",
    title: "سعر الدولار اليوم في مصر (بنوك وصاغة) | عبدالله عباس",
    h1: "سعر الدولار اليوم في مصر",
    description:
      "سعر الدولار مقابل الجنيه المصري اليوم: سعر البنوك وسعر الصاغة، مع التغير اليومي وشرح الفرق بين السعرين.",
    intro: [
      "سعر الدولار هو المحرك الأساسي لأسعار الذهب في مصر، لأن الأوقية تُسعّر بالدولار عالميًا ثم تُحوّل للجنيه.",
      "نعرض سعر البنوك (الرسمي) وسعر الصاغة (سوق الذهب)، والفرق بينهما يوضح حالة السوق.",
    ],
    faq: [
      {
        question: "إيه الفرق بين دولار البنوك ودولار الصاغة؟",
        answer:
          "سعر البنوك هو السعر الرسمي للتداول عبر البنوك، وسعر الصاغة هو السعر المتداول في سوق الذهب وقد يزيد أو يقل حسب العرض والطلب.",
      },
      {
        question: "ليه أسعار الذهب بتتحرك مع الدولار؟",
        answer:
          "لأن سعر الأوقية عالميًا بالدولار؛ لو الدولار غلي مقابل الجنيه، سعر الجرام في مصر بيغلى حتى لو السعر العالمي ثابت.",
      },
      {
        question: "هل الأسعار لحظية؟",
        answer:
          "تتحدث تلقائيًا كل دقيقة تقريبًا من مزوّد البيانات، ومكتوب أعلى الصفحة وقت آخر تحديث. لو المصدر متأخر يظهر تنبيه واضح.",
      },
    ],
  },
];

export function findPricePage(slug: string): PricePage | undefined {
  return PRICE_PAGES.find(page => page.slug === slug);
}

export function pricePageSlugs(): string[] {
  return PRICE_PAGES.map(page => page.slug);
}

function money(value: number): string {
  return value.toLocaleString("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function rowsOf(payload: MarketPricesPayload, bucket: PricePageBucket): MarketPriceRow[] {
  return payload[bucket] ?? [];
}

function findRow(payload: MarketPricesPayload, page: PricePage): MarketPriceRow | undefined {
  return rowsOf(payload, page.bucket).find(row => row.label === page.rowLabel);
}

function timeLabel(payload: MarketPricesPayload): string {
  const stamp = new Date(payload.updatedAt);
  if (Number.isNaN(stamp.getTime())) return "غير معروف";
  const formatted = new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(stamp);
  return formatted;
}

const styles = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(circle at 85% 0%,#241c0c 0%,#0b0b0d 55%);color:#efe6d4;
font-family:"IBM Plex Sans Arabic","Segoe UI",system-ui,sans-serif;line-height:1.8}
a{color:#e4c474;text-decoration:none}
a:hover{text-decoration:underline}
.wrap{width:min(100% - 32px,880px);margin-inline:auto}
header{border-bottom:1px solid rgba(217,164,65,.18);padding:14px 0}
header .wrap{display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{display:flex;align-items:center;gap:10px;font-weight:700}
.coin{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:#241a08;
background:linear-gradient(145deg,#f0cf85,#c8952f);font-size:16px}
.nav{display:flex;gap:14px;font-size:12px;flex-wrap:wrap}
main{padding:34px 0 20px}
h1{font-size:clamp(26px,5vw,38px);line-height:1.35;margin:0 0 10px;letter-spacing:-.5px}
.lead{color:#a9a094;font-size:14px;margin:0 0 24px}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.card{background:linear-gradient(150deg,#171613,#111113);border:1px solid rgba(217,164,65,.25);
border-radius:10px;padding:18px}
.card span{display:block;color:#8d867a;font-size:11px}
.card strong{display:block;font-size:clamp(24px,6vw,34px);color:#edca73;font-variant-numeric:tabular-nums;margin-top:6px}
.card i{font-style:normal;font-size:11px;color:#92846a;font-weight:400}
.meta{display:flex;flex-wrap:wrap;gap:10px 18px;color:#8d867a;font-size:11px;margin:0 0 26px}
.meta b{color:#c0b7a5;font-weight:600}
h2{font-size:19px;margin:32px 0 12px}
p{color:#b3aa9c;font-size:13.5px;margin:0 0 12px}
table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}
th,td{text-align:right;padding:11px 10px;border-bottom:1px solid rgba(255,255,255,.07)}
th{color:#8d867a;font-size:11px;font-weight:500}
td.num{font-variant-numeric:tabular-nums;color:#e4ded2}
.up{color:#70bf91}
.down{color:#e07070}
.faq{background:#111113;border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:6px 18px}
details{border-bottom:1px solid rgba(255,255,255,.06);padding:12px 0}
details:last-child{border-bottom:0}
summary{cursor:pointer;font-size:13.5px;color:#e4ded2}
details p{margin:8px 0 0;font-size:12.5px}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin:26px 0 6px}
.btn{display:inline-block;padding:11px 20px;border-radius:8px;background:#d9a441;color:#1d1405;
font-weight:700;font-size:13px}
.btn.ghost{background:transparent;border:1px solid rgba(217,164,65,.45);color:#e4c474}
footer{border-top:1px solid rgba(255,255,255,.08);margin-top:36px;padding:22px 0 40px;
color:#7d766b;font-size:11px}
footer p{margin:6px 0 0;font-size:11px;color:#7d766b}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}
.chips a{font-size:11.5px;padding:6px 12px;border-radius:999px;border:1px solid rgba(217,164,65,.3);color:#c9b48a}
.chips a.active{background:#d9a441;color:#1d1405;border-color:#d9a441;font-weight:700}
@media(max-width:620px){.cards{grid-template-columns:1fr}}
`;

function renderFaqJsonLd(page: PricePage, origin: string) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faq.map(item => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
    url: `${origin}/${page.slug}`,
  };
}

function renderProductJsonLd(page: PricePage, row: MarketPriceRow | undefined, origin: string) {
  const price = row?.sell ?? 0;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${page.label} — ${page.unit}`,
    description: page.description,
    url: `${origin}/${page.slug}`,
    image: `${origin}/og-image.png`,
    brand: { "@type": "Brand", name: "عبدالله عباس" },
    offers: {
      "@type": "Offer",
      price: price.toFixed(2),
      priceCurrency: "EGP",
      availability: "https://schema.org/InStock",
      url: `${origin}/${page.slug}`,
      priceValidUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      seller: { "@type": "Organization", name: "عبدالله عباس" },
    },
  };
}

function renderBreadcrumbJsonLd(page: PricePage, origin: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: `سعر ${page.label}`, item: `${origin}/${page.slug}` },
    ],
  };
}

export function renderPricePage(page: PricePage, payload: MarketPricesPayload, origin: string): string {
  const row = findRow(payload, page);
  const sell = row?.sell ?? 0;
  const buy = row?.buy ?? 0;
  const change = row?.change ?? 0;
  const up = row?.up ?? true;
  const canonical = `${origin}/${page.slug}`;
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);

  const allRows = [
    ...rowsOf(payload, "gold").map(item => ({ bucket: "gold" as const, row: item })),
    ...rowsOf(payload, "silver").map(item => ({ bucket: "silver" as const, row: item })),
    ...rowsOf(payload, "currencies")
      .filter(item => item.label.startsWith("دولار"))
      .map(item => ({ bucket: "currencies" as const, row: item })),
  ];

  const tableRows = allRows
    .map(({ bucket, row: item }) => {
      const linked = PRICE_PAGES.find(candidate => candidate.bucket === bucket && candidate.rowLabel === item.label);
      const name = linked
        ? `<a href="/${linked.slug}">${escapeHtml(item.label)}</a>`
        : escapeHtml(item.label);
      return `<tr>
        <td>${name}<br><small style="color:#7d766b">${escapeHtml(item.unit)}</small></td>
        <td class="num" data-row-key="${bucket}:${escapeHtml(item.label)}:sell">${money(item.sell)}</td>
        <td class="num" data-row-key="${bucket}:${escapeHtml(item.label)}:buy">${money(item.buy)}</td>
        <td class="num ${item.change ? (item.up ? "up" : "down") : ""}">${
          item.change ? `${item.up ? "▲" : "▼"} ${money(item.change)}%` : "—"
        }</td>
      </tr>`;
    })
    .join("");

  const chips = PRICE_PAGES.map(candidate =>
    candidate.slug === page.slug
      ? `<a class="active" href="/${candidate.slug}">${escapeHtml(candidate.label)}</a>`
      : `<a href="/${candidate.slug}">${escapeHtml(candidate.label)}</a>`
  ).join("");

  const jsonLd = [renderProductJsonLd(page, row, origin), renderFaqJsonLd(page, origin), renderBreadcrumbJsonLd(page, origin)]
    .map(item => `<script type="application/ld+json">${JSON.stringify(item)}</script>`)
    .join("\n    ");

  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta name="theme-color" content="#0b0b0d" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="عبدالله عباس | أسعار الذهب" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${origin}/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="ar_EG" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${origin}/og-image.png" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    ${jsonLd}
    <style>${styles}</style>
  </head>
  <body data-slug="${page.slug}" data-bucket="${page.bucket}" data-row="${escapeHtml(page.rowLabel)}">
    <header>
      <div class="wrap">
        <a class="brand" href="/"><span class="coin">ع</span> عبدالله عباس</a>
        <nav class="nav">
          <a href="/#prices">الأسعار</a>
          <a href="/#calculator">الحاسبة</a>
          <a href="/#alerts">التنبيهات</a>
        </nav>
      </div>
    </header>

    <main class="wrap">
      <h1>${escapeHtml(page.h1)}</h1>
      <p class="lead">${escapeHtml(page.intro[0])}</p>

      <div class="chips">${chips}</div>

      <div class="cards">
        <div class="card">
          <span>سعر البيع للجمهور (${escapeHtml(page.unit)})</span>
          <strong><span data-price="sell">${money(sell)}</span> <i>ج.م</i></strong>
        </div>
        <div class="card">
          <span>سعر الشراء من الجمهور (${escapeHtml(page.unit)})</span>
          <strong><span data-price="buy">${money(buy)}</span> <i>ج.م</i></strong>
        </div>
      </div>

      <div class="meta">
        <span>التغير: ${
          change
            ? `<b class="${up ? "up" : "down"}">${up ? "▲" : "▼"} <span data-price="change">${money(change)}</span>%</b>`
            : `<b>—</b> <span data-price="change" hidden>0</span>`
        }</span>
        <span>آخر تحديث: <b data-updated>${escapeHtml(timeLabel(payload))}</b> بتوقيت القاهرة</span>
        <span>المصدر: <b>${escapeHtml(payload.sourceLabel)}</b></span>
      </div>

      <p>${escapeHtml(page.intro[1])}</p>

      <h2>جدول الأسعار اليوم</h2>
      <table>
        <thead>
          <tr><th>المؤشر</th><th>بيع</th><th>شراء</th><th>التغير</th></tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>

      <div class="cta">
        <a class="btn" href="/#calculator">احسب سعر مشغولاتك بالمصنعية والضريبة</a>
        <a class="btn ghost" href="/#alerts">فعّل تنبيه سعر على جهازك</a>
      </div>

      <h2>أسئلة شائعة</h2>
      <div class="faq">
        ${page.faq
          .map(
            item =>
              `<details><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`
          )
          .join("\n        ")}
      </div>

      <h2>كل صفحات الأسعار</h2>
      <div class="chips">${chips}</div>
    </main>

    <footer>
      <div class="wrap">
        <p>الأسعار استرشادية وقد تختلف عن السوق المحلي، وليست نصيحة استثمارية أو عرضًا ملزمًا. تأكد من السعر النهائي والمصنعية مع التاجر.</p>
        <p>© ${new Date().getFullYear()} عبدالله عباس · <a href="/">الصفحة الرئيسية</a></p>
      </div>
    </footer>
    <script src="/price-page.js" defer></script>
  </body>
</html>`;
}
