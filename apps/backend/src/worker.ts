import { config } from "./config.js";
import { initializeTracing } from "./observability/tracing.js";
await initializeTracing(config);
const { lifecycle } = await import("./server/lifecycle.js");
const { startWorkers } = await import("./jobs/email.js");
const runtime = lifecycle(config.SHUTDOWN_MS);
runtime.add(startWorkers(config));
runtime.listen();
