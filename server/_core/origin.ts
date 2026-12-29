import type { Request } from "express";

/**
 * الأصل (origin) العام للموقع.
 *
 * يُستخدم في canonical و`og:url` و`robots.txt` و`sitemap.xml`، لذلك لازم يكون صح
 * مهما كان الدومين أو البروكسي. الأفضلية لـ `PUBLIC_ORIGIN` لو مضبوط، وإلا نستنتجه
 * من الطلب نفسه (مع دعم `X-Forwarded-*` خلف Nginx/Caddy).
 */
export function publicOrigin(req: Request): string {
  const configured = process.env.PUBLIC_ORIGIN?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const forwardedProto = String(req.headers["x-forwarded-proto"] ?? "").split(",")[0].trim();
  const forwardedHost = String(req.headers["x-forwarded-host"] ?? "").split(",")[0].trim();
  const host = forwardedHost || req.headers.host || "localhost:3000";
  const proto = forwardedProto || (req.secure ? "https" : "http");
  return `${proto}://${host}`.replace(/\/+$/, "");
}

/** يبدّل `%PUBLIC_ORIGIN%` في HTML عند التقديم (الدومين غير معروف وقت البناء). */
export function withOrigin(html: string, origin: string): string {
  return html.split("%PUBLIC_ORIGIN%").join(origin);
}
