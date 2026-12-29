import { config } from "./config.js";
import { emailQueue } from "./jobs/email.js";
const [to, name] = process.argv.slice(2);
if (!config.REDIS_URL || !to || !name)
  throw new Error("Set REDIS_URL and supply recipient and first name");
const queue = emailQueue(config.REDIS_URL);
try {
  await queue.add("welcome", { to, name });
} finally {
  await queue.close();
}
