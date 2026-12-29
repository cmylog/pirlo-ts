import express, {
  type RequestHandler,
  type ErrorRequestHandler,
} from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { pinoHttp } from "pino-http";
import { apiReference } from "@scalar/express-api-reference";
import { OpenAPI } from "@pirlo/openapi";
import { apiContract } from "@pirlo/openapi/contracts";
import { health, type Probe } from "./modules/health/service.js";
import type { profileRepository } from "./modules/profile/repository.js";

interface Dependencies {
  environment: string;
  origin: string;
  db: Probe;
  redis?: Probe;
  authenticate?: RequestHandler;
  save: ReturnType<typeof profileRepository>;
}
export function createApp(deps: Dependencies): express.Express {
  const app = express();
  app.use(
    helmet(),
    cors({ origin: deps.origin }),
    pinoHttp({
      level: deps.environment === "test" ? "silent" : "info",
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
      ],
    }),
    rateLimit({
      windowMs: 60000,
      limit: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many requests" },
    }),
  );
  const status = apiContract.Health.getHealth;
  app.get(status.path, async (_, res) => {
    const result = await health(deps.environment, deps.db, deps.redis);
    const code = result.status === "healthy" ? 200 : 503;
    res.status(code).json(status.responses[code].parse(result));
  });
  app.get("/static/openapi.json", (_, res) => {
    res.json(OpenAPI);
  });
  app.get(
    "/docs",
    (_, res, next) => {
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; font-src 'self' data: https://fonts.scalar.com; img-src 'self' data: https:; worker-src blob:",
      );
      next();
    },
    apiReference({ url: "/static/openapi.json" }),
  );
  const route = apiContract.saveProfile;
  app.put(
    route.path,
    deps.authenticate ?? ((_req, _res, next) => next()),
    express.json({ limit: "32kb" }),
    async (req, res) => {
      const id = res.locals.userId;
      if (!id) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }
      const input = route.body.safeParse(req.body);
      if (!input.success) {
        res.status(400).json({ error: "Invalid profile" });
        return;
      }
      res.json(
        route.responses[200].parse(await deps.save(id, input.data.displayName)),
      );
    },
  );
  app.use((_, res) => {
    res.status(404).json({ error: "Not found" });
  });
  const errors: ErrorRequestHandler = (err, req, res, _next) => {
    const code = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
    req.log?.error({ code, name: err.name }, "Request failed");
    res
      .status(code)
      .json({
        error: code === 500 ? "Internal server error" : "Invalid request",
      });
  };
  app.use(errors);
  return app;
}
