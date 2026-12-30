import type { ErrorRequestHandler } from "express";
import { DatabaseError } from "pg";
import { HttpError } from "../errors/http.js";
import { databaseFailure, sqlDetails } from "../database/errors.js";
import { logger } from "../observability/context.js";
import { trace } from "../observability/tracing.js";
export const errors: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const sql = err instanceof DatabaseError;
  const failure =
    err instanceof HttpError
      ? err
      : sql
        ? databaseFailure(err)
        : new HttpError(
            [400, 401, 403, 413, 415].includes(err?.status) ? err.status : 500,
          );
  const { status, code } = failure.body;
  const stack =
    err instanceof Error
      ? err.stack?.split("\n").filter((line) => line.startsWith("    at "))
      : undefined;
  logger()[status >= 500 ? "error" : "warn"](
    {
      status,
      code,
      sql: sql ? sqlDetails(err) : undefined,
      stack: status >= 500 ? stack : undefined,
    },
    failure.message,
  );
  trace.attributes({ "http.status_code": status, "error.code": code });
  if (status >= 500) trace.error(failure);
  res.status(status).json(failure.body);
};
