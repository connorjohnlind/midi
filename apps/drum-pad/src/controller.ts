import { type ControllerKnob, createController, createValue } from "@connorjohnlind/midi";
import { isController } from "./device.ts";
import { controls, device } from "./services.ts";
import { save, saved } from "./settings.ts";

/** The knob controller in use, by name, or null. */
export const controllerName = createValue<string | null>(null);

export const controller = createController((data) => {
  // A value sent back on the box's own port would turn something on the box.
  if (!isOnBoxPort()) sendToController(data);
}, saved.controllerSetup);

/** Whether the controller reaches the page through the box's own port, such as an H4MIDI over Bluetooth. */
const isOnBoxPort = () => controllerName.get() === device.state.get().output?.name;

/** Sends to the controller in use. Returns false when it isn't there. */
export function sendToController(data: number[]): boolean {
  const output = device.state.get().outputs.find(({ name }) => name === controllerName.get());
  return Boolean(output && device.sendTo(output.id, data));
}

controller.setup.onChange((setup) => save("controllerSetup", setup));

device.state.onChange(({ inputs, output }) => {
  const names = inputs.map(({ name }) => name);
  const name =
    saved.controller === undefined
      ? (names.find((each) => each !== output?.name && isController(each)) ?? null)
      : (names.find((each) => each === saved.controller) ?? null);
  if (name === controllerName.get()) return;
  controllerName.set(name);
  controller.resend();
});

export function chooseController(name: string) {
  save("controller", name);
  controller.stopLearning();
  controllerName.set(name || null);
  controller.resend();
}

/** Puts an instrument's knobs on a controller channel. `sources` are the values the knobs show. */
export function setControllerPage(
  channel: number,
  knobs: ControllerKnob[],
  sources: { onChange: (handler: () => void) => void }[],
) {
  controller.setPage(channel, knobs);
  for (const source of sources) source.onChange(controller.changed);
}

const first: ((data: Uint8Array) => boolean)[] = [];
/** Lets something take the controller's messages before its knobs do. */
export const takeFirst = (take: (data: Uint8Array) => boolean) => void first.push(take);

// The controller's own clock is left out, so the page keeps following the box. On the box's
// own port only the knobs are taken, and everything else is the box's.
controls.push((source, data) => {
  const name = controllerName.get();
  if (!name || device.state.get().inputs.find(({ id }) => id === source)?.name !== name) return false;
  const isTaken = first.some((take) => take(data)) || controller.receive(data);
  return isTaken || !isOnBoxPort();
});
