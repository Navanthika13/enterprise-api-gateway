# Security notes

- JWTs are signed with HS256, expiration is validated, and users/roles are reloaded from PostgreSQL for each protected request. Production startup requires `JWT_SECRET` to be set to at least 32 characters.
- Public registration assigns only the `user` role. Administrative access is provisioned by the seeder; public input cannot choose roles.
- Route inputs are validated with strict Zod objects. Body text sanitization strips HTML tags; SQL uses TypeORM parameters rather than string-concatenated user values.
- Winston request records include method, path (without query string), status, duration, request/correlation IDs, and safely loaded user ID. Request bodies, authorization headers, and passwords are not logged.
- Helmet is applied globally. CORS allows only configured origins and credentials; configure exact trusted origins.
- IP rules support exact addresses and CIDR ranges. `TRUST_PROXY` defaults to `0`; only enable it for a known proxy topology because forwarded addresses are otherwise spoofable.
- Authentication and general API rate limits use Redis-backed stores when Redis is available at app initialization. Store errors are configured to fail open; configure upstream controls as appropriate for the deployment.
- Uploads are memory-buffered, limited by size/count, checked against both declared MIME and file signature, assigned UUID filenames, and written with restrictive permissions. The upload directory must be mounted with appropriate access controls and storage quotas.
- Cache keys for protected responses include the authenticated user ID. Cache clearing deletes only keys prefixed `gateway:cache:` and does not flush a shared Redis database.

The example `.env` values are for local development only. Use unique secrets, least-privilege PostgreSQL/Redis accounts, TLS for external connections, and an isolated upload volume in production.
