import { log } from "../observability/logger.js";
import { trace } from "../observability/tracing.js";
export function lifecycle(ms: number) {
  const resources: Array<() => Promise<unknown>> = [];
  let closing: Promise<void> | undefined;
  async function drain() {
    const deadline = setTimeout(() => {
      log.fatal("Shutdown timed out");
      process.exit(1);
    }, ms);
    for (const close of resources.reverse()) {
      try {
        await close();
      } catch {
        log.error("Resource shutdown failed");
        process.exitCode = 1;
      }
    }
    await trace.shutdown();
    clearTimeout(deadline);
    log.info("Shutdown complete");
  }
  const close = () => (closing ??= drain());
  return {
    add: (fn: () => Promise<unknown>) => resources.push(fn),
    close,
    listen() {
      process.once("SIGTERM", close);
      process.once("SIGINT", close);
    },
  };
}
