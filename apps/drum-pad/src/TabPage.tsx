import type { Player, Take } from "@connorjohnlind/midi";
import type { ReactNode } from "react";
import { PlayButton } from "./components.tsx";
import { KnobPanel, type OwnPage } from "./KnobPanel.tsx";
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
  /** A page beside the knobs. */
  own?: OwnPage;
  /** The whole right card, in place of the knobs. */
  controls?: ReactNode;
  /** The drawing. */
  children: ReactNode;
};

/** The one layout of every tab: the drawing on the left, and the 16 knobs in a card of the same size on the right. */
export const TabPage = ({ player, take, length, lengthMenu, head, foot, own, controls, children }: TabPageProps) => (
  <>
    <div className="actions take-actions">
      <PlayButton player={player} />
      <TakeButton take={take} length={length} />
      {lengthMenu}
    </div>
    <TakeNotice player={player} take={take} length={length} />
    <div className="halves">
      <section className="card half" aria-label="Pattern">
        <div className="half-head">{head}</div>
        <div className="half-body">{children}</div>
        <div className="actions half-foot">{foot}</div>
      </section>
      {controls ?? <KnobPanel own={own} />}
    </div>
  </>
);
