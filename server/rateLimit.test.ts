import { describe, expect, it } from "vitest";
import { createLimiter } from "./_core/rateLimit";

describe("in-memory rate limiter", () => {
  it("allows requests up to the limit then blocks with a retry hint", () => {
    const limiter = createLimiter({ windowMs: 60_000, max: 3 });
    const start = 1_000_000;

    expect(limiter.take("1.1.1.1", start).allowed).toBe(true);
    expect(limiter.take("1.1.1.1", start + 10).allowed).toBe(true);
    expect(limiter.take("1.1.1.1", start + 20).allowed).toBe(true);

    const blocked = limiter.take("1.1.1.1", start + 30);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("counts each client separately", () => {
    const limiter = createLimiter({ windowMs: 1_000, max: 1 });
    expect(limiter.take("a", 0).allowed).toBe(true);
    expect(limiter.take("a", 1).allowed).toBe(false);
    expect(limiter.take("b", 1).allowed).toBe(true);
  });

  it("resets the window after it expires", () => {
    const limiter = createLimiter({ windowMs: 1_000, max: 1 });
    expect(limiter.take("a", 0).allowed).toBe(true);
    expect(limiter.take("a", 500).allowed).toBe(false);
    expect(limiter.take("a", 1_100).allowed).toBe(true);
  });
});
