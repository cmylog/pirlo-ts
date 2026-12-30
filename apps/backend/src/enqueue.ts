import { z } from "zod";
import { config } from "./config.js";
import { emailQueue, payload } from "./jobs/email.js";
const [to, name] = process.argv.slice(2);
if (!config.REDIS_URL || !to || !name)
  throw new Error("Set REDIS_URL and supply recipient and first name");
const queue = emailQueue(
  config.REDIS_URL,
  z
    .enum(["critical", "default", "low"])
    .default("default")
    .parse(process.argv[4]),
);
try {
  await queue.add("welcome", payload.parse({ to, name }));
} finally {
  await queue.close();
}
