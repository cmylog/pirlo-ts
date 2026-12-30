import { Pool, type QueryResultRow } from "pg";
import type { Config } from "../config.js";
import { logger } from "../observability/context.js";
import { trace } from "../observability/tracing.js";
export function createPool(c: Config) {
  const pool = new Pool({
    connectionString: c.DATABASE_URL,
    application_name: c.SERVICE_NAME,
    max: c.DB_MAX,
    min: c.DB_MIN,
    idleTimeoutMillis: c.DB_IDLE_MS,
    maxLifetimeSeconds: c.DB_LIFETIME_SECONDS,
    connectionTimeoutMillis: c.DB_CONNECT_MS,
    statement_timeout: c.DB_QUERY_MS,
  });
  pool.on("error", (err) =>
    logger().error({ name: err.name }, "Idle database connection failed"),
  );
  return pool;
}
export function queries(db: Pick<Pool, "query">, c: Config) {
  return {
    async query<T extends QueryResultRow>(sql: string, values: unknown[] = []) {
      const start = performance.now();
      try {
        return await db.query<T>(sql, values);
      } finally {
        const fields = {
          operation: sql.trim().split(/\s/)[0] ?? "SQL",
          duration_ms: performance.now() - start,
        };
        if (fields.duration_ms >= c.SLOW_QUERY_MS) {
          logger().warn(fields, "Slow query");
          trace.event("SlowQuery", fields);
        } else if (c.NODE_ENV === "local")
          logger().debug(fields, "Query completed");
      }
    },
  };
}
