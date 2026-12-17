import { createClient } from 'redis';
import { logger } from '../config/logger';

type RedisClient = ReturnType<typeof createClient>;

export class CacheService {
  private readonly local = new Map<string, { value: string; expiresAt: number }>();
  private readonly redisPrefix = 'gateway:cache:';

  constructor(private readonly redis?: RedisClient) {}

  get redisConnected(): boolean {
    return Boolean(this.redis?.isReady);
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.redisConnected) {
      try {
        const value = await this.redis!.get(this.redisPrefix + key);
        return value === null ? null : (JSON.parse(value) as T);
      } catch (error) {
        logger.warn('redis_cache_read_failed', { message: error instanceof Error ? error.message : 'unknown error' });
        return this.localGet<T>(key);
      }
    }
    return this.localGet<T>(key);
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (this.redisConnected) {
      try {
        await this.redis!.set(this.redisPrefix + key, serialized, { EX: ttlSeconds });
        return;
      } catch (error) {
        logger.warn('redis_cache_write_failed', { message: error instanceof Error ? error.message : 'unknown error' });
      }
    }
    this.local.set(key, { value: serialized, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async clear(): Promise<void> {
    this.local.clear();
    if (this.redisConnected) {
      try {
        let cursor = 0;
        do {
          const result = await this.redis!.scan(cursor, { MATCH: `${this.redisPrefix}*`, COUNT: 100 });
          cursor = result.cursor;
          if (result.keys.length) await this.redis!.del(result.keys);
        } while (cursor !== 0);
      } catch (error) {
        logger.warn('redis_cache_clear_failed', { message: error instanceof Error ? error.message : 'unknown error' });
        throw error;
      }
    }
  }

  private localGet<T>(key: string): T | null {
    const entry = this.local.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.local.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  }
}
