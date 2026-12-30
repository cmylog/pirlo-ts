import { ipKeyGenerator } from "express-rate-limit";
import type { RequestHandler } from "express";
import { HttpError } from "../errors/http.js";
import { trace } from "../observability/tracing.js";
// One second of burst capacity, replenished continuously as in Echo.
export function limiter(rate: number): RequestHandler {
  const buckets = new Map<string, { tokens: number; time: number }>();
  let cleanup = 0;
  return (req, res, next) => {
    const now = performance.now();
    if (now >= cleanup) {
      for (const [key, bucket] of buckets)
        if (now - bucket.time >= 1000) buckets.delete(key);
      cleanup = now + 1000;
    }
    const key = ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? "unknown");
    const bucket = buckets.get(key) ?? { tokens: rate, time: now };
    bucket.tokens = Math.min(
      rate,
      bucket.tokens + ((now - bucket.time) * rate) / 1000,
    );
    bucket.time = now;
    buckets.set(key, bucket);
    if (bucket.tokens < 1) {
      res.set("Retry-After", "1");
      trace.event("RateLimitHit", { endpoint: req.path });
      throw new HttpError(429, "Rate limit exceeded");
    }
    bucket.tokens--;
    res
      .set("RateLimit-Limit", String(rate))
      .set("RateLimit-Remaining", String(Math.floor(bucket.tokens)));
    next();
  };
}
