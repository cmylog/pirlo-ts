import { pino } from "pino";
import { config, type Config } from "../config.js";
export function createLogger(c: Config) {
  const consoleMode =
    (c.LOG_FORMAT ?? (c.NODE_ENV === "local" ? "console" : "json")) ===
    "console";
  return pino(
    {
      level: c.LOG_LEVEL ?? (c.NODE_ENV === "test" ? "silent" : "info"),
      base: { service: c.SERVICE_NAME, environment: c.NODE_ENV },
      redact: [
        "password",
        "token",
        "authorization",
        "cookie",
        "*.password",
        "*.token",
        "*.authorization",
        "*.cookie",
      ],
    },
    consoleMode
      ? {
          write(line: string) {
            const { time, level, msg, ...fields } = JSON.parse(line);
            process.stdout.write(
              `${new Date(time).toISOString()} ${pino.levels.labels[level]} ${msg} ${JSON.stringify(fields)}\n`,
            );
          },
        }
      : process.stdout,
  );
}
export const log = createLogger(config);
