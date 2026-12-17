import 'reflect-metadata';
import './config/env';
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { RedisStore, SendCommandFn } from 'rate-limit-redis';
import { createClient } from 'redis';
import { DataSource } from 'typeorm';
import swaggerUi from 'swagger-ui-express';
import ipaddr from 'ipaddr.js';
import { AppDataSource } from './config/data-source';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { ipAccessControl } from './middleware/ipAccess';
import { performanceMonitor } from './middleware/performance';
import { requestContext } from './middleware/requestContext';
import { CacheService } from './services/CacheService';
import { MetricsService, metricsService } from './services/MetricsService';
import { AppError } from './utils/AppError';
import { sendSuccess } from './utils/response';
import { createV1Router } from './routes/v1';

export interface AppDependencies {
  dataSource?: DataSource;
  redis?: ReturnType<typeof createClient>;
  cache?: CacheService;
  metrics?: MetricsService;
}

function csv(value = ''): string[] {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function trustProxySetting(): number | string | boolean {
  const value = process.env.TRUST_PROXY || '0';
  if (/^\d+$/.test(value)) return Number(value);
  if (['loopback', 'linklocal', 'uniquelocal'].includes(value)) return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error('TRUST_PROXY must be a hop count, true, false, loopback, linklocal, or uniquelocal');
}

function validateIpRules(rules: string[]): void {
  for (const rule of rules) {
    try {
      if (rule.includes('/')) ipaddr.parseCIDR(rule);
      else ipaddr.parse(rule);
    } catch {
      throw new Error(`Invalid IP access rule: ${rule}`);
    }
  }
}

const openApiDocument = {
  openapi: '3.0.3',
  info: { title: 'Enterprise API Gateway', version: '1.0.0' },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
  },
  paths: {
    '/health': { get: { summary: 'Versioned API health' } },
    '/auth/register': { post: { summary: 'Register a user' } },
    '/auth/login': { post: { summary: 'Create a JWT session' } },
    '/auth/profile': { get: { summary: 'Get current profile', security: [{ bearerAuth: [] }] } },
    '/gateway/status': { get: { summary: 'Gateway and middleware status' } },
    '/security/protected': { get: { summary: 'Authenticated test endpoint', security: [{ bearerAuth: [] }] } },
    '/security/admin': { get: { summary: 'Admin-only test endpoint', security: [{ bearerAuth: [] }] } },
    '/security/validate': { post: { summary: 'Authenticated input validation test', security: [{ bearerAuth: [] }] } },
    '/monitoring/metrics': { get: { summary: 'Request metrics (admin)', security: [{ bearerAuth: [] }] } },
    '/cache/status': { get: { summary: 'Cache status (admin)', security: [{ bearerAuth: [] }] } },
    '/cache/clear': { post: { summary: 'Clear cache (admin)', security: [{ bearerAuth: [] }] } },
    '/files/upload': { post: { summary: 'Secure multipart upload', security: [{ bearerAuth: [] }] } },
  },
};

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express();
  const dataSource = dependencies.dataSource || AppDataSource;
  const redis = dependencies.redis;
  const cache = dependencies.cache || new CacheService(redis);
  const metrics = dependencies.metrics || metricsService;
  const allowlist = csv(process.env.IP_ALLOWLIST);
  const denylist = csv(process.env.IP_DENYLIST);
  validateIpRules([...allowlist, ...denylist]);

  app.disable('x-powered-by');
  app.set('trust proxy', trustProxySetting());
  app.use(requestContext);
  app.use(performanceMonitor(metrics));
  app.use(ipAccessControl(allowlist, denylist));
  app.use(helmet());

  const allowedOrigins = csv(process.env.CORS_ORIGINS || 'http://localhost:5173');
  app.use(cors({
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-Correlation-ID'],
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError('Origin is not allowed by CORS', 403));
    },
  }));

  const limiterOptions = {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
    standardHeaders: true as const,
    legacyHeaders: false,
    passOnStoreError: true,
    handler: (_req: Request, res: Response) => {
      res.status(429).json({
        success: false,
        message: 'Too many requests',
        errors: [],
        requestId: res.locals.requestId,
      });
    },
  };
  const redisStore = (prefix: string) => {
    if (!redis?.isReady) return undefined;
    const sendCommand: SendCommandFn = async (...args) => {
      const reply: unknown = await redis.sendCommand(args as Parameters<typeof redis.sendCommand>[0]);
      return normalizeRedisReply(reply);
    };
    return new RedisStore({ prefix, sendCommand });
  };
  const apiStore = redisStore('gateway:rate:api:');
  const authStore = redisStore('gateway:rate:auth:');
  app.use('/api', rateLimit({
    ...limiterOptions,
    max: Number(process.env.RATE_LIMIT_MAX || 100),
    ...(apiStore ? { store: apiStore } : {}),
  }));
  app.use('/api/v1/auth', rateLimit({
    ...limiterOptions,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX || 10),
    ...(authStore ? { store: authStore } : {}),
  }));

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.get('/health', async (_req, res, next) => {
    try {
      if (dataSource.isInitialized) await dataSource.query('SELECT 1');
      const database = dataSource.isInitialized ? 'connected' : 'disconnected';
      sendSuccess(res, {
        status: database === 'connected' ? 'ok' : 'degraded',
        database,
        redis: cache.redisConnected ? 'connected' : 'disconnected',
      });
    } catch (error) {
      next(error);
    }
  });
  app.use('/api/v1', createV1Router({ dataSource, cache, metrics }));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

function normalizeRedisReply(value: unknown): string | number | boolean | Array<string | number | boolean> {
  if (Array.isArray(value)) return value.map((item) => normalizeRedisReply(item) as string | number | boolean);
  if (Buffer.isBuffer(value)) return value.toString();
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  return '';
}
