export async function mapLimit<T, R>(
  values: readonly T[],
  limit: number,
  run: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  const workerCount = Math.min(values.length, Math.max(1, Math.floor(limit)));
  let next = 0;
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (next < values.length) {
        const index = next++;
        results[index] = await run(values[index]!, index);
      }
    }),
  );
  return results;
}
