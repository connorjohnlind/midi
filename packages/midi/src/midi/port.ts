export type MidiDevice = { id: string; name: string };

/** The only code that touches the Web MIDI API. A native wrapper replaces it with another object of the same shape. */
export type MidiPort = {
  outputs: () => MidiDevice[];
  inputs: () => MidiDevice[];
  /** Sends now, or at a `performance.now()` time. Returns false when the port is gone. */
  send: (outputId: string, data: number[], time?: number) => boolean;
  /** Messages from every input. */
  onMessage: (handler: (inputId: string, data: Uint8Array, time: number) => void) => void;
  onPortsChanged: (handler: () => void) => void;
};

export async function openMidi(): Promise<MidiPort> {
  const access = await navigator.requestMIDIAccess({ sysex: false });
  let onMessage: (inputId: string, data: Uint8Array, time: number) => void = () => {};
  let onPortsChanged = () => {};
  const listen = () => {
    for (const input of access.inputs.values()) {
      input.onmidimessage = ({ data, timeStamp }) => data && onMessage(input.id, data, timeStamp);
    }
  };
  const connected = (ports: MIDIInputMap | MIDIOutputMap): MidiDevice[] =>
    [...ports.values()]
      .filter(({ state }) => state === "connected")
      .map(({ id, name, manufacturer }) => ({ id, name: name || manufacturer || "Unnamed device" }));
  listen();
  access.onstatechange = () => {
    listen();
    onPortsChanged();
  };
  return {
    outputs: () => connected(access.outputs),
    inputs: () => connected(access.inputs),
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
export async function midiPermission(): Promise<"unsupported" | PermissionState> {
  if (!navigator.requestMIDIAccess) return "unsupported";
  try {
    return (await navigator.permissions.query({ name: "midi" as PermissionName })).state;
  } catch {
    return "prompt";
  }
}
