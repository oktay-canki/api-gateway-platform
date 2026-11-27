import { RouteRuleConfig } from '#app/routing/types/route-rule-config.js';
import { MatchFunction } from 'path-to-regexp';

export type RouteParams = Partial<Record<string, string | string[]>>;

export interface CompiledRouteRule extends RouteRuleConfig {
  matcher: MatchFunction<RouteParams>;
  specificityScore: number;
}
