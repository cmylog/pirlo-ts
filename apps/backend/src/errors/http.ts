import { STATUS_CODES } from "node:http";
import type { HttpFailure } from "@pirlo/zod";
import type { z } from "zod";
type Failure = z.infer<typeof HttpFailure>;
export class HttpError extends Error {
  readonly body: Failure;
  constructor(
    status: number,
    message = STATUS_CODES[status] ?? "Request failed",
    options: Partial<
      Pick<Failure, "code" | "errors" | "override" | "action">
    > = {},
  ) {
    super(message);
    this.body = {
      status,
      message,
      code: (STATUS_CODES[status] ?? "Error")
        .replace(/\W+/g, "_")
        .toUpperCase(),
      override: false,
      action: null,
      errors: null,
      ...options,
    };
  }
}
