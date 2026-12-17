# Setup, database, Redis, and tests

## Environment

Copy `.env.example` to `.env`. Set `DATABASE_URL`, a random `JWT_SECRET`, admin seed email/password, allowed CORS origins, and optional IP/proxy settings. `DATABASE_SSL=true` enables certificate-verified PostgreSQL TLS. Keep `.env` out of source control.

## PostgreSQL

Create the database named in `DATABASE_URL`, then run:

```powershell
npm install
npm run db:migrate
npm run db:seed
```

The migration creates the UUID extension and user/role/permission join tables. The seed command idempotently creates the `user` and `admin` roles, the monitoring/cache/admin permissions, and the configured admin account. Registration and login require the database to be available.

## Redis

Set `REDIS_URL` to a reachable Redis instance. The server attempts a Redis connection at startup. When unavailable, cache reads/writes use a process-local fallback and rate limiting uses the library's in-memory store; both `/health` and `/api/v1/gateway/status` report the actual Redis connection state. Process-local state is not shared across replicas. For distributed deployments, run Redis and ensure it is available when the application initializes.

## Run and validate

```powershell
npm run dev
npm run dev --workspace frontend
npm test
npm run build
npm audit --omit=dev
```

Backend tests exercise HTTP middleware and local fallback behavior without claiming a live PostgreSQL or Redis connection. Run migrations and verify `/health`, login, registration, and the admin APIs against configured services before deployment. `/api-docs` serves the OpenAPI UI.
