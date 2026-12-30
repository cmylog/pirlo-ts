import { createRequire } from "node:module";
import type { Config } from "../config.js";
type Fields = Record<string, string | number | boolean>;
export interface Agent {
  addCustomAttributes(fields: Fields): void;
  recordCustomEvent(name: string, fields: Fields): void;
  noticeError(error: Error): void;
  getTraceMetadata(): { traceId?: string; spanId?: string };
  startBackgroundTransaction<T>(
    name: string,
    work: () => Promise<T>,
  ): Promise<T>;
  shutdown(
    options: { collectPendingData: boolean; timeout: number },
    done: () => void,
  ): void;
}
let agent: Agent | undefined;
export async function initializeTracing(c: Config) {
  if (!c.NEW_RELIC_LICENSE_KEY) return;
  Object.assign(process.env, {
    NEW_RELIC_NO_CONFIG_FILE: "true",
    NEW_RELIC_APP_NAME: c.NEW_RELIC_APP_NAME ?? c.SERVICE_NAME,
    NEW_RELIC_APPLICATION_LOGGING_FORWARDING_ENABLED: String(
      c.NEW_RELIC_APPLICATION_LOGGING_FORWARDING_ENABLED,
    ),
    NEW_RELIC_DISTRIBUTED_TRACING_ENABLED: String(
      c.NEW_RELIC_DISTRIBUTED_TRACING_ENABLED,
    ),
    NEW_RELIC_LOG_LEVEL: c.NEW_RELIC_LOG_LEVEL,
  });
  const loader = "newrelic/esm-loader.mjs";
  await import(loader);
  agent = createRequire(import.meta.url)("newrelic");
}
export const trace = {
  attributes: (values: Fields) => agent?.addCustomAttributes(values),
  event: (name: string, values: Fields) =>
    agent?.recordCustomEvent(name, values),
  error: (error: Error) => agent?.noticeError(error),
  ids: () => agent?.getTraceMetadata() ?? {},
  job: <T>(name: string, work: () => Promise<T>) =>
    agent ? agent.startBackgroundTransaction(name, work) : work(),
  shutdown: () =>
    new Promise<void>((done) => {
      if (agent)
        agent.shutdown({ collectPendingData: true, timeout: 5000 }, done);
      else done();
    }),
};
