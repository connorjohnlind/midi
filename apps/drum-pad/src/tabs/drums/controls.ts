import { type MacroId, MACROS } from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { changeDrums, drums } from "./drums.ts";
import { PATTERN_MACROS } from "./pattern.ts";

const CONTROLLER_CHANNEL = 1;

/** The knobs in use: a written pattern has fewer. */
export const macrosFor = (pattern: unknown) =>
  pattern ? MACROS.filter(({ id }) => PATTERN_MACROS.includes(id)) : MACROS;

export function setMacro(id: MacroId, value: number) {
  const { macros, pattern } = drums.get();
  if (id === "swing") swing.set(value);
  else if (macrosFor(pattern).some((macro) => macro.id === id)) changeDrums({ macros: { ...macros, [id]: value } });
}

setControllerPage(
  CONTROLLER_CHANNEL,
  MACROS.map(({ id, start }) => ({
    get: () => (id === "swing" ? swing.get() : drums.get().macros[id]),
    set: (value) => setMacro(id, value),
    press: () => setMacro(id, start),
  })),
  [drums, swing],
);
