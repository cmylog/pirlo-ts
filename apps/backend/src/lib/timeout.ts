export async function bounded<T>(
  run: (signal: AbortSignal) => Promise<T>,
  ms: number,
) {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      run(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(Error("Operation timed out"));
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
