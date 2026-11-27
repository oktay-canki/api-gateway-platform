import { Router } from 'express';
import type { GatewayConfigCache } from '../cache/gateway-config-cache.js';
import { redisClient } from '../infrastructure/redis.js';
import { SlidingWindowRateLimiter } from '../rate-limiting/sliding-window-rate-limiter.js';
import { TokenBucketRateLimiter } from '../rate-limiting/token-bucket-rate-limiter.js';
import { createAuthenticateApiKey } from '#app/gateway/middleware/authenticate-api-key.js';
import { resolveRoute } from '#app/gateway/middleware/resolve-route.js';
import { createRateLimitMiddleware } from '#app/gateway/middleware/rate-limit.js';
import { forwardRequest } from '#app/gateway/middleware/forward-request.js';

export function gatewayHandler(configCache: GatewayConfigCache) {
  const router = Router();

  // API Key authentication
  router.use(createAuthenticateApiKey(configCache)); // attaches req.gatewayConfig

  // Config resolution for route
  router.use(resolveRoute); // attaches req.resolvedRouteConfig

  // Rate limiting
  const rateLimiters = {
    'sliding-window': new SlidingWindowRateLimiter(redisClient),
    'token-bucket': new TokenBucketRateLimiter(redisClient),
  };
  router.use(createRateLimitMiddleware(rateLimiters));

  // Orchestrates the gateway-level forwarding, retry and timeout(in proxy-request)
  router.use(forwardRequest);

  return router;
}
