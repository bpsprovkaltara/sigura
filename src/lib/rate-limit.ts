import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// In-memory fallback for development/self-hosted without Redis
class InMemoryRatelimit {
  private requests: Map<string, number[]> = new Map();
  private maxRequests: number;
  private windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  async limit(identifier: string): Promise<{ success: boolean; limit: number; remaining: number; reset: number }> {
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

// Create rate limiter based on environment
function createRateLimiter() {
  const redisUrl = process.env.REDIS_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.REDIS_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  // Use Redis if available (recommended for production)
  if (redisUrl && redisToken) {
    const redis = new Redis({
      url: redisUrl,
      token: redisToken,
    });

    return new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "60 s"), // 10 requests per minute
      analytics: true,
      prefix: "sigura:ratelimit",
    });
  }

  // Fallback to in-memory (single instance only)
  console.warn("[RATE-LIMIT] Redis not configured, using in-memory rate limiter (not suitable for multi-instance deployment)");
  return new InMemoryRatelimit(10, 60000); // 10 requests per minute
}

export const loginRateLimiter = createRateLimiter();

// Helper to get client identifier (IP or user agent fallback)
export function getClientIdentifier(request: Request): string {
  // Try to get real IP from various headers
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const cfConnectingIp = request.headers.get("cf-connecting-ip");

  const ip = cfConnectingIp || realIp || forwardedFor?.split(",")[0] || "unknown";

  return `login:${ip}`;
}
