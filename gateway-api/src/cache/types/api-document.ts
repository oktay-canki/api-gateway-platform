import { ApiRateLimit } from '#app/rate-limiting/types/rate-limit.js';
import { HttpMethod } from '#app/shared/types/http-methods.js';
import { ApiRetryPolicy } from '#app/shared/types/retry-policy.js';
import type { ObjectId } from 'mongodb';

export interface ApiDocument {
  _id: ObjectId;
  status: 'active' | 'disabled';
  apiKeyHash: string;
  baseUrl: string;
  allowedMethods: HttpMethod[];
  rateLimit: ApiRateLimit;
  timeoutMs: number;
  retryPolicy: ApiRetryPolicy;
}
