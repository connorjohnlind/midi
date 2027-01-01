import type { Player, Take } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { PlayButton } from "./components.tsx";
import { KnobPanel } from "./KnobPanel.tsx";
import { ConnectionNotice, TakeNotice } from "./Notice.tsx";
import { useIsOn } from "./hooks.ts";
import { playerOf } from "./surface.ts";
import { tab, TAB_OPTIONS, type TabName } from "./tab.ts";
import { TakeButton } from "./TakeButton.tsx";

type TabPageProps = {
  player: Player;
  take: Take;
  /** How long a take is, in steps. */
  length: number;
  /** The lengths beside Record. */
  lengthMenu: ReactNode;
  /** What is open: two choices and a mute. */
  head: ReactNode;
  /** The buttons under the drawing. */
  foot: ReactNode;
  /** The controls for this drawing, in place of the 16 knobs. */
  controls?: ReactNode;
  /** What plays for another tab here, in place of its own player. */
  along?: Partial<Record<TabName, Player>>;
  /** The drawing. */
  children: ReactNode;
};

/** Plays the other tabs along, so that a part is heard where it belongs. */
const Others = ({ along }: { along?: TabPageProps["along"] }) => {
  const open = useValue(tab);
  return (
    <div className="others" role="group" aria-label="Play along">
      <span aria-hidden="true">With</span>
      {TAB_OPTIONS.filter(({ value }) => value !== open).map(({ value, label }) => (
        <Other key={value} player={along?.[value] ?? playerOf(value)!} label={label} />
      ))}
    </div>
  );
};
const Other = ({ player, label }: { player: Player; label: string }) => {
  const isOn = useIsOn(player);
  return (
    <Button type="button" variant="ghost" aria-pressed={isOn} onClick={() => (isOn ? player.stop() : player.start())}>
      {label}
    </Button>
  );
};

/** The one layout of every tab: the drawing on the left, and the 16 knobs in a card of the same size on the right. */
export const TabPage = ({ player, take, length, lengthMenu, head, foot, controls, along, children }: TabPageProps) => (
  <>
    <div className="actions take-actions">
      <PlayButton player={player} />
      <TakeButton take={take} length={length} />
      {lengthMenu}
      <Others along={along} />
    </div>
    <div className="notices">
      <ConnectionNotice />
      <TakeNotice player={player} take={take} length={length} />
    </div>
    <div className="halves">
      <section className="card half" aria-label="Pattern">
        <div className="half-head">{head}</div>
        <div className="half-body">{children}</div>
        <div className="actions half-foot">{foot}</div>
      </section>
      {controls ?? <KnobPanel />}
    </div>
  </>
);
