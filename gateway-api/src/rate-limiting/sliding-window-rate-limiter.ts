import { randomUUID } from 'node:crypto';
import type { Redis } from 'ioredis';
import { slidingWindowScript } from './script-loader.js';
import { RateLimiter } from '#app/rate-limiting/types/rate-limiter.js';
import { SlidingWindowRateLimit } from '#app/rate-limiting/types/rate-limit.js';
import { RateLimitResult } from '#app/rate-limiting/types/rate-limit-result.js';

export class SlidingWindowRateLimiter implements RateLimiter {
  constructor(private readonly redis: Redis) {}

  async check(key: string, config: SlidingWindowRateLimit): Promise<RateLimitResult> {
    const now = Date.now();
    const requestId = randomUUID();

    const result = await this.redis.eval(
      slidingWindowScript,
      1,
      key,
      String(now),
      String(config.windowMs),
      String(config.maxRequests),
      requestId
    );

    const [allowed, limit, remaining, retryAfterMs] = result as [number, number, number, number];

    return {
      allowed: allowed === 1,
      limit,
      remaining,
      ...(retryAfterMs > 0 ? { retryAfterMs } : {}),
    };
  }
}
