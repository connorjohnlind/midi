import { isAway, type Player, type Take } from "@connorjohnlind/midi";
import { Select, useValue } from "@connorjohnlind/ui";
import type { ReactNode } from "react";
import { PlayButton } from "./components.tsx";
import { journey, TAKE_BARS, takePart } from "./journey.ts";
import { KnobPanel } from "./KnobPanel.tsx";
import { TakeNotice } from "./Notice.tsx";
import { TakeButton } from "./TakeButton.tsx";

type TabPageProps = {
  player: Player;
  take: Take;
  /** How long a take is, in steps. */
  length: number;
  /** The menu beside Record. */
  lengthMenu: ReactNode;
  /** What is open: two choices and a mute. */
  head: ReactNode;
  /** The buttons under the drawing. */
  foot: ReactNode;
  /** The controls for this drawing, in place of the 16 knobs. */
  controls?: ReactNode;
  /** The drawing. */
  children: ReactNode;
};

/** The one layout of every tab: the drawing on the left, and the 16 knobs in a card of the same size on the right. */
export const TabPage = ({ player, take, length, lengthMenu, head, foot, controls, children }: TabPageProps) => {
  const road = useValue(journey);
  return (
    <>
      <div className="actions take-actions">
        <PlayButton />
        <TakeButton take={take} length={length} />
        {isAway(road) ? <RoadMenu bars={road.bars} /> : lengthMenu}
      </div>
      <TakeNotice player={player} take={take} length={length} />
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
};

/** The part of the road that Record plays, up to the longest pattern of a box. */
const RoadMenu = ({ bars }: { bars: number }) => {
  const part = useValue(takePart);
  const parts = Array.from({ length: Math.ceil(bars / TAKE_BARS) }, (_, i) => i);
  return (
    <Select
      hideLabel
      label="What to record"
      disabled={parts.length === 1}
      options={parts.map((i) => ({
        value: i,
        label: parts.length === 1 ? `All ${bars} bars` : `Bars ${i * TAKE_BARS + 1} to ${(i + 1) * TAKE_BARS}`,
      }))}
      value={part}
      onValueChange={(next) => takePart.set(next)}
    />
  );
};
