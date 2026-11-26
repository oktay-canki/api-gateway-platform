import { beforeEach, describe, expect, it, vi } from "vitest";

const { connectDBMock, updateOneMock } = vi.hoisted(() => ({
  connectDBMock: vi.fn(),
  updateOneMock: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  connectDB: connectDBMock,
}));

import { incrementGatewayConfigVersion } from "@/lib/increment-gateway-config-version";

describe("incrementGatewayConfigVersion", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    connectDBMock.mockResolvedValue({
      collection: vi.fn(() => ({
        updateOne: updateOneMock,
      })),
    });
  });

  it("increments the configuration version", async () => {
    updateOneMock.mockResolvedValue({ matchedCount: 1 });

    await expect(incrementGatewayConfigVersion()).resolves.toBeUndefined();

    expect(updateOneMock).toHaveBeenCalledWith(
      { _id: "config" },
      { $inc: { configVersion: 1 } },
    );
  });

  it("logs and swallows a MongoDB increment failure", async () => {
    const error = new Error("MongoDB unavailable");
    updateOneMock.mockRejectedValue(error);

    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(incrementGatewayConfigVersion()).resolves.toBeUndefined();

    expect(errorLog).toHaveBeenCalledWith(
      "Failed to increment gateway config version:",
      error,
    );
  });

  it("logs and swallows a missing version document", async () => {
    updateOneMock.mockResolvedValue({ matchedCount: 0 });

    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(incrementGatewayConfigVersion()).resolves.toBeUndefined();

    expect(errorLog).toHaveBeenCalledWith(
      "Failed to increment gateway config version:",
      expect.objectContaining({
        message: "Gateway config version document was not initialized",
      }),
    );
  });
});
