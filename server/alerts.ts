import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Express, Request } from "express";
import * as webPushNamespace from "web-push";
import { z } from "zod";
import type { MarketPricesPayload } from "@shared/marketPrices";

/**
 * تنبيهات الأسعار عبر Web Push — بدون أي خدمة خارجية أو حساب مستخدم.
 *
 * - مفاتيح VAPID تُولّد تلقائيًا على أول تشغيل وتُحفظ في `data/push.json`.
 * - الاشتراكات والقواعد تُحفظ في نفس الملف (مستثنى من Git).
 * - التقييم يعمل عند كل قراءة جديدة من المزوّد، مع تهدئة 30 دقيقة لكل قاعدة.
 */

const COOLDOWN_MS = 30 * 60 * 1000;

// web-push حزمة CommonJS: نتعامل مع interop الافتراضي بشكل صريح حتى تعمل
// في كل من vitest وحزمة esbuild الإنتاجية.
const webpush = ((webPushNamespace as unknown as { default?: typeof webPushNamespace }).default ??
  webPushNamespace) as typeof webPushNamespace;

export type AlertDirection = "above" | "below";

export type AlertRule = {
  label: string;
  direction: AlertDirection;
  target: number;
};

export type StoredRule = AlertRule & { armed: boolean; lastFiredAt: number };

export type PushSubscriptionRecord = {
  id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  rules: StoredRule[];
  createdAt: number;
};

type Store = {
  vapid: { publicKey: string; privateKey: string } | null;
  subscriptions: PushSubscriptionRecord[];
};

const ruleSchema = z.object({
  label: z.string().trim().min(1).max(40),
  direction: z.enum(["above", "below"]),
  target: z.number().finite().positive().max(10_000_000),
});

const subscribeSchema = z.object({
  endpoint: z.string().url().max(1024),
  keys: z.object({ p256dh: z.string().min(1).max(512), auth: z.string().min(1).max(512) }),
  rules: z.array(ruleSchema).max(10).optional(),
});

const rulesSchema = z.object({ rules: z.array(ruleSchema).max(10) });

