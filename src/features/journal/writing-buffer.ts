// One mutable editor buffer, not a second source of persisted truth. Serial flushes
// prevent a slow older save from winning over newer writing; failures remain retryable.
export function createWritingBuffer<T>(initial: T, write: (value: T) => Promise<void>) {
  let value = initial;
  let change = 0;
  let saved = 0;
  let tail: Promise<void> = Promise.resolve();
  return {
    get value() { return value; },
    get dirty() { return change !== saved; },
    update(next: T) { value = next; change += 1; },
    flush(): Promise<void> {
      const result = tail.then(async () => {
        // Navigation waits for typing that arrived while an earlier write was pending too.
        while (saved < change) {
          const snapshot = value;
          const version = change;
          await write(snapshot);
          saved = version;
        }
      });
      tail = result.catch(() => undefined);
      return result;
    },
  };
}
