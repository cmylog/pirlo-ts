import { Router, json as parseJson, type RequestHandler } from "express";
import { apiContract } from "@pirlo/openapi/contracts";
import { requireAuth } from "../../middleware/auth.js";
import { handle, json } from "../../handler/base.js";
import type { Services } from "../../service/index.js";
export function profiles(service: Services, authenticate: RequestHandler) {
  const router = Router();
  const route = apiContract.saveProfile;
  router.put(
    route.path,
    authenticate,
    requireAuth,
    parseJson({ limit: "32kb" }),
    handle(
      route.body,
      (input) => service.saveProfile(input.displayName),
      json(route.responses[200]),
    ),
  );
  return router;
}
