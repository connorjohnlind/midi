import { type MacroId, MACROS, type Part, rangeKnob } from "@connorjohnlind/midi";
import { setControllerPage } from "../../controller.ts";
import { swing } from "../../services.ts";
import { registerSurface } from "../../surface.ts";
import { changeDrums, drums, drumsPlayer, drumsTake } from "./drums.ts";
import { drumFor, PATTERN_MACROS } from "./pattern.ts";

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

const SHORT: Record<MacroId, string> = {
  density: "Dens",
  shift: "Shft",
  polymeter: "Poly",
  drop: "Drop",
  swing: "Swng",
  accent: "Accn",
};

function parts(): Part[] {
  const { pattern, voices } = drums.get();
  if (pattern) {
    return pattern.map(({ name, muted }, i) => ({
      short: name,
      label: drumFor(name).label,
      muted: Boolean(muted),
      setMuted: (next) =>
        changeDrums({ pattern: drums.get().pattern!.map((row, at) => (at === i ? { ...row, muted: next } : row)) }),
    }));
  }
  return voices.map(({ muted }, i) => ({
    short: `Ln ${i + 1}`,
    label: `Line ${i + 1}`,
    muted,
    setMuted: (next) =>
      changeDrums({ voices: drums.get().voices.map((voice, at) => (at === i ? { ...voice, muted: next } : voice)) }),
  }));
}

registerSurface("drums", {
  core: () =>
    macrosFor(drums.get().pattern).map(({ id, label, start }) =>
      rangeKnob({
        short: SHORT[id],
        label,
        get: () => (id === "swing" ? swing.get() : drums.get().macros[id]),
        set: (value) => setMacro(id, value),
        start,
      }),
    ),
  parts,
  player: drumsPlayer,
  take: drumsTake,
  sources: [drums, swing],
});
