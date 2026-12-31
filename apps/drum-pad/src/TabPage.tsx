import type { Player, Take } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { type ReactNode, useState } from "react";
import { PlayButton } from "./components.tsx";
import { ControllerSettings } from "./ControllerSettings.tsx";
import { DeviceSettings } from "./DeviceSettings.tsx";
import { KnobPanel } from "./KnobPanel.tsx";
import { TakeNotice } from "./Notice.tsx";
import { connection } from "./services.ts";
import { save, saved } from "./settings.ts";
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
  settings: ReactNode;
  /** The drawing. */
  children: ReactNode;
};

/** The one layout of every tab: the drawing on the left, and the 16 knobs in a card of the same size on the right. */
export const TabPage = ({ player, take, length, lengthMenu, head, foot, settings, children }: TabPageProps) => (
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
      <KnobPanel />
    </div>
    <Settings>{settings}</Settings>
  </>
);

const Settings = ({ children }: { children: ReactNode }) => {
  const { state } = useValue(connection);
  const [isOpen, setIsOpen] = useState(saved.settingsOpen ?? false);
  return (
    <details
      className="card settings-card"
      open={isOpen}
      onToggle={({ currentTarget: { open } }) => {
        setIsOpen(open);
        save("settingsOpen", open);
      }}
    >
      <summary>Settings</summary>
      <div className="settings">
        {children}
        {state === "open" && <DeviceSettings />}
        {state === "open" && <ControllerSettings />}
      </div>
    </details>
  );
};
