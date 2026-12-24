import { midiPermission, openMidi } from "./midi-port.js";
import { Pads } from "./pads.js";
import { createSequencerView } from "./sequencer-view.js";

const PAD_COUNT = 16;
const SETTINGS_KEY = "drum-pad";

const $ = (id) => document.getElementById(id);
const saved = loadSettings();
const pads = new Pads((outputId, data) => Boolean(midi?.send(outputId, data)));

let midi = null;
let wakeLock = null;

const sequencer = createSequencerView({
  saved,
  save,
  say: (message) => view === "sequencer" && say(message),
  send: (data, time) => midi?.send($("output").value, data, time),
  noteOf: (pad) => ({ channel: Number($("channel").value), note: Number($("notes").value) + pad }),
});
let view = null;
for (const name of ["pads", "sequencer"]) $(`tab-${name}`).addEventListener("click", () => show(name));

$("channel").append(...Array.from({ length: 16 }, (_, i) => new Option(String(i + 1), String(i + 1))));
for (const id of ["channel", "notes"]) {
  if (saved[id]) $(id).value = saved[id];
  $(id).addEventListener("change", () => save(id, $(id).value));
}
$("output").addEventListener("change", () => {
  save("output", $("output").selectedOptions[0].text);
  showOutput();
});
$("connect").addEventListener("click", connect);
$("pads").append(...Array.from({ length: PAD_COUNT }, (_, i) => createPad(i)));
$("pads").addEventListener("contextmenu", (event) => event.preventDefault());

show(saved.view === "sequencer" ? "sequencer" : "pads");

document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseAll();
  else if (midi) keepScreenOn();
});
window.addEventListener("pagehide", releaseAll);
window.addEventListener("blur", releaseAll);

start();

async function start() {
  const permission = await midiPermission();
  if (permission === "unsupported") {
    $("connect").disabled = true;
    say("This browser can't send MIDI. Open the page in Chrome on Android or on a computer.");
  } else if (permission === "granted") {
    connect();
  }
}

async function connect() {
  $("connect").disabled = true;
  try {
    midi = await openMidi();
  } catch (error) {
    $("connect").disabled = false;
    say(
      ["NotAllowedError", "SecurityError"].includes(error.name)
        ? "Chrome blocked MIDI. Tap the icon beside the address, allow MIDI devices, then connect again."
        : `MIDI didn't open: ${error.message}`,
    );
    return;
  }
  $("connect").hidden = true;
  $("controls").hidden = false;
  midi.onPortsChanged(listOutputs);
  midi.onMessage(sequencer.receive);
  listOutputs();
  keepScreenOn();
}

function show(name) {
  view = name;
  save("view", name);
  for (const each of ["pads", "sequencer"]) {
    $(each).hidden = each !== name;
    $(`tab-${each}`).setAttribute("aria-selected", String(each === name));
  }
  if (name === "pads") releaseAll();
  if (midi) showOutput();
}

function listOutputs() {
  const outputs = midi.outputs();
  const current = $("output").value;
  // Ids can change when a device comes back, so the choice is remembered by name.
  const pick =
    outputs.find(({ name }) => name === saved.output) ??
    outputs.find(({ id }) => id === current) ??
    outputs.find(({ name }) => /digitakt|digitone|elektron|widi/i.test(name)) ??
    outputs[0];
  if (current && !outputs.some(({ id }) => id === current)) releaseAll();
  $("output").replaceChildren(...outputs.map(({ id, name }) => new Option(name, id)));
  if (!pick) $("output").append(new Option("No device", ""));
  $("output").value = pick?.id ?? "";
  $("output").disabled = !pick;
  showOutput();
}

function showOutput() {
  const ready = $("output").value !== "";
  $("pads").classList.toggle("off", !ready);
  sequencer.setDevice(ready ? $("output").selectedOptions[0].text : null);
  if (ready && view === "sequencer") return;
  say(
    ready
      ? `Ready on ${$("output").selectedOptions[0].text}`
      : "Plug in the box or connect Bluetooth, and it shows up here.",
  );
}

function createPad(index) {
  const pad = document.createElement("button");
  pad.type = "button";
  pad.textContent = String(index + 1);
  pad.setAttribute("aria-label", `Pad ${index + 1}`);

  const press = (key) => {
    const channel = Number($("channel").value);
    const note = Number($("notes").value) + index;
    pad.classList.add("on");
    if (pads.press(key, { outputId: $("output").value, channel, note })) {
      say(`Pad ${index + 1} sent note ${note} on channel ${channel}`);
    } else if (midi) {
      say("Not sent: no device connected");
    } else {
      say("Not sent: connect MIDI first");
    }
  };
  const release = (key) => {
    pads.release(key);
    pad.classList.remove("on");
  };

  pad.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    pad.setPointerCapture(event.pointerId);
    press(event.pointerId);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    pad.addEventListener(type, (event) => release(event.pointerId));
  }
  pad.addEventListener("keydown", (event) => {
    if (event.repeat || ![" ", "Enter"].includes(event.key)) return;
    event.preventDefault();
    press(`key${index}`);
  });
  pad.addEventListener("keyup", () => release(`key${index}`));
  return pad;
}

function releaseAll() {
  pads.releaseAll();
  for (const pad of $("pads").children) pad.classList.remove("on");
}

async function keepScreenOn() {
  if (wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => (wakeLock = null));
  } catch {
    // Unsupported or refused; the page works without it.
  }
}

function say(message) {
  $("status").textContent = message;
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}

function save(key, value) {
  saved[key] = value;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(saved));
  } catch {
    // Storage can be blocked; the page works without it.
  }
}
