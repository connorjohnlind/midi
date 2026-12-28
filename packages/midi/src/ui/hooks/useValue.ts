import { useSyncExternalStore } from "react";
import type { Value } from "../../engine/value.ts";

/** The current state of a shared engine value. */
export const useValue = <T>({ get, onChange }: Value<T>): T => useSyncExternalStore(onChange, get);
