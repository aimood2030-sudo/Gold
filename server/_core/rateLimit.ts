import type { NextFunction, Request, Response } from "express";

/**
 * حدّ طلبات بسيط في الذاكرة (بدون Redis) — كافٍ لموقع يعمل على عملية واحدة.
 * الغرض: حماية السيرفر وكوتة مزوّد الأسعار من بوت أو زر تحديث متكرر.
 */
export type LimiterOptions = {
  windowMs: number;
  max: number;
};

export type LimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

type Bucket = { count: number; resetAt: number };

const MAX_BUCKETS = 20_000;

export function createLimiter(options: LimiterOptions) {
  const buckets = new Map<string, Bucket>();

  function prune(now: number) {
    if (buckets.size < MAX_BUCKETS) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
    // لو لسه ممتلئ: نتخلص من أقدم مفتاح (أقل ضرر من الانفجار)
    if (buckets.size >= MAX_BUCKETS) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }
  }

  return {
    take(key: string, now = Date.now()): LimitResult {
      prune(now);
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + options.windowMs });
        return { allowed: true, remaining: options.max - 1, retryAfterSeconds: 0 };
      }
      if (bucket.count >= options.max) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
        };
      }
      bucket.count += 1;
      return { allowed: true, remaining: options.max - bucket.count, retryAfterSeconds: 0 };
    },
    reset() {
      buckets.clear();
    },
    get size() {
      return buckets.size;
    },
  };
}

function clientKey(req: Request): string {
  // trust proxy مضبوط، فـ req.ip يعكس عنوان الزائر الحقيقي خلف البروكسي
  return req.ip || req.socket.remoteAddress || "unknown";
}

export function rateLimitMiddleware(options: LimiterOptions & { name?: string }) {
  const limiter = createLimiter(options);
  const name = options.name ?? "api";

  const middleware = (req: Request, res: Response, next: NextFunction) => {
    const result = limiter.take(clientKey(req));
    res.setHeader("X-RateLimit-Limit", String(options.max));
    res.setHeader("X-RateLimit-Remaining", String(result.remaining));
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSeconds));
      res.setHeader("Cache-Control", "no-store");
      void name;
      res.status(429).json({
        error: "too-many-requests",
        message: "عدد الطلبات كبير — جرّب بعد لحظات",
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return;
    }
    next();
  };

  return Object.assign(middleware, { limiter });
}
