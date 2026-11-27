import { GatewayMetadata } from '#app/cache/types/gateway-metadata.js';
import { closeDb, getDb } from '#app/infrastructure/mongodb.js';
import { redisClient } from '#app/infrastructure/redis.js';
import { afterAll, beforeEach } from 'vitest';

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
