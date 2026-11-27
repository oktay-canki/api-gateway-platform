import { RateLimit } from '#app/rate-limiting/types/rate-limit.js';
import { HttpMethod } from '#app/shared/types/http-methods.js';
import { RetryPolicy } from '#app/shared/types/retry-policy.js';

export interface RouteRuleConfig {
  routeRuleId: string;
  apiId: string;

  routePattern: string;

  allowedMethods?: HttpMethod[];

  rateLimit?: RateLimit;

  timeoutMs?: number;

  retryPolicy?: RetryPolicy;
}
