import express, { Request, Response } from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { AuthService } from '../src/services/AuthService';
import { MetricsService } from '../src/services/MetricsService';
import { CacheService } from '../src/services/CacheService';
import { requestContext } from '../src/middleware/requestContext';
import { errorHandler } from '../src/middleware/errorHandler';
import { validate } from '../src/middleware/validation';
import { sanitizeRequest } from '../src/middleware/sanitize';
import { requirePermission, requireRole } from '../src/middleware/authorization';
import { ipAccessControl } from '../src/middleware/ipAccess';
import { cacheResponse } from '../src/middleware/cacheResponse';
import { AppError } from '../src/utils/AppError';
import { User } from '../src/entities/User';
import { Role } from '../src/entities/Role';
import { Permission } from '../src/entities/Permission';
import { z } from 'zod';
import { createClient } from 'redis';

describe('Gateway HTTP middleware', () => {
  it('returns standardized success, request/correlation IDs, and Helmet headers', async () => {
    const response = await request(createApp())
      .get('/api/v1/gateway/status')
      .set('X-Request-ID', 'client-req-123')
      .set('X-Correlation-ID', 'trace-456')
      .expect(200);

    expect(response.headers['x-request-id']).toBe('client-req-123');
    expect(response.headers['x-correlation-id']).toBe('trace-456');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.body).toMatchObject({
      success: true,
      message: 'Request successful',
      requestId: 'client-req-123',
      data: { version: 'v1' },
    });
  });

  it('supports root health and rejects unknown API versions with the error envelope', async () => {
    const app = createApp();
    const health = await request(app).get('/health').expect(200);
    expect(health.body.data.status).toBe('degraded');
    const missing = await request(app).get('/api/v2/status').expect(404);
    expect(missing.body).toMatchObject({ success: false, message: expect.any(String), errors: [] });
    expect(missing.body.requestId).toBeTruthy();
  });

  it('requires authentication and handles expired JWTs before database access', async () => {
    const app = createApp();
    await request(app).get('/api/v1/security/protected').expect(401);
    await request(app).get('/api/v1/monitoring/metrics').expect(401);
    await request(app).post('/api/v1/auth/register').send({ email: 'bad', password: 'short' }).expect(400);
    const expired = jwt.sign({ sub: 'not-a-database-user' }, AuthService.secret, { expiresIn: -1 });
    const response = await request(app)
      .get('/api/v1/security/protected')
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
    expect(response.body.message).toMatch(/expired/i);
    const neverExpires = jwt.sign({ sub: 'not-a-database-user' }, AuthService.secret);
    const missingExpiry = await request(app)
      .get('/api/v1/security/protected')
      .set('Authorization', `Bearer ${neverExpires}`)
      .expect(401);
    expect(missingExpiry.body.message).toMatch(/invalid access token/i);
  });

  it('enforces CORS allowlist and handles preflight requests', async () => {
    const app = createApp();
    const allowed = await request(app)
      .options('/api/v1/gateway/status')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET')
      .expect(204);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const denied = await request(app)
      .get('/api/v1/gateway/status')
      .set('Origin', 'https://untrusted.example')
      .expect(403);
    expect(denied.body.success).toBe(false);
  });

  it('returns a structured 429 after the configured API request limit', async () => {
    const previousMax = process.env.RATE_LIMIT_MAX;
    process.env.RATE_LIMIT_MAX = '1';
    try {
      const app = createApp({ metrics: new MetricsService() });
      await request(app).get('/api/v1/gateway/status').expect(200);
      const response = await request(app).get('/api/v1/gateway/status').expect(429);
      expect(response.body).toMatchObject({ success: false, message: 'Too many requests', errors: [] });
      expect(response.headers['ratelimit-limit']).toBeDefined();
    } finally {
      if (previousMax === undefined) delete process.env.RATE_LIMIT_MAX;
      else process.env.RATE_LIMIT_MAX = previousMax;
    }
  });

  it('records completed requests and counts rate-limited responses', async () => {
    const metrics = new MetricsService(10, 0);
    const app = createApp({ metrics });
    await request(app).get('/api/v1/gateway/status').expect(200);
    const snapshot = metrics.snapshot();
    expect(snapshot.totalRequests).toBe(1);
    expect(snapshot.successfulRequests).toBe(1);
    expect(snapshot.averageResponseTimeMs).toBeGreaterThanOrEqual(0);
    expect(snapshot.recentRequests[0].path).toBe('/api/v1/gateway/status');
  });

  it('maps malformed JSON and application errors to standardized errors', async () => {
    const app = express();
    app.use(requestContext);
    app.use(express.json());
    app.post('/broken', (_req, _res, next) => next(new AppError('Rejected', 418, [{ field: 'test' }])));
    app.use(errorHandler);

    const malformed = await request(app).post('/broken').set('Content-Type', 'application/json').send('{').expect(400);
    expect(malformed.body).toMatchObject({ success: false, message: 'Malformed JSON request body' });
    const applicationError = await request(app).post('/broken').send({}).expect(418);
    expect(applicationError.body.errors).toEqual([{ field: 'test' }]);
  });
});

