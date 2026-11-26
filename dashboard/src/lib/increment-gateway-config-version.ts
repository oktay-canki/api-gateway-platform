import { connectDB } from "@/lib/db";
import { GatewayMetadata } from "@/lib/gateway-config-version";

export async function incrementGatewayConfigVersion(): Promise<void> {
  try {
    const connection = await connectDB();

    const result = await connection
      .collection<GatewayMetadata>("gateway_metadata")
      .updateOne({ _id: "config" }, { $inc: { configVersion: 1 } });

    if (result.matchedCount !== 1) {
      throw new Error("Gateway config version document was not initialized");
    }
  } catch (error) {
    console.error("Failed to increment gateway config version:", error);
  }
}
