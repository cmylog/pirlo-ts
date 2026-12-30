import { bounded } from "../../lib/timeout.js";
import { trace } from "../../observability/tracing.js";
import { logger } from "../../observability/context.js";
export type Probe = () => Promise<unknown>;
async function check(name: string, probe: Probe, timeout: number) {
  const start = performance.now();
  let status = "healthy";
  try {
    await bounded(probe, timeout);
  } catch {
    status = "unhealthy";
  }
  const response_time_ms = Math.round(performance.now() - start);
  const fields = {
    operation: "health_check",
    check_type: name,
    response_time_ms,
  };
  if (status === "unhealthy") {
    logger().error(fields, "Dependency unavailable");
    trace.event("HealthCheckError", {
      ...fields,
      error_type: `${name}_unhealthy`,
    });
  } else logger().debug(fields, "Dependency healthy");
  return { status, response_time: `${response_time_ms}ms` };
}
export async function health(
  environment: string,
  db: Probe,
  cache?: Probe,
  timeout = 5000,
) {
  const start = performance.now();
  const [database, redis] = await Promise.all([
    check("database", db, timeout),
    cache && check("redis", cache, timeout),
  ]);
  const ok = database.status === "healthy" && redis?.status !== "unhealthy";
  if (!ok)
    trace.event("HealthCheckError", {
      operation: "health_check",
      check_type: "overall",
      error_type: "overall_unhealthy",
      total_duration_ms: performance.now() - start,
    });
  return {
    status: ok ? "healthy" : "unhealthy",
    timestamp: new Date().toISOString(),
    environment,
    checks: { database, redis },
  };
}
