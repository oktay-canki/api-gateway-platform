import type { Connection } from "mongoose";

export interface GatewayMetadata {
  _id: string;
  configVersion: number;
}

export async function ensureGatewayConfigVersion(connection: Connection) {
  await connection
    .collection<GatewayMetadata>("gateway_metadata")
    .updateOne(
      { _id: "config" },
      { $setOnInsert: { configVersion: 1 } },
      { upsert: true },
    );
}
