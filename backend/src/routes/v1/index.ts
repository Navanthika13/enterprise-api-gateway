import { Router } from 'express';
import { DataSource } from 'typeorm';
import { AppDataSource } from '../../config/data-source';
import { createAuthenticator } from '../../middleware/authentication';
import { requirePermission, requireRole } from '../../middleware/authorization';
import { cacheResponse } from '../../middleware/cacheResponse';
import { persistValidatedUpload, parseUpload } from '../../middleware/upload';
import { sanitizeRequest } from '../../middleware/sanitize';
import { validate } from '../../middleware/validation';
import { loginSchema, registerSchema, securityValidationSchema } from '../../validators/schemas';
import { AuthService } from '../../services/AuthService';
import { CacheService } from '../../services/CacheService';
import { MetricsService, metricsService } from '../../services/MetricsService';
import { sendSuccess } from '../../utils/response';
import { AppError } from '../../utils/AppError';
import { AuthController } from '../../controllers/AuthController';

export interface V1Dependencies {
  dataSource?: DataSource;
  cache: CacheService;
  metrics?: MetricsService;
}

export function createV1Router(dependencies: V1Dependencies): Router {
  const router = Router();
  const dataSource = dependencies.dataSource || AppDataSource;
  const metrics = dependencies.metrics || metricsService;
  const auth = createAuthenticator(dataSource);
  const adminOnly = requireRole('admin');
  const canMonitor = requirePermission('monitoring:read');
  const canManageCache = requirePermission('cache:manage');
  const authController = new AuthController(new AuthService(dataSource));

  router.get('/health', async (_req, res, next) => {
    try {
      if (dataSource.isInitialized) await dataSource.query('SELECT 1');
      sendSuccess(res, {
        status: dataSource.isInitialized ? 'ok' : 'database_not_initialized',
        database: dataSource.isInitialized ? 'connected' : 'disconnected',
        redis: dependencies.cache.redisConnected ? 'connected' : 'disconnected',
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/register', validate(registerSchema), sanitizeRequest, authController.register);

  router.post('/auth/login', validate(loginSchema), sanitizeRequest, authController.login);

  router.get('/auth/profile', auth, authController.profile);

  router.get('/gateway/status', (_req, res) => sendSuccess(res, {
    status: dataSource.isInitialized ? 'operational' : 'degraded',
    version: 'v1',
    database: dataSource.isInitialized ? 'connected' : 'disconnected',
    redis: dependencies.cache.redisConnected ? 'connected' : 'disconnected',
    middleware: {
      requestId: 'active',
      ipAccessControl: 'active',
      helmet: 'active',
      cors: 'active',
      requestLogging: 'active',
      rateLimiting: 'active',
      authentication: 'active',
      validation: 'active',
      sanitization: 'active',
      performanceMonitoring: 'active',
    },
    uptimeSeconds: Math.floor(process.uptime()),
  }));

  router.get('/security/protected', auth, cacheResponse(dependencies.cache, 'security-protected', 15), (req, res) => {
    sendSuccess(res, { userId: req.user!.id, email: req.user!.email, access: 'authenticated' });
  });

  router.get('/security/admin', auth, adminOnly, (_req, res) => {
    sendSuccess(res, { access: 'administrator' });
  });

  router.post('/security/validate', auth, validate(securityValidationSchema), sanitizeRequest, (req, res) => {
    sendSuccess(res, { validated: true, input: req.body });
  });

  router.get('/monitoring/metrics', auth, adminOnly, canMonitor, (_req, res) => {
    sendSuccess(res, metrics.snapshot());
  });

  router.get('/cache/status', auth, adminOnly, canManageCache, (_req, res) => {
    sendSuccess(res, { redis: dependencies.cache.redisConnected ? 'connected' : 'disconnected' });
  });

  router.post('/cache/clear', auth, adminOnly, canManageCache, async (_req, res, next) => {
    try {
      await dependencies.cache.clear();
      sendSuccess(res, { cleared: true }, 'Cache cleared');
    } catch (error) {
      next(error);
    }
  });

  router.post('/files/upload', auth, parseUpload, persistValidatedUpload, (_req, res) => {
    if (!res.locals.upload) throw new AppError('Upload could not be completed', 500);
    sendSuccess(res, res.locals.upload, 'File uploaded', 201);
  });

  return router;
}
