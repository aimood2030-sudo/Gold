# عبدالله عباس | أسعار الذهب

لوحة أسعار عربية (RTL) بهوية ذهبية داكنة تعرض الذهب والفضة والعملات وأسعار الأوقية والفجوة السعرية، مبنية على
React + Vite + Tailwind في الواجهة، وExpress (REST) في الخلف، بدون قاعدة بيانات ولا خدمات خارجية
للتخزين — كل شيء يعمل من ملفات داخل مجلد واحد، والموقع PWA قابل للتثبيت ويعمل بدون اتصال.

## المميزات الحالية

- أسعار الذهب (24 / 21 / 18 والجنيه الذهب) والفضة (999 / 925 / 800) والدولار.
- مقارنة السعر المحلي بالعالمي مع حساب الفجوة السعرية، وحاسبة سبائك/جنيه.
- **تحديث تلقائي** للأسعار كل المدة التي يوصي بها الخادم (افتراضيًا دقيقة تقريبًا)، يتوقف عند إخفاء التاب.
- **كاش على الخادم** (`stale-while-revalidate`) يمنع استهلاك كوتة المزوّد، ويعرض آخر قراءة ناجحة عند تعطّل المصدر.
- بيانات تجريبية واضحة بصريًا عند غياب المفتاح أو فشل المصدر — الصفحة لا تُكسر أبدًا.
- شارت صغير (sparkline) من نقاط سعرية **حقيقية** تُجمّع على الخادم، ولا يُرسم قبل تجمّع سجل كافٍ.
- **سجل أسعار وشارت تفاعلي** (يوم / 7 أيام / 30 يوم) من بيانات محفوظة فعليًا، مع أعلى/أدنى/التغير خلال الفترة.
- **تنبيهات أسعار عبر Web Push**: تختار المؤشر والهدف (فوق/تحت) ويوصلك إشعار على جهازك — بدون حساب ولا بريد.
- **PWA + مشاركة احترافية**: manifest وأيقونات وmaskable، صورة OG 1200×630، `robots.txt` و`sitemap.xml`،
  وشاشة «بدون اتصال» مع آخر أسعار محفوظة.
- **جولة إنتاجية**: Helmet/CSP، ضغط، كاش أصول دائم، 404 حقيقية، فحص `/api/health`، إيقاف آمن،
  صورة Docker غير جذرية + `deploy/` لـ Caddy/Nginx ونسخ احتياطي للمجلد.

## التشغيل على جهازك

> محتاج تجربة سريعة خطوة بخطوة (Windows أو macOS) مع قائمة اختبارات جاهزة؟ راجع [`RUN-LOCAL.md`](./RUN-LOCAL.md).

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
| `PROVIDER_MIN_GAP_SECONDS` | أقل فاصل إجباري بين أي قراءتين من المزوّد بالثواني (0–300) — حماية الكوتة | `15` |
| `DATA_DIR` | مجلد البيانات المحلي (السجل + التنبيهات + مفاتيح VAPID) | `./data` |
| `HISTORY_SAMPLE_MINUTES` | كل كام دقيقة تُحفظ قراءة (أثناء وجود نشاط فقط، `0` = تعطيل) | `10` |
| `HISTORY_MIN_SAMPLE_GAP_SECONDS` | أقل مدة بين قراءتين في السجل | `60` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | مفاتيح Push (اختياري؛ تُولَّد تلقائيًا وتُحفظ في `data/push.json`) | — |
| `PORT` | بورت الخادم | `3000` |
| `PUBLIC_ORIGIN` | العنوان الكامل للموقع (`https://example.com`) — يُستخدم في canonical وOG و`sitemap.xml`. لو تُرك فارغًا يُستنتج من رؤوس الطلب | — |
| `TRUST_PROXY` | عدد طبقات البروكسي الموثوقة (`1` خلف Caddy/Nginx/Cloudflare، `0` لتعطيلها) | `1` |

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
pnpm preflight  # فحص بيئة جهازك قبل التشغيل (Node, pnpm, .env, المفتاح, المنفذ)
pnpm verify     # types + اختبارات + build في أمر واحد
pnpm assets     # توليد الأيقونات وصورة المشاركة وmanifest (يُشغَّل تلقائيًا داخل Docker)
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

