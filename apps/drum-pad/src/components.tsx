import type { Player } from "@connorjohnlind/midi";
import { Button, Select, Toggle } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { useIsOn } from "./hooks.ts";
import { barsText } from "./text.ts";

const CHANNELS = Array.from({ length: 16 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));

const SPEAKER = "M2 6h2.5L8 3v10L4.5 10H2z";
export const SPEAKER_ON = `${SPEAKER}M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.3 6.3 0 0 1 0 9`;
export const SPEAKER_OFF = `${SPEAKER}M10.5 6l4 4m0-4-4 4`;

/** Starts and stops one instrument. */
export const PlayButton = ({ player }: { player: Player }) => {
  const on = useIsOn(player);
  return (
    <Button type="button" aria-pressed={on} onClick={() => (on ? player.stop() : player.start())}>
      {on ? "Stop" : "Start"}
    </Button>
  );
};

/** In place of a channel: the one that reaches the box's active track. */
export const AUTO = 0;
export const ChannelSelect = ({
  hasAuto,
  ...props
}: {
  label: string;
  value: number;
  disabled?: boolean;
  /** Whether it can be the box's Auto Channel too. */
  hasAuto?: boolean;
  onValueChange: (channel: number) => void;
}) => <Select options={hasAuto ? [{ value: AUTO, label: "Auto" }, ...CHANNELS] : CHANNELS} {...props} />;

type BarsSelectProps = { label: string; options: number[]; value: number; onValueChange: (bars: number) => void };

/** A length in bars, each one tap away, for the row with Start and Record. At 0 it fits what is there. */
export const BarsSelect = ({ label, options, value, onValueChange }: BarsSelectProps) => (
  <div className="bars">
    <span aria-hidden="true">Bars</span>
    <Toggle
      options={options.map((bars) => ({
        value: String(bars),
        label: bars ? String(bars) : "Fit",
        ariaLabel: bars ? barsText(bars) : "As long as what is there",
      }))}
      value={String(value)}
      onValueChange={(next) => onValueChange(Number(next))}
      ariaLabel={label}
      uniformWidth
      fullWidth
    />
  </div>
);

/** A name over a control, in the settings. */
export const Choice = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="choice">
    <span>{label}</span>
    {children}
  </div>
);

type LaneProps = {
  name: string;
  /** Its length, or that it is muted. */
  text?: string;
  isChosen?: boolean;
  /** Makes the name a button. */
  onChoose?: () => void;
  children: ReactNode;
};
/** One row of a pattern, with its name and a few words beside it. */
export const Lane = ({ name, text, isChosen, onChoose, children }: LaneProps) => {
  const Name = onChoose ? "button" : "span";
  return (
    <div className={isChosen ? "lane chosen" : "lane"}>
      <Name className="lane-name" {...(onChoose && { type: "button", "aria-pressed": isChosen, onClick: onChoose })}>
        {name}
        {text !== undefined && <small>{text}</small>}
      </Name>
      {children}
    </div>
  );
};

type IconButtonProps = {
  /** For screen readers, and under the pointer. */
  label: string;
  path: string;
  className?: string;
  isPressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
};
/** A button that is only an icon. */
export const IconButton = ({ label, path, className = "", isPressed, ...props }: IconButtonProps) => (
  <Button
    type="button"
    variant="ghost"
    className={`icon-button ${className}`}
    aria-label={label}
    title={label}
    aria-pressed={isPressed}
    {...props}
  >
    <Icon path={path} />
  </Button>
);

/** Silences what it is beside: a track on Drums, and what is open on the other tabs. */
export const MuteButton = ({ name, muted, onClick }: { name: string; muted: boolean; onClick: () => void }) => (
  <IconButton
    className="mute"
    label={`Mute ${name}`}
    path={muted ? SPEAKER_OFF : SPEAKER_ON}
    isPressed={muted}
    onClick={onClick}
  />
);

export const Icon = ({ path }: { path: string }) => (
  <svg className="icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d={path} />
  </svg>
);
