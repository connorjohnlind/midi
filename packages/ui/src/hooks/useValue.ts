import { useSyncExternalStore } from "react";

/** State kept outside React. `onChange` returns a function that stops the handler. */
type Value<T> = {
  get: () => T;
  onChange: (handler: () => void) => () => void;
};

/** The current value of state kept outside React. */
export const useValue = <T>({ get, onChange }: Value<T>): T => useSyncExternalStore(onChange, get);
