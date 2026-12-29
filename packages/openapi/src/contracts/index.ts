import { initContract } from "@ts-rest/core";
import { healthContract } from "./health.js";
import { Profile, ProfileInput } from "@pirlo/zod";
import { z } from "zod";

const c = initContract();

export const apiContract = c.router({
  Health: healthContract,
  saveProfile: {
    method: "PUT",
    path: "/me",
    summary: "Save my profile",
    metadata: { openApiSecurity: [{ bearerAuth: [] }] },
    body: ProfileInput,
    responses: {
      200: Profile,
      400: z.object({ error: z.string() }),
      401: z.object({ error: z.string() }),
    },
  },
});
