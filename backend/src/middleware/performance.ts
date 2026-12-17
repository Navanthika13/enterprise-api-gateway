import { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger';
import { MetricsService } from '../services/MetricsService';

export function performanceMonitor(metrics: MetricsService) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - started) / 1_000_000;
      const path = req.originalUrl.split('?')[0];
      metrics.record({
        requestId: req.requestId,
        method: req.method,
        path,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        timestamp: new Date().toISOString(),
      });
      logger.info('http_request', {
        requestId: req.requestId,
        correlationId: res.locals.correlationId,
        method: req.method,
        path,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        userId: req.user?.id,
      });
    });
    next();
  };
}
