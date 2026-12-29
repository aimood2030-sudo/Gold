import fs from "node:fs";
import path from "node:path";
import type { MarketPricesPayload } from "@shared/marketPrices";

/**
 * سجل الأسعار — تخزين محلي بدون أي خدمة خارجية.
 *
 * ملف JSONL لكل يوم داخل `data/price-history/`، سطر لكل قراءة ناجحة.
 * الهدف: شارتات حقيقية (يوم/أسبوع/شهر) من غير قاعدة بيانات ولا اعتماد على أي خدمة خارجية.
 * المجلد `data/` مستثنى من Git.
 */

export type HistoryRange = "1d" | "7d" | "30d";

export type HistoryPoint = {
  t: number;
  k24: number | null;
  k21: number | null;
  k18: number | null;
  coin: number | null;
  usd: number | null;
};

export type HistoryPayload = {
  range: HistoryRange;
  bucketMs: number;
  points: HistoryPoint[];
  sampleCount: number;
  firstAt: string | null;
  lastAt: string | null;
  /** المدة بين قراءتين متتاليتين في السجل (تقريبية) */
  sampleIntervalSeconds: number;
};

const RANGE_BUCKETS: Record<HistoryRange, { days: number; bucketMs: number }> = {
  "1d": { days: 1, bucketMs: 60 * 60 * 1000 },
  "7d": { days: 7, bucketMs: 3 * 60 * 60 * 1000 },
  "30d": { days: 30, bucketMs: 24 * 60 * 60 * 1000 },
};

const RETENTION_DAYS = 90;
const DEFAULT_MIN_SAMPLE_GAP_MS = 60_000;
const CACHE_TTL_MS = 20_000;
const DAY_MS = 24 * 60 * 60 * 1000;

function minSampleGapMs(): number {
  const seconds = Number(process.env.HISTORY_MIN_SAMPLE_GAP_SECONDS);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : DEFAULT_MIN_SAMPLE_GAP_MS;
}

function dataDir(): string {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

export function historyDir(): string {
  return path.join(dataDir(), "price-history");
}

let lastSampleAt = 0;
let lastCleanupAt = 0;
const cache = new Map<HistoryRange, { payload: HistoryPayload; at: number }>();

function dateKey(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function ensureDir(): void {
  fs.mkdirSync(historyDir(), { recursive: true });
}

function sampleFromPayload(payload: MarketPricesPayload): HistoryPoint {
  const gold = (label: string) => payload.gold.find(row => row.label === label)?.sell ?? null;
  const usd = payload.currencies.find(row => row.label === "دولار البنوك")?.sell ?? payload.currencies[0]?.sell ?? null;
  return {
    t: Date.now(),
    k24: gold("عيار 24"),
    k21: gold("عيار 21"),
    k18: gold("عيار 18"),
    coin: gold("الجنيه الذهب"),
    usd,
  };
}

/** يضيف قراءة للسجل — يتخطى التكرار القريب ويقصّر الاحتفاظ تلقائيًا. */
export async function recordSample(payload: MarketPricesPayload): Promise<void> {
  const now = Date.now();
  if (now - lastSampleAt < minSampleGapMs()) return;
  lastSampleAt = now;

  try {
    ensureDir();
    const line = JSON.stringify(sampleFromPayload(payload)) + "\n";
    await fs.promises.appendFile(path.join(historyDir(), `${dateKey(now)}.jsonl`), line, "utf8");
    cache.clear();
    if (now - lastCleanupAt > 6 * 60 * 60 * 1000) {
      lastCleanupAt = now;
      await cleanupOldFiles(now);
    }
  } catch (error) {
    console.warn("[PriceHistory] تعذر حفظ القراءة:", error instanceof Error ? error.message : error);
  }
}

async function cleanupOldFiles(now: number): Promise<void> {
  try {
    const cutoff = dateKey(now - RETENTION_DAYS * DAY_MS);
    const files = await fs.promises.readdir(historyDir());
    await Promise.all(
      files
        .filter(file => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(file) && file.slice(0, 10) < cutoff)
        .map(file => fs.promises.unlink(path.join(historyDir(), file)).catch(() => undefined))
    );
  } catch {
    /* التنظيف اختياري */
  }
}

export function parseSample(line: string): HistoryPoint | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    const raw = JSON.parse(trimmed) as Partial<HistoryPoint>;
    if (typeof raw.t !== "number" || !Number.isFinite(raw.t)) return null;
    const pick = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
    return { t: raw.t, k24: pick(raw.k24), k21: pick(raw.k21), k18: pick(raw.k18), coin: pick(raw.coin), usd: pick(raw.usd) };
  } catch {
    return null;
  }
}

