import { envConfig } from '#app/config/env.js';
import { Redis } from 'ioredis';

export const redisClient = new Redis(envConfig.redisUrl);

redisClient.on('connect', () => {
  if (envConfig.nodeEnv === 'development') console.log('Redis connected');
});

redisClient.on('error', (err: Error) => {
  if (envConfig.nodeEnv === 'development') console.error('Redis connection error:', err);
});

redisClient.on('close', () => {
  if (envConfig.nodeEnv === 'development') console.warn('Redis connection closed');
});
