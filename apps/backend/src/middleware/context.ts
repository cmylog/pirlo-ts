import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { requests } from "../observability/context.js";
import { log } from "../observability/logger.js";
import { trace } from "../observability/tracing.js";
export const context: RequestHandler = (req, res, next) => {
  const start = performance.now();
  const incoming = req.get("X-Request-ID");
  const requestId =
    incoming && /^[\w.:_-]{1,128}$/.test(incoming) ? incoming : randomUUID();
  res.set("X-Request-ID", requestId);
  const fields = {
    requestId,
    method: req.method,
    path: req.path,
    ip: req.ip ?? "",
    host: req.hostname,
    userAgent: req.get("user-agent") ?? "",
  };
  const ctx = { requestId, logger: log.child({ ...fields, ...trace.ids() }) };
  requests.run(ctx, () => {
    trace.attributes({
      "request.id": requestId,
      "http.real_ip": fields.ip,
      "http.user_agent": fields.userAgent,
    });
    res.once("close", () => {
      const status = res.writableFinished ? res.statusCode : 499;
      const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
      ctx.logger[level](
        { status, latency_ms: performance.now() - start },
        "API",
      );
    });
    next();
  });
};
