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
- `apps/backend/src/app.ts` takes dependencies from `server.ts`. Add domain logic to `src/modules` and inject repositories. Write parameterized SQL directly in repositories using `pg` (`$1`, `$2`, etc.). From `apps/backend`, add numbered files like `migrations/002_posts.sql`. Put forward SQL above `---- create above / drop below ----` and rollback SQL below it. Omit the separator for irreversible changes. Leave transaction management to the runner. Run `bun run db:migrate` to apply pending files or `bun run db:rollback` to undo the last file. Rollbacks may delete data: the first rollback drops `profiles`, including any existing profiles from the original experiment. Back up first. Never edit applied files.
- `PUT /me` upserts `{ "displayName": "Ada" }` for the authenticated Clerk user. Set both Clerk keys in `apps/backend/.env` and the matching `VITE_CLERK_PUBLISHABLE_KEY` in `apps/frontend/.env.local`, then restart. Without keys the form stays hidden and writes return 401. Set `WEB_ORIGIN` to the exact frontend origin. Only public values belong in `VITE_*`.
- Welcome emails are explicit jobs. After building, set `REDIS_URL`, `EMAIL_FROM` (verified sender) and `RESEND_API_KEY` in the backend. Run `bun run worker` there. In another backend shell `node --env-file=.env dist/enqueue.js recipient@example.org Ada` queues a **real email**. Jobs retry with an idempotency key; use a private Redis instance. Profile saves do not trigger mail.
- Production: deploy `apps/frontend/dist` with `VITE_API_URL` supplied at build time. Keep workspace dependencies, built packages and `apps/backend/migrations` with the server. Set `NODE_ENV=production`, `DATABASE_URL`, `WEB_ORIGIN`, and integration secrets, then run `bun run start` from the backend. For optional New Relic tracing set `NEW_RELIC_NO_CONFIG_FILE=true`, `NEW_RELIC_APP_NAME`, `NEW_RELIC_LICENSE_KEY` and launch with `node --import newrelic/esm-loader.mjs -r newrelic dist/server.js`. Configure proxy trust and a shared rate-limit store before running multiple replicas.

## Checks

```sh
bun run typecheck
bun run test
(cd apps/backend && bun run integration)
```

Integration tests start disposable PostgreSQL and Redis containers by default. Alternatively set `TEST_DATABASE_URL` and `TEST_REDIS_URL` to **dedicated disposable instances**: tests migrate the database, write profiles and consume welcome jobs. The sender is stubbed. No provider credentials are required.
