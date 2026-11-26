import mongoose, { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { connectDB } from "@/lib/db";
import { incrementGatewayConfigVersion } from "@/lib/increment-gateway-config-version";
import AppError from "@/infrastructure/errors/app-error";
import { Api } from "@/modules/apis/api.model";
import { ApiService } from "@/modules/apis/api.service";
import { User } from "@/modules/users/user.model";

vi.mock("@/lib/db", () => ({
  connectDB: vi.fn(),
}));

vi.mock("@/lib/increment-gateway-config-version", () => ({
  incrementGatewayConfigVersion: vi.fn(),
}));

vi.mock("@/lib/crypto", () => ({
  createApiKey: vi.fn(() => "mockedRandomPart"),
  hashApiKey: vi.fn(() => "mockedHash"),
}));

vi.mock("@/modules/apis/api.model", () => ({
  Api: {
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    findOneAndDelete: vi.fn(),
  },
}));

vi.mock("@/modules/users/user.model", () => ({
  User: {
    findById: vi.fn(),
  },
}));

describe("ApiService", () => {
  const service = new ApiService();

  const userId = new Types.ObjectId().toString();
  const apiId = new Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(User.findById).mockReturnValue({
      select: vi.fn().mockResolvedValue({
        plan: "free",
      }),
    } as never);
  });

  describe("create", () => {
    const data = {
      name: "Users API",
      baseUrl: "https://api.example.com",
      rateLimit: {
        enabled: true,
        algorithm: "sliding-window" as const,
        maxRequests: 100,
        windowMs: 60_000,
      },
      allowedMethods: ["GET" as const, "POST" as const],
      timeoutMs: 5_000,
      retryPolicy: {
        enabled: true,
        maxRetries: 3,
        retryDelayMs: 500,
      },
    };

    it("creates an API for the user and increments the config version", async () => {
      const createdApi = {
        _id: new Types.ObjectId(),
        userId: new Types.ObjectId(userId),
        ...data,
        apiKeyHash: "mockedHash",
        apiKeyPrefix: "gw_live_mocked",
      };

      vi.mocked(Api.create).mockResolvedValue(createdApi as never);

      const result = await service.create(userId, data);

      expect(connectDB).toHaveBeenCalledOnce();
      expect(User.findById).toHaveBeenCalledWith(userId);
      expect(Api.create).toHaveBeenCalledWith({
        userId: new Types.ObjectId(userId),
        ...data,
        apiKeyHash: "mockedHash",
        apiKeyPrefix: expect.any(String),
      });
      expect(incrementGatewayConfigVersion).toHaveBeenCalledOnce();

      expect(result).toEqual({
        api: createdApi,
        rawKey: expect.stringContaining("gw_live_"),
      });
    });

    it("throws a conflict error when the base URL is already registered", async () => {
      const duplicateError = new mongoose.mongo.MongoServerError({
        message: "E11000 duplicate key error",
      });

      duplicateError.code = 11000;

      vi.mocked(Api.create).mockRejectedValue(duplicateError);

      await expect(service.create(userId, data)).rejects.toEqual(
        new AppError("An API with this base URL is already registered.", 409),
      );

      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("rethrows non-duplicate errors without incrementing the config version", async () => {
      const error = new Error("Database connection failed");

      vi.mocked(Api.create).mockRejectedValue(error);

      await expect(service.create(userId, data)).rejects.toBe(error);

      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("rejects token-bucket for free users", async () => {
      const tokenBucketData = {
        ...data,
        rateLimit: {
          enabled: true,
          algorithm: "token-bucket" as const,
          capacity: 100,
          refillRate: 10,
          refillIntervalMs: 1_000,
        },
      };

      await expect(service.create(userId, tokenBucketData)).rejects.toEqual(
        new AppError("Token bucket rate limiting requires a Pro plan.", 403),
      );

      expect(Api.create).not.toHaveBeenCalled();
      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("throws not found when the user does not exist", async () => {
      vi.mocked(User.findById).mockReturnValue({
        select: vi.fn().mockResolvedValue(null),
      } as never);

      await expect(service.create(userId, data)).rejects.toEqual(
        new AppError("User not found.", 404),
      );

      expect(Api.create).not.toHaveBeenCalled();
      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });
  });

  describe("regenerateApiKey", () => {
    it("regenerates the API key and increments the config version", async () => {
      const updatedApi = {
        _id: new Types.ObjectId(apiId),
        userId: new Types.ObjectId(userId),
      };

      vi.mocked(Api.findOneAndUpdate).mockResolvedValue(updatedApi as never);

      const result = await service.regenerateApiKey(userId, apiId);

      expect(Api.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: apiId,
          userId,
        },
        {
          $set: {
            apiKeyHash: "mockedHash",
            apiKeyPrefix: expect.any(String),
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        },
      );
      expect(incrementGatewayConfigVersion).toHaveBeenCalledOnce();
      expect(result.api).toBe(updatedApi);
      expect(result.rawKey).toContain("gw_live_");
    });

    it("does not increment the config version when the API is not found", async () => {
      vi.mocked(Api.findOneAndUpdate).mockResolvedValue(null as never);

      await expect(service.regenerateApiKey(userId, apiId)).rejects.toEqual(
        new AppError("API not found.", 404),
      );

      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("does not increment the config version when the write fails", async () => {
      const error = new Error("Database write failed");
      vi.mocked(Api.findOneAndUpdate).mockRejectedValue(error);

      await expect(service.regenerateApiKey(userId, apiId)).rejects.toBe(error);

      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });
  });

  describe("findAllByUserId", () => {
    it("returns the user's APIs sorted by newest first", async () => {
      const apis = [
        { _id: new Types.ObjectId() },
        { _id: new Types.ObjectId() },
      ];

      const sort = vi.fn().mockResolvedValue(apis);

      vi.mocked(Api.find).mockReturnValue({
        sort,
      } as never);

      const result = await service.findAllByUserId(userId);

      expect(connectDB).toHaveBeenCalledOnce();
      expect(Api.find).toHaveBeenCalledWith({ userId });
      expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
      expect(result).toBe(apis);
    });
  });

  describe("findById", () => {
    it("finds an API belonging to the user", async () => {
      const api = {
        _id: new Types.ObjectId(apiId),
        userId: new Types.ObjectId(userId),
      };

      vi.mocked(Api.findOne).mockResolvedValue(api as never);

      const result = await service.findById(userId, apiId);

      expect(connectDB).toHaveBeenCalledOnce();
      expect(Api.findOne).toHaveBeenCalledWith({
        _id: apiId,
        userId,
      });
      expect(result).toBe(api);
    });
  });

  describe("update", () => {
    it("updates an API and increments the config version", async () => {
      const data = {
        name: "Updated API",
        timeoutMs: 10_000,
      };

      const updatedApi = {
        _id: new Types.ObjectId(apiId),
        userId: new Types.ObjectId(userId),
        ...data,
      };

      vi.mocked(Api.findOneAndUpdate).mockResolvedValue(updatedApi as never);

      const result = await service.update(userId, apiId, data);

      expect(connectDB).toHaveBeenCalledOnce();
      expect(Api.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: apiId,
          userId,
        },
        {
          $set: data,
        },
        {
          returnDocument: "after",
          runValidators: true,
        },
      );
      expect(incrementGatewayConfigVersion).toHaveBeenCalledOnce();
      expect(result).toBe(updatedApi);
    });

    it("does not increment the config version when the API is not found", async () => {
      vi.mocked(Api.findOneAndUpdate).mockResolvedValue(null as never);

      const result = await service.update(userId, apiId, {
        name: "Updated API",
      });

      expect(result).toBeNull();
      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("does not increment the config version when the update write fails", async () => {
      const error = new Error("Database write failed");
      vi.mocked(Api.findOneAndUpdate).mockRejectedValue(error);

      await expect(
        service.update(userId, apiId, { name: "Updated API" }),
      ).rejects.toBe(error);

      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("rejects token-bucket updates for free users", async () => {
      const data = {
        rateLimit: {
          enabled: true,
          algorithm: "token-bucket" as const,
          capacity: 100,
          refillRate: 10,
          refillIntervalMs: 1_000,
        },
      };

      await expect(service.update(userId, apiId, data)).rejects.toEqual(
        new AppError("Token bucket rate limiting requires a Pro plan.", 403),
      );

      expect(Api.findOneAndUpdate).not.toHaveBeenCalled();
      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("allows token-bucket updates for Pro users", async () => {
      vi.mocked(User.findById).mockReturnValue({
        select: vi.fn().mockResolvedValue({
          plan: "pro",
        }),
      } as never);

      const data = {
        rateLimit: {
          enabled: true,
          algorithm: "token-bucket" as const,
          capacity: 100,
          refillRate: 10,
          refillIntervalMs: 1_000,
        },
      };

      const updatedApi = {
        _id: new Types.ObjectId(apiId),
        userId: new Types.ObjectId(userId),
        ...data,
      };

      vi.mocked(Api.findOneAndUpdate).mockResolvedValue(updatedApi as never);

      const result = await service.update(userId, apiId, data);

      expect(Api.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: apiId,
          userId,
        },
        {
          $set: data,
        },
        {
          returnDocument: "after",
          runValidators: true,
        },
      );
      expect(incrementGatewayConfigVersion).toHaveBeenCalledOnce();
      expect(result).toBe(updatedApi);
    });
  });

  describe("delete", () => {
    it("deletes an API and increments the config version", async () => {
      const deletedApi = {
        _id: new Types.ObjectId(apiId),
        userId: new Types.ObjectId(userId),
      };

      vi.mocked(Api.findOneAndDelete).mockResolvedValue(deletedApi as never);

      const result = await service.delete(userId, apiId);

      expect(connectDB).toHaveBeenCalledOnce();
      expect(Api.findOneAndDelete).toHaveBeenCalledWith({
        _id: apiId,
        userId,
      });
      expect(incrementGatewayConfigVersion).toHaveBeenCalledOnce();
      expect(result).toBe(deletedApi);
    });

    it("does not increment the config version when the API is not found", async () => {
      vi.mocked(Api.findOneAndDelete).mockResolvedValue(null as never);

      const result = await service.delete(userId, apiId);

      expect(result).toBeNull();
      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });

    it("does not increment the config version when the delete write fails", async () => {
      const error = new Error("Database write failed");
      vi.mocked(Api.findOneAndDelete).mockRejectedValue(error);

      await expect(service.delete(userId, apiId)).rejects.toBe(error);

      expect(incrementGatewayConfigVersion).not.toHaveBeenCalled();
    });
  });
});
