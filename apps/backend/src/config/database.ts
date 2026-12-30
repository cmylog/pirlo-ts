import { z } from "zod";
import { positive, flag } from "./server.js";
export const database = {
  DATABASE_URL: z
    .string()
    .url()
    .regex(/^postgres(ql)?:\/\//)
    .default("postgres://pirlo:pirlo@127.0.0.1:5432/pirlo"),
  DB_MAX: positive.default(10),
  DB_MIN: z.coerce.number().int().nonnegative().default(0),
  DB_IDLE_MS: positive.default(30000),
  DB_LIFETIME_SECONDS: positive.default(3600),
  DB_CONNECT_MS: positive.default(10000),
  DB_QUERY_MS: positive.default(10000),
  DB_AUTO_MIGRATE: flag.optional(),
};