- `?refresh=1` — تجاهل الكاش الحديث (زر التحديث اليدوي)، **مع** احترام الفاصل الإجباري للمزوّد:
  لو طُلب التحديث قبل انتهاء `PROVIDER_MIN_GAP_SECONDS` يُرجع السيرفر آخر قراءة مع
  `X-Refresh-Throttled: 1` و`Retry-After`، والواجهة تعرض تنبيهًا لطيفًا بدل ما تكرر الطلب.
- `?debug=1` — يضيف كائن `debug`: المفتاح، عمر الكاش، آخر خطأ، عدد نداءات المزوّد،
  والفاصل المتبقي (`providerGapRemainingSeconds`) وعدد نداءات الساعة (`providerCallsLastHour`).
- `GET /api/market-prices/history?range=1d|7d|30d` — سلسلة زمنية مجمّعة لشارت الأسعار.
- **حد طلبات:** 120 طلب/دقيقة لكل IP على مسارات الأسعار، و240 على صفحات الأسعار (`429` + `Retry-After`).
  وللمزوّد نفسه حماية مزدوجة: فاصل إجباري 15 ثانية بين أي قراءتين + سقف 240 نداء/ساعة.
- `GET /api/health` — يعيد أيضًا حالة مزوّد الأسعار، عدد القراءات المحفوظة، وملخص التنبيهات.

### صفحات الأسعار (SEO)

كل مؤشر رئيسي له صفحة ثابتة **مبنية على السيرفر** (مش SPA) فيها السعر الحالي وسعر الشراء والتغير
وجدول كل الأسعار وأسئلة شائعة وJSON-LD (`Product` + `FAQPage` + `BreadcrumbList`):

| الصفحة | العنوان |
| --- | --- |
| `/gold-24` | سعر الذهب عيار 24 اليوم في مصر |
| `/gold-21` | سعر الذهب عيار 21 اليوم في مصر |
| `/gold-18` | سعر الذهب عيار 18 اليوم في مصر |
| `/gold-coin` | سعر الجنيه الذهب اليوم في مصر |
| `/dollar` | سعر الدولار اليوم في مصر (بنوك وصاغة) |

- المحتوى في `server/_core/seoPages.ts` — لإضافة صفحة جديدة أضف عنصرًا في `PRICE_PAGES` وسيظهر تلقائيًا
  في `sitemap.xml` وفي شريط الروابط في الفوتر.
- الكاش `public, max-age=60` على السيرفر، والتحديث الحي في المتصفح عبر `client/public/price-page.js`.
- الصفحات تعمل مع أي دومين لأن canonical والروابط تُبنى من `PUBLIC_ORIGIN` وقت الطلب.

### واجهات التنبيهات

| المسار | الوظيفة |
| --- | --- |
| `GET /api/alerts/config` | هل التنبيهات مهيأة + مفتاح VAPID العام |
| `POST /api/alerts/subscribe` | تسجيل اشتراك Push (`endpoint` + `keys`) وإرجاع `id` |
| `GET /api/alerts/:id` | قراءة قواعد التنبيه |
| `PUT /api/alerts/:id/rules` | استبدال قواعد التنبيه |
| `DELETE /api/alerts/:id` | إلغاء الاشتراك |
| `POST /api/alerts/:id/test` | إشعار تجريبي |

> معرّف الاشتراك (UUID عشوائي) يعمل كرمز وصول للتعديل — لا تشاركه.

### كيف نقرأ بيانات المزوّد (مهم)

- **اتجاه السعرين:** المزوّد يسمّي `sell` و`buy` من منظور العميل، وقد تكون `sell` أقل من `buy`.
  الموقع يعرض من منظور المحل، لذلك نرتّب دائمًا: **الأعلى = سعر البيع للجمهور، الأقل = سعر الشراء من الجمهور**
  (`Math.max` / `Math.min` في `readRow`). لو ظهر عمود البيع أقل من الشراء يبقى فيه خطأ لازم يتراجع.
- **نسبة التغير:** تُقرأ من `change_percent` أو بدائلها؛ ولو المزوّد مابعتش نسبة نحسبها من قراءتنا الناجحة
  السابقة (حركة حقيقية من قراءاتنا، وليست رقمًا مُختلقًا)، ولو لسه مفيش حركة نعرض `—` بدل `0%`.
