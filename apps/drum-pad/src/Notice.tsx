import type { Player, Sync, Take } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { isBoxName } from "./device.ts";
import { useIsOn, useSync } from "./hooks.ts";
import { partsOf } from "./surface.ts";
import { tab } from "./tab.ts";
import { connection, device, sound, transport } from "./services.ts";

/** The longest pattern of an Elektron box, in steps. */
const LONGEST_PATTERN = 128;

/** What to do before the page can reach a box, or what plays without one. */
export const ConnectionNotice = () => {
  const { state, message } = useValue(connection);
  const { outputs } = useValue(device.state);
  const isOnSound = device.isOnSound(useValue(tab));
  const isAlone = state === "open" && isOnSound && !outputs.some(({ name }) => isBoxName(name));
  const text = message || (isAlone ? "No box is connected, so the page plays its own sounds." : "");
  return text && <Line>{text}</Line>;
};

/** What to do when a tab can't play or record in time with the box, or nothing. `length` is the cycle's, in steps. */
export const TakeNotice = ({ player, take, length }: { player: Player; take: Take; length: number }) => {
  const isOn = useIsOn(player);
  const { phase } = useValue(take.state);
  const isTaking = phase === "armed" || phase === "recording";
  const problem = useSyncProblem(
    isOn || isTaking,
    isTaking ? "this won’t record in line" : "it plays at the page’s own tempo",
  );
  const isReady = useValue(sound.isReady);
  useValue(device.state);
  const isOnSound = device.isOnSound(useValue(tab));
  const isTooLong = length > LONGEST_PATTERN;
  return (
    <Notice
      text={
        (isOnSound && !isReady && (isOn || isTaking) ? "The sounds are still loading." : "") ||
        problem ||
        (phase === "done" && !isOnSound ? lengthsToSet(length) : "") ||
        (isTooLong ? "Record fits up to 8 bars, the longest pattern on an Elektron box." : "")
      }
    />
  );
};

/** The track lengths that make a box play the lines' own loops, where they are shorter than the take. */
function lengthsToSet(length: number) {
  const lengths = partsOf(tab.get()).flatMap(({ label, muted, line }) => {
    const steps = !muted ? line?.repeats() : null;
    return steps && length % steps ? [`${label} ${steps}`] : [];
  });
  return lengths.length ? `Set these track lengths on the box: ${lengths.join(", ")}.` : "";
}

const Notice = ({ text }: { text: string }) => text && <Line>{text}</Line>;
const Line = ({ children }: { children: string }) => (
  <p className="notice" role="status">
    {children}
  </p>
);

function useSyncProblem(isOn: boolean, withoutClock: string) {
  const sync = useSync();
  useValue(device.state);
  // The page's own sounds need no box. They only wait for one that is connected and sends a clock.
  const isAlone = device.isOnSound(useValue(tab)) && sync === "own";
  return isOn && !isAlone ? syncProblem(sync, withoutClock) : "";
}

function syncProblem(sync: Sync, withoutClock: string) {
  switch (sync) {
    case "stopped":
      return transport.heardTransport
        ? "Press play on the box."
        : "Press play on the box. If it’s already playing, stop it first.";
    case "own":
      return `No clock from the box, so ${withoutClock}.`;
    case "noClock":
      return "No clock from the box. Turn on Clock Send in its MIDI settings.";
    case "lost":
      return "The box’s clock stopped. Press play on it again.";
    default:
      return "";
  }
}
