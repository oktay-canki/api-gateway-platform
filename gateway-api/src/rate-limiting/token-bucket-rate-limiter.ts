import type { Redis } from 'ioredis';
import { tokenBucketScript } from './script-loader.js';
import { RateLimiter } from '#app/rate-limiting/types/rate-limiter.js';
import { TokenBucketRateLimit } from '#app/rate-limiting/types/rate-limit.js';
import { RateLimitResult } from '#app/rate-limiting/types/rate-limit-result.js';

export class TokenBucketRateLimiter implements RateLimiter {
  constructor(private readonly redis: Redis) {}

  async check(key: string, config: TokenBucketRateLimit): Promise<RateLimitResult> {
    const now = Date.now();

    const result = await this.redis.eval(
      tokenBucketScript,
      1,
      key,
      String(now),
      String(config.capacity),
      String(config.refillRate),
      String(config.refillIntervalMs)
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
