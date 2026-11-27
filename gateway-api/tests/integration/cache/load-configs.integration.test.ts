import { describe, expect, it } from 'vitest';
import { ObjectId } from 'mongodb';

import { getDb } from '#app/infrastructure/mongodb.js';
import type { GatewayMetadata } from '#app/cache/types/gateway-metadata.js';
import { loadGatewayConfig } from '#app/cache/load-configs.js';
import { GatewayConfigCache } from '#app/cache/gateway-config-cache.js';

describe('loadGatewayConfig', () => {
  it('loads APIs and route rules, sorts routes, and tracks the loaded version', async () => {
    const db = await getDb();
    const apiId = new ObjectId();

    await db.collection('apis').insertOne({
      _id: apiId,
      baseUrl: 'http://localhost:4001',
      apiKeyHash: 'test-api-key-hash',
      allowedMethods: ['GET', 'POST'],
      rateLimit: {
        enabled: true,
        algorithm: 'sliding-window',
        maxRequests: 5,
        windowMs: 6000,
      },
      timeoutMs: 5000,
      retryPolicy: {
        enabled: true,
        maxRetries: 2,
        retryDelayMs: 500,
      },
    });

    await db.collection('routerules').insertMany([
      {
        _id: new ObjectId(),
        apiId,
        routePattern: '/users/:id',
        allowedMethods: ['GET'],
      },
      {
        _id: new ObjectId(),
        apiId,
        routePattern: '/users/profile',
        allowedMethods: ['GET'],
      },
    ]);

    const cache = new GatewayConfigCache();

    await loadGatewayConfig(cache);

    let config = cache.get('test-api-key-hash');
    expect(config).toBeDefined();
    if (!config) {
      throw new Error('Gateway config was not loaded');
    }
    expect(config?.api.apiId).toBe(apiId.toString());
    expect(config.routes).toHaveLength(2);

    const [firstRoute, secondRoute] = config.routes;

    expect(firstRoute?.routePattern).toBe('/users/profile');
    expect(secondRoute?.routePattern).toBe('/users/:id');
    expect(cache.getLoadedVersion()).toBe(1);

    await db.collection('apis').updateOne({ _id: apiId }, { $set: { timeoutMs: 7000 } });

    await db
      .collection<GatewayMetadata>('gateway_metadata')
      .updateOne({ _id: 'config' }, { $set: { configVersion: 2 } });

    await loadGatewayConfig(cache);

    config = cache.get('test-api-key-hash');

    expect(cache.getLoadedVersion()).toBe(2);
    expect(config?.api.timeoutMs).toBe(7000);
  });
});
