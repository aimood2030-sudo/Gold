/**
 * فحص سريع لمزوّد الأسعار من سطر الأوامر.
 *
 *   pnpm check:provider
 *
 * يستخدم نفس مسار الكود الحقيقي (server/marketPrices.ts) فيقرأ المفتاح من .env،
 * ينادي المزوّد، ويطبع النتيجة. مناسب للتحقق من المفتاح قبل النشر أو بعد تغييره.
 */
import "dotenv/config";
import { getMarketPrices, getMarketPricesDebug, cacheTtlSeconds } from "../server/marketPrices";

const line = (label: string, value: unknown) => console.log(`  ${label.padEnd(22)} ${String(value)}`);

console.log("\nفحص مزوّد الأسعار — الذهب اليوم\n");

const started = Date.now();
const payload = await getMarketPrices({ force: true });
const elapsed = Date.now() - started;
const debug = getMarketPricesDebug();

line("المفتاح مضبوط؟", debug.providerConfigured ? "نعم" : "لا (أضف DAHAB_ELYOUM_API_KEY في .env)");
line("عنوان المزوّد", debug.providerBaseUrl);
line("مدة الكاش", `${cacheTtlSeconds()} ثانية`);
line("زمن الطلب", `${elapsed} ms`);
line("المصدر", `${payload.source} — ${payload.sourceLabel}`);
line("حالة الحداثة", payload.freshness.status);
line("آخر خطأ", debug.lastError ?? "لا يوجد");

console.log("\nالأسعار المرجعة:");
for (const row of [...payload.gold, ...payload.silver, ...payload.currencies]) {
  console.log(`  ${row.label.padEnd(16)} بيع ${row.sell} / شراء ${row.buy}  (${row.up ? "▲" : "▼"} ${row.change}%)`);
}
console.log(
  `\nالأوقية: $${payload.premium.ounceUsd} · المحلي مقابل العالمي: ${payload.premium.gapPercent}%\n`
);

if (payload.source !== "dahab-elyoum") {
  console.error(
    [
      "فشل الاتصال بالمزوّد — الأسعار المعروضة ليست حقيقية.",
      "راجع آخر خطأ أعلاه. لو كنت داخل بيئة معاينة/ساندبوكس تحجب الشبكة الخارجية،",
      "شغّل الأمر ده على جهازك أو السيرفر الفعلي للتحقق من المفتاح.",
      "",
    ].join("\n")
  );
  process.exitCode = 1;
} else {
  console.log("الاتصال بالمزوّد ناجح والأسعار حقيقية.\n");
}
