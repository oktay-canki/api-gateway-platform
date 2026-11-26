import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { readVersionMock, loadConfigMock } = vi.hoisted(() => ({
  readVersionMock: vi.fn(),
  loadConfigMock: vi.fn(),
}));

vi.mock('../../../src/cache/config-version.js', () => ({
  readGatewayConfigVersion: readVersionMock,
}));

vi.mock('../../../src/cache/load-configs.js', () => ({
  loadGatewayConfig: loadConfigMock,
}));

import { GatewayConfigCache } from '../../../src/cache/gateway-config-cache.js';
import { startConfigPolling } from '../../../src/cache/start-config-polling.js';

describe('startConfigPolling', () => {
  let cache: GatewayConfigCache;

  beforeEach(() => {
    vi.useFakeTimers();
    readVersionMock.mockReset();
    loadConfigMock.mockReset();
    cache = new GatewayConfigCache();
    cache.setLoadedVersion(1);
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does not reload when the database version matches the cache', async () => {
    readVersionMock.mockResolvedValue(1);

    startConfigPolling(cache, 1000);
    await vi.advanceTimersByTimeAsync(1000);

    expect(readVersionMock).toHaveBeenCalledOnce();
    expect(loadConfigMock).not.toHaveBeenCalled();
  });

  it('reloads when the database version differs from the cache', async () => {
    readVersionMock.mockResolvedValue(2);
    loadConfigMock.mockResolvedValue(undefined);

    startConfigPolling(cache, 1000);
    await vi.advanceTimersByTimeAsync(1000);

    expect(readVersionMock).toHaveBeenCalledOnce();
    expect(loadConfigMock).toHaveBeenCalledOnce();
  });

  it('logs a poll failure and retries on the next interval', async () => {
    readVersionMock.mockRejectedValueOnce(new Error('MongoDB unavailable')).mockResolvedValue(2);
    loadConfigMock.mockResolvedValue(undefined);

    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});

    startConfigPolling(cache, 1000);

    await vi.advanceTimersByTimeAsync(1000);
    expect(errorLog).toHaveBeenCalledOnce();
    expect(loadConfigMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    expect(readVersionMock).toHaveBeenCalledTimes(2);
    expect(loadConfigMock).toHaveBeenCalledOnce();
  });

  it('does not start another poll while a reload is in progress', async () => {
    readVersionMock.mockResolvedValue(2);

    let finishReload!: () => void;
    loadConfigMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishReload = resolve;
        })
    );

    startConfigPolling(cache, 1000);

    await vi.advanceTimersByTimeAsync(1000);
    expect(loadConfigMock).toHaveBeenCalledOnce();

    // The next interval fires while the first reload is still pending.
    await vi.advanceTimersByTimeAsync(1000);
    expect(readVersionMock).toHaveBeenCalledOnce();
    expect(loadConfigMock).toHaveBeenCalledOnce();

    finishReload();
    await Promise.resolve();
  });
});
