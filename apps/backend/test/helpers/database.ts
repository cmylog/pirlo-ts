import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { Pool, type PoolClient } from "pg";
import { migrate } from "../../src/database/migrations.js";
import { transaction } from "../../src/database/transaction.js";
export async function withDatabase(run: (db: Pool) => Promise<void>) {
  const pg = process.env.TEST_DATABASE_URL
    ? undefined
    : await new PostgreSqlContainer("postgres:16-alpine").start();
  const db = new Pool({
    connectionString: process.env.TEST_DATABASE_URL ?? pg!.getConnectionUri(),
  });
  try {
    await migrate(db);
    await run(db);
  } finally {
    await db.end();
    await pg?.stop();
  }
}
export const rollback = <T>(pool: Pool, fn: (db: PoolClient) => Promise<T>) =>
  transaction(pool, fn, true);
