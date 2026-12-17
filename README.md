# Enterprise API Gateway and Middleware System

Independent Express/TypeScript API gateway with PostgreSQL-backed users and RBAC, optional Redis cache, security middleware, a React dashboard, and automated backend tests.

## Quick start

1. Install Node.js 20+ and PostgreSQL. Redis is optional; when unavailable, cache operations use a process-local fallback and status reports Redis as disconnected.
2. Copy `.env.example` to `.env`; configure `DATABASE_URL`, a unique `JWT_SECRET` (at least 32 characters), and the seed admin credentials.
3. Create the configured PostgreSQL database.
4. Run `npm install`, `npm run db:migrate`, `npm run db:seed`, then `npm run dev`.
5. In another terminal run `npm run dev --workspace frontend` and open the Vite URL.

The backend listens on port 4000 by default; the dashboard uses `VITE_API_URL` or `http://localhost:4000`. The admin login credentials are those configured through `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. Never use the example credentials outside local development.

## API

- `GET /health`
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/profile`
- `GET /api/v1/gateway/status`
- `GET /api/v1/security/protected`, `GET /api/v1/security/admin`, `POST /api/v1/security/validate`
- `GET /api/v1/monitoring/metrics` (admin)
- `GET /api/v1/cache/status`, `POST /api/v1/cache/clear` (admin)
- `POST /api/v1/files/upload` (authenticated multipart field `file`; JPEG, PNG, or PDF up to configured limit)
- Swagger UI: `/api-docs`

Successful responses have `success`, `message`, `data`, and `requestId`; errors have `success`, `message`, `errors`, and `requestId`. Authentication uses `Authorization: Bearer <JWT>`.

## Configuration and operations

See [docs/architecture.md](docs/architecture.md), [docs/security.md](docs/security.md), and [docs/operations.md](docs/operations.md) for request lifecycle, middleware behavior, database/Redis configuration, migrations, tests, and operational limitations.

## Validation

Run `npm test`, `npm run build`, and `npm run audit`. PostgreSQL migrations and database-backed registration/login require a configured PostgreSQL instance; Redis-backed cache and distributed rate limiting require a reachable Redis instance. The backend tests include injected app services and do not claim a live external Redis/PostgreSQL check.
