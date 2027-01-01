import { fitLoop, MAX_CHORDS, nameOf, performLoop } from "@connorjohnlind/midi";
import { Button, Toggle, useValue } from "@connorjohnlind/ui";
import { useEffect } from "react";
import { Icon, MuteButton } from "../../components.tsx";
import { harmony } from "../../services.ts";
import { TabPage } from "../../TabPage.tsx";
import {
  addChord,
  chords,
  chordsPlayer,
  chordsTake,
  deleteSection,
  keepTrying,
  lastChange,
  moveChord,
  newSection,
  nextNames,
  openedSection,
  openSection,
  playKnobs,
  removeChord,
  setMuted,
  setView,
  shownLoop,
  silence,
  takeSteps,
  tryLoop,
  undo,
  undoable,
  varySection,
  type View,
} from "./chords.ts";
import "./chords.css";
import "./controls.ts";
import { Controls } from "./Controls.tsx";
import { nameOfSection } from "./sections.ts";
import { addBetween, canAddBetween, keepIdea, tools } from "./tools.ts";
import { LoopBars } from "./LoopLength.tsx";
import { LoopView } from "./views.tsx";

const VIEWS = [
  { value: "piano", label: "Piano" },
  { value: "roll", label: "Roll" },
];

/** Writes a loop of chords, one move at a time, and plays it. */
export const ChordsTab = () => {
  const state = useValue(chords);
  const { muted, view } = state;
  const { idea } = useValue(tools);

  useEffect(() => {
    const onHidden = () => document.hidden && silence();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", silence);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", silence);
      tryLoop(null);
    };
  }, []);

  return (
    <TabPage
      player={chordsPlayer}
      take={chordsTake}
      length={takeSteps(state)}
      lengthMenu={<LoopBars />}
      head={
        <>
          <Sections />
          <Toggle
            options={VIEWS}
            value={view}
            onValueChange={(next) => setView(next as View)}
            ariaLabel="View"
            uniformWidth
            fullWidth
          />
          <MuteButton name="the chords" muted={muted} onClick={() => setMuted(!muted)} />
        </>
      }
      controls={<Controls />}
      foot={state.trying && idea === null ? <TryButtons /> : <LoopButtons />}
    >
      <Loop />
    </TabPage>
  );
};

/** From this many on, they need a row of their own on a phone. */
const MANY_SECTIONS = 4;
/** The sections of the song, each beside its variations. */
const Sections = () => {
  const { sections, slot } = useValue(chords);
  return (
    <div className={sections.length < MANY_SECTIONS ? "sections" : "sections many"}>
      <Toggle
        options={sections.map((each) => ({
          value: String(each.id),
          label: nameOfSection(each),
          ariaLabel: each.number > 1 ? `Variation ${each.number} of ${each.letter}` : `Section ${each.letter}`,
        }))}
        value={String(slot)}
        onValueChange={(id) => openSection(Number(id))}
        ariaLabel="Section"
        uniformWidth
        fullWidth
      />
    </div>
  );
};

/** The loop as it is heard, the same on every page of controls. */
const Loop = () => {
  const state = useValue(chords);
  const { idea, at } = useValue(tools);
  const { root } = useValue(harmony.key);
  const { bars, view, selected, voice } = state;
  const shown = shownLoop(state);
  const loop = performLoop(shown, playKnobs(state), root);
  return (
    <LoopView
      view={view}
      loop={loop}
      played={fitLoop(loop, bars)}
      selected={idea === null || !state.trying ? selected : at}
      voice={voice}
      canEdit={!state.trying}
    />
  );
};

/** Keeps or drops the door or line a controller is trying. */
const TryButtons = () => {
  const { variation } = nextNames(useValue(chords));
  return (
    <>
      <Button type="button" onClick={() => keepTrying()}>
        Keep
      </Button>
      {variation && (
        <Button type="button" variant="ghost" onClick={() => keepIdea({ asVariation: true })}>
          Keep as {variation}
        </Button>
      )}
      <Button type="button" variant="ghost" onClick={() => tryLoop(null)}>
        Cancel
      </Button>
    </>
  );
};

/** What changes the chords of the open section, then what makes and deletes sections. */
const LoopButtons = () => (
  <div className="foot-groups">
    <div role="group" aria-label="Chords">
      <ChordButtons />
    </div>
    <div role="group" aria-label="Sections">
      <SectionButtons />
    </div>
  </div>
);

const SectionButtons = () => {
  const state = useValue(chords);
  const { section, variation } = nextNames(state);
  const open = openedSection(state);
  const name = nameOfSection(open);
  const isOnly = state.sections.length === 1;
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        disabled={!section}
        title={section ? `Start a new loop, section ${section}, from the selected chord` : "There is no room for more"}
        onClick={newSection}
      >
        New {section}
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={!variation}
        title={variation ? `Copy ${name} as ${variation}, to change it and compare` : "There is no room for more"}
        onClick={() => varySection()}
      >
        Vary {name}
      </Button>
      <Button type="button" variant="ghost" disabled={isOnly} title={`Delete ${name}`} onClick={deleteSection}>
        Delete {name}
      </Button>
    </>
  );
};

/** Moves, adds and deletes chords. */
const ChordButtons = () => {
  const { loop, selected } = useValue(chords);
  useValue(undoable);
  const name = `chord ${selected + 1}, ${nameOf(loop[selected].notes, loop[selected].built)}`;
  const buttons = [
    { label: `Move ${name}, left`, path: "M10 3 5 8l5 5", off: selected === 0, run: () => moveChord(-1) },
    { label: `Move ${name}, right`, path: "m6 3 5 5-5 5", off: selected === loop.length - 1, run: () => moveChord(1) },
    {
      label: `Add a chord between ${name}, and the next`,
      path: "M2.5 3v10M13.5 3v10M8 5.5v5M5.5 8h5",
      off: !canAddBetween(),
      run: addBetween,
    },
    { label: "Add chord", path: "M8 3v10M3 8h10", off: loop.length === MAX_CHORDS, run: addChord },
    {
      label: `Delete ${name}`,
      path: "M2.5 4h11M6 4V2.5h4V4M4 4l.6 9.5h6.8L12 4M6.7 6.5v4.5M9.3 6.5v4.5",
      off: loop.length === 1,
      run: removeChord,
    },
    { label: "Undo", path: "M5.5 3 2.5 6l3 3M2.5 6h7a3.7 3.7 0 0 1 0 7.4H6", off: !lastChange(), run: undo },
  ];
  return buttons.map(({ label, path, off, run }) => (
    <Button key={path} type="button" variant="ghost" aria-label={label} title={label} disabled={off} onClick={run}>
      <Icon path={path} />
    </Button>
  ));
};
