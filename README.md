# عبدالله عباس | أسعار الذهب

لوحة أسعار عربية (RTL) بهوية ذهبية داكنة تعرض الذهب والفضة والعملات وأسعار الأوقية والفجوة السعرية، مبنية على
React + Vite + Tailwind في الواجهة، وExpress + tRPC + Drizzle في الخلف.

## المميزات الحالية

- أسعار الذهب (24 / 21 / 18 والجنيه الذهب) والفضة (999 / 925 / 800) والدولار.
- مقارنة السعر المحلي بالعالمي مع حساب الفجوة السعرية، وحاسبة سبائك/جنيه.
- **تحديث تلقائي** للأسعار كل المدة التي يوصي بها الخادم (افتراضيًا دقيقة تقريبًا)، يتوقف عند إخفاء التاب.
- **كاش على الخادم** (`stale-while-revalidate`) يمنع استهلاك كوتة المزوّد، ويعرض آخر قراءة ناجحة عند تعطّل المصدر.
- بيانات تجريبية واضحة بصريًا عند غياب المفتاح أو فشل المصدر — الصفحة لا تُكسر أبدًا.
- شارت صغير (sparkline) من نقاط سعرية **حقيقية** تُجمّع على الخادم، ولا يُرسم قبل تجمّع سجل كافٍ.

## التشغيل على جهازك

**المتطلبات:** Node.js 22 أو أحدث + pnpm 10.

```bash
# 1) الأدوات (مرة واحدة)
node -v                                  # لازم v22 أو أحدث
corepack enable && corepack prepare pnpm@10.18.0 --activate

# 2) الكود
git clone https://github.com/aimood2030-sudo/Gold.git
cd Gold
git checkout arena/fc6c93c8-gold

# 3) الاعتماديات
pnpm install --frozen-lockfile

# 4) المفتاح: انسخ القالب واملأ القيمة
cp .env.example .env        # Windows PowerShell: copy .env.example .env

# 5) تأكيد إن المفتاح بيجيب أسعار حقيقية
pnpm check:provider

# 6) التشغيل
pnpm dev                    # http://localhost:3000
```

- `pnpm dev` يشغّل Express + Vite مع HMR (تعديل الواجهة يظهر فورًا).
- للتشغيل بشكل الإنتاج: `pnpm build && pnpm start`.
- بدون مفتاح يعمل المشروع كاملًا بالبيانات التجريبية (البانر يوضّح ذلك بوضوح).
- بعد التشغيل، افتح `http://localhost:3000/api/market-prices?debug=1` للتأكد أن `source` بقى `dahab-elyoum`.

**مشاكل شائعة**

| العرض | السبب والحل |
| --- | --- |
| `pnpm: command not found` | `corepack enable` أو `npm i -g pnpm@10` |
| `Unsupported engine` / أخطاء بناء | نسخة Node قديمة — استخدم 22+ (`node -v`) |
| الأسعار تجريبية رغم وجود المفتاح | شغّل `pnpm check:provider` واقرأ `lastError`؛ تأكد أن `.env` في جذر المشروع وأن القيمة بدون مسافات أو علامات تنصيص |
| `EADDRINUSE` | البورت 3000 مشغول: `PORT=3001 pnpm dev` (PowerShell: `$env:PORT=3001; pnpm dev`) |

> أوامر `dev` و`start` تستخدم `cross-env`، فهي تعمل على Windows (cmd/PowerShell) مثل macOS وLinux.

## المتغيرات البيئية

| المتغير | الوصف | افتراضي |
| --- | --- | --- |
| `DAHAB_ELYOUM_API_KEY` | مفتاح مزوّد الأسعار (الذهب اليوم). بدونه تُعرض بيانات تجريبية | — |
| `DAHAB_ELYOUM_API_URL` | عنوان المزوّد | `https://api.dahabelyoum.top` |
| `MARKET_CACHE_TTL_SECONDS` | مدة كاش الأسعار بالثواني (5–600) | `45` |
| `PORT` | بورت الخادم | `3000` |
| `DATABASE_URL` وغيرها | مطلوبة فقط لتسجيل الدخول/قاعدة البيانات (مرحلة قادمة) | — |

> `.env` مستثنى من Git (`/.env` في `.gitignore`) — المفتاح يبقى على جهازك/سيرفرك فقط ولا يُرفع للمستودع.

### الأسرار (Secrets)

| المكان | كيف |
| --- | --- |
| جهازك | `.env` محليًا (مستثنى من Git) |
| GitHub Actions | Settings → Secrets and variables → Actions → **New repository secret** باسم `DAHAB_ELYOUM_API_KEY`، وتستخدمه في أي workflow كـ `${{ secrets.DAHAB_ELYOUM_API_KEY }}` |
| منصة النشر (VPS / Railway / Fly) | متغير بيئة على المنصة نفسه — هو اللي يغذّي التطبيق الشغّال |

