import { match } from 'path-to-regexp';
import { computeSpecificity } from './compute-specificity.js';
import { normalizeRoutePattern } from './normalize-route-pattern.js';
import { RouteRuleConfig } from '#app/routing/types/route-rule-config.js';
import { CompiledRouteRule } from '#app/routing/types/compiled-route-rule.js';

export function compileRouteRule(route: RouteRuleConfig): CompiledRouteRule {
  const matcher = match(normalizeRoutePattern(route.routePattern), {
    decode: decodeURIComponent,
  });

  return {
    ...route,
    matcher,
    specificityScore: computeSpecificity(route.routePattern),
  };
}
