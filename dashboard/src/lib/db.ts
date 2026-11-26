import mongoose from "mongoose";
import { config } from "@/config/env";
import AppError from "@/infrastructure/errors/app-error";
import { ensureGatewayConfigVersion } from "@/lib/gateway-config-version";

type DbCache = {
  connect?: Promise<typeof mongoose>;
  init?: Promise<void>;
};

// Stored on globalThis so the cache survives HMR in `next dev`.
const globalForDb = globalThis as unknown as { __dbCache?: DbCache };
const cache: DbCache = (globalForDb.__dbCache ??= {});

export async function connectDB() {
  // Reuse a connection already opened by the app or by the integration test setup.
  if (mongoose.connection.readyState !== 1 && !cache.connect) {
    const mongoUri = config.db.mongoUri;

    if (!mongoUri) {
      throw new AppError("MONGODB_URI is not defined", 500);
    }

    cache.connect = mongoose
      .connect(mongoUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
      })
      .catch((error) => {
        cache.connect = undefined;
        throw error;
      });
  }

  if (cache.connect) {
    await cache.connect;
  }

  cache.init ??= ensureGatewayConfigVersion(mongoose.connection).catch(
    (error) => {
      cache.init = undefined;
      throw error;
    },
  );

  await cache.init;

  return mongoose.connection;
}
