import { Redis } from 'ioredis';

declare global {
  // eslint-disable-next-line no-var
  var __redis: Redis | undefined;
}

function makeRedis() {
  const url = process.env.REDIS_URL ?? 'redis://localhost:6379';
  return new Redis(url, { maxRetriesPerRequest: null, enableReadyCheck: false });
}

export const redis = global.__redis ?? makeRedis();
if (process.env.NODE_ENV !== 'production') global.__redis = redis;