function dataDir(): string {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

function storePath(): string {
  return path.join(dataDir(), "push.json");
}

let store: Store | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function loadStore(): Store {
  if (store) return store;
  try {
    const raw = JSON.parse(fs.readFileSync(storePath(), "utf8")) as Partial<Store>;
    store = {
      vapid: raw.vapid && raw.vapid.publicKey && raw.vapid.privateKey ? raw.vapid : null,
      subscriptions: Array.isArray(raw.subscriptions) ? raw.subscriptions : [],
    };
  } catch {
    store = { vapid: null, subscriptions: [] };
  }
  if (!store.vapid) store.vapid = resolveVapidKeys();
  return store;
}

/** مفاتيح VAPID: من متغيرات البيئة لو موجودة، وإلا تُولّد وتُحفظ محليًا. */
function resolveVapidKeys(): { publicKey: string; privateKey: string } {
  const fromEnv = { publicKey: process.env.VAPID_PUBLIC_KEY ?? "", privateKey: process.env.VAPID_PRIVATE_KEY ?? "" };
  if (fromEnv.publicKey && fromEnv.privateKey) return fromEnv;
  const generated = webpush.generateVAPIDKeys() as { publicKey: string; privateKey: string };
  return generated;
}

function persist(): void {
  const snapshot = JSON.stringify(loadStore(), null, 2);
  writeQueue = writeQueue
    .then(async () => {
      await fs.promises.mkdir(dataDir(), { recursive: true });
      await fs.promises.writeFile(storePath(), snapshot, "utf8");
    })
    .catch(error => console.warn("[Alerts] تعذر حفظ الاشتراكات:", error instanceof Error ? error.message : error));
}

function vapidSubject(): string {
  return process.env.VAPID_SUBJECT || "mailto:alerts@abdullahgold.local";
}

function configureWebPush(): boolean {
  const { publicKey, privateKey } = loadStore().vapid ?? {};
  if (!publicKey || !privateKey) return false;
  try {
    webpush.setVapidDetails(vapidSubject(), publicKey, privateKey);
    return true;
  } catch (error) {
    console.warn("[Alerts] إعداد VAPID فشل:", error instanceof Error ? error.message : error);
    return false;
  }
}

export function pushPublicKey(): string | null {
  return loadStore().vapid?.publicKey ?? null;
}

function priceFor(payload: MarketPricesPayload, label: string): number | null {
  const row = [...payload.gold, ...payload.silver, ...payload.currencies].find(item => item.label === label);
  return row ? row.sell : null;
}

/**
 * قرار إطلاق التنبيه لقاعدة واحدة.
 * يُطلق مرة واحدة عند تجاوز الهدف، ثم يعيد التسليح بعد ابتعاد السعر.
 */
export function evaluateRule(rule: StoredRule, price: number | null, now: number, cooldownMs = COOLDOWN_MS): { fire: boolean; rule: StoredRule } {
  if (price === null) return { fire: false, rule };
  const met = rule.direction === "above" ? price >= rule.target : price <= rule.target;

  if (!met) return { fire: false, rule: { ...rule, armed: true } };
  if (!rule.armed) return { fire: false, rule };

  // lastFiredAt === 0 يعني إن القاعدة لم تُطلق قبل كده → لا تهدئة
  if (rule.lastFiredAt > 0 && now - rule.lastFiredAt < cooldownMs) {
    return { fire: false, rule: { ...rule, armed: false } };
  }
  return { fire: true, rule: { ...rule, armed: false, lastFiredAt: now } };
}

function notificationBody(rule: AlertRule, price: number): { title: string; body: string } {
  const direction = rule.direction === "above" ? "وصل" : "نزل إلى";
  return {
    title: `تنبيه سعر · ${rule.label}`,
    body: `${rule.label} ${direction} ${price.toLocaleString("en-EG")} ج.م (هدفك: ${rule.target.toLocaleString("en-EG")}).`,
  };
}

async function sendTo(record: PushSubscriptionRecord, title: string, body: string): Promise<boolean> {
  if (!configureWebPush()) return false;
  try {
    await webpush.sendNotification(
      { endpoint: record.endpoint, keys: record.keys },
      JSON.stringify({ title, body, url: "/#alerts" })
    );
    return true;
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode === 404 || statusCode === 410) {
      removeSubscription(record.id);
    } else {
      console.warn("[Alerts] إرسال فشل:", error instanceof Error ? error.message : error);
    }
    return false;
  }
}

/** تقييم كل القواعد على قراءة جديدة. */
export async function evaluateAlerts(payload: MarketPricesPayload): Promise<number> {
  const current = loadStore();
  if (current.subscriptions.length === 0) return 0;
  const now = Date.now();
  let fired = 0;
  const jobs: Promise<boolean>[] = [];

  for (const record of current.subscriptions) {
    record.rules = record.rules.map(rule => {
      const price = priceFor(payload, rule.label);
      const result = evaluateRule(rule, price, now);
      if (result.fire && price !== null) {
        fired += 1;
        const { title, body } = notificationBody(rule, price);
        jobs.push(sendTo(record, title, body));
      }
      return result.rule;
    });
  }

  if (fired > 0) persist();
  await Promise.all(jobs);
  return fired;
}

export function removeSubscription(id: string): void {
  const current = loadStore();
  const before = current.subscriptions.length;
  current.subscriptions = current.subscriptions.filter(record => record.id !== id);
  if (current.subscriptions.length !== before) persist();
}

export function upsertRules(id: string, rules: AlertRule[]): StoredRule[] | null {
  const current = loadStore();
  const record = current.subscriptions.find(item => item.id === id);
  if (!record) return null;
  const previous = new Map(record.rules.map(rule => [`${rule.label}|${rule.direction}|${rule.target}`, rule]));
  record.rules = rules.map(rule => {
    const key = `${rule.label}|${rule.direction}|${rule.target}`;
    return previous.get(key) ?? { ...rule, armed: true, lastFiredAt: 0 };
  });
  persist();
  return record.rules;
}

