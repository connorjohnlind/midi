const BPM = 120;
const TICK_MS = 60000 / BPM / 24;

/** The `MidiPort` interface with a pretend box that beeps and sends a clock, for looking at the page without hardware. */
export async function openMidi() {
  const audio = new AudioContext();
  let onMessage = () => {};
  let playing = false;
  let nextTick = performance.now();

  const emit = (status, time) => onMessage("demo", [status], time);
  setInterval(() => {
    while (nextTick <= performance.now()) {
      emit(0xf8, nextTick);
      nextTick += TICK_MS;
    }
  }, 5);

  const button = document.createElement("button");
  button.type = "button";
  button.id = "demo-box";
  button.textContent = "Press play on the pretend box";
  button.addEventListener("click", () => {
    audio.resume();
    playing = !playing;
    nextTick = performance.now();
    emit(playing ? 0xfa : 0xfc, nextTick);
    button.textContent = playing ? "Press stop on the pretend box" : "Press play on the pretend box";
  });
  document.querySelector("main").prepend(button);

  return {
    outputs: () => [{ id: "demo", name: "Digitakt II (simulated)" }],
    send(_outputId, [status, note, velocity], time = performance.now()) {
      if ((status & 0xf0) === 0x90) beep(note % 16, velocity, Math.max(0, time - performance.now()) / 1000);
      return true;
    },
    onMessage(handler) {
      onMessage = handler;
    },
    onPortsChanged() {},
  };

  function beep(step, velocity, delay) {
    audio.resume();
    const start = audio.currentTime + delay;
    const oscillator = new OscillatorNode(audio, { type: "triangle", frequency: 110 * 2 ** (step / 5) });
    const gain = new GainNode(audio, { gain: 0.3 * (velocity / 127) ** 2 });
    gain.gain.setValueAtTime(gain.gain.value, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.15);
  }
}

export const midiPermission = async () => "granted";
