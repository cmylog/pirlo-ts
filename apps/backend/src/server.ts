import { config } from "./config.js";
import { initializeTracing } from "./observability/tracing.js";
// Install instrumentation before loading HTTP, Express, PostgreSQL or Redis.
await initializeTracing(config);
const { start } = await import("./server/start.js");
await start(config);
