import { AsyncLocalStorage } from "node:async_hooks";
import type { Logger } from "pino";
import { log } from "./logger.js";
export interface Identity {
  userId: string;
  role?: string;
  permissions: string[];
}
export interface RequestContext {
  requestId: string;
  logger: Logger;
  identity?: Identity;
}
export const requests = new AsyncLocalStorage<RequestContext>();
export const logger = () => requests.getStore()?.logger ?? log;
