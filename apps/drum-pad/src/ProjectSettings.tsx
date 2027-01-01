import { type Mode, NOTE_NAMES } from "@connorjohnlind/midi";
import { Button, Select, useValue } from "@connorjohnlind/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AUTO, ChannelSelect } from "./components.tsx";
import { ControllerSettings } from "./ControllerSettings.tsx";
import { DeviceSelect, Tempo, TimingSelect } from "./DeviceSettings.tsx";
import { OWN_CHANNELS } from "./device.ts";
import { device, harmony } from "./services.ts";
import { type TabName } from "./tab.ts";
import { save, saved } from "./settings.ts";
import { SoundCredits } from "./sound/SoundCredits.tsx";
import { bass, setBass } from "./tabs/bass/bass.ts";
import { chords, setOutput } from "./tabs/chords/chords.ts";
import { changeDrums, drums } from "./tabs/drums/drums.ts";
import { melodics } from "./tabs/melodics/melodics.ts";
import { keyboardChannel, LINE_NAMES } from "./tabs/melodics/actions.ts";

const KEYS = (["minor", "major"] as Mode[]).flatMap((mode) =>
  NOTE_NAMES.map((name, root) => ({ value: `${root} ${mode}`, label: `${name} ${mode}` })),
);
const PAD_NOTES = [
  { value: 0, label: "Tracks 1–16" },
  { value: OWN_CHANNELS, label: "Channels 1–16" },
  { value: 60, label: "Notes from middle C" },
];
const KEYBOARDS = [
  { value: 0, label: "Its own port" },
  ...Array.from({ length: 16 }, (_, i) => ({ value: i + 1, label: `Channel ${i + 1}` })),
];
const HELD_NOTES = [
  { value: "ring", label: "Keep ringing" },
  { value: "again", label: "Are struck again" },
];
/** Closes them where the browser does not say that it has scrolled. */
const LONGEST_SCROLL_MS = 1000;
const SPLIT = [
  { value: "one", label: "Share a channel" },
  { value: "each", label: "A channel each" },
];

/** What the whole project shares, the same under every tab. The channels and the rest open below. */
export const ProjectSettings = () => {
  const key = useValue(harmony.key);
  const channels = useChannels();
  return (
    <>
      <section className="card project" aria-label="Project settings">
        <div className="project-row">
          <Select
            label="Key"
            options={KEYS}
            value={`${key.root} ${key.mode}`}
            onValueChange={(next) => {
              const [root, mode] = next.split(" ");
              harmony.key.set({ root: Number(root), mode: mode as Mode });
            }}
          />
          <Tempo />
          <DeviceSelect />
          <TimingSelect />
          <Button type="button" variant="ghost" aria-expanded={channels.isOpen} onClick={channels.toggle}>
            {channels.isOpen ? "Less" : "Channels"}
          </Button>
        </div>
      </section>
      {channels.isShown && (
        <div className="channels">
          <section ref={channels.ref} className="card" aria-label="Channels">
            <DrumsSettings />
            <BassSettings />
            <ChordsSettings />
            <MelodicsSettings />
            <Group title="Controllers">
              <ControllerSettings />
              <KeyboardSelect />
            </Group>
            <SoundCredits />
          </section>
        </div>
      )}
    </>
  );
};

/** Opens the channels under the page and scrolls to them. They close once the page has scrolled back. */
function useChannels() {
  const ref = useRef<HTMLElement>(null);
  const [isOpen, setIsOpen] = useState(saved.settingsOpen ?? false);
  const [isShown, setIsShown] = useState(isOpen);
  const wasOpen = useRef(isOpen);

  useEffect(() => {
    if (wasOpen.current === isOpen) return;
    wasOpen.current = isOpen;
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior = isStill ? "auto" : "smooth";
    if (isOpen) {
      ref.current!.scrollIntoView({ block: "nearest", behavior });
      return;
    }
    // As far down as the page goes without them.
    const end = Math.max(0, document.documentElement.scrollHeight - ref.current!.offsetHeight - window.innerHeight);
    const close = () => setIsShown(false);
    if (isStill || window.scrollY <= end) {
      close();
      return;
    }
    window.scrollTo({ top: end, behavior });
    const timer = setTimeout(close, LONGEST_SCROLL_MS);
    document.addEventListener("scrollend", close, { once: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("scrollend", close);
    };
  }, [isOpen]);

  const toggle = () => {
    setIsOpen(!isOpen);
    if (!isOpen) setIsShown(true);
    save("settingsOpen", !isOpen);
  };
  return { ref, isOpen, isShown, toggle };
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title}>
    <h2>{title}</h2>
    <div className="settings">{children}</div>
  </section>
);

