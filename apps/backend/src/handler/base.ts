import type { Request, RequestHandler, Response } from "express";
import type { z } from "zod";
import { bind } from "../validation/bind.js";
import { trace } from "../observability/tracing.js";
import { logger } from "../observability/context.js";
export function handle<S extends z.ZodTypeAny, T>(
  schema: S,
  run: (data: z.output<S>, req: Request) => Promise<T>,
  send: (res: Response, value: T) => void,
  source: (req: Request) => unknown = (req) => req.body,
): RequestHandler {
  return async (req, res) => {
    const start = performance.now();
    trace.attributes({ "handler.name": req.route.path });
    const input = await bind(schema, source(req));
    const validated = performance.now();
    let status = "error";
    try {
      const result = await run(input, req);
      send(res, result);
      status = "success";
    } finally {
      const end = performance.now();
      const timings = {
        "handler.duration_ms": end - validated,
        "total.duration_ms": end - start,
        "handler.status": status,
        "http.status_code": res.statusCode,
      };
      trace.attributes(timings);
      logger().debug(timings, "Handler finished");
    }
  };
}
export const json =
  <T>(schema: z.ZodType<T>, status = 200) =>
  (res: Response, value: T) => {
    res.status(status).json(schema.parse(value));
  };
export const noContent = (res: Response) => {
  res.status(204).end();
};
export const file =
  (filename: string, type: string) => (res: Response, data: Buffer) => {
    trace.attributes({
      "file.name": filename,
      "file.content_type": type,
      "file.size_bytes": data.length,
    });
    res.attachment(filename).type(type).send(data);
  };
