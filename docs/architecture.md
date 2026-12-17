# Architecture and API reference

## Request lifecycle

Requests pass through request/correlation ID assignment, performance observation, IP allow/deny checks, Helmet, CORS, API rate limits, JSON/form parsing, versioned routes, route authentication/authorization, validation and sanitization, controllers/services, and standardized response handling. The final error middleware is registered after routes. The response `finish` event records status and latency, including rejected requests, without recording query strings, bodies, passwords, or bearer tokens.

Health and gateway status are public. Login and registration have a stricter limiter. Profile, security test APIs, and uploads require a valid Bearer JWT. Monitoring, cache status, and cache invalidation require both the admin role and their corresponding permissions.

## API endpoints

Base path: `/api/v1`; interactive OpenAPI UI: `/api-docs`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Gateway, database, and Redis readiness |
| GET | `/api/v1/health` | Public | Versioned health check |
| POST | `/api/v1/auth/register` | Public | Create a user account |
| POST | `/api/v1/auth/login` | Public, auth rate limit | Issue a JWT |
| GET | `/api/v1/auth/profile` | Authenticated | Current account and assigned access |
| GET | `/api/v1/gateway/status` | Public | Middleware/service status |
| GET | `/api/v1/security/protected` | Authenticated | Protected test route with per-user cache |
| GET | `/api/v1/security/admin` | Admin | Role-check example |
| POST | `/api/v1/security/validate` | Authenticated | Strict Zod body validation example |
| GET | `/api/v1/monitoring/metrics` | Admin + `monitoring:read` | In-process request totals and recent requests |
| GET | `/api/v1/cache/status` | Admin + `cache:manage` | Redis connection state |
| POST | `/api/v1/cache/clear` | Admin + `cache:manage` | Clear this application's cache keys |
| POST | `/api/v1/files/upload` | Authenticated | Store one validated JPEG, PNG, or PDF upload |

Error objects use `{ success: false, message, errors, requestId }`; success objects use `{ success: true, message, data, requestId }`. Send an optional `X-Request-ID` and/or `X-Correlation-ID`; accepted values are returned in response headers. Invalid inbound IDs are replaced with a generated UUID.

## Services and data

`User`, `Role`, and `Permission` are TypeORM entities. A user can have multiple roles, and roles can grant multiple permissions. Passwords are bcrypt-hashed. Apply the checked-in migration before running the seeder. Admin metrics are process-local and reset at restart; cache keys use Redis when connected, otherwise process-local cache storage is used. Redis rate-limit counters are shared when Redis is ready as the app starts; otherwise the standard express-rate-limit in-memory store is used.

The dashboard uses Axios for live health, gateway, and authenticated metrics APIs. Its monitoring view reports authorization/API errors directly; it does not invent fallback operational counts.
