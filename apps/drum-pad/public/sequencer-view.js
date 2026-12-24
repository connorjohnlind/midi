import { Clock } from "./clock.js";
import { buildLanes, LANE_COUNT, MACROS, STEPS, tickOf, TICKS_PER_STEP } from "./engine.js";
import { createKnob } from "./knob.js";
import { Sequencer } from "./sequencer.js";
import { usualDelay } from "./timing.js";

const PAD_COUNT = 16;
const FIRST_SEED = 7;
const MAX_TRIM_MS = 40;

const $ = (id) => document.getElementById(id);

/**
 * The sequencer tab. It keeps playing while the pads tab is open.
 *
 * @param {object} page
 * @param {(data: number[], time: number) => void} page.send
 * @param {(pad: number) => { channel: number, note: number }} page.noteOf What a pad, counted from 0, plays.
 */
export function createSequencerView({ saved, save, say, send, noteOf }) {
  const clock = new Clock();
  const sequencer = new Sequencer(clock, send);
  const macros = Object.fromEntries(MACROS.map(({ id, start }) => [id, saved.macros?.[id] ?? start]));
  const voices = Array.from({ length: LANE_COUNT }, (_, i) => ({ pad: i, muted: false, ...saved.voices?.[i] }));
  let seed = saved.seed ?? FIRST_SEED;
  let lanes = [];
  let deviceName = null;
  let trim = 0; // Milliseconds earlier than the connection's usual delay.

  const laneViews = voices.map(createLane);
  $("lanes").append(...laneViews.map(({ root }) => root));
  $("macros").append(
    ...MACROS.map(({ id, label, start }) =>
      createKnob({
        label,
        value: macros[id],
        start,
        onChange(value) {
          macros[id] = value;
          save("macros", macros);
          rebuild();
        },
      }),
    ),
  );

  for (let ms = MAX_TRIM_MS; ms >= -MAX_TRIM_MS; ms--) {
    $("trim").append(new Option(ms ? `${Math.abs(ms)} ms ${ms > 0 ? "earlier" : "later"}` : "0, on the grid", ms));
  }
  $("trim").addEventListener("change", () => {
    trim = Number($("trim").value);
    if (deviceName) save("trimByDevice", { ...saved.trimByDevice, [deviceName]: trim });
  });

  $("play").addEventListener("click", () => {
    sequencer.on = !sequencer.on;
    sequencer.resync();
    $("play").textContent = sequencer.on ? "Stop" : "Start";
    $("play").setAttribute("aria-pressed", String(sequencer.on));
    showStatus();
  });
  $("new-pattern").addEventListener("click", () => {
    seed = Math.floor(Math.random() * 2 ** 31);
    save("seed", seed);
    rebuild();
  });

  rebuild();
  setInterval(showStatus, 250);
  requestAnimationFrame(drawPlayhead);

  return {
    receive(inputId, data, time) {
      const event = clock.receive(inputId, data, time);
      if (event === "start") sequencer.resync();
      if (event !== "tick") return;
      sequencer.schedule(performance.now(), {
        lanes,
        seed,
        macros,
        voices: voices.map(({ pad, muted }) => ({ ...noteOf(pad), muted })),
        early: usualDelay(deviceName) + trim,
      });
    },
    /** Call with the chosen device's name, or null when there is none. */
    setDevice(name) {
      deviceName = name;
      if (!name) return;
      trim = saved.trimByDevice?.[name] ?? calibratedTrim(name);
      $("trim").value = trim;
      showStatus();
    },
  };

  /** Carries over what an earlier version saved as a delay and a trim, so the timing doesn't move. */
  function calibratedTrim(name) {
    const old = saved.timingByDevice?.[name];
    if (!old) return 0;
    const ms = Math.round(old.delay + old.trim - usualDelay(name));
    return Math.max(-MAX_TRIM_MS, Math.min(MAX_TRIM_MS, ms));
  }

  function rebuild() {
    lanes = buildLanes(seed, macros);
    lanes.forEach(({ hits, pulses, steps, rotation }, i) => {
      laneViews[i].summary.textContent = `${pulses} in ${steps}${rotation ? `, shifted ${rotation}` : ""}`;
      laneViews[i].cells.forEach((cell, step) => {
        cell.hidden = step >= steps;
        cell.classList.toggle("hit", Boolean(hits[step]));
      });
    });
  }

  function createLane(voice, i) {
    const root = document.createElement("div");
    const head = document.createElement("div");
    head.className = "lane-head";

    const pad = document.createElement("select");
    pad.setAttribute("aria-label", `Pad for line ${i + 1}`);
    pad.append(...Array.from({ length: PAD_COUNT }, (_, n) => new Option(`Pad ${n + 1}`, String(n))));
    pad.value = String(voice.pad);
    pad.addEventListener("change", () => {
      voice.pad = Number(pad.value);
      save("voices", voices);
    });

    const summary = document.createElement("span");

    const mute = document.createElement("button");
    mute.type = "button";
    mute.textContent = "Mute";
    mute.setAttribute("aria-label", `Mute line ${i + 1}`);
    const showMuted = () => {
      root.classList.toggle("muted", voice.muted);
      mute.setAttribute("aria-pressed", String(voice.muted));
    };
    mute.addEventListener("click", () => {
      voice.muted = !voice.muted;
      save("voices", voices);
      showMuted();
    });
    showMuted();

    const steps = document.createElement("div");
    steps.className = "steps";
    const cells = Array.from({ length: STEPS }, () => document.createElement("i"));
    steps.append(...cells);

    head.append(pad, summary, mute);
    root.append(head, steps);
    return { root, summary, cells };
  }

  function drawPlayhead() {
    requestAnimationFrame(drawPlayhead);
    if ($("sequencer").hidden) return;
    const position = sequencer.on ? clock.positionAt(performance.now()) : null;
    let step = position === null || position < 0 ? null : Math.floor(position / TICKS_PER_STEP);
    if (step !== null && position < tickOf(step, macros.swing)) step--;
    laneViews.forEach(({ cells }, i) => {
      const now = step === null ? -1 : step % lanes[i].steps;
      cells.forEach((cell, index) => cell.classList.toggle("now", index === now));
    });
  }

  function showStatus() {
    if (!deviceName) return;
    const now = performance.now();
    if (!clock.isAlive(now)) {
      return say("No clock yet. Press play on the box, with Clock Send and Transport Send on in its MIDI settings.");
    }
    const bpm = clock.bpm ? `${Math.round(clock.bpm)} BPM` : "Clock found";
    if (!clock.running) return say(sequencer.on ? `${bpm}. Press play on the box.` : `${bpm}. Tap Start.`);
    if (!sequencer.on) return say(`${bpm}. Tap Start to play along.`);
    const position = clock.positionAt(now) ?? 0;
    say(`${bpm}, bar ${Math.floor(Math.max(0, position) / (TICKS_PER_STEP * STEPS)) + 1}`);
  }
}
