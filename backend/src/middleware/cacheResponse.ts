import { NextFunction, Request, Response } from 'express';
import { CacheService } from '../services/CacheService';
import { logger } from '../config/logger';

export function cacheResponse(cache: CacheService, namespace: string, ttlSeconds: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const identity = req.user?.id || 'anonymous';
    const key = `${namespace}:${identity}:${req.originalUrl}`;
    const cached = await cache.get<Record<string, unknown>>(key);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      cached.requestId = req.requestId;
      res.json(cached);
      return;
    }

    res.setHeader('X-Cache', 'MISS');
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode < 400 && body && typeof body === 'object' && (body as { success?: boolean }).success) {
        void cache.set(key, body, ttlSeconds).catch((error: unknown) => {
          logger.warn('cache_write_failed', { requestId: req.requestId, error });
        });
      }
      return originalJson(body);
    }) as Response['json'];
    next();
  };
}