- **الفجوة السعرية:** تُقارن محليًا وعالميًا **بنفس العيار** (الأوقية عيار 24 → تُحوَّل لعيار 21 × 0.875)
  قبل حساب النسبة، وإلا تظهر فجوة سالبة مضللة حوالي −10%.

كيف يعمل الكاش: طلب داخل مدة الـ TTL يُخدم من الذاكرة، وبعد انتهائها تُخدم القراءة القديمة فورًا
ويُحدَّث المزوّد في الخلفية (طلب واحد فقط في الوقت نفسه). لو فشل المزوّد، تبقى آخر قراءة ناجحة معروضة
بوسم `stale`، ولو لم يوجد أي قراءة ناجحة تُعرض بيانات تجريبية مع رسالة صريحة.

## السجل السعري والتنبيهات (بدون أي خدمة خارجية)

- **التخزين:** ملفات داخل `data/` (مستثناة من Git): `price-history/YYYY-MM-DD.jsonl` لقراءة كل فترة،
  و`push.json` للاشتراكات ومفاتيح VAPID. لا قاعدة بيانات ولا حساب سحابي.
- **التجميع:** كل قراءة ناجحة من المزوّد تُحفظ (بفاصل أدنى 60 ثانية)، ومُجمِّع دوري يعمل
  كل `HISTORY_SAMPLE_MINUTES` **فقط عند وجود زوار** حتى لا تُستهلك كوتة المزوّد.
- **الاحتفاظ:** 90 يومًا، والتنظيف تلقائي.
- **التنبيهات:** تُقيَّم عند كل قراءة جديدة، بإطلاق واحد لكل تجاوز وتهدئة 30 دقيقة لكل قاعدة.
- **النشر:** ثبّت وحدة تخزين على `/app/data` حتى لا تفقد السجل والاشتراكات مع إعادة النشر:
  `docker run -p 3000:3000 -v gold-data:/app/data --env-file .env abdullahgold`
- **iOS:** التنبيهات تعمل بعد إضافة الموقع للشاشة الرئيسية (iOS 16.4+).

## البنية

```
client/            واجهة React (Vite + Tailwind)
  src/pages/       الصفحات (Home هو لوحة السوق)
  src/components/market/  عناصر الأسعار المشتركة (شارت، حركة السعر، حالة المصدر)
  src/hooks/       useMarketPrices (تحديث تلقائي) · usePriceHistory (سجل الشارت)
server/
  _core/index.ts   نقطة التشغيل: REST (/api/...)، robots/sitemap، إيقاف آمن، فحوص بدء التشغيل
  _core/http.ts    رؤوس الأمان (Helmet + CSP)، الضغط، كاش الأصول، تقديم dist، 404 حقيقية
  _core/origin.ts  استبدال %PUBLIC_ORIGIN% بالعنوان الصحيح وقت العرض
  marketPrices.ts  مزوّد الأسعار + كاش + تهدئة الفشل
  priceHistory.ts  حفظ القراءات وتجميعها للشارت (ملفات JSONL)
  alerts.ts        اشتراكات Web Push وقواعد التنبيهات
shared/            العقد المشترك بين الواجهة والخادم (أنواع + بيانات تجريبية)
scripts/           make-assets.mjs (أيقونات/OG) · check-provider.ts · backup-data.sh
deploy/            docker-compose + Caddyfile + nginx.conf + .env.example
```

> ملاحظة: مجلد `client/src/components/ui` يحتوي فقط مكوّنات shadcn المستخدمة فعليًا.
> لإضافة مكوّن جديد: `pnpm dlx shadcn@latest add dialog`.

## الاختبارات

```bash
pnpm test
```

`server/marketPrices.test.ts` يغطي: غياب المفتاح، تحويل استجابة المزوّد، الكاش، التحديث اليدوي،
السقوط إلى آخر قراءة ناجحة/البيانات التجريبية، التهدئة التصاعدية، وبناء سلسلة الشارت.
`server/priceHistory.test.ts` يغطي الحفظ والتجميع والاحتفاظ، و`server/alerts.test.ts` يغطي
قواعد التنبيه (الإطلاق مرة واحدة، إعادة التسليح، التهدئة) وتخزين الاشتراكات،
و`server/rateLimit.test.ts` يغطي حد الطلبات في الذاكرة (الحد، الفصل بين العملاء، وتجديد النافذة).

