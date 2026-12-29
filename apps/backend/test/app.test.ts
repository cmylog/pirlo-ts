import request from "supertest";
import { expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
const deps = {
  environment: "test",
  origin: "http://localhost:3000",
  db: async () => true,
  save: vi.fn(async (userId: string, displayName: string) => ({
    userId,
    displayName,
  })),
};
it("serves public health and docs", async () => {
  const api = request(createApp(deps));
  await api
    .get("/status")
    .expect(200)
    .expect((r) => expect(r.body.status).toBe("healthy"));
  await api.get("/docs").expect(200);
  await api
    .get("/static/openapi.json")
    .expect(200)
    .expect((r) =>
      expect(r.body.paths["/me"].put.security).toEqual([{ bearerAuth: [] }]),
    );
});
it("reports degraded dependencies without leaking errors", async () => {
  const res = await request(
    createApp({
      ...deps,
      redis: async () => {
        throw Error("secret");
      },
    }),
  )
    .get("/status")
    .expect(503);
  expect(res.body.checks.redis.status).toBe("unhealthy");
  expect(res.text).not.toContain("secret");
});
it("fails closed without Clerk", async () => {
  await request(createApp(deps))
    .put("/me")
    .send({ displayName: "Pirlo" })
    .expect(401);
});
it("validates input and takes identity only from authentication", async () => {
  const api = request(
    createApp({
      ...deps,
      authenticate: (_, res, next) => {
        res.locals.userId = "me";
        next();
      },
    }),
  );
  await api.put("/me").send({ userId: "other", displayName: "x" }).expect(400);
  await api.put("/me").send({ displayName: " " }).expect(400);
  await api
    .put("/me")
    .send({ displayName: " Pirlo " })
    .expect(200, { userId: "me", displayName: "Pirlo" });
  expect(deps.save).toHaveBeenCalledTimes(1);
});
