import { afterAll, beforeEach } from 'vitest';
import { closeDb, getDb } from '../../src/lib/mongodb.js';
import { redisClient } from '../../src/lib/redis.js';
import type { GatewayMetadata } from '../../src/types/gateway-metadata.js';

beforeEach(async () => {
  const db = await getDb();

  await Promise.all([
    db.collection('apis').deleteMany({}),
    db.collection('routerules').deleteMany({}),
    db
      .collection<GatewayMetadata>('gateway_metadata')
      .updateOne({ _id: 'config' }, { $set: { configVersion: 1 } }, { upsert: true }),
    redisClient.flushdb(),
  ]);
});

afterAll(async () => {
  await Promise.all([closeDb(), redisClient.quit()]);
});
