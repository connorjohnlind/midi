import { useValue } from "@connorjohnlind/ui";
import { device } from "./services.ts";
import { labelOf, type TabName } from "./tab.ts";

const COUNT = 16;

/** One of the 16: what it is called, whether something plays there, and a word for what. */
export type Track = { label: string; isOpen: boolean; isUsed: boolean; isSilent?: boolean; mark?: string };
type TracksProps = {
  label: string;
  trackAt: (track: number) => Track;
  onChoose: (track: number) => void;
  /** Whether the next one that is tapped gets what is open. */
  isMoving?: boolean;
  /** Something before the 16. */
  children?: React.ReactNode;
};

/** The 16 tracks of a box, under everything else on every page of every tab. They count from 1. */
export const Tracks = ({ label, trackAt, onChoose, isMoving, children }: TracksProps) => (
  <div
    className={["tracks", isMoving && "moving", children && "led"].filter(Boolean).join(" ")}
    role="group"
    aria-label={label}
  >
    {children}
    {Array.from({ length: COUNT }, (_, i) => i + 1).map((track) => {
      const { label, isOpen, isUsed, isSilent, mark } = trackAt(track);
      return (
        <button
          key={track}
          type="button"
          className={isUsed ? (isSilent ? "used silent" : "used") : ""}
          aria-pressed={isOpen}
          aria-label={label}
          title={label}
          onClick={() => onChoose(track)}
        >
          {track}
          {mark && <small>{mark}</small>}
        </button>
      );
    })}
  </div>
);

type ChannelTracksProps = {
  name: TabName;
  channel: number;
  onChoose: (channel: number) => void;
  /** What else of this tab plays on a channel. */
  others?: { channel: number; mark: string; label: string }[];
};
/** The MIDI channel a tab plays on, which is a track on an Elektron box, or Auto for the track that is active there. */
export const ChannelTracks = ({ name, channel, onChoose, others = [] }: ChannelTracksProps) => {
  useValue(device.state);
  const isAuto = device.isAuto(name);
  return (
    <Tracks
      label={`${labelOf(name)} channel`}
      trackAt={(track) => {
        const other = others.find((each) => each.channel === track);
        return {
          label: other ? `Channel ${track}, ${other.label}` : `Channel ${track}`,
          isOpen: !isAuto && track === channel,
          isUsed: !isAuto && (track === channel || Boolean(other)),
          mark: isAuto ? undefined : other?.mark,
        };
      }}
      onChoose={(track) => {
        device.setAuto(name, false);
        onChoose(track);
      }}
    >
      <button
        type="button"
        className="auto used"
        aria-pressed={isAuto}
        title={`Plays the track that is active on the box, on its Auto Channel, ${device.autoOf(name)}`}
        onClick={() => device.setAuto(name, !isAuto)}
      >
        Auto
      </button>
    </Tracks>
  );
};
