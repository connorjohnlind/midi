export type Value<T> = {
  get: () => T;
  set: (next: T) => void;
  /** Runs on every `set`. Returns a function that stops it. */
  onChange: (handler: (value: T) => void) => () => void;
};

/** A value several parts of an app share. */
export function createValue<T>(value: T): Value<T> {
  const handlers = new Set<(value: T) => void>();
  return {
    get: () => value,
    set(next) {
      value = next;
      for (const handler of handlers) handler(value);
    },
    onChange(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  };
}
