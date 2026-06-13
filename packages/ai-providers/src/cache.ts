import { createHash } from 'node:crypto';
import { Redis } from 'ioredis';

// Cache wrapper for AI responses. Provider-agnostic.
// Hash key from full normalized payload; TTL ~7d default.

export class ResponseCache {
  constructor(
    private redis: Redis,
    private ttlSeconds = 60 * 60 * 24 * 7,
  ) {}

  static hash(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 32);
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(`aicache:${key}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    await this.redis.set(`aicache:${key}`, JSON.stringify(value), 'EX', this.ttlSeconds);
  }
}
