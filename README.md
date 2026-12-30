# Pirlo TS

A separate TypeScript edition of Pirlo. Bun manages workspaces, Turbo orders builds and Node runs Express 5. The React app uses the same ts-rest contract and Zod 3 schemas as the API. Express binds routes directly because the stable ts-rest Express adapter targets Express 4.

## Local development

Use Node 24 (`nvm use`), Bun 1.4.4 and Docker Compose v2, or supply local PostgreSQL and Redis URLs. From this directory:

```sh
bun install --frozen-lockfile
cp apps/backend/.env.example apps/backend/.env
docker compose up -d --wait
bun run build
(cd apps/backend && bun run db:migrate)
bun run dev
```

Open [React](http://localhost:3000), [status](http://localhost:8080/status) or [Scalar](http://localhost:8080/docs). The API publishes the contract at `/static/openapi.json`. `/status` returns 503 if PostgreSQL or a configured Redis instance fails. Omit `REDIS_URL` to develop without jobs. Compose binds only to loopback; its credentials are for development. Stop services with `docker compose down`.

## Extending the app

- Put shared schemas in `packages/zod`, then declare routes in `packages/openapi/src/contracts`. Keep browser imports on `@pirlo/openapi/contracts`. The API generates OpenAPI at runtime.
- `apps/backend/src/app.ts` takes dependencies from `src/server/start.ts`. Add domain logic to `src/modules` and inject repositories. Write parameterized SQL directly in repositories using `pg` (`$1`, `$2`, etc.). From `apps/backend`, run `bun run db:new posts` to create a numbered file like `migrations/002_posts.sql`. Put forward SQL above `---- create above / drop below ----` and rollback SQL below it. Omit the separator for irreversible changes. Leave transaction management to the runner. Run `bun run db:migrate` to apply pending files or `bun run db:rollback` to undo the last file. Rollbacks may delete data: the first rollback drops `profiles`, including any existing profiles from the original experiment. Back up first. Never edit applied files.
- `PUT /me` upserts `{ "displayName": "Ada" }` for the authenticated Clerk user. Set both Clerk keys in `apps/backend/.env` and the matching `VITE_CLERK_PUBLISHABLE_KEY` in `apps/frontend/.env.local`, then restart. Without keys the form stays hidden and writes return 401. Set `WEB_ORIGIN` to the exact frontend origin. Only public values belong in `VITE_*`.
- Welcome emails are explicit jobs. After building, set `REDIS_URL`, `EMAIL_FROM` (verified sender) and `RESEND_API_KEY` in the backend. The API starts workers when all three settings are present. For a separate process set `JOBS_EMBEDDED=false` on the API and run `bun run worker` in the backend. Run `bun run email:preview` to print the welcome HTML locally. In another backend shell `node --env-file=.env dist/enqueue.js recipient@example.org Ada default` queues a **real email**. Jobs retry with an idempotency key; use a private Redis instance. Profile saves do not trigger mail.
- Production: deploy `apps/frontend/dist` with `VITE_API_URL` supplied at build time. Keep workspace dependencies, built packages and `apps/backend/migrations` with the server. Set `NODE_ENV=production`, `DATABASE_URL`, `WEB_ORIGIN`, and integration secrets, then run `bun run start` from the backend. For New Relic set `NEW_RELIC_LICENSE_KEY` and optionally `NEW_RELIC_APP_NAME`. The server and worker install instrumentation before importing their dependencies. Configure proxy trust and a shared rate-limit store before running multiple replicas.

## Backend engineering guide

The backend follows the Go Pirlo lifecycle. See `apps/backend/.env.example` for the configuration surface. Use Node-style environment names; the Go `.env` is not directly interchangeable. Durations use milliseconds except `DB_LIFETIME_SECONDS`.

| Go responsibility | TypeScript implementation under `apps/backend` |
| --- | --- |
| Configuration and validation | `src/config.ts` composes the schemas in `src/config/`. Zod checks origins, timeouts, pool limits, provider keys and job settings before startup. |
| Main, server, shutdown | `src/server.ts` loads tracing first. `src/server/start.ts` creates the pool, checks dependencies, wires services and starts HTTP. `src/server/lifecycle.ts` drains resources in reverse order on SIGINT or SIGTERM, then flushes telemetry. |
| Logging and distributed tracing | `src/observability` provides Pino, New Relic and AsyncLocalStorage. `src/middleware/context.ts` returns a safe incoming `X-Request-ID` or a UUID. Call `logger()` in async code to keep the trace and authenticated identity. Request bodies, query strings, SQL parameters and auth headers are excluded from application logs. |
| Routing and authentication | `src/router/system.ts` serves status, static files and docs. `src/modules/profile/routes.ts` demonstrates protected routes. `requireAuth` binds Clerk user, organization role and permissions. Use `requirePermission` after it. The process-local token bucket refills at 20 requests per second per IP by default. Only enable `TRUST_PROXY_HOPS` behind a fixed, trusted proxy chain. |
| Handlers and validation | `src/handler/base.ts` supports JSON, attachments and empty responses, with timed validation and execution. Supply a selector to bind path or query parameters. Shared Zod schemas include UUID, UUID list, E.164, base timestamps and pagination. |
| Errors | `src/errors/http.ts` and `src/middleware/errors.ts` serialize `code`, `message`, `status`, `override`, `errors` and `action`. Older TS callers reading `error` must switch to `message`. `src/database/errors.ts` maps SQLSTATE and severity, converts constraints to client errors and keeps unknown driver messages private. Use `firstOr404` for missing records. |
| SQL and transactions | `src/database/pool.ts` sets driver pool limits and statement timeout. Use `queries(pool, config)` or `queries(client, config)` inside `transaction(pool, async client => ...)` for query timing. PostgreSQL SSL is configured through `DATABASE_URL`. `DB_MIN` is the idle retention floor, not a pre-warm count. |
| Health | PostgreSQL must answer at startup. If configured Redis is down, HTTP starts with degraded status. `HEALTH_ENABLED` controls periodic probes; `/status` always probes on demand. Set `HEALTH_REDIS=false` to exclude Redis from readiness. Failures emit `HealthCheckError`; throttling emits `RateLimitHit`. |
| Jobs and email | `src/jobs` uses three BullMQ queues, a shared ten-slot scheduler and deterministic weighted round-robin (critical/default/low = 6/3/1). Each job has a 30-second deadline and three retries. The Resend client accepts an abort signal. Queue payloads and Redis keys are specific to BullMQ; drain any old Asynq jobs in Go before switching. |
| Test infrastructure | `test/helpers` supplies disposable PostgreSQL setup, rollback-only transactions, test servers, identity fixtures and model assertions. `test/integration.test.ts` also covers Redis delivery with a stub sender. |

### Deployment details

- **Migrations run automatically at API startup in development and production.** `NODE_ENV` defaults to `local`, where migrations are manual, as in tests. Set `DB_AUTO_MIGRATE=false` if deployment tooling runs them separately. Keep the migrations directory alongside `dist`. Startup migrations use advisory locking and the pool statement timeout.
- Node's HTTP read setting bounds request receipt, the write setting controls socket inactivity, and the idle setting controls keep-alive. These are Node equivalents with different deadline semantics from Go. Set shutdown grace longer than any in-flight job you need to drain.
- Use `LOG_FORMAT=json` for structured ingestion or `console` for local output. Configure `LOG_LEVEL`, `SLOW_QUERY_MS` and New Relic forwarding in the environment. Review IP/user identifier handling before enabling third-party telemetry.

## Checks

```sh
bun run typecheck
bun run test
(cd apps/backend && bun run lint)
(cd apps/backend && bun run integration)
```

Integration tests start disposable PostgreSQL and Redis containers by default. Alternatively set `TEST_DATABASE_URL` and `TEST_REDIS_URL` to **dedicated disposable instances**: tests migrate the database, write profiles and consume welcome jobs. The sender is stubbed. No provider credentials are required.
