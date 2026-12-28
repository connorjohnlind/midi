import { createValue } from "@connorjohnlind/midi/engine";
import { type ControllerKnob, createController } from "@connorjohnlind/midi/midi";
import { isController } from "./device.ts";
import { controls, device } from "./services.ts";
import { save, saved } from "./settings.ts";

/** The knob controller in use, by name, or null. */
export const controllerName = createValue<string | null>(null);

export const controller = createController((data) => {
  const output = device.state.get().outputs.find(({ name }) => name === controllerName.get());
  if (output) device.sendTo(output.id, data);
}, saved.controllerSetup);
controller.setup.onChange((setup) => save("controllerSetup", setup));

device.state.onChange(({ inputs, output }) => {
  const names = inputs.map(({ name }) => name).filter((name) => name !== output?.name);
  const name =
    saved.controller === undefined
      ? (names.find(isController) ?? null)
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

// The controller's own clock is left out, so the page keeps following the box.
controls.push((source, data) => {
  const name = controllerName.get();
  if (!name || device.state.get().inputs.find(({ id }) => id === source)?.name !== name) return false;
  controller.receive(data);
  return true;
});
