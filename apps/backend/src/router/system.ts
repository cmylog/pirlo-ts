import { Router, static as serveStatic } from "express";
import { Scalar } from "@scalar/express-api-reference";
import { OpenAPI } from "@pirlo/openapi";
import { apiContract } from "@pirlo/openapi/contracts";
import type { Services } from "../service/index.js";
import { fileURLToPath } from "node:url";
export function system(services: Services) {
  const router = Router();
  const status = apiContract.Health.getHealth;
  router.get(status.path, async (_, res) => {
    const result = await services.health();
    const code = result.status === "healthy" ? 200 : 503;
    res
      .status(code)
      .set("Cache-Control", "no-store")
      .json(status.responses[code].parse(result));
  });
  router.get("/static/openapi.json", (_, res) => {
    res.json(OpenAPI);
  });
  router.use(
    "/static",
    serveStatic(fileURLToPath(new URL("../../static/", import.meta.url))),
  );
  router.get(
    "/docs",
    (_, res, next) => {
      res
        .set("Cache-Control", "no-cache")
        .set(
          "Content-Security-Policy",
          "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; font-src 'self' data: https://fonts.scalar.com; img-src 'self' data: https:; worker-src blob:",
        );
      next();
    },
    Scalar({ url: "/static/openapi.json" }),
  );
  return router;
}
