import { initContract } from "@ts-rest/core";
import { healthContract } from "./health.js";
import { Profile, ProfileInput, HttpFailure } from "@pirlo/zod";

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
      400: HttpFailure,
      401: HttpFailure,
      403: HttpFailure,
      413: HttpFailure,
      429: HttpFailure,
      500: HttpFailure,
    },
  },
});
