import { useSyncExternalStore } from "react";
import type { Value } from "@connorjohnlind/midi";

/** The current state of a shared engine value. */
export const useValue = <T>({ get, onChange }: Value<T>): T => useSyncExternalStore(onChange, get);
