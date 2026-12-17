import { describe, expect, test } from "bun:test";
import { createRateLimiter } from "./rate-limit";

class FakeRedis {
  private readonly counts = new Map<string, number>();

  async zremrangebyscore() {
    return 0;
  }

  async zadd(key: string) {
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    return 1;
  }

  async zcard(key: string) {
    return this.counts.get(key) ?? 0;
  }

  async zrange() {
    return ["member", Date.now().toString()];
  }

  async pexpire() {
    return 1;
  }
}

class FailingRedis {
  async zremrangebyscore() {
    throw new Error("redis unavailable");
  }
}

describe("rate limiter", () => {
  test("uses Redis TCP client when REDIS_URL is configured without token", async () => {
    const limiter = createRateLimiter(2, 60, "login", {
      redisUrl: "redis://127.0.0.1:6379",
      redisClient: new FakeRedis(),
    });

    const first = await limiter.limit("ip-a");
    const second = await limiter.limit("ip-a");
    const third = await limiter.limit("ip-a");

    expect(first.success).toBe(true);
    expect(second.success).toBe(true);
    expect(third.success).toBe(false);
    expect(third.limit).toBe(2);
    expect(third.remaining).toBe(0);
  });

  test("falls back to in-memory limiter when REDIS_URL is missing", async () => {
    const limiter = createRateLimiter(1, 60, "submission", { redisUrl: undefined });

    expect(await limiter.limit("ip-b")).toMatchObject({ success: true, limit: 1, remaining: 0 });
    expect(await limiter.limit("ip-b")).toMatchObject({ success: false, limit: 1, remaining: 0 });
  });

  test("falls back to in-memory limiter when Redis command fails", async () => {
    const limiter = createRateLimiter(1, 60, "submission", {
      redisUrl: "redis://127.0.0.1:6379",
      redisClient: new FailingRedis(),
    });

    expect(await limiter.limit("ip-c")).toMatchObject({ success: true, limit: 1, remaining: 0 });
    expect(await limiter.limit("ip-c")).toMatchObject({ success: false, limit: 1, remaining: 0 });
  });
});
