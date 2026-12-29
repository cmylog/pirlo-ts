import { Resend } from "resend";
import { config } from "./config.js";
import { emailWorker } from "./jobs/email.js";
const { RESEND_API_KEY, EMAIL_FROM, REDIS_URL } = config;
if (!RESEND_API_KEY || !EMAIL_FROM || !REDIS_URL)
  throw new Error("Set RESEND_API_KEY, EMAIL_FROM and REDIS_URL");
const resend = new Resend(RESEND_API_KEY);
const worker = emailWorker(
  REDIS_URL,
  config.WEB_ORIGIN,
  async (to, html, idempotencyKey) => {
    const { error } = await resend.emails.send(
      { from: EMAIL_FROM, to, html, subject: "Welcome to Pirlo" },
      { idempotencyKey },
    );
    if (error) throw new Error(error.name);
  },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => worker.close());
