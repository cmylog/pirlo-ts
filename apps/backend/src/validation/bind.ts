import type { z } from "zod";
import { HttpError } from "../errors/http.js";
import { trace } from "../observability/tracing.js";
export async function bind<T extends z.ZodTypeAny>(
  schema: T,
  value: unknown,
): Promise<z.output<T>> {
  const start = performance.now();
  const result = await schema.safeParseAsync(value);
  trace.attributes({
    "validation.status": result.success ? "success" : "failed",
    "validation.duration_ms": performance.now() - start,
  });
  if (!result.success)
    throw new HttpError(400, "Validation failed", {
      override: true,
      errors: result.error.issues.map((i) => ({
        field: i.path.join(".") || "body",
        error: i.message,
      })),
    });
  return result.data;
}
