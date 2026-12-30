import { it, expect } from "vitest";
import { GenericContainer } from "testcontainers";
import { rollback, withDatabase } from "./helpers/database.js";
import { transaction } from "../src/database/transaction.js";
import { queries } from "../src/database/pool.js";
import { config } from "../src/config.js";
import { randomUUID } from "node:crypto";
import { databaseFailure } from "../src/database/errors.js";
import { DatabaseError } from "pg";
import { assertTimestamps, withoutTimes } from "./helpers/assertions.js";
import { migrate } from "../src/database/migrations.js";
import { profileRepository } from "../src/modules/profile/repository.js";
import { emailQueue, emailWorker } from "../src/jobs/email.js";
import { once } from "node:events";
it(
  "migrates, binds values and isolates transactions",
  () =>
    withDatabase(async (db) => {
      expect(await migrate(db)).toEqual([]);
      const id = randomUUID();
      await rollback(db, async (client) => {
        const save = profileRepository(queries(client, config));
        await save(id, "First");
        expect(await save(id, "O'Brien")).toEqual({
          userId: id,
          displayName: "O'Brien",
        });
        const { rows } = await client.query(
          `SELECT user_id,now()::text AS "createdAt",now()::text AS "updatedAt" FROM profiles WHERE user_id=$1`,
          [id],
        );
        assertTimestamps(rows[0]);
        expect(withoutTimes(rows[0])).toEqual({ user_id: id });
      });
      expect(
        (await db.query("SELECT 1 FROM profiles WHERE user_id=$1", [id]))
          .rowCount,
      ).toBe(0);
      await expect(
        transaction(db, async (client) => {
          await client.query("INSERT INTO profiles VALUES ($1,$2)", [
            id,
            "First",
          ]);
          throw Error("abort");
        }),
      ).rejects.toThrow("abort");
      await transaction(db, (client) =>
        client.query("INSERT INTO profiles VALUES ($1,$2)", [id, "First"]),
      );
      try {
        const error = await db
          .query("INSERT INTO profiles VALUES ($1,$2)", [id, "First"])
          .catch((e) => e);
        expect(error).toBeInstanceOf(DatabaseError);
        expect(databaseFailure(error).body.code).toBe("PROFILE_ALREADY_EXISTS");
      } finally {
        await db.query("DELETE FROM profiles WHERE user_id=$1", [id]);
      }
    }),
  120000,
);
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
