export type Probe = () => Promise<unknown>;
async function check(probe: Probe) {
  const start = performance.now();
  let status = "healthy";
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      probe(),
      new Promise((_, reject) => {
        timer = setTimeout(reject, 5000);
      }),
    ]);
  } catch {
    status = "unhealthy";
  } finally {
    clearTimeout(timer);
  }
  return {
    status,
    response_time: `${Math.round(performance.now() - start)}ms`,
  };
}
export async function health(environment: string, db: Probe, cache?: Probe) {
  const [database, redis] = await Promise.all([
    check(db),
    cache && check(cache),
  ]);
  const ok = database.status === "healthy" && redis?.status !== "unhealthy";
  return {
    status: ok ? "healthy" : "unhealthy",
    timestamp: new Date().toISOString(),
    environment,
    checks: { database, redis },
  };
}
