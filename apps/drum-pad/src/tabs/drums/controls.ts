import { type MacroId, MACROS } from "@connorjohnlind/midi/engine";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { changeDrums, drums } from "./drums.ts";

const CONTROLLER_CHANNEL = 1;

export const setMacro = (id: MacroId, value: number) =>
  id === "swing" ? swing.set(value) : changeDrums({ macros: { ...drums.get().macros, [id]: value } });

setControllerPage(
  CONTROLLER_CHANNEL,
  MACROS.map(({ id, start }) => ({
    get: () => (id === "swing" ? swing.get() : drums.get().macros[id]),
    set: (value) => setMacro(id, value),
    press: () => setMacro(id, start),
  })),
  [drums, swing],
);
