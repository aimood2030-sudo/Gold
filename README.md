# عبدالله عباس | أسعار الذهب

تطبيق محمول عربي RTL لأسعار الذهب والفضة والعملات والأخبار، بهوية سوداء وذهبية.
يأخذ الأسعار من مصادر عامة مباشرة (بدون مفتاح API)، ويدعم التنبيهات السعرية والحاسبة.

مبني على React / Vite (واجهة) + Express (خادم) + Capacitor (تطبيق أندرويد أصلي).

## الواجهات
- **الرئيسية**: سعر الذهب الحي مع منحنى، اختيار العيار، الأوقية العالمية، الفجوة المحلية، موجز الأخبار.
- **الأسعار**: جداول الذهب والفضة والعملات، بطاقات قابلة للتوسيع.
- **الحاسبة**: حساب قيمة القطعة مع المصنعية والدمغة والضريبة.
- **الأخبار**: أخبار السوق العربي مع تفاصيل.
- **التنبيهات**: تنبيه سعري لأي عيار، مع تحديث تلقائي.

## العمل على الويب

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

- `pnpm build` / `pnpm start`: build وتشغيل `dist/`.
- `pnpm check`: فحص TypeScript.
- `pnpm test`: الاختبارات.

## بناء تطبيق أندرويد حقيقي (APK)

التطبيق متحول لـ **مشروع Android Studio أصلي** عبر Capacitor.
الخادم مش مطلوب عشان التطبيق يشتغل — البيانات بتجي من مصادر عامة مباشرة
والأخبار فيها نسخة مضمونة في التطبيق.

### أولًا: بناء الواجهة
```bash
pnpm install
pnpm build      # بينتج dist/public/ (اللي بتتنسخ في مشروع الأندرويد)
```

### ثانيًا: مزامنة مشروع الأندرويد
```bash
npx cap sync android
```

### ثالثًا: بناء APK
عندك طريقتين:

**الطريقة 1 — من داخل الـ repo (أنسب للأتمتة):**
```bash
cd android
./gradlew assembleDebug      # بينتج APK في android/app/build/outputs/apk/debug/
```
للـ Release:
```bash
./gradlew assembleRelease
```

**الطريقة 2 — من Android Studio:**
1. افتح مشروع `android/` في Android Studio.
2. انتظر حتى يكتمل تنزيل dependencies وبناء Gradle.
3. من menu **Build → Build Bundle(s)/APK(s) → Build APK(s)**.
4. الـ APK يظهر في `android/app/build/outputs/apk/`.

> ملاحظة: بناء الـ APK بيحتاج **Android SDK + JDK** على الجهاز اللي بتبنى عليه.
> الـ `android/` مشروع جاهز كامل (بـ Gradle wrapper)، فكل اللي محتاجه بيئة أندرويد.

### Install التطبيق على الموبايل
- ارسل ملف `.apk` على الموبايل وافتحه للتثبيت، أو
- وصل الموبايل بالكمبيوتر وركب الـ APK بـ `adb install`:
```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

## الـ data layer
- **المصادر بالترتيب**: مصادر عامة مباشرة (`api.gold-api.com` للذهب والفضة +
  `open.er-api.com` لسعر الصرف) → الخادم `/api/market-prices` → بيانات تجريبية واضحة.
- **التنبيهات والقراءات التاريخية** بتتحفظ محلياً (localStorage).
- نقطة ربط بشاشة عالمية جاهزة: عيّن `DAHAB_ELYOUM_API_KEY` في الـ server عشان تصل لبيانات حية.

## الهيكل
```
client/         واجهة React/Vite
server/         خادم Express (market-prices، news)
shared/         بيانات مشتركة (news)
android/        مشروع Android Studio الأصلي (Capacitor)
capacitor.config.ts   إعدادات Capacitor
```
