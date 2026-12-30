import type { Pool, PoolClient } from "pg";
export async function transaction<T>(
  pool: Pool,
  run: (client: PoolClient) => Promise<T>,
  rollbackOnly = false,
) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const value = await run(client);
    const result = await client.query(rollbackOnly ? "ROLLBACK" : "COMMIT");
    if (!rollbackOnly && result.command !== "COMMIT")
      throw Error("Transaction aborted");
    return value;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
