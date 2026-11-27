import { ApiRateLimit } from '#app/rate-limiting/types/rate-limit.js';
import { HttpMethod } from '#app/shared/types/http-methods.js';
import { ApiRetryPolicy } from '#app/shared/types/retry-policy.js';

export interface ApiConfig {
  apiId: string;
  baseUrl: string;
  allowedMethods: HttpMethod[];
  rateLimit: ApiRateLimit;
  timeoutMs: number;
  retryPolicy: ApiRetryPolicy;
}
