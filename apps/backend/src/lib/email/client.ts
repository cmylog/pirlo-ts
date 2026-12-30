import { Resend } from "resend";
import type { Config } from "../../config.js";
export function emailClient(c: Config) {
  const { RESEND_API_KEY, EMAIL_FROM } = c;
  if (!RESEND_API_KEY || !EMAIL_FROM)
    throw Error("Set RESEND_API_KEY and EMAIL_FROM");
  const resend = new Resend(RESEND_API_KEY);
  return async (
    to: string,
    subject: string,
    html: string,
    idempotencyKey: string,
    signal: AbortSignal,
  ) => {
    const { error } = await resend.emails.send(
      { from: EMAIL_FROM, to, subject, html },
      { idempotencyKey, signal },
    );
    if (error) throw Error(error.name);
  };
}
