import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSubscription,
  evaluateAlerts,
  evaluateRule,
  getSubscription,
  removeSubscription,
  resetAlertsStateForTests,
  upsertRules,
  type StoredRule,
} from "./alerts";

const rule = (overrides: Partial<StoredRule> = {}): StoredRule => ({
  label: "عيار 21",
  direction: "above",
  target: 5700,
  armed: true,
  lastFiredAt: 0,
  ...overrides,
});

let tempDir = "";

describe("alert rules", () => {
  it("fires once when the price reaches the target", () => {
    const now = 1_000_000;
    const { fire, rule: next } = evaluateRule(rule(), 5700, now);

    expect(fire).toBe(true);
    expect(next.armed).toBe(false);
    expect(next.lastFiredAt).toBe(now);
  });

  it("does not repeat while the price stays above the target", () => {
    const after = evaluateRule(rule({ armed: false, lastFiredAt: 1_000 }), 5800, 2_000);
    expect(after.fire).toBe(false);
    expect(after.rule.armed).toBe(false);
  });

  it("re-arms after the price leaves the target zone", () => {
    const left = evaluateRule(rule({ armed: false }), 5600, 2_000);
    expect(left.fire).toBe(false);
    expect(left.rule.armed).toBe(true);
  });

  it("respects the cooldown window", () => {
    const now = 5_000_000;
    const fired = evaluateRule(rule({ armed: true, lastFiredAt: now - 1000 }), 5800, now, 30 * 60 * 1000);
    expect(fired.fire).toBe(false);
    expect(fired.rule.armed).toBe(false);
  });

  it("handles a below-target rule and a missing price", () => {
    const below = evaluateRule(rule({ direction: "below", target: 5500 }), 5400, 1_000);
    expect(below.fire).toBe(true);
    expect(evaluateRule(rule(), null, 1_000).fire).toBe(false);
  });
});

describe("alert subscriptions store", () => {
  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "gold-alerts-"));
    vi.stubEnv("DATA_DIR", tempDir);
    resetAlertsStateForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetAlertsStateForTests();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const base = {
    endpoint: "https://push.example/abc",
    keys: { p256dh: "key", auth: "auth" },
    rules: [{ label: "عيار 21", direction: "above" as const, target: 5700 }],
  };

  it("creates a subscription, reuses it for the same endpoint and updates rules", () => {
    const created = createSubscription(base);
    expect(created.id).toMatch(/[0-9a-f-]{36}/);
    expect(created.rules).toHaveLength(1);
    expect(created.rules[0].armed).toBe(true);

    const again = createSubscription(base);
    expect(again.id).toBe(created.id);

    const updated = upsertRules(created.id, [
      { label: "عيار 21", direction: "above", target: 5700 },
      { label: "دولار البنوك", direction: "below", target: 50 },
    ]);
    expect(updated).toHaveLength(2);
    const record = getSubscription(created.id);
    expect(record?.rules).toHaveLength(2);
    // قاعدة موجودة مسبقًا تحتفظ بحالتها بدل إعادة التسليح
    expect(record?.rules.find(item => item.label === "عيار 21")).toBeTruthy();
  });

  it("removes a subscription", () => {
    const created = createSubscription(base);
    removeSubscription(created.id);
    expect(getSubscription(created.id)).toBeNull();
  });

  it("does nothing when there are no subscriptions to evaluate", async () => {
    await expect(evaluateAlerts({} as never)).resolves.toBe(0);
  });

  it("persists subscriptions to disk", async () => {
    createSubscription(base);
    const file = path.join(tempDir, "push.json");
    await vi.waitFor(() => expect(fs.existsSync(file)).toBe(true));
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as { subscriptions: unknown[]; vapid: { publicKey: string } };
    expect(raw.subscriptions).toHaveLength(1);
    expect(raw.vapid.publicKey.length).toBeGreaterThan(10);
  });
});