/** يقرأ القراءات من الملفات (الأقدم أولًا) بدءًا من لحظة معينة. */
export async function readSamples(sinceMs: number): Promise<HistoryPoint[]> {
  try {
    const files = await fs.promises.readdir(historyDir());
    const since = dateKey(sinceMs);
    const wanted = files.filter(file => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(file) && file.slice(0, 10) >= since).sort();
    const samples: HistoryPoint[] = [];
    for (const file of wanted) {
      const content = await fs.promises.readFile(path.join(historyDir(), file), "utf8");
      for (const line of content.split("\n")) {
        const sample = parseSample(line);
        if (sample && sample.t >= sinceMs) samples.push(sample);
      }
    }
    return samples.sort((a, b) => a.t - b.t);
  } catch {
    return [];
  }
}

/**
 * يجمّع القراءات في نقاط ثابتة: آخر قراءة داخل كل فترة.
 * دالة نقية عشان تُختبر بسهولة.
 */
export function bucketSamples(samples: HistoryPoint[], bucketMs: number): HistoryPoint[] {
  const buckets = new Map<number, HistoryPoint>();
  for (const sample of samples) {
    buckets.set(Math.floor(sample.t / bucketMs) * bucketMs, sample);
  }
  return [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([, sample]) => sample);
}

export function rangeConfig(range: string): { days: number; bucketMs: number } {
  return RANGE_BUCKETS[(range as HistoryRange) in RANGE_BUCKETS ? (range as HistoryRange) : "1d"];
}

export async function getHistory(rangeInput: string): Promise<HistoryPayload> {
  const range = (rangeInput in RANGE_BUCKETS ? rangeInput : "1d") as HistoryRange;
  const cached = cache.get(range);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.payload;

  const { days, bucketMs } = RANGE_BUCKETS[range];
  const since = Date.now() - days * DAY_MS;
  const samples = await readSamples(since);
  const points = bucketSamples(samples, bucketMs);
  const first = samples[0];
  const last = samples[samples.length - 1];
  const sampleIntervalSeconds =
    samples.length > 1 ? Math.max(1, Math.round((last.t - first.t) / 1000 / (samples.length - 1))) : 0;

  const payload: HistoryPayload = {
    range,
    bucketMs,
    points,
    sampleCount: samples.length,
    firstAt: first ? new Date(first.t).toISOString() : null,
    lastAt: last ? new Date(last.t).toISOString() : null,
    sampleIntervalSeconds,
  };
  cache.set(range, { payload, at: Date.now() });
  return payload;
}

export type HistoryStatus = {
  dataDir: string;
  daysStored: number;
  totalSamples: number;
  lastSampleAt: string | null;
};

export async function getHistoryStatus(): Promise<HistoryStatus> {
  const samples = await readSamples(Date.now() - RETENTION_DAYS * DAY_MS);
  const last = samples[samples.length - 1];
  const first = samples[0];
  return {
    dataDir: historyDir(),
    daysStored: first ? Math.max(1, Math.ceil((Date.now() - first.t) / DAY_MS)) : 0,
    totalSamples: samples.length,
    lastSampleAt: last ? new Date(last.t).toISOString() : null,
  };
}

/** للاختبارات فقط */
export function resetHistoryStateForTests(): void {
  lastSampleAt = 0;
  lastCleanupAt = 0;
  cache.clear();
}
