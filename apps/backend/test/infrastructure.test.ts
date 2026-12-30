import { scheduler, type Lane } from "../src/jobs/scheduler.js";
import { it, expect, vi } from "vitest";
import request from "supertest";
import express from "express";
import { z } from "zod";
import { DatabaseError } from "pg";
import { HttpFailure, UUIDList, E164 } from "@pirlo/zod";
import { loadConfig } from "../src/config.js";
import { requests } from "../src/observability/context.js";
import { trace } from "../src/observability/tracing.js";
import {
  databaseFailure,
  sqlDetails,
  firstOr404,
} from "../src/database/errors.js";
import { handle, noContent, file } from "../src/handler/base.js";
import { errors } from "../src/middleware/errors.js";
import { authenticated, testServer } from "./helpers/server.js";
import { assertId } from "./helpers/assertions.js";
import { health } from "../src/modules/health/service.js";
import { queries } from "../src/database/pool.js";
import { Pool } from "pg";
it("validates environment and migration mode", () => {
  expect(loadConfig({}).autoMigrate).toBe(false);
  expect(loadConfig({ NODE_ENV: "development" }).autoMigrate).toBe(true);
  expect(
    loadConfig({ NODE_ENV: "development", DB_AUTO_MIGRATE: "false" })
      .autoMigrate,
  ).toBe(false);
  for (const env of [
    { NODE_ENV: "production" },
    { DB_MIN: "20" },
    { HEALTH_ENABLED: "no" },
    { CORS_ORIGINS: "*" },
    { CLERK_SECRET_KEY: "secret" },
    { JOBS_EMBEDDED: "true" },
  ])
    expect(() => loadConfig(env)).toThrow();
});
it("keeps concurrent request and identity contexts isolated", async () => {
  const api = request(
    testServer({
      authenticate: authenticated,
      save: async (userId, displayName) => {
        await new Promise((r) => setImmediate(r));
        const ctx = requests.getStore()!;
        expect(ctx.requestId).toBe(`req-${userId}`);
        expect(ctx.identity).toEqual({
          userId,
          role: "org:admin",
          permissions: ["org:profile:write"],
        });
        return { userId, displayName };
      },
    }),
  );
  await Promise.all(
    ["a", "b"].map((id) =>
      api
        .put("/me")
        .set("X-Request-ID", `req-${id}`)
        .set("x-test-user", id)
        .send({ displayName: "Test" })
        .expect("X-Request-ID", `req-${id}`)
        .expect(200),
    ),
  );
  expect(requests.getStore()).toBeUndefined();
});
it("handles CORS, IDs, security and missing routes", async () => {
  const api = request(testServer());
  const res = await api
    .get("/missing")
    .set("Origin", "http://localhost:3000")
    .expect("access-control-allow-origin", "http://localhost:3000")
    .expect("x-content-type-options", "nosniff")
    .expect(404);
  assertId(res.headers["x-request-id"]);
  expect(HttpFailure.parse(res.body).code).toBe("NOT_FOUND");
  const denied = await api
    .get("/status")
    .set("Origin", "https://other.test")
    .set("x-request-id", "bad id");
  expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  assertId(denied.headers["x-request-id"]);
});
it("records and formats rate limits", async () => {
  const event = vi.spyOn(trace, "event");
  const api = request(testServer({}, { RATE_LIMIT_PER_SECOND: "1" }));
  await api.get("/status").expect(200);
  const r = await api.get("/status").expect(429);
  expect(r.body.code).toBe("TOO_MANY_REQUESTS");
  expect(event).toHaveBeenCalledWith("RateLimitHit", { endpoint: "/status" });
  event.mockRestore();
});
it("distinguishes input errors from server errors", async () => {
  const api = request(
    testServer({
      authenticate: authenticated,
      save: async () => {
        throw Error("secret");
      },
    }),
  );
  const r = await api.put("/me").send({ displayName: "" }).expect(400);
  expect(r.body.errors[0].field).toBe("displayName");
  expect(r.body.override).toBe(true);
  await api.put("/me").type("json").send("{").expect(400);
  await api
    .put("/me")
    .send({ displayName: "a".repeat(40000) })
    .expect(413);
  const err = await api.put("/me").send({ displayName: "Test" }).expect(500);
  expect(err.text).not.toContain("secret");
  expect(HttpFailure.parse(err.body).code).toBe("INTERNAL_SERVER_ERROR");
});
it.each([
  ["23502", "PROFILE_REQUIRED"],
  ["23503", "PROFILE_NOT_FOUND"],
  ["23505", "PROFILE_ALREADY_EXISTS"],
  ["23514", "PROFILE_INVALID"],
  ["40P01", "INTERNAL_SERVER_ERROR"],
  ["53300", "INTERNAL_SERVER_ERROR"],
  ["23P01", "INTERNAL_SERVER_ERROR"],
  ["25P02", "INTERNAL_SERVER_ERROR"],
])("translates SQL state %s", (code, expected) => {
  const err = Object.assign(new DatabaseError("secret", 0, "error"), {
    code,
    table: "profiles",
    column: "account_id",
  });
  expect(sqlDetails(err).kind).not.toBe("other");
  expect(databaseFailure(err).body.code).toBe(expected);
  expect(() => firstOr404([])).toThrow("Resource not found");
});
it("supports file downloads, query validation and 204", async () => {
  const app = express();
  app.get(
    "/file",
    handle(
      z.object({ id: z.string().uuid() }),
      async () => Buffer.from("example"),
      file("test.txt", "text/plain"),
      (req) => req.query,
    ),
  );
  app.delete(
    "/",
    handle(z.unknown(), async () => {}, noContent),
  );
  app.use(errors);
  await request(app).get("/file").expect(400);
  await request(app)
    .get(`/file?id=${crypto.randomUUID()}`)
    .expect("Content-Disposition", /test.txt/)
    .expect(200, "example");
  await request(app).delete("/").expect(204);
  expect(UUIDList.safeParse("invalid").success).toBe(false);
  expect(E164.safeParse("+251911123456").success).toBe(true);
});
it("times out stalled health checks and emits events", async () => {
  const event = vi.spyOn(trace, "event");
  const result = await health(
    "test",
    () => new Promise(() => {}),
    undefined,
    10,
  );
  expect(result.status).toBe("unhealthy");
  expect(event).toHaveBeenCalledTimes(2);
  event.mockRestore();
});
it("emits slow query metadata without SQL values", async () => {
  const pool = new Pool();
  const event = vi.spyOn(trace, "event");
  vi.spyOn(pool, "query").mockImplementation(async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
  await queries(pool, loadConfig({ SLOW_QUERY_MS: "1" })).query("SELECT $1", [
    "secret",
  ]);
  expect(event).toHaveBeenCalledWith("SlowQuery", {
    operation: "SELECT",
    duration_ms: expect.any(Number),
  });
  event.mockRestore();
  await pool.end();
});
it("shares all slots and rotates 6:3:1 under contention", async () => {
  const schedule = scheduler(1);
  const order: Lane[] = [];
  const jobs = (["critical", "default", "low"] as Lane[]).flatMap((lane) =>
    Array.from({ length: 12 }, () =>
      schedule(lane, async () => {
        order.push(lane);
      }),
    ),
  );
  await Promise.all(jobs);
  expect(order.slice(0, 10)).toEqual([
    ...Array(6).fill("critical"),
    ...Array(3).fill("default"),
    "low",
  ]);
  expect(order.length).toBe(36);
});
