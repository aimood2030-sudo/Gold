import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { demoMarketPrices } from "@shared/marketPrices";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bucketSamples,
  getHistory,
  historyDir,
  parseSample,
  recordSample,
  resetHistoryStateForTests,
  type HistoryPoint,
} from "./priceHistory";

let tempDir = "";

function writeSamples(samples: HistoryPoint[], day = new Date().toISOString().slice(0, 10)): void {
  fs.mkdirSync(historyDir(), { recursive: true });
  fs.writeFileSync(path.join(historyDir(), `${day}.jsonl`), samples.map(sample => JSON.stringify(sample)).join("\n") + "\n", "utf8");
}

const sample = (t: number, k21: number): HistoryPoint => ({ t, k24: k21 + 800, k21, k18: k21 - 800, coin: k21 * 8, usd: 51 });

describe("price history store", () => {
  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "gold-history-"));
    vi.stubEnv("DATA_DIR", tempDir);
    resetHistoryStateForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetHistoryStateForTests();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("parses only valid sample lines", () => {
    expect(parseSample('{"t":1000,"k21":5600}')).toEqual({ t: 1000, k24: null, k21: 5600, k18: null, coin: null, usd: null });
    expect(parseSample("not json")).toBeNull();
    expect(parseSample('{"k21":5600}')).toBeNull();
    expect(parseSample("")).toBeNull();
  });

  it("keeps the last reading of each bucket, ordered by time", () => {
    const hour = 60 * 60 * 1000;
    const base = 1_700_000_000_000;
    const bucketed = bucketSamples([sample(base + 5, 5600), sample(base + 10, 5610), sample(base + hour + 5, 5620)], hour);

    expect(bucketed).toHaveLength(2);
    expect(bucketed[0].k21).toBe(5610);
    expect(bucketed[1].k21).toBe(5620);
  });

  it("stores a reading and reads it back through the API payload", async () => {
    await recordSample(demoMarketPrices());

    const history = await getHistory("1d");
    expect(history.sampleCount).toBe(1);
    expect(history.points).toHaveLength(1);
    expect(history.points[0].k21).toBe(5610);
    expect(history.points[0].usd).toBe(51.12);
    expect(history.firstAt).not.toBeNull();
  });

  it("ignores a second reading that arrives inside the minimum gap", async () => {
    await recordSample(demoMarketPrices());
    await recordSample(demoMarketPrices());

    const history = await getHistory("1d");
    expect(history.sampleCount).toBe(1);
  });

  it("aggregates older files and exposes sample metadata", async () => {
    const hour = 60 * 60 * 1000;
    // نبدأ من بداية الساعة الحالية حتى تكون كل قراءة في ساعة (bucket) مختلفة
    const base = Math.floor(Date.now() / hour) * hour;
    writeSamples([sample(base - 2 * hour, 5500), sample(base - hour, 5550), sample(base, 5600)]);

    const day = await getHistory("1d");
    expect(day.sampleCount).toBe(3);
    expect(day.points).toHaveLength(3);
    expect(day.sampleIntervalSeconds).toBeGreaterThan(0);

    const week = await getHistory("7d");
    expect(week.points.length).toBeLessThanOrEqual(day.points.length);
    expect(week.bucketMs).toBe(3 * 60 * 60 * 1000);

    // نطاق غير معروف يرجع إلى اليوم
    const fallback = await getHistory("whatever");
    expect(fallback.range).toBe("1d");
  });

  it("returns an empty series instead of failing when nothing is stored", async () => {
    const history = await getHistory("30d");
    expect(history.sampleCount).toBe(0);
    expect(history.points).toEqual([]);
    expect(history.firstAt).toBeNull();
  });
});
