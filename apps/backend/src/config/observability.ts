import { z } from "zod";
import { flag, positive } from "./server.js";
export const observability = {
  SERVICE_NAME: z.string().min(1).default("pirlo"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).optional(),
  LOG_FORMAT: z.enum(["json", "console"]).optional(),
  SLOW_QUERY_MS: positive.default(100),
  NEW_RELIC_LICENSE_KEY: z.string().optional(),
  NEW_RELIC_APP_NAME: z.string().min(1).optional(),
  NEW_RELIC_APPLICATION_LOGGING_FORWARDING_ENABLED: flag.default("true"),
  NEW_RELIC_DISTRIBUTED_TRACING_ENABLED: flag.default("true"),
  NEW_RELIC_LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal"])
    .default("info"),
  HEALTH_ENABLED: flag.default("true"),
  HEALTH_INTERVAL_MS: positive.default(30000),
  HEALTH_TIMEOUT_MS: positive.default(5000),
  HEALTH_REDIS: flag.default("true"),
};
