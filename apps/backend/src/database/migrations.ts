import { readdir, readFile } from "node:fs/promises";
import type { Pool } from "pg";

const directory = new URL("../../migrations/", import.meta.url);
const separator = "---- create above / drop below ----";

export async function migrate(db: Pool, direction: "up" | "down" = "up") {
  const files = (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('pirlo_migrations'))",
    );
    await client.query(`CREATE TABLE IF NOT EXISTS pirlo_migrations (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const { rows } = await client.query<{ filename: string }>(
      "SELECT filename FROM pirlo_migrations",
    );
    const applied = rows.map((row) => row.filename).sort();
    if (applied.some((name, i) => name !== files[i])) {
      throw new Error(
        "Migration history differs from disk. Restore missing or reordered files.",
      );
    }
    const pending =
      direction === "up" ? files.slice(applied.length) : applied.slice(-1);
    for (const file of pending) {
      const sql = await readFile(new URL(file, directory), "utf8");
      const parts = sql.split(separator);
      const statement = parts[direction === "up" ? 0 : 1]?.trim();
      if (!statement?.replace(/--.*$/gm, "").trim() || parts.length > 2)
        throw new Error(`Missing or invalid ${direction} SQL in ${file}`);
      await client.query(statement);
      await client.query(
        direction === "up"
          ? "INSERT INTO pirlo_migrations (filename) VALUES ($1)"
          : "DELETE FROM pirlo_migrations WHERE filename = $1",
        [file],
      );
    }
    await client.query("COMMIT");
    return pending;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
