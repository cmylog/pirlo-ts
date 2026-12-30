import type { Config } from "../config.js";
import { log } from "../observability/logger.js";
import { createPool, queries } from "../database/pool.js";
import { migrate } from "../database/migrations.js";
import { emailQueue, startWorkers } from "../jobs/email.js";
import { clerk } from "../middleware/auth.js";
import { profileRepository } from "../modules/profile/repository.js";
import { createApp } from "../app.js";
import { lifecycle } from "./lifecycle.js";
import { listen } from "./http.js";
import { health } from "../modules/health/service.js";
import { bounded } from "../lib/timeout.js";
export async function start(c: Config) {
  const runtime = lifecycle(c.SHUTDOWN_MS);
  try {
    const pool = createPool(c);
    runtime.add(() => pool.end());
    const db = queries(pool, c);
    const ping = () => db.query("SELECT 1");
    await ping();
    if (c.autoMigrate)
      log.info({ files: await migrate(pool) }, "Migrations complete");
    const queue = c.REDIS_URL ? emailQueue(c.REDIS_URL) : undefined;
    const redis = queue ? () => queue.getWaitingCount() : undefined;
    if (queue && redis) {
      runtime.add(() => queue.close());
      try {
        await bounded(redis, c.HEALTH_TIMEOUT_MS);
      } catch {
        log.warn("Redis unavailable, continuing with degraded health");
      }
    }
    if (c.embedded) runtime.add(startWorkers(c));
    if (!c.CLERK_SECRET_KEY)
      log.warn("Clerk disabled: protected routes return 401");
    const app = createApp(
      {
        environment: c.NODE_ENV,
        origin: c.WEB_ORIGIN,
        authenticate: clerk(c),
        save: profileRepository(db),
        db: ping,
        redis,
      },
      c,
    );
    if (c.HEALTH_ENABLED) {
      let checking = false;
      const timer = setInterval(async () => {
        if (checking) return;
        checking = true;
        try {
          await health(
            c.NODE_ENV,
            ping,
            c.HEALTH_REDIS ? redis : undefined,
            c.HEALTH_TIMEOUT_MS,
          );
        } finally {
          checking = false;
        }
      }, c.HEALTH_INTERVAL_MS);
      runtime.add(async () => clearInterval(timer));
    }
    runtime.add(await listen(app, c));
    runtime.listen();
    log.info({ port: c.PORT }, "API listening");
  } catch (err) {
    log.fatal(
      { code: (err as NodeJS.ErrnoException)?.code },
      "API startup failed",
    );
    process.exitCode = 1;
    await runtime.close();
  }
}