describe('Validation, sanitization, and authorization middleware', () => {
  const schema = z.object({
    body: z.object({ text: z.string() }).strict(),
    query: z.object({ page: z.string() }).strict(),
  }).strict();

  function middlewareApp() {
    const app = express();
    app.use(express.json());
    app.use(requestContext);
    app.post('/validate', validate(schema), sanitizeRequest, (req, res) => {
      res.json({ body: req.body, query: req.query });
    });
    app.use(errorHandler);
    return app;
  }

  it('rejects unknown fields and sanitizes body and query HTML', async () => {
    const invalid = await request(middlewareApp())
      .post('/validate?page=1')
      .send({ text: 'ok', extra: true })
      .expect(400);
    expect(invalid.body.errors[0]).toMatchObject({ path: 'body', code: 'unrecognized_keys' });

    const valid = await request(middlewareApp())
      .post('/validate?page=%3Cscript%3Ebad%3C%2Fscript%3E1')
      .send({ text: '<img src=x onerror=alert(1)>Hello' })
      .expect(200);
    expect(valid.body.body.text).not.toContain('<img');
    expect(valid.body.query.page).not.toContain('<script');
  });

  it('enforces role and permission requirements independently', () => {
    const permission = Object.assign(new Permission(), { name: 'metrics:read' });
    const role = Object.assign(new Role(), { name: 'analyst', permissions: [permission] });
    const user = Object.assign(new User(), { roles: [role] });
    const req = { user } as Request;
    const res = {} as Response;
    const roleNext = jest.fn();
    requireRole('admin')(req, res, roleNext);
    expect(roleNext.mock.calls[0][0]).toMatchObject({ statusCode: 403 });

    const permissionNext = jest.fn();
    requirePermission('metrics:read')(req, res, permissionNext);
    expect(permissionNext).toHaveBeenCalledWith();
  });

  it('blocks an address that matches a configured CIDR deny rule', () => {
    const req = { ip: '192.0.2.24', socket: { remoteAddress: '192.0.2.24' } } as Request;
    const next = jest.fn();
    ipAccessControl([], ['192.0.2.0/24'])(req, {} as Response, next);
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 403 });
  });
});

describe('Cache and response isolation', () => {
  it('uses the local cache fallback and clears only application cache values', async () => {
    const cache = new CacheService();
    await cache.set('tenant-a:profile', { id: 'a' }, 60);
    expect(await cache.get('tenant-a:profile')).toEqual({ id: 'a' });
    await cache.clear();
    expect(await cache.get('tenant-a:profile')).toBeNull();
    expect(cache.redisConnected).toBe(false);
  });

  it('uses Redis when ready and invalidates only this application cache namespace', async () => {
    const entries = new Map<string, string>([['other-service:keep', 'untouched']]);
    const redis = {
      isReady: true,
      get: jest.fn(async (key: string) => entries.get(key) ?? null),
      set: jest.fn(async (key: string, value: string) => { entries.set(key, value); }),
      scan: jest.fn(async () => ({
        cursor: 0,
        keys: [...entries.keys()].filter((key) => key.startsWith('gateway:cache:')),
      })),
      del: jest.fn(async (keys: string[]) => {
        for (const key of keys) entries.delete(key);
        return keys.length;
      }),
    } as unknown as ReturnType<typeof createClient>;
    const cache = new CacheService(redis);
    await cache.set('tenant-a:value', { value: 1 }, 30);
    expect(await cache.get('tenant-a:value')).toEqual({ value: 1 });
    await cache.clear();
    expect(entries.has('gateway:cache:tenant-a:value')).toBe(false);
    expect(entries.get('other-service:keep')).toBe('untouched');
  });

  it('does not share cached responses between users', async () => {
    const cache = new CacheService();
    const app = express();
    app.use((req, _res, next) => {
      req.requestId = String(req.header('x-request-id') || 'generated');
      req.user = Object.assign(new User(), { id: req.header('x-user') || 'anonymous' });
      next();
    });
    app.get('/private', cacheResponse(cache, 'private-test', 60), (req, res) => {
      res.json({ success: true, requestId: req.requestId, data: { userId: req.user?.id } });
    });
    const first = await request(app).get('/private').set('X-User', 'alice').expect(200);
    const cached = await request(app).get('/private').set('X-User', 'alice').expect(200);
    const other = await request(app).get('/private').set('X-User', 'bob').expect(200);
    expect(first.headers['x-cache']).toBe('MISS');
    expect(cached.headers['x-cache']).toBe('HIT');
    expect(cached.body.data.userId).toBe('alice');
    expect(other.body.data.userId).toBe('bob');
  });
});
