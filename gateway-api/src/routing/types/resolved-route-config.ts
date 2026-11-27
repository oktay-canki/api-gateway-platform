import { RateLimit } from '#app/rate-limiting/types/rate-limit.js';
import { HttpMethod } from '#app/shared/types/http-methods.js';
import { RetryPolicy } from '#app/shared/types/retry-policy.js';
import { RouteParams } from './compiled-route-rule.js';

export interface ResolvedRouteConfig {
  apiId: string;
  routeRuleId?: string;
  baseUrl: string;
  allowedMethods?: HttpMethod[];
  rateLimit?: RateLimit;
  timeoutMs?: number;
  retryPolicy?: RetryPolicy;
  params: RouteParams;
}
