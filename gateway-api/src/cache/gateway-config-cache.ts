import { ApiConfig } from '#app/cache/types/api-config.js';
import { CompiledRouteRule } from '#app/routing/types/compiled-route-rule.js';

export interface IGatewayConfig {
  api: ApiConfig;
  routes: CompiledRouteRule[];
}

export class GatewayConfigCache {
  private configs = new Map<string, IGatewayConfig>();
  private loadedVersion = 0;

  get(apiKeyHash: string): IGatewayConfig | undefined {
    return this.configs.get(apiKeyHash);
  }

  replace(configs: Map<string, IGatewayConfig>): void {
    this.configs = configs;
  }

  getLoadedVersion(): number {
    return this.loadedVersion;
  }

  setLoadedVersion(version: number): void {
    this.loadedVersion = version;
  }

  size(): number {
    return this.configs.size;
  }
}
