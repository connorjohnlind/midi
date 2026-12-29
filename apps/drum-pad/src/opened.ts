import { createValue } from "@connorjohnlind/midi";
import { readLink } from "./link.ts";
import { bpm, savedTempo, swing } from "./services.ts";
import { hold, save, saved, type Settings } from "./settings.ts";
import { chordsPlayer, chordsTake, keepLoop, openLoop, savedLoop } from "./tabs/chords/chords.ts";
import { drumsPlayer, drumsTake, keepDrums, openPattern, putBackDrums } from "./tabs/drums/drums.ts";
import { keepLines, melodicsPlayer, melodicsTake, openLines, putBackLines } from "./tabs/melodics/melodics.ts";

/** What each part of a link stands in for, and how to save it or bring yours back. */
const PARTS = {
  drums: {
    replaces: ["seed", "macros", "pattern", "drumsTakeBars"],
    keep: keepDrums,
    putBack: putBackDrums,
  },
  melodics: { replaces: ["melodics", "melodicsTakeBars"], keep: keepLines, putBack: putBackLines },
  chords: {
    replaces: ["chords"],
    keep: keepLoop,
    putBack: () => {
      const { loop, bars } = savedLoop();
      openLoop(loop, bars);
    },
  },
} satisfies Record<string, { replaces: (keyof Settings)[]; keep: () => void; putBack: () => void }>;
export type Part = keyof typeof PARTS;

/** The parts a link opened, in the order of the tabs, or why it couldn't be read. Nothing they replace is saved until you keep them. */
export const opened = createValue<{ parts: Part[]; bpm: number | null } | { problem: string } | null>(null);

/** Shows what a link holds, if there is one. It never starts playing by itself. */
export function openLink(hash: string) {
  const link = readLink(hash);
  if (!link) return;
  putBack();
  if ("problem" in link) return opened.set(link);
  const parts = (Object.keys(PARTS) as Part[]).filter((part) => link[part]);
  hold(["bpm", "swing", ...parts.flatMap((part) => PARTS[part].replaces)]);
  for (const player of [drumsPlayer, melodicsPlayer, chordsPlayer]) if (player.on) player.stop();
  for (const take of [drumsTake, melodicsTake, chordsTake]) take.cancel();
  if (link.bpm) bpm.set(link.bpm);
  swing.set(link.swing);
  if (link.drums) openPattern(link.drums);
  if (link.melodics) openLines(link.melodics);
  if (link.chords) openLoop(link.chords);
  opened.set({ parts, bpm: link.bpm });
}

/** Saves every part of the link, with any changes made to it, in place of yours. */
export function keep() {
  const link = opened.get();
  if (!link || "problem" in link) return;
  hold([]);
  bpm.set(bpm.get());
  swing.set(swing.get());
  for (const part of link.parts) PARTS[part].keep();
  if (!link.parts.includes(saved.tab as Part)) save("tab", link.parts[0]);
  opened.set(null);
}

/** Closes the link and brings back everything it stood in for. */
export function putBack() {
  const link = opened.get();
  if (!link) return;
  hold([]);
  if ("parts" in link) {
    const tempo = savedTempo();
    bpm.set(tempo.bpm);
    swing.set(tempo.swing);
    for (const part of link.parts) PARTS[part].putBack();
  }
  opened.set(null);
}
