import { DatabaseError } from "pg";
import { HttpError } from "../errors/http.js";
const states: Record<string, string> = {
  "23502": "not_null_violation",
  "23503": "foreign_key_violation",
  "23505": "unique_violation",
  "23514": "check_violation",
  "23P01": "exclude_violation",
  "25P02": "transaction_failed",
  "40P01": "deadlock_detected",
  "53300": "too_many_connections",
};
export function sqlDetails(err: DatabaseError) {
  return {
    state: err.code,
    kind: states[err.code ?? ""] ?? "other",
    severity: err.severity,
    table: err.table,
    column: err.column,
    constraint: err.constraint,
    schema: err.schema,
    dataType: err.dataType,
  };
}
const human = (s: string) =>
  s.replaceAll("_", " ").replace(/\b\w/g, (x) => x.toUpperCase());
export function databaseFailure(err: DatabaseError) {
  const domain = (err.table || "record").replace(/s$/, "");
  const entity = human(domain);
  const field = err.column || "field";
  const code = (suffix: string) => `${domain.toUpperCase()}_${suffix}`;
  switch (err.code) {
    case "23503":
      return new HttpError(
        400,
        `The referenced ${err.column?.endsWith("_id") ? human(err.column.slice(0, -3)) : entity} does not exist`,
        { code: code("NOT_FOUND") },
      );
    case "23505": {
      const key =
        err.constraint?.match(/_([^_]+)_(?:u?key)$/)?.[1] ??
        (err.constraint?.startsWith("unique_")
          ? err.constraint.split("_").at(-1)
          : undefined);
      return new HttpError(
        400,
        `A ${entity} with this ${key ? human(key) : "identifier"} already exists`,
        { override: true, code: code("ALREADY_EXISTS") },
      );
    }
    case "23502":
      return new HttpError(400, `The ${human(field)} is required`, {
        override: true,
        code: code("REQUIRED"),
        errors: [{ field, error: "is required" }],
      });
    case "23514":
      return new HttpError(
        400,
        err.column
          ? `The ${human(field)} value does not meet required conditions`
          : "One or more values do not meet required conditions",
        { override: true, code: code("INVALID") },
      );
    default:
      return new HttpError(500);
  }
}
export function firstOr404<T>(rows: T[], entity = "Resource"): T {
  const item = rows[0];
  if (item === undefined)
    throw new HttpError(404, `${entity} not found`, {
      override: entity !== "Resource",
    });
  return item;
}
