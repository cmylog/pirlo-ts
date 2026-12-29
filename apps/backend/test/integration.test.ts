import { it, expect } from "vitest";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { GenericContainer } from "testcontainers";
import { Pool } from "pg";
import { migrate } from "../src/database/migrations.js";
import { profileRepository } from "../src/modules/profile/repository.js";
import { emailQueue, emailWorker } from "../src/jobs/email.js";
import { once } from "node:events";
it("migrates and updates a profile", async () => {
  const pg = process.env.TEST_DATABASE_URL
    ? undefined
    : await new PostgreSqlContainer("postgres:16-alpine").start();
  const db = new Pool({
    connectionString: process.env.TEST_DATABASE_URL ?? pg!.getConnectionUri(),
  });
  try {
    await migrate(db);
    await migrate(db);
    const save = profileRepository(db);
    await save("user_test", "First");
    expect(await save("user_test", "O'Brien")).toEqual({
      userId: "user_test",
      displayName: "O'Brien",
    });
  } finally {
    await db.end();
    await pg?.stop();
  }
}, 120000);
it("delivers a rendered welcome job to a stub sender", async () => {
  const redis = process.env.TEST_REDIS_URL
    ? undefined
    : await new GenericContainer("redis:7-alpine")
        .withExposedPorts(6379)
        .start();
  const url =
    process.env.TEST_REDIS_URL ??
    `redis://${redis!.getHost()}:${redis!.getMappedPort(6379)}`;
  const queue = emailQueue(url);
  let html = "";
  const worker = emailWorker(url, "http://localhost:3000", async (_, body) => {
    html = body;
  });
  try {
    const done = once(worker, "completed", {
      signal: AbortSignal.timeout(15000),
    });
    await queue.add("welcome", { to: "user@example.org", name: "Belema" });
    await done;
    expect(html).toContain("Belema");
  } finally {
    await worker.close();
    await queue.close();
    await redis?.stop();
  }
}, 120000);
