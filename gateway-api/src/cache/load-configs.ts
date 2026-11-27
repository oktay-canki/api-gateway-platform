import { GatewayConfigCache, type IGatewayConfig } from './gateway-config-cache.js';
import { readGatewayConfigVersion } from './config-version.js';
import { ApiDocument } from '#app/cache/types/api-document.js';
import { RouteRuleDocument } from '#app/cache/types/route-rule-document.js';
import { ApiConfig } from '#app/cache/types/api-config.js';
import { RouteRuleConfig } from '#app/routing/types/route-rule-config.js';
import { compileRouteRule } from '#app/routing/compile-route-rule.js';
import { getDb } from '#app/infrastructure/mongodb.js';

export async function loadGatewayConfig(cache: GatewayConfigCache): Promise<void> {
  const db = await getDb();
  const versionBeingLoaded = await readGatewayConfigVersion();

  const [apis, routeRules] = await Promise.all([
    db.collection<ApiDocument>('apis').find().toArray(),
    db.collection<RouteRuleDocument>('routerules').find().toArray(),
  ]);

  const newConfigs = new Map<string, IGatewayConfig>();
  const apiById = new Map<string, IGatewayConfig>();

  for (const api of apis) {
    const apiId = api._id.toString();

    const config: ApiConfig = {
      apiId,
      baseUrl: api.baseUrl,
      allowedMethods: api.allowedMethods,
      rateLimit: api.rateLimit,
      timeoutMs: api.timeoutMs,
      retryPolicy: api.retryPolicy,
    };

    const cachedApi: IGatewayConfig = {
      api: config,
      routes: [],
    };

    newConfigs.set(api.apiKeyHash, cachedApi);
    apiById.set(apiId, cachedApi);
  }

  for (const route of routeRules) {
    const api = apiById.get(route.apiId.toString());
    if (!api) continue;

    const routeConfig: RouteRuleConfig = {
      routeRuleId: route._id.toString(),
      apiId: route.apiId.toString(),
      routePattern: route.routePattern,
      allowedMethods: route.allowedMethods,
      rateLimit: route.rateLimit,
      timeoutMs: route.timeoutMs,
      retryPolicy: route.retryPolicy,
    };

    api.routes.push(compileRouteRule(routeConfig));
  }

  // Sort each API's rules by specificity once, at build time—not per request.
  for (const config of apiById.values()) {
    config.routes.sort((a, b) => b.specificityScore - a.specificityScore);
  }

  cache.replace(newConfigs);
  cache.setLoadedVersion(versionBeingLoaded);
}
