import { z } from "zod";
export const positive = z.coerce.number().int().positive().max(2147483647);
export const flag = z.enum(["true", "false"]).transform((v) => v === "true");
const origin = z
  .string()
  .url()
  .refine(
    (v) => /^https?:/.test(v) && new URL(v).origin === v,
    "Expected an HTTP origin without trailing slash",
  );
export const server = {
  NODE_ENV: z
    .enum(["local", "development", "test", "production"])
    .default("local"),
  PORT: positive.max(65535).default(8080),
  WEB_ORIGIN: origin.default("http://localhost:3000"),
  CORS_ORIGINS: z
    .string()
    .transform((s) => s.split(",").map((x) => x.trim()))
    .pipe(z.array(origin))
    .optional(),
  HTTP_READ_MS: positive.default(30000),
  HTTP_WRITE_MS: positive.default(30000),
  HTTP_IDLE_MS: positive.default(60000),
  SHUTDOWN_MS: positive.default(30000),
  RATE_LIMIT_PER_SECOND: positive.default(20),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
};
