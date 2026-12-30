export const weights = { critical: 6, default: 3, low: 1 };
export type Lane = keyof typeof weights;
const cycle = (Object.keys(weights) as Lane[]).flatMap((lane) =>
  Array<Lane>(weights[lane]).fill(lane),
);

// BullMQ refreshes job locks while a processor waits. Share all ten execution
// slots across lanes and use weighted round-robin only when demand competes.
export function scheduler(concurrency = 10) {
  const waiting: Record<Lane, Array<() => void>> = {
    critical: [],
    default: [],
    low: [],
  };
  let active = 0,
    cursor = 0;
  function dispatch() {
    if (active >= concurrency) return;
    for (let i = 0; i < cycle.length; i++) {
      const lane = cycle[cursor]!;
      cursor = (cursor + 1) % cycle.length;
      const next = waiting[lane].shift();
      if (next) {
        active++;
        next();
        return;
      }
    }
  }
  return async function schedule<T>(lane: Lane, run: () => Promise<T>) {
    await new Promise<void>((resolve) => {
      waiting[lane].push(resolve);
      dispatch();
    });
    try {
      return await run();
    } finally {
      active--;
      dispatch();
    }
  };
}