## النشر

### أسرع طريقة: Docker Compose + Caddy (SSL تلقائي)

```bash
cp deploy/.env.example deploy/.env   # عدّل SITE_ADDRESS وPUBLIC_ORIGIN والمفتاح
docker compose -f deploy/docker-compose.yml up -d
```

- `deploy/docker-compose.yml`: خدمة `app` (غير جذرية، HEALTHCHECK، وحدة تخزين `gold-data` على `/app/data`)
  + خدمة `caddy` تصدر شهادة SSL تلقائيًا وتضغط الردود. المنفذ 3000 لا يُفتح للخارج.
- `deploy/Caddyfile` لـ Caddy، و`deploy/nginx.conf` بديل جاهز لو عندك Nginx + certbot.
- الصورة تُبنى من `Dockerfile` على ثلاث مراحل (بناء → اعتماديات إنتاج فقط → صورة تشغيل `node` غير جذرية مع `tini`).

### بدون Compose

```bash
docker build -t abdullahgold .
docker run -d --name gold -p 3000:3000 -v gold-data:/app/data --env-file .env abdullahgold
```

### صورة جاهزة من GitHub

`.github/workflows/deploy.yml` يبني الصورة على كل push إلى `main` ويدفعها إلى
`ghcr.io/aimood2030-sudo/gold:latest` (+ وسم بالـsha) بعد **smoke test** حقيقي داخل الحاوية
(`/api/health` + الصفحة الرئيسية). لو أضفت الأسرار `DEPLOY_HOST` / `DEPLOY_USER` / `DEPLOY_SSH_KEY`
والمتغير `SSH_DEPLOY=true` يتم سحب الصورة وإعادة التشغيل على السيرفر تلقائيًا.

### النسخ الاحتياطي

```bash
DATA_DIR=/srv/gold/data BACKUP_DIR=/srv/backups ./scripts/backup-data.sh
```

يحفظ `data/` كملف `tar.gz` (صلاحيات 600) ويحتفظ بآخر 14 نسخة. جدوله في cron:

```cron
0 3 * * * cd /srv/gold && DATA_DIR=./data BACKUP_DIR=/srv/backups ./scripts/backup-data.sh
```

### الفحوص بعد النشر

| الرابط | المتوقع |
| --- | --- |
| `/api/health` | `status: ok` مع `checks` (المجلد قابل للكتابة، المفتاح موجود، العنوان العام مضبوط) |
| `/robots.txt` و`sitemap.xml` | يعملان تلقائيًا بالعنوان الصحيح بدون إعادة بناء |
| `/manifest.webmanifest` | أيقونات 192/512 + maskable، اتجاه rtl، وضع standalone |

### ملاحظات إنتاجية

- **الأمان:** Helmet (CSP في الإنتاج فقط، بدون HSTS في التطوير)، منع التضمين في iframe، وضغط gzip.
- **الكاش:** أصول `assets/*` تُخدم بسنة كاملة `immutable`، أما `index.html` و`sw.js` فبـ`no-cache`.
- **بلا اتصال:** Service Worker يخزّن قشرة الموقع ويعرض `offline.html` لو انقطعت الشبكة، ويعيد آخر أسعار محفوظة.
- **الإيقاف الآمن:** SIGTERM يغلق السيرفر خلال 10 ثوانٍ (مهم مع Docker و`up -d`).
- لا تضع `DAHAB_ELYOUM_API_KEY` في أي متغير يبدأ بـ `VITE_` حتى لا يصل للمتصفح.

## CI

`.github/workflows/ci.yml` يشغّل على كل push/PR: `pnpm check` ثم `pnpm test` ثم `pnpm build`.

## الخطوات القادمة

راجع `ROADMAP.md` — الأولويات التالية: مصدر أخبار رسمي (بدل الملخصات المحذوفة)، لوحة أدمن للمحتوى،
توسيع الصفحات (مقالات/أسعار يومية) لتحسين SEO، ثم اختبارات E2E للمتصفح.
