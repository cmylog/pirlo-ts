import { z } from "zod";
const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(8080),
  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .url()
    .default("postgres://pirlo:pirlo@127.0.0.1:5432/pirlo"),
  REDIS_URL: z
    .string()
    .url()
    .regex(/^rediss?:/)
    .optional(),
  CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CLERK_SECRET_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().email().optional(),
});
export const config = schema.parse(process.env);
if (!!config.CLERK_SECRET_KEY !== !!config.CLERK_PUBLISHABLE_KEY)
  throw new Error("Set both Clerk keys or neither");
if (
  config.NODE_ENV === "production" &&
  (!process.env.DATABASE_URL || !process.env.WEB_ORIGIN)
)
  throw new Error("Set DATABASE_URL and WEB_ORIGIN for production");
