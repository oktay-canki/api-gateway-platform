import { MongoServerError } from 'mongodb';
import type { GatewayMetadata } from '#app/cache/types/gateway-metadata.js';
import { getDb } from '#app/infrastructure/mongodb.js';

export async function readGatewayConfigVersion(): Promise<number> {
  const db = await getDb();
  const collection = db.collection<GatewayMetadata>('gateway_metadata');

  let metadata = await collection.findOne({ _id: 'config' });

  if (!metadata) {
    try {
      await collection.updateOne(
        { _id: 'config' },
        { $setOnInsert: { configVersion: 1 } },
        { upsert: true }
      );
    } catch (error) {
      // Another process may have created the document at the same time.
      if (!(error instanceof MongoServerError) || error.code !== 11000) {
        throw error;
      }
    }

    metadata = await collection.findOne({ _id: 'config' });
  }

  if (!metadata) {
    throw new Error('Gateway config version document could not be initialized');
  }

  return metadata.configVersion;
}
