import { describe, expect, it } from 'vitest';
import { GatewayConfigCache } from '../../../src/cache/gateway-config-cache.js';

describe('GatewayConfigCache version tracking', () => {
  it('starts with loaded version 0', () => {
    const cache = new GatewayConfigCache();

    expect(cache.getLoadedVersion()).toBe(0);
  });

  it('stores and returns the loaded version', () => {
    const cache = new GatewayConfigCache();

    cache.setLoadedVersion(5);

    expect(cache.getLoadedVersion()).toBe(5);
  });

  it('updates the loaded version when a newer version is stored', () => {
    const cache = new GatewayConfigCache();

    cache.setLoadedVersion(5);
    cache.setLoadedVersion(6);

    expect(cache.getLoadedVersion()).toBe(6);
  });
});
