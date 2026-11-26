import { envConfig } from './config/env.js';
import { GatewayConfigCache } from './cache/gateway-config-cache.js';
import { loadGatewayConfig } from './cache/load-configs.js';
import { startConfigPolling } from './cache/start-config-polling.js';
import { createApp } from './app.js';

const configCache = new GatewayConfigCache();

await loadGatewayConfig(configCache);

startConfigPolling(configCache, envConfig.configPollIntervalMs);

const app = createApp(configCache);

app.listen(envConfig.port, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${envConfig.port}`);
});
