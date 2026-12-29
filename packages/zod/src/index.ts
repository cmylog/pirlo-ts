import { extendZodWithOpenApi } from "@anatine/zod-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

export * from "./utils.js";
export * from "./health.js";
export const ProfileInput = z
  .object({ displayName: z.string().trim().min(1).max(80) })
  .strict();
export const Profile = ProfileInput.extend({ userId: z.string() });
