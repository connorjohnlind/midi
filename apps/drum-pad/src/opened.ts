import { createValue } from "@connorjohnlind/midi";
import { readLink } from "./link.ts";
import { bpm, savedTempo, swing } from "./services.ts";
import { hold, save, type Settings } from "./settings.ts";
import { chordsPlayer, chordsTake, keepLoop, openLoop, savedLoop } from "./tabs/chords/chords.ts";
import { changeDrums, drumsPlayer, openPattern, savedDrums } from "./tabs/drums/drums.ts";

/** What each kind of link stands in for. */
const REPLACES: Record<"drums" | "chords", (keyof Settings)[]> = {
  drums: ["bpm", "swing", "seed", "macros", "pattern"],
  chords: ["bpm", "swing", "chords"],
};

/** The link whose pattern is open, or why it couldn't be read. Nothing it replaces is saved until you keep it. */
export const opened = createValue<{ kind: "drums" | "chords"; bpm: number | null } | { problem: string } | null>(null);

/** Shows the pattern in a link, if there is one. It never starts playing by itself. */
export function openLink(hash: string) {
  const link = readLink(hash);
  if (!link) return;
  putBack();
  if ("problem" in link) return opened.set(link);
  hold(REPLACES[link.kind]);
  for (const player of [drumsPlayer, chordsPlayer]) if (player.on) player.stop();
  chordsTake.cancel();
  if (link.bpm) bpm.set(link.bpm);
  swing.set(link.swing);
  if (link.kind === "drums") openPattern(link.pattern);
  else openLoop(link.loop);
  opened.set({ kind: link.kind, bpm: link.bpm });
}

/** Saves the link's pattern, with any changes made to it, in place of yours. */
export function keep() {
  const link = opened.get();
  if (!link || "problem" in link) return;
  hold([]);
  bpm.set(bpm.get());
  swing.set(swing.get());
  if (link.kind === "drums") changeDrums({});
  else keepLoop();
  save("tab", link.kind);
  opened.set(null);
}

/** Closes the link and brings your own pattern back. */
export function putBack() {
  const link = opened.get();
  if (!link) return;
  hold([]);
  if ("kind" in link) {
    const tempo = savedTempo();
    bpm.set(tempo.bpm);
    swing.set(tempo.swing);
    if (link.kind === "drums") changeDrums(savedDrums());
    else {
      const { loop, bars } = savedLoop();
      openLoop(loop, bars);
    }
  }
  opened.set(null);
}
