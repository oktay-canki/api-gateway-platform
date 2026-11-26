import { readGatewayConfigVersion } from './config-version.js';
import type { GatewayConfigCache } from './gateway-config-cache.js';
import { loadGatewayConfig } from './load-configs.js';

export function startConfigPolling(
  cache: GatewayConfigCache,
  intervalMs: number
): ReturnType<typeof setInterval> {
  let pollInProgress = false;

  return setInterval(() => {
    if (pollInProgress) {
      return;
    }

    pollInProgress = true;

    void pollAndRefresh();
  }, intervalMs);

  async function pollAndRefresh(): Promise<void> {
    try {
      const currentVersion = await readGatewayConfigVersion();

      if (currentVersion !== cache.getLoadedVersion()) {
        await loadGatewayConfig(cache);

        console.info(`Gateway configuration cache reloaded at version ${cache.getLoadedVersion()}`);
      }
    } catch (error) {
      console.error('Failed to poll or reload gateway configuration:', error);
    } finally {
      pollInProgress = false;
    }
  }
}