export function createSubscription(input: z.infer<typeof subscribeSchema>): { id: string; rules: StoredRule[] } {
  const current = loadStore();
  const existing = current.subscriptions.find(record => record.endpoint === input.endpoint);
  const rules: StoredRule[] = (input.rules ?? []).map(rule => ({ ...rule, armed: true, lastFiredAt: 0 }));

  if (existing) {
    existing.keys = input.keys;
    if (rules.length > 0) existing.rules = rules;
    persist();
    return { id: existing.id, rules: existing.rules };
  }

  const record: PushSubscriptionRecord = {
    id: crypto.randomUUID(),
    endpoint: input.endpoint,
    keys: input.keys,
    rules,
    createdAt: Date.now(),
  };
  current.subscriptions.push(record);
  persist();
  return { id: record.id, rules: record.rules };
}

export function getSubscription(id: string): PushSubscriptionRecord | null {
  return loadStore().subscriptions.find(record => record.id === id) ?? null;
}

export type AlertsStatus = {
  subscriptions: number;
  rules: number;
  vapidConfigured: boolean;
};

export function alertsStatus(): AlertsStatus {
  const current = loadStore();
  return {
    subscriptions: current.subscriptions.length,
    rules: current.subscriptions.reduce((total, record) => total + record.rules.length, 0),
    vapidConfigured: Boolean(current.vapid?.publicKey && current.vapid?.privateKey),
  };
}

// ---------------------------------------------------------------------------
// HTTP routes
// ---------------------------------------------------------------------------

const attempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: Request): string {
  return (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim() ?? req.ip ?? "unknown";
}

function rateLimited(req: Request, limit = 20): boolean {
  const key = clientKey(req);
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

export function registerAlertRoutes(app: Express): void {
  app.get("/api/alerts/config", (_req, res) => {
    res.set("Cache-Control", "no-store").json({
      enabled: Boolean(pushPublicKey()),
      publicKey: pushPublicKey(),
    });
  });

  app.post("/api/alerts/subscribe", (req, res) => {
    if (rateLimited(req)) return res.status(429).json({ error: "too-many-requests" });
    const parsed = subscribeSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid-subscription" });
    if (!configureWebPush()) return res.status(503).json({ error: "push-not-configured" });
    const result = createSubscription(parsed.data);
    return res.json({ id: result.id, rules: result.rules.map(({ label, direction, target }) => ({ label, direction, target })) });
  });

  app.get("/api/alerts/:id", (req, res) => {
    const record = getSubscription(req.params.id);
    if (!record) return res.status(404).json({ error: "not-found" });
    return res.json({
      id: record.id,
      rules: record.rules.map(({ label, direction, target }) => ({ label, direction, target })),
      createdAt: new Date(record.createdAt).toISOString(),
    });
  });

  app.put("/api/alerts/:id/rules", (req, res) => {
    if (rateLimited(req)) return res.status(429).json({ error: "too-many-requests" });
    const parsed = rulesSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid-rules" });
    const rules = upsertRules(req.params.id, parsed.data.rules);
    if (!rules) return res.status(404).json({ error: "not-found" });
    return res.json({ rules: rules.map(({ label, direction, target }) => ({ label, direction, target })) });
  });

  app.delete("/api/alerts/:id", (req, res) => {
    if (rateLimited(req)) return res.status(429).json({ error: "too-many-requests" });
    removeSubscription(req.params.id);
    return res.json({ success: true });
  });

  app.post("/api/alerts/:id/test", async (req, res) => {
    if (rateLimited(req)) return res.status(429).json({ error: "too-many-requests" });
    const record = getSubscription(req.params.id);
    if (!record) return res.status(404).json({ error: "not-found" });
    const sent = await sendTo(record, "تنبيه تجريبي · عبدالله عباس", "لو وصلتك الرسالة دي يبقى التنبيهات شغالة على الجهاز ده.");
    return res.status(sent ? 200 : 502).json({ success: sent });
  });
}

/** للاختبارات فقط */
export function resetAlertsStateForTests(): void {
  store = null;
  attempts.clear();
  writeQueue = Promise.resolve();
}
