import { IGatewayConfig } from '#app/cache/gateway-config-cache.js';
import { ResolvedRouteConfig } from '#app/routing/types/resolved-route-config.js';

declare global {
  namespace Express {
    interface Request {
      gatewayConfig?: IGatewayConfig;
      resolvedRouteConfig?: ResolvedRouteConfig;
    }
  }
}

export {};
