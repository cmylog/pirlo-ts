import express, { type RequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import { config, type Config } from "./config.js";
import { context } from "./middleware/context.js";
import { limiter } from "./middleware/rate-limit.js";
import { errors } from "./middleware/errors.js";
import { HttpError } from "./errors/http.js";
import { services, type Dependencies } from "./service/index.js";
import { system } from "./router/system.js";
import { profiles } from "./modules/profile/routes.js";
export function createApp(
  deps: Dependencies & { authenticate?: RequestHandler },
  c: Config = config,
): express.Express {
  const app = express();
  if (c.TRUST_PROXY_HOPS) app.set("trust proxy", c.TRUST_PROXY_HOPS);
  app.use(
    context,
    helmet(),
    cors({
      origin: c.CORS_ORIGINS ?? [deps.origin],
      exposedHeaders: ["X-Request-ID"],
    }),
    limiter(c.RATE_LIMIT_PER_SECOND),
  );
  const service = services(deps, c);
  app.use(system(service));
  app.use(
    profiles(service, deps.authenticate ?? ((_req, _res, next) => next())),
  );
  app.use(() => {
    throw new HttpError(404, "Route not found");
  });
  app.use(errors);
  return app;
}
