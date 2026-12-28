// Renders the clips and the mock: rules to notes, notes to sound with Csound, and the mock filmed one step at a time.
// Usage: node render.js [clip id ...]. Needs csound, ffmpeg and Playwright with Chromium. Writes to local/melodics/.
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BARS, CLIPS, play } from "./clips.js";
import {
  allowedNotes,
  barsPerTick,
  cycleBars,
  lanesOf,
  pitchCount,
  pitchOf,
  shiftSteps,
  strideOf,
  STEPS,
} from "../../packages/midi/src/engine/index.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const run = promisify(execFile);
const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const OUT = path("../../local/melodics/");
const LEAD_IN = 0.05;
const STILL = { clip: "polymeter", step: 150 };
const INSTRUMENTS = { pulse: 10, acid: 11, pluck: 20 };
const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

const wanted = process.argv.slice(2);
const browser = await chromium.launch();
await Promise.all(CLIPS.filter(({ id }) => !wanted.length || wanted.includes(id)).map(render));
await browser.close();

async function render(clip) {
  const dir = `${OUT}${clip.id}/`;
  await mkdir(dir, { recursive: true });
  const steps = play(clip);
  await writeFile(
    `${dir}score.csd`,
    (await readFile(path("synth.csd"), "utf8")).replace("; render.js writes the notes here", () =>
      scoreOf(clip, steps),
    ),
  );
  await Promise.all([sound(dir), film(clip, steps, dir)]);
  const video = `[0:v]fps=30,tpad=stop_mode=clone:stop_duration=4,format=yuv420p[v]`;
  await run("ffmpeg", [
    ...["-y", "-loglevel", "error", "-framerate", String(clip.bpm / 15), "-i", `${dir}%04d.jpg`],
    ...["-itsoffset", "-0.03", "-i", `${dir}sound.wav`, "-filter_complex", video, "-map", "[v]", "-map", "1:a"],
    ...["-c:v", "libx264", "-crf", "22", "-c:a", "aac", "-b:a", "224k", "-shortest", "-movflags", "+faststart"],
    `${OUT}melodics-${clip.id}.mp4`,
  ]);
}

async function sound(dir) {
  await run("csound", ["-o", `${dir}raw.wav`, `${dir}score.csd`]);
  const level = "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100";
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", `${dir}raw.wav`, "-af", level, `${dir}sound.wav`]);
}

/** Csound score lines: the voices, their notes, then the delay and reverb. */
function scoreOf(clip, steps) {
  const step = 15 / clip.bpm;
  const end = BARS * STEPS * step;
  const lines = [clip, clip.linked].filter(Boolean).flatMap(({ patch }, voice) => {
    const notes = steps.map(({ lines }) => lines[voice]).filter(({ note }) => note);
    const instrument = INSTRUMENTS[patch];
    const events = notes.map(({ note, knobs }, i) => {
      const next = notes[i + 1]?.note;
      const before = notes[i - 1]?.note;
      const start = (note.step * step + LEAD_IN).toFixed(4);
      const length = (lengthOf(note, next, knobs.gate) * step).toFixed(4);
      const accent = accentOf(note, knobs.accent).toFixed(3);
      if (patch !== "pluck")
        return `i 1 ${start} ${length} ${voice} ${note.note} ${accent} ${before && slides(before, note) ? 1 : 0}`;
      return `i ${instrument} ${start} ${length} 0 ${note.note} ${accent} 0 ${(0.5 + 0.3 * Math.sin(note.step * 2.1)).toFixed(3)}`;
    });
    return patch === "pluck" ? events : [`i ${instrument} 0 ${end + 0.5} ${voice}`, ...events];
  });
  return [...lines, `i 90 0 ${end + 4} ${step * 3} .48`, `i 99 0 ${end + 4.5}`, "e"].join("\n");
}

function slides(note, next) {
  return note.slide && next.note !== note.note && next.step - note.step <= 4;
}

/** In steps. A slide lasts just past the next note's start. */
function lengthOf(note, next, gate) {
  const gap = next ? next.step - note.step : 4;
  if (next && slides(note, next)) return gap + 0.12;
  return Math.min(gap * 0.95, gate < 0.5 ? 0.25 + 3.3 * gate : 2 + (gate - 0.5) * 8);
}

function accentOf({ step, accent }, amount) {
  const uneven = ((step * 7919) % 17) / 17 - 0.5;
  return Math.max(0, Math.min(1, 0.38 + (accent ? 0.55 : -0.18) * amount * 1.1 + uneven * 0.12));
}

async function film(clip, steps, dir) {
  const page = await browser.newPage({ viewport: { width: 393, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(new URL("../mock/melodics.html", import.meta.url).href);
  await page.evaluate(() => document.fonts.ready);
  for (const { step } of steps) {
    await page.evaluate((frame) => window.draw(frame), frameAt(clip, steps, step));
    if (step === 0) {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: 393, height: height + (height % 2) });
    }
    await page.screenshot({ path: `${dir}${String(step).padStart(4, "0")}.jpg`, type: "jpeg", quality: 88 });
    if (clip.id === STILL.clip && step === STILL.step) await page.screenshot({ path: `${OUT}melodics-tab.png` });
  }
  await page.close();
}

/** What the mock shows at a step: the linked line once it plays, otherwise the first. */
function frameAt(clip, steps, step) {
  const shown = clip.linked && step >= clip.linked.from * STEPS ? 1 : 0;
  const { row, lines } = steps[step];
  const { knobs, note } = lines[shown];
  const earlier = steps[Math.max(0, step - 2 * STEPS)].lines[shown].knobs;
  const lanes = lanesOf(row, knobs);
  const stride = strideOf(knobs);
  const bars = cycleBars(knobs);
  const cycle = bars === 1 ? "1 bar" : `${bars.toLocaleString("en-US")} bars`;
  const pace = barsPerTick(knobs);
  const left = allowedNotes({ root: 0, tones: [0, 3, 7, 10], scale: [0, 2, 3, 5, 7, 9, 10] }, knobs.chords).length;
  return {
    bpm: clip.bpm,
    bar: Math.floor(step / STEPS) + 1,
    chord: `${NAMES[clip.root]}m7`,
    line: "AB"[shown],
    linked: Boolean(clip.linked),
    s: step,
    LN: lanes.notes,
    idx: ((step % lanes.notes) * stride) % lanes.notes,
    on: Boolean(note),
    heights: row.cells
      .slice(0, lanes.notes)
      .map((cell) => row.pitches[pitchOf(cell, pitchCount(knobs))] * Math.min(1, knobs.range * 2)),
    gate: lanes.gate,
    mask: lanes.mask,
    acc: lanes.accent,
    sl: lanes.slide,
    oct: lanes.octave,
    wrote: steps.slice(Math.max(0, step - 4), step + 1).findLast(({ rewritten }) => rewritten >= 0)?.rewritten ?? -1,
    cycle,
    moving: Object.keys(knobs).find((id) => knobs[id] !== earlier[id]),
    k: knobs,
    words: {
      polymeter: cycle,
      notes: `${pitchCount(knobs)} pitches`,
      order: stride === 1 ? "forward" : stride === lanes.notes - 1 ? "backward" : `jumps of ${stride}`,
      pace: pace < 1 ? "half a bar" : pace === 1 ? "every bar" : `every ${pace} bars`,
      mutate: knobs.mutate ? "" : "locked",
      shift: `${shiftSteps(knobs)} steps`,
      chords: left === 1 ? "1 note" : `${left} notes`,
    },
  };
}
