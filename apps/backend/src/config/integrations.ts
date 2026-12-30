import { z } from "zod";
import { flag, positive } from "./server.js";
export const integrations = {
  REDIS_URL: z
    .string()
    .url()
    .regex(/^rediss?:/)
    .optional(),
  CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CLERK_SECRET_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().optional(),
  JOBS_EMBEDDED: flag.optional(),
  JOB_TIMEOUT_MS: positive.default(30000),
};
