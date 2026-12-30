import { extendZodWithOpenApi } from "@anatine/zod-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

export * from "./utils.js";
export * from "./health.js";
export const ProfileInput = z
  .object({ displayName: z.string().trim().min(1).max(80) })
  .strict();
export const Profile = ProfileInput.extend({ userId: z.string() });
export const UUID = z.string().uuid("must be a valid UUID");
export const UUIDList = z
  .string()
  .refine(
    (v) => v.split(",").every((id) => UUID.safeParse(id).success),
    "must be a comma-separated list of valid UUIDs",
  );
export const E164 = z
  .string()
  .regex(/^\+[1-9]\d{1,14}$/, "must be a valid phone number with country code");
export const BaseModel = z.object({
  id: UUID,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export const HttpFailure = z.object({
  code: z.string(),
  status: z.number().int(),
  message: z.string(),
  override: z.boolean(),
  errors: z
    .array(z.object({ field: z.string(), error: z.string() }))
    .nullable(),
  action: z
    .object({
      type: z.literal("redirect"),
      message: z.string(),
      value: z.string(),
    })
    .nullable(),
});
