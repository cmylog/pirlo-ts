import { clerkMiddleware, getAuth } from "@clerk/express";
import { Router } from "express";
import { Pool } from "pg";
import { pino } from "pino";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { profileRepository } from "./modules/profile/repository.js";
import { emailQueue } from "./jobs/email.js";

const log = pino();
const db = new Pool({
  connectionString: config.DATABASE_URL,
  connectionTimeoutMillis: 4500,
  query_timeout: 4500,
});
db.on("error", (err) => log.error({ err }, "Idle database connection failed"));
const queue = config.REDIS_URL ? emailQueue(config.REDIS_URL) : undefined;
const auth = Router();
if (config.CLERK_SECRET_KEY) {
  auth.use(
    clerkMiddleware({ authorizedParties: [config.WEB_ORIGIN] }),
    (req, res, next) => {
      res.locals.userId = getAuth(req).userId;
      next();
    },
  );
} else log.warn("Clerk disabled: protected routes will return 401");
const app = createApp({
  environment: config.NODE_ENV,
  origin: config.WEB_ORIGIN,
  authenticate: auth,
  save: profileRepository(db),
  db: () => db.query("select 1"),
  redis: queue ? () => queue.getWaitingCount() : undefined,
});
const server = app.listen(config.PORT, () =>
  log.info({ port: config.PORT }, "API listening"),
);
let closing = false;
function close() {
  if (closing) return;
  closing = true;
  setTimeout(() => process.exit(1), 15000).unref();
  server.close(async () => {
    await Promise.all([db.end(), queue?.close()]);
  });
}
process.once("SIGTERM", close);
process.once("SIGINT", close);
