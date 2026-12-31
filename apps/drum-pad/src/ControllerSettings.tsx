import { CONTROLLER_KNOBS, type TurnMode } from "@connorjohnlind/midi";
import { Button, Select, useValue } from "@connorjohnlind/ui";
import { chooseController, controller, controllerName } from "./controller.ts";
import { device } from "./services.ts";
import { e16Link, e16Problem, e16Screen, showOnE16 } from "./surface.ts";

const MODES: { value: TurnMode; label: string }[] = [
  { value: "absolute", label: "Positions, 0 to 127" },
  { value: "relative-2s", label: "Steps, 1 and 127" },
  { value: "relative-64", label: "Steps, 63 and 65" },
];

/** The knob controller, shown once something besides the box is connected. */
export const ControllerSettings = () => {
  const { inputs, output } = useValue(device.state);
  const name = useValue(controllerName);
  const setup = useValue(controller.setup);
  const learning = useValue(controller.learning);
  const isShown = useValue(e16Screen);
  const names = [...new Set(inputs.map((input) => input.name))];
  if (!names.length && !name) return null;

  return (
    <section className="settings" aria-label="Knob controller">
      <Select
        label="Knob controller"
        options={[
          { value: "", label: "None" },
          ...names.map((each) => ({
            value: each,
            label: each === output?.name ? `Through ${each}` : each,
          })),
        ]}
        value={name ?? ""}
        onValueChange={chooseController}
      />
      {name && <E16Screen />}
      {name && !isShown && (
        <>
          <Select
            label="Knobs send"
            options={MODES}
            value={setup.mode}
            onValueChange={(mode) => controller.setup.set({ ...setup, mode })}
          />
          {learning ? (
            <>
              <p role="status" className="learning">
                {learning.kind === "turns" ? "Turn" : "Press"} knob {learning.found.length + 1} of {CONTROLLER_KNOBS}
              </p>
              <Button type="button" variant="ghost" onClick={controller.stopLearning}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" onClick={() => controller.startLearning("turns")}>
                Learn turns
              </Button>
              <Button type="button" variant="ghost" onClick={() => controller.startLearning("presses")}>
                {setup.presses.length ? "Learn presses again" : "Learn presses"}
              </Button>
            </>
          )}
        </>
      )}
    </section>
  );
};

/** Shows the knobs on an E16's own screen, instead of playing the page from a scene. */
const E16Screen = () => {
  const isShown = useValue(e16Screen);
  const link = useValue(e16Link);
  const problem = useValue(e16Problem);
  const text =
    problem ||
    (isShown && link === "calling" && "Waiting for the E16. It needs its latest firmware, on its first USB port.") ||
    (isShown && link === "on" && "The E16 shows this tab. Hold Shift for the map.");
  return (
    <>
      <label className="switch-field">
        E16 screen
        <Button type="button" variant="ghost" aria-pressed={isShown} onClick={() => showOnE16(!isShown)}>
          {isShown ? "On" : "Off"}
        </Button>
      </label>
      {text && (
        <p className="notice wide" role="status">
          {text}
        </p>
      )}
    </>
  );
};
