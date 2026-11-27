import { RateLimit } from '#app/rate-limiting/types/rate-limit.js';
import { HttpMethod } from '#app/shared/types/http-methods.js';
import { RetryPolicy } from '#app/shared/types/retry-policy.js';
import type { ObjectId } from 'mongodb';

export interface RouteRuleDocument {
  _id: ObjectId;
  apiId: ObjectId;
  routePattern: string;
  allowedMethods?: HttpMethod[];
  rateLimit?: RateLimit;
  timeoutMs?: number;
  retryPolicy?: RetryPolicy;
}
