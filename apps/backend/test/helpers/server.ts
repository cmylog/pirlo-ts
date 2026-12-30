import { createApp } from "../../src/app.js";
import { loadConfig } from "../../src/config.js";
import type { RequestHandler } from "express";
export const authenticated: RequestHandler = (req, res, next) => {
  res.locals.userId = req.get("x-test-user") ?? "test";
  res.locals.role = "org:admin";
  res.locals.permissions = ["org:profile:write"];
  next();
};
export function testServer(
  overrides: Partial<Parameters<typeof createApp>[0]> = {},
  env: NodeJS.ProcessEnv = {},
) {
  const c = loadConfig({ NODE_ENV: "test", ...env });
  return createApp(
    {
      environment: c.NODE_ENV,
      origin: c.WEB_ORIGIN,
      db: async () => true,
      save: async (userId, displayName) => ({ userId, displayName }),
      ...overrides,
    },
    c,
  );
}
