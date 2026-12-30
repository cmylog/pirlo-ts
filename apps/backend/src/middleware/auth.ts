import { Router, type RequestHandler } from "express";
import { clerkMiddleware, getAuth } from "@clerk/express";
import type { Config } from "../config.js";
import { requests } from "../observability/context.js";
import { trace } from "../observability/tracing.js";
import { HttpError } from "../errors/http.js";
export function clerk(c: Config) {
  const router = Router();
  if (c.CLERK_SECRET_KEY)
    router.use(
      clerkMiddleware({
        authorizedParties: c.origins,
        secretKey: c.CLERK_SECRET_KEY,
        publishableKey: c.CLERK_PUBLISHABLE_KEY,
      }),
      (req, res, next) => {
        const session = getAuth(req);
        if (session.userId) {
          res.locals.userId = session.userId;
          res.locals.role = session.orgRole;
          res.locals.permissions = session.orgPermissions;
        }
        next();
      },
    );
  return router;
}
export const requireAuth: RequestHandler = (_, res, next) => {
  const { userId, role, permissions = [] } = res.locals;
  if (!userId) throw new HttpError(401);
  const ctx = requests.getStore()!;
  ctx.identity = { userId, role, permissions };
  ctx.logger = ctx.logger.child({ userId, role });
  trace.attributes({ "user.id": userId, "user.role": role ?? "" });
  ctx.logger.info("Authenticated");
  next();
};
export const requirePermission =
  (permission: string): RequestHandler =>
  (_, _res, next) => {
    if (!requests.getStore()?.identity?.permissions.includes(permission))
      throw new HttpError(403);
    next();
  };
