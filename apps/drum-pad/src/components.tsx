import type { Player } from "@connorjohnlind/midi";
import { Button, Select } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { useIsOn } from "./hooks.ts";
import { barsText } from "./text.ts";

const CHANNELS = Array.from({ length: 16 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));

/** Starts and stops one instrument. */
export const PlayButton = ({ player }: { player: Player }) => {
  const on = useIsOn(player);
  return (
    <Button type="button" aria-pressed={on} onClick={() => (on ? player.stop() : player.start())}>
      {on ? "Stop" : "Start"}
    </Button>
  );
};

export const ChannelSelect = (props: { label: string; value: number; onValueChange: (channel: number) => void }) => (
  <Select options={CHANNELS} {...props} />
);

type BarsSelectProps = { label: string; options: number[]; value: number; onValueChange: (bars: number) => void };

/** A length in bars, for the row with Start and Record. */
export const BarsSelect = ({ options, ...props }: BarsSelectProps) => (
  <Select hideLabel options={options.map((bars) => ({ value: bars, label: barsText(bars) }))} {...props} />
);

/** Knobs in columns, under a small heading when they are a group. */
export const KnobGroup = ({ title, columns, children }: { title?: string; columns: number; children: ReactNode }) => (
  <div role="group" aria-label={title}>
    {title && <h2 className="group-title">{title}</h2>}
    <div className="knobs" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {children}
    </div>
  </div>
);