/** The Auto Channel a tab uses, which has to be the one in its box's own menu. */
const AutoChannel = ({ name }: { name: TabName }) => {
  useValue(device.state);
  return (
    <ChannelSelect
      label="Auto Channel"
      value={device.autoOf(name)}
      disabled={device.isOnSound(name)}
      onValueChange={(channel) => device.setAutoOf(name, channel)}
    />
  );
};

type TabChannelProps = {
  name: TabName;
  label: string;
  value: number;
  disabled?: boolean;
  onValueChange: (channel: number) => void;
};
/** A channel of a tab, or Auto, which the whole tab shares. */
const TabChannel = ({ name, value, disabled, onValueChange, ...rest }: TabChannelProps) => {
  useValue(device.state);
  return (
    <ChannelSelect
      {...rest}
      hasAuto
      disabled={disabled}
      value={device.isAuto(name) && !disabled ? AUTO : value}
      onValueChange={(next) => {
        device.setAuto(name, next === AUTO);
        if (next !== AUTO) onValueChange(next);
      }}
    />
  );
};

const DrumsSettings = () => {
  const { channel, firstNote } = useValue(drums);
  return (
    <Group title="Drums">
      <AutoChannel name="drums" />
      <TabChannel
        name="drums"
        label="Channel"
        value={channel}
        disabled={firstNote === OWN_CHANNELS}
        onValueChange={(next) => changeDrums({ channel: next })}
      />
      <Select
        label="Pads play"
        options={PAD_NOTES}
        value={firstNote}
        onValueChange={(next) => {
          // A channel for each track, or one for all of them.
          device.setAuto("drums", next !== OWN_CHANNELS);
          changeDrums({ firstNote: next });
        }}
      />
    </Group>
  );
};

const BassSettings = () => (
  <Group title="Bass">
    <AutoChannel name="bass" />
    <TabChannel
      name="bass"
      label="Channel"
      value={useValue(bass).channel}
      onValueChange={(channel) => setBass({ channel })}
    />
  </Group>
);

const MelodicsSettings = () => {
  const { lines } = useValue(melodics.state);
  return (
    <Group title="Melody">
      <AutoChannel name="melodics" />
      {lines.map(({ channel }, id) => (
        <TabChannel
          name="melodics"
          key={id}
          label={`${LINE_NAMES[id]} channel`}
          value={channel}
          onValueChange={(next) => melodics.change(id, { channel: next })}
        />
      ))}
    </Group>
  );
};

const ChordsSettings = () => {
  const { channel, bassChannel, split, strikeAgain } = useValue(chords);
  return (
    <Group title="Chords">
      <AutoChannel name="chords" />
      <TabChannel
        name="chords"
        label={split ? "First channel" : "Channel"}
        value={channel}
        onValueChange={(next) => setOutput({ channel: next })}
      />
      <TabChannel
        name="chords"
        label="Bass channel"
        value={bassChannel}
        onValueChange={(next) => setOutput({ bassChannel: next })}
      />
      <Select
        label="Voices"
        options={SPLIT}
        value={split ? "each" : "one"}
        onValueChange={(next) => {
          if (next === "each") device.setAuto("chords", false);
          setOutput({ split: next === "each" });
        }}
      />
      <Select
        label="Notes that stay"
        options={HELD_NOTES}
        value={strikeAgain ? "again" : "ring"}
        onValueChange={(next) => setOutput({ strikeAgain: next === "again" })}
      />
    </Group>
  );
};

const KeyboardSelect = () => (
  <Select
    label="MIDI keyboard"
    options={KEYBOARDS}
    value={useValue(keyboardChannel)}
    onValueChange={keyboardChannel.set}
  />
);
