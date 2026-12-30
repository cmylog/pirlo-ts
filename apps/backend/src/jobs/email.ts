import { scheduler, weights, type Lane } from "./scheduler.js";
import { Queue, Worker, UnrecoverableError } from "bullmq";
import { renderWelcome } from "@pirlo/emails";
import { z } from "zod";
import { bounded } from "../lib/timeout.js";
import { log } from "../observability/logger.js";
import { trace } from "../observability/tracing.js";
import { emailClient } from "../lib/email/client.js";
import type { Config } from "../config.js";
export const payload = z.object({
  to: z.string().email(),
  name: z.string().min(1).max(80),
});
const queueName = (lane: Lane) =>
  lane === "default" ? "pirlo-welcome" : `pirlo-welcome-${lane}`;
export function emailQueue(url: string, lane: Lane = "default") {
  const queue = new Queue<z.infer<typeof payload>>(queueName(lane), {
    connection: { url, maxRetriesPerRequest: 1 },
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: true,
      removeOnFail: 100,
    },
  });
  queue.on("error", (err) =>
    log.error({ name: err.name, lane }, "Queue unavailable"),
  );
  return queue;
}
export function emailWorker(
  url: string,
  origin: string,
  send: (
    to: string,
    html: string,
    key: string,
    signal: AbortSignal,
  ) => Promise<void>,
  lane: Lane = "default",
  timeout = 30000,
  schedule = scheduler(),
) {
  const worker = new Worker(
    queueName(lane),
    (job) =>
      schedule(lane, () =>
        trace.job("Email/welcome", async () => {
          const input = payload.safeParse(job.data);
          if (job.name !== "welcome" || !input.success)
            throw new UnrecoverableError("Invalid email task");
          const { to, name } = input.data;
          await bounded(async (signal) => {
            const html = await renderWelcome(name, origin);
            signal.throwIfAborted();
            const prefix = lane === "default" ? "welcome" : `welcome-${lane}`;
            await send(
              to,
              html,
              `${prefix}-${job.id}-${job.timestamp}`,
              signal,
            );
          }, timeout);
        }),
      ),
    { connection: { url }, concurrency: 10 },
  );
  worker.on("error", (err) =>
    log.error({ name: err.name, lane }, "Worker unavailable"),
  );
  worker.on("completed", (job) => log.info({ id: job.id, lane }, "Email sent"));
  worker.on("failed", (job) => {
    log.error({ id: job?.id, lane }, "Email job failed");
    trace.event("EmailJobFailure", { lane, attempt: job?.attemptsMade ?? 0 });
  });
  return worker;
}
export function startWorkers(c: Config) {
  const url = c.REDIS_URL;
  if (!url) throw Error("Set REDIS_URL");
  const send = emailClient(c);
  const schedule = scheduler();
  const workers = (Object.keys(weights) as Lane[]).map((lane) =>
    emailWorker(
      url,
      c.WEB_ORIGIN,
      (to, html, key, signal) =>
        send(to, "Welcome to Pirlo!", html, key, signal),
      lane,
      c.JOB_TIMEOUT_MS,
      schedule,
    ),
  );
  return () => Promise.all(workers.map((worker) => worker.close()));
}
