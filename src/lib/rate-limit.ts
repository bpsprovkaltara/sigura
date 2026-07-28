import { randomUUID } from "node:crypto";
import Redis from "ioredis";

type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
};

type RedisLike = {
  status?: string;
  connect?(): Promise<void>;
  zremrangebyscore(key: string, min: number | string, max: number | string): Promise<number>;
  zadd(key: string, score: number | string, member: string): Promise<number>;
  zcard(key: string): Promise<number>;
  zrange(key: string, start: number, stop: number, withScores: "WITHSCORES"): Promise<string[]>;
  pexpire(key: string, milliseconds: number): Promise<number>;
  on?(event: "error", listener: (error: Error) => void): unknown;
};

type RateLimiter = {
  limit(identifier: string): Promise<RateLimitResult>;
};

type CreateRateLimiterOptions = {
  redisUrl?: string;
  redisClient?: RedisLike;
};

// In-memory fallback for development/self-hosted without Redis
class InMemoryRatelimit {
  private requests: Map<string, number[]> = new Map();
  private maxRequests: number;
  private windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  async limit(identifier: string): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    // Get existing requests for this identifier
    const timestamps = this.requests.get(identifier) || [];

    // Filter out old requests outside the window
    const validTimestamps = timestamps.filter(ts => ts > windowStart);

    // Check if limit exceeded
    const success = validTimestamps.length < this.maxRequests;

    if (success) {
      validTimestamps.push(now);
      this.requests.set(identifier, validTimestamps);
    }

    return {
      success,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - validTimestamps.length),
      reset: now + this.windowMs,
    };
  }
}

class RedisRatelimit {
  private readonly fallback: InMemoryRatelimit;
  private readonly keyPrefix: string;
  private hasWarnedAboutRedisFailure = false;

  constructor(
    private readonly redis: RedisLike,
    private readonly maxRequests: number,
    private readonly windowMs: number,
    prefix: string
  ) {
    this.fallback = new InMemoryRatelimit(maxRequests, windowMs);
    this.keyPrefix = `sigura:ratelimit:${prefix}`;
  }

  async limit(identifier: string): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const key = `${this.keyPrefix}:${identifier}`;

    try {
      if (this.redis.connect && this.redis.status === "wait") {
        await this.redis.connect();
      }

      await this.redis.zremrangebyscore(key, 0, windowStart);
      await this.redis.zadd(key, now, `${now}:${randomUUID()}`);
      const count = await this.redis.zcard(key);
      await this.redis.pexpire(key, this.windowMs);

      const oldestEntry = await this.redis.zrange(key, 0, 0, "WITHSCORES");
      const oldestScore = Number(oldestEntry[1]) || now;

      return {
        success: count <= this.maxRequests,
        limit: this.maxRequests,
        remaining: Math.max(0, this.maxRequests - count),
        reset: oldestScore + this.windowMs,
      };
    } catch (error) {
      if (!this.hasWarnedAboutRedisFailure) {
        console.warn("[RATE-LIMIT] Redis unavailable, falling back to in-memory rate limiter", error);
        this.hasWarnedAboutRedisFailure = true;
      }

      return this.fallback.limit(identifier);
    }
  }
}

function createRedisClient(redisUrl: string): RedisLike {
  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 1000,
  });

  redis.on("error", error => {
    console.warn("[RATE-LIMIT] Redis connection error", error);
  });

  return redis;
}

// Create rate limiter based on environment.
export function createRateLimiter(
  maxRequests: number,
  windowSeconds: number,
  prefix: string,
  options: CreateRateLimiterOptions = {}
): RateLimiter {
  const redisUrl = Object.hasOwn(options, "redisUrl") ? options.redisUrl : process.env.REDIS_URL;
  const windowMs = windowSeconds * 1000;

  if (redisUrl) {
    return new RedisRatelimit(options.redisClient ?? createRedisClient(redisUrl), maxRequests, windowMs, prefix);
  }

  console.warn("[RATE-LIMIT] REDIS_URL not configured, using in-memory rate limiter (not suitable for multi-instance deployment)");
  return new InMemoryRatelimit(maxRequests, windowMs);
}

export const loginRateLimiter = createRateLimiter(10, 60, "login");
export const submissionRateLimiter = createRateLimiter(5, 60, "submission");

// Try to get real client IP from proxy headers
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const cfConnectingIp = request.headers.get("cf-connecting-ip");

  return cfConnectingIp || realIp || forwardedFor?.split(",")[0] || "unknown";
}

// Helper to get client identifier (IP or user agent fallback)
export function getClientIdentifier(request: Request): string {
  return `login:${getClientIp(request)}`;
}
