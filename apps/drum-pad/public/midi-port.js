/**
 * The only file that touches the Web MIDI API. A native wrapper replaces it with
 * another object of the same shape; nothing else changes.
 *
 * @typedef {object} MidiPort
 * @property {() => { id: string, name: string }[]} outputs
 * @property {(outputId: string, data: number[], time?: number) => boolean} send Sends now, or at a `performance.now()` time. Returns false when the port is gone.
 * @property {(handler: (inputId: string, data: Uint8Array, time: number) => void) => void} onMessage Messages from every input.
 * @property {(handler: () => void) => void} onPortsChanged
 */

/** @returns {Promise<MidiPort>} */
export async function openMidi() {
  const access = await navigator.requestMIDIAccess({ sysex: false });
  let onMessage = () => {};
  let onPortsChanged = () => {};
  const listen = () => {
    for (const input of access.inputs.values()) {
      input.onmidimessage = ({ data, timeStamp }) => onMessage(input.id, data, timeStamp);
    }
  };
  listen();
  access.onstatechange = () => {
    listen();
    onPortsChanged();
  };
  return {
    outputs: () =>
      [...access.outputs.values()]
        .filter((port) => port.state === "connected")
        .map((port) => ({ id: port.id, name: port.name || port.manufacturer || "Unnamed device" })),
    send(outputId, data, time) {
      const output = access.outputs.get(outputId);
      if (output?.state !== "connected") return false;
      try {
        output.send(data, time);
        return true;
      } catch {
        return false;
      }
    },
    onMessage(handler) {
      onMessage = handler;
    },
    onPortsChanged(handler) {
      onPortsChanged = handler;
    },
  };
}

/** Whether this page can ask for MIDI, and whether it already may. */
export async function midiPermission() {
  if (!navigator.requestMIDIAccess) return "unsupported";
  try {
    return (await navigator.permissions.query({ name: "midi" })).state;
  } catch {
    return "prompt";
  }
}
