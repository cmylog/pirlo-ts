import { expect } from "vitest";
import { UUID } from "@pirlo/zod";
export function assertId(id: unknown) {
  expect(UUID.safeParse(id).success).toBe(true);
}
export function assertTimestamps(row: {
  createdAt: string;
  updatedAt: string;
}) {
  expect(Date.parse(row.createdAt)).toBeGreaterThan(0);
  expect(Date.parse(row.updatedAt)).toBeGreaterThanOrEqual(
    Date.parse(row.createdAt),
  );
}
export function withoutTimes<
  T extends { createdAt: string; updatedAt: string },
>({ createdAt: _createdAt, updatedAt: _updatedAt, ...fields }: T) {
  return fields;
}
