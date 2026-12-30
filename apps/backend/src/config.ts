import { z } from "zod";
import { server } from "./config/server.js";
import { database } from "./config/database.js";
import { integrations } from "./config/integrations.js";
import { observability } from "./config/observability.js";
const schema = z.object({
  ...server,
  ...database,
  ...integrations,
  ...observability,
});
export function loadConfig(env: NodeJS.ProcessEnv) {
  const parsed = schema.safeParse(env);
  if (!parsed.success)
    throw Error(
      "Invalid configuration: " +
        parsed.error.issues.map((i) => i.path.join(".")).join(", "),
    );
  const c = parsed.data;
  if (c.DB_MIN > c.DB_MAX) throw Error("DB_MIN exceeds DB_MAX");
  if (!!c.CLERK_SECRET_KEY !== !!c.CLERK_PUBLISHABLE_KEY)
    throw Error("Set both Clerk keys or neither");
  if (c.NODE_ENV === "production" && (!env.DATABASE_URL || !env.WEB_ORIGIN))
    throw Error("Set DATABASE_URL and WEB_ORIGIN for production");
  const canSend = Boolean(c.REDIS_URL && c.RESEND_API_KEY && c.EMAIL_FROM);
  if (c.JOBS_EMBEDDED && !canSend)
    throw Error("Embedded jobs require Redis and email settings");
  return {
    ...c,
    origins: c.CORS_ORIGINS ?? [c.WEB_ORIGIN],
    autoMigrate: c.DB_AUTO_MIGRATE ?? !["local", "test"].includes(c.NODE_ENV),
    embedded: c.JOBS_EMBEDDED ?? canSend,
  };
}
export type Config = ReturnType<typeof loadConfig>;
export const config = loadConfig(process.env);
