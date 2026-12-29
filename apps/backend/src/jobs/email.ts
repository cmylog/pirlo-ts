import { Queue, Worker } from "bullmq";
import { renderWelcome } from "@pirlo/emails";
import { z } from "zod";
import { pino } from "pino";
const log = pino();
const payload = z.object({
  to: z.string().email(),
  name: z.string().min(1).max(80),
});
const queueName = "pirlo-welcome";
export function emailQueue(url: string) {
  const queue = new Queue<z.infer<typeof payload>>(queueName, {
    connection: { url, maxRetriesPerRequest: 1 },
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: true,
      removeOnFail: 100,
    },
  });
  queue.on("error", (err) =>
    log.error({ name: err.name }, "Queue unavailable"),
  );
  return queue;
}
export function emailWorker(
  url: string,
  origin: string,
  send: (to: string, html: string, key: string) => Promise<void>,
) {
  const worker = new Worker(
    queueName,
    async (job) => {
      const { to, name } = payload.parse(job.data);
      await send(
        to,
        await renderWelcome(name, origin),
        `welcome-${job.id}-${job.timestamp}`,
      );
    },
    { connection: { url } },
  );
  worker.on("error", (err) =>
    log.error({ name: err.name }, "Worker unavailable"),
  );
  worker.on("failed", (job) => log.error({ id: job?.id }, "Email job failed"));
  return worker;
}
