import { createServer } from "node:http";
import { once } from "node:events";
import type { Express } from "express";
import type { Config } from "../config.js";
export async function listen(app: Express, c: Config) {
  const server = createServer(
    {
      requestTimeout: c.HTTP_READ_MS,
      headersTimeout: Math.min(60000, c.HTTP_READ_MS),
      keepAliveTimeout: c.HTTP_IDLE_MS,
      connectionsCheckingInterval: 1000,
    },
    app,
  );
  server.setTimeout(c.HTTP_WRITE_MS);
  server.listen(c.PORT);
  await once(server, "listening");
  return () =>
    new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
}