ممنوع عمل commit لملف `.env`: خطوة `Guard - never commit .env` في CI تفشل لو حصل ده،
وأي مفتاح يُرفع لازم يُدوَّر (rotate) فورًا.

### التحقق من مفتاح المزوّد

```bash
pnpm check:provider
```

يستخدم نفس مسار الكود الحقيقي ويطبع حالة الاتصال والأسعار المرجعة، وينتهي بكود خطأ لو لم تكن البيانات حقيقية —
مناسب قبل النشر أو بعد تدوير المفتاح. (داخل بيئات المعاينة التي تحجب الشبكة الخارجية سيفشل دائمًا:
شغّله على جهازك أو السيرفر.)

## الأوامر

```bash
pnpm dev        # تطوير (Express + Vite middleware)
pnpm build      # بناء الواجهة + حزمة الخادم
pnpm start      # تشغيل الإنتاج من dist
pnpm check      # TypeScript
pnpm test       # Vitest
pnpm format     # Prettier
```

## واجهة الـ API

`GET /api/market-prices` → نموذج مشترك (`shared/marketPrices.ts`):

```jsonc
{
  "updatedAt": "2026-12-29T09:00:00.000Z",
  "source": "dahab-elyoum",          // أو "demo"
  "sourceLabel": "الذهب اليوم API — اتصال مباشر",
  "gold":     [{ "label": "عيار 21", "unit": "للجرام", "sell": 5610, "buy": 5580, "change": 0.62, "up": true, "spark": [5590, 5610] }],
  "silver":   [],
  "currencies": [],
  "premium":  { "local": 5610, "global": 5485, "gapPercent": 2.28, "ounceUsd": 3160, "ounceEgp": 170700 },
  "freshness": {
    "status": "live",                // live | stale | demo
    "cacheAgeSeconds": 3,
    "lastSuccessAt": "2026-12-29T09:00:00.000Z",
    "provider": "dahab-elyoum",
    "autoRefreshSeconds": 45
  }
}
```

- `?refresh=1` — تجاهل الكاش الحديث (زر التحديث اليدوي).
- `?debug=1` — يضيف كائن `debug`: هل المفتاح مضبوط، عمر الكاش، آخر خطأ، عدد نداءات المزوّد.
- `GET /api/health` — يعيد أيضًا حالة مزوّد الأسعار.

كيف يعمل الكاش: طلب داخل مدة الـ TTL يُخدم من الذاكرة، وبعد انتهائها تُخدم القراءة القديمة فورًا
ويُحدَّث المزوّد في الخلفية (طلب واحد فقط في الوقت نفسه). لو فشل المزوّد، تبقى آخر قراءة ناجحة معروضة
بوسم `stale`، ولو لم يوجد أي قراءة ناجحة تُعرض بيانات تجريبية مع رسالة صريحة.

## البنية

```
client/            واجهة React (Vite + Tailwind)
  src/pages/       الصفحات (Home هو لوحة السوق)
  src/components/market/  عناصر الأسعار المشتركة (شارت، حركة السعر، حالة المصدر)
  src/hooks/       useMarketPrices (تحديث تلقائي + حالات التحميل)
server/            Express + tRPC
  marketPrices.ts  مزوّد الأسعار + الكاش + السجل السعري
shared/            العقد المشترك بين الواجهة والخادم (أنواع + بيانات تجريبية)
drizzle/           مخطط قاعدة البيانات والترحيلات
```

> ملاحظة: مجلد `client/src/components/ui` يحتوي فقط مكوّنات shadcn المستخدمة فعليًا.
> لإضافة مكوّن جديد: `pnpm dlx shadcn@latest add dialog`.

## الاختبارات

```bash
pnpm test
```

`server/marketPrices.test.ts` يغطي: غياب المفتاح، تحويل استجابة المزوّد، الكاش، التحديث اليدوي،
السقوط إلى آخر قراءة ناجحة/البيانات التجريبية، وبناء سلسلة الشارت. باقي ملفات الاختبار تغطي
منصة المصادقة والتخزين.

## النشر

```bash
docker build -t abdullahgold .
docker run -p 3000:3000 --env-file .env abdullahgold
```

`Dockerfile` يبني الواجهة والخادم معًا ويشغّل `dist/index.js` على المنفذ 3000. أي منصة تدعم Docker
(Fly.io / Railway / VPS + Nginx) تكفي. لا تضع `DAHAB_ELYOUM_API_KEY` في أي متغير يبدأ بـ `VITE_` حتى لا يصل للمتصفح.

## CI

`.github/workflows/ci.yml` يشغّل على كل push/PR: `pnpm check` ثم `pnpm test` ثم `pnpm build`.

## الخطوات القادمة

راجع `ROADMAP.md` — الأولويات التالية: تاريخ الأسعار في قاعدة البيانات وشارتات حقيقية، تنبيهات الأسعار،
PWA، لوحة أدمن، ثم SEO/prerender.
