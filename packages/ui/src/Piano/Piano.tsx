import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Play, VolumeX } from "lucide-react";
import { Button } from "../Button/Button.tsx";
import { ControlBar } from "../ControlBar/ControlBar.tsx";
import { Knob } from "../Knob/Knob.tsx";
import { PauseIcon } from "../icons/PauseIcon.tsx";
import { Panel } from "../Panel/Panel.tsx";
import { Pill } from "../Pill/Pill.tsx";
import { Toggle } from "../Toggle/Toggle.tsx";
import { TOKENS } from "../TOKENS.ts";
import type { MidiNote } from "../types.ts";
import type { Chord, PianoPlayer, PianoProps, PianoSelection, Scale, ScaleName } from "./types.ts";
import {
  DEFAULT_OCTAVES,
  DEFAULT_START_OCTAVE,
  DEFAULT_VELOCITY,
  LOADING_DELAY_MS,
  MIN_LIT_SECONDS,
  RELEASE_GAP_SECONDS,
  MIDI_PARTS,
} from "./CONSTANTS.ts";
import {
  buildDegreeByPitchClass,
  buildScaleDegreeByPitchClass,
  getChordRootPitchClass,
  parseNotePitchClass,
} from "../notes/intervals.ts";
import { TEXT } from "./TEXT.ts";
import { useIsBarCompact, useIsNarrow } from "../hooks/index.ts";
import { ScrollingKeyboard } from "./components/index.ts";
import { getMidiFrame } from "./midiFrame.ts";
import {
  buildBlackKeys,
  buildWhiteKeys,
  expandScale,
  filterChordNotes,
  getScaleRootPitchClass,
  isScale,
  isScaleName,
  noteColor,
  resolveItemNotes,
} from "./utils.ts";
import { styles, BLACK_KEY_BG, WHITE_KEY_BG } from "./styles/Piano.styles.ts";

type CellSelection = PianoSelection;
type SelectionKind = "chord" | "scale";

const KNOB_SIZE = TOKENS.CONTROL.SIZE;
const KNOB_SIZE_PANEL = 52;
const KEYBOARD_CENTER = { start: 0.5, end: 0.5 };
const EMPTY_COLUMNS: NonNullable<PianoProps["columns"]> = [];
const EMPTY_ROWS: NonNullable<PianoProps["rows"]> = [];

const SHARP_TO_FLAT: Record<string, string> = {
  "A#": "Bb",
  "C#": "Db",
  "D#": "Eb",
  "F#": "Gb",
  "G#": "Ab",
};

const respellFlat = (label: string): string => {
  const m = label.match(/^([A-G]#?)(.*)$/);
  if (!m) return label;
  const flat = SHARP_TO_FLAT[m[1]];
  return flat ? flat + m[2] : label;
};

export const Piano = ({
  columns = EMPTY_COLUMNS,
  rows = EMPTY_ROWS,
  octaves = DEFAULT_OCTAVES,
  startOctave = DEFAULT_START_OCTAVE,
  playRange,
  accentColor = TOKENS.COLORS.UI.ACCENT,
  createPlayer,
  onPlay,
  borderless,
  audioControls,
  activeChordSelection,
  useFlats,
  midiPlayback,
  parts,
  onChordSelectionChange,
  preloadTrigger,
  showControls = true,
}: PianoProps) => {
  // Up to two selected pills, any kind/row, ordered oldest → newest. The most
  // recent is the "primary" (drives interval labels); a third selection evicts the
  // oldest. Kind (chord/scale) only matters for audio, label spelling, and the
  // playback chord sync — not for which slot a selection occupies.
  const [selected, setSelected] = useState<CellSelection[]>([]);
  const [hoveredSelection, setHoveredSelection] = useState<CellSelection | null>(null);
  const [activeRow, setActiveRow] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const isNarrow = useIsNarrow();
  const isBarCompact = useIsBarCompact();
  const [playActive, setPlayActive] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [reverb, setReverb] = useState(0);
  const [drive, setDrive] = useState(0);
  const [tone, setTone] = useState(0.4);
  const [volume, setVolume] = useState(0.8);
  const [attack, setAttack] = useState(0.05);
  const [decay, setDecay] = useState(1);
  const playerRef = useRef<PianoPlayer | null>(null);
  const loadPromiseRef = useRef<Promise<void> | null>(null);
  const playRequestRef = useRef(0);
  const lastNotesRef = useRef<string[]>([]);
  const effectiveVolume = audioControls?.volume ?? volume;
  const effectiveDrive = audioControls?.drive ?? drive;
  const effectiveTone = audioControls?.tone ?? tone;
  const effectiveAttack = audioControls?.attack ?? attack;
  const effectiveDecay = audioControls?.decay ?? decay;
  const effectiveReverb = audioControls?.reverb ?? reverb;
  const setEffectiveVolume = audioControls?.onVolumeChange ?? setVolume;
  const setEffectiveDrive = audioControls?.onDriveChange ?? setDrive;
  const setEffectiveTone = audioControls?.onToneChange ?? setTone;
  const setEffectiveAttack = audioControls?.onAttackChange ?? setAttack;
  const setEffectiveDecay = audioControls?.onDecayChange ?? setDecay;
  const setEffectiveReverb = audioControls?.onReverbChange ?? setReverb;

  // Latest control values, read when a fresh player is created so it never
  // starts on the player's internal defaults. Held in a ref so the
  // creation effect does not re-run (recreating the player) on every knob move.
  const audioSyncRef = useRef({
    attack: effectiveAttack,
    decay: effectiveDecay,
    drive: effectiveDrive,
    muted,
    reverb: effectiveReverb,
    tone: effectiveTone,
    volume: effectiveVolume,
  });
  audioSyncRef.current = {
    attack: effectiveAttack,
    decay: effectiveDecay,
    drive: effectiveDrive,
    muted,
    reverb: effectiveReverb,
    tone: effectiveTone,
    volume: effectiveVolume,
  };

  const firstPopulatedRow = useMemo(
    () => rows.findIndex((section) => columns.some((column) => (section.cells[column.id] ?? []).length > 0)),
    [columns, rows],
  );

  const showRowLabels = rows.length > 1;

  const getSelectionKind = useCallback(
    (selection: CellSelection): SelectionKind | null => {
      const row = rows[selection.row];
      const column = columns[selection.column];
      if (!row || !column) return null;
      const item = row.cells[column.id]?.[selection.item];
      if (!item) return null;
      return isScaleName(item) || isScale(item) ? "scale" : "chord";
    },
    [columns, rows],
  );

  const getItemAtSelection = useCallback(
    (selection: CellSelection | null) => {
      if (!selection) return null;
      const row = rows[selection.row];
      const column = columns[selection.column];
      if (!row || !column) return null;
      return row.cells[column.id]?.[selection.item] ?? null;
    },
    [columns, rows],
  );

  const getChordSelectionsForRow = useCallback(
    (rowIndex: number): CellSelection[] => {
      const row = rows[rowIndex];
      if (!row) return [];

      return columns.flatMap((column, columnIndex) => {
        const items = row.cells[column.id] ?? [];
        return items.flatMap((item, itemIndex) =>
          isScaleName(item) || isScale(item) ? [] : [{ row: rowIndex, column: columnIndex, item: itemIndex }],
        );
      });
    },
    [columns, rows],
  );

  const chordSelections = useMemo(() => {
    if (activeRow === null || !rows[activeRow]) return [] as CellSelection[];
    return getChordSelectionsForRow(activeRow);
  }, [activeRow, getChordSelectionsForRow, rows]);

  const isSameSelection = (left: CellSelection, right: CellSelection) =>
    left.row === right.row && left.column === right.column && left.item === right.item;

  // Selections newest-first; `selectedChord` is the most-recent chord pill, used
  // for keyboard navigation and the chord-sync callback.
  const recentSelected = [...selected].reverse();
  const selectedChord = recentSelected.find((sel) => getSelectionKind(sel) === "chord") ?? null;

  useEffect(() => {
    if (!createPlayer) {
      playerRef.current?.dispose();
      playerRef.current = null;
      loadPromiseRef.current = null;
      setPlayerLoading(false);
      return;
    }
    const player = createPlayer();
    const sync = audioSyncRef.current;
    player.setReverb(sync.reverb);
    player.setDrive(sync.drive);
    player.setTone(sync.tone);
    player.setVolume(sync.volume);
    player.setAttack(sync.attack);
    player.setDecay(sync.decay);
    player.setMuted(sync.muted);
    playerRef.current = player;
    return () => {
      playRequestRef.current += 1;
      player.dispose();
      playerRef.current = null;
      loadPromiseRef.current = null;
      setPlayerLoading(false);
    };
  }, [createPlayer]);

  useEffect(() => {
    playerRef.current?.setReverb(effectiveReverb);
  }, [effectiveReverb]);
  useEffect(() => {
    playerRef.current?.setDrive(effectiveDrive);
  }, [effectiveDrive]);
  useEffect(() => {
    playerRef.current?.setTone(effectiveTone);
  }, [effectiveTone]);
  useEffect(() => {
    playerRef.current?.setVolume(effectiveVolume);
  }, [effectiveVolume]);
  useEffect(() => {
    playerRef.current?.setMuted(muted);
  }, [muted]);
  useEffect(() => {
    playerRef.current?.setAttack(effectiveAttack);
  }, [effectiveAttack]);
  useEffect(() => {
    playerRef.current?.setDecay(effectiveDecay);
  }, [effectiveDecay]);

  // Playback (and Midi clicks) drive the active chord. Inject it as the most-recent
  // selection without evicting a manually selected lead: drop any prior chord, keep
  // non-chord selections, append the new chord.
  useEffect(() => {
    if (activeChordSelection === undefined) return;

    setSelected((prev) => {
      const withoutChord = prev.filter((sel) => getSelectionKind(sel) !== "chord");
      const next = activeChordSelection ? [...withoutChord, activeChordSelection].slice(-2) : withoutChord;
      const unchanged = next.length === prev.length && next.every((sel, index) => sel === prev[index]);
      return unchanged ? prev : next;
    });

    if (activeChordSelection) {
      setActiveRow(activeChordSelection.row);
    }
  }, [activeChordSelection, getSelectionKind]);

  // Drop selections whose pill no longer exists (e.g. data changed).
  useEffect(() => {
    setSelected((prev) => {
      const next = prev.filter((sel) => getItemAtSelection(sel));
      return next.length === prev.length ? prev : next;
    });

    setActiveRow((prev) => {
      if (prev !== null && rows[prev]) return prev;
      const next = firstPopulatedRow >= 0 ? firstPopulatedRow : null;
      return prev === next ? prev : next;
    });
  }, [columns, firstPopulatedRow, getItemAtSelection, rows]);

  const getResolvedNotes = useCallback(
    (rowIndex: number, columnIndex: number, itemIndex: number): Set<string> => {
      const row = rows[rowIndex];
      const column = columns[columnIndex];
      if (!row || !column) return new Set();
      const item = row.cells[column.id]?.[itemIndex];
      if (!item) return new Set();
      return resolveItemNotes(item, startOctave, octaves);
    },
    [columns, octaves, rows, startOctave],
  );

  const shownParts = parts?.shown;

  // Notes that light up for a selection: a chord loses its switched-off parts.
  const getShownNotes = useCallback(
    (selection: CellSelection): Set<string> => {
      const notes = getResolvedNotes(selection.row, selection.column, selection.item);
      return shownParts && getSelectionKind(selection) === "chord" ? filterChordNotes(notes, shownParts) : notes;
    },
    [getResolvedNotes, getSelectionKind, shownParts],
  );

  // Notes that are allowed to SOUND for a selection. Scale/lead selections never
  // play audio — only chords do. Keyboard highlighting still uses getShownNotes,
  // so scales light up the keys but make no sound.
  const getAudibleNotes = (selection: CellSelection): Set<string> => {
    if (getSelectionKind(selection) === "scale") {
      return new Set();
    }
    return getShownNotes(selection);
  };

  const loadPlayer = useCallback(() => {
    const player = playerRef.current;
    if (!player) return null;
    if (!loadPromiseRef.current) {
      const spinnerTimer = window.setTimeout(() => {
        if (playerRef.current === player) setPlayerLoading(true);
      }, LOADING_DELAY_MS);
      let failed = false;
      const loadPromise = player.load();
      loadPromiseRef.current = loadPromise;
      void loadPromise
        .catch(() => {
          // Swallow here so the loading flag always clears below; playNotes keeps
          // its own catch and simply produces no sound on a failed load.
          failed = true;
        })
        .finally(() => {
          window.clearTimeout(spinnerTimer);
          // Only the active player clears its own flag — a stale player's cleanup
          // already cleared it.
          if (playerRef.current !== player) return;
          // If a newer load is already in flight it now owns the loading flag;
          // leave it alone. (ref === null means a failed load was cleared.)
          const ref = loadPromiseRef.current;
          if (ref !== loadPromise && ref !== null) return;
          setPlayerLoading(false);
          // Drop a failed load so the next interaction retries; keep a resolved
          // one cached so repeat clicks reuse the loaded samples.
          if (failed && ref === loadPromise) {
            loadPromiseRef.current = null;
          }
        });
    }
    return loadPromiseRef.current;
  }, []);

  useEffect(() => {
    if (!preloadTrigger) return;
    void loadPlayer();
  }, [loadPlayer, preloadTrigger]);

  // Add a pill to the selection (newest last, max two). When `toggle`, re-selecting
  // a pill removes it. At most one chord may be selected, so adding a chord drops
  // any existing chord. Returns whether the pill ended up selected.
  const updateSelected = (selection: CellSelection, toggle: boolean): boolean => {
    const present = selected.some((sel) => isSameSelection(sel, selection));
    const isChord = getSelectionKind(selection) === "chord";
    setSelected((prev) => {
      if (prev.some((sel) => isSameSelection(sel, selection))) {
        return toggle ? prev.filter((sel) => !isSameSelection(sel, selection)) : prev;
      }
      const base = isChord ? prev.filter((sel) => getSelectionKind(sel) !== "chord") : prev;
      return [...base, selection].slice(-2);
    });
    return !(present && toggle);
  };

  const setSelection = (selection: CellSelection) => {
    const kind = getSelectionKind(selection);
    if (!kind) return;
    setActiveRow(selection.row);
    updateSelected(selection, false);
    lastNotesRef.current = [...getAudibleNotes(selection)];
    if (kind === "chord") {
      onChordSelectionChange?.(selection);
    }
  };

  const stopPlayback = () => {
    playRequestRef.current += 1;
    playerRef.current?.stop();
  };

  const playNotes = (notes: string[]) => {
    const player = playerRef.current;
    if (!player || notes.length === 0) return;

    onPlay?.(stopPlayback);
    const request = playRequestRef.current + 1;
    playRequestRef.current = request;
    player.resume?.();
    const loadPromise = loadPlayer();
    if (!loadPromise) return;

    void loadPromise
      .then(() => {
        if (playerRef.current === player && playRequestRef.current === request) {
          player.play(notes, DEFAULT_VELOCITY);
        }
      })
      .catch(() => {
        if (playerRef.current === player && playRequestRef.current === request) {
          loadPromiseRef.current = null;
        }
      });
  };

  const handleFocus = () => {
    void loadPlayer();
  };

  const handlePartsChange = (values: string[]) => {
    // A pill still ringing would keep the part that was just switched off.
    stopPlayback();
    parts?.onShownChange(MIDI_PARTS.filter((part) => values.includes(part)));
  };

  const flashPlayButton = () => {
    setPlayActive(true);
    window.setTimeout(() => setPlayActive(false), 160);
  };

  const resolveSelectedNotes = (): string[] => {
    const notes = new Set<string>();
    selected.forEach((selection) => {
      getAudibleNotes(selection).forEach((note) => notes.add(note));
    });
    return Array.from(notes);
  };

  const midiTransportEnabled = !!midiPlayback?.onToggle;

  const midiPlaying = midiTransportEnabled && !!midiPlayback?.playing;

  const playButtonLoading = playerLoading || (midiTransportEnabled && !!midiPlayback?.loading);

  const resolveFirstChordSelection = (): CellSelection | null => {
    if (chordSelections.length > 0) return chordSelections[0];
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
      const selections = getChordSelectionsForRow(rowIndex);
      if (selections.length > 0) return selections[0];
    }
    return null;
  };

  const playChordSelection = (selection: CellSelection) => {
    setSelection(selection);
    flashPlayButton();
    const notes = [...getAudibleNotes(selection)];
    lastNotesRef.current = notes;
    playNotes(notes);
  };

  const handlePrimaryAction = () => {
    // While MIDI is playing, the button/space first stops the MIDI. The Piano's
    // normal play behavior resumes on the next press.
    if (midiPlaying) {
      midiPlayback?.onToggle?.();
      return;
    }

    // Nothing selected at all: select and play the first chord so a bare press
    // of Play still does something. Replay the last notes if there are no chords.
    if (selected.length === 0) {
      const first = resolveFirstChordSelection();
      if (first) {
        playChordSelection(first);
        return;
      }
      playNotes([...lastNotesRef.current]);
      return;
    }

    // Something is selected: play only its audible notes. Scales never sound, so a
    // scale-only selection plays nothing — we intentionally stay silent rather than
    // substituting a chord or replaying stale notes.
    const notes = resolveSelectedNotes();
    if (notes.length === 0) return;
    flashPlayButton();
    lastNotesRef.current = notes;
    playNotes(notes);
  };

  const handleClick = (rowIndex: number, columnIndex: number, itemIndex: number) => {
    setActiveRow(rowIndex);
    const selection = { row: rowIndex, column: columnIndex, item: itemIndex };
    const kind = getSelectionKind(selection);
    if (!kind) return;

    const nowSelected = updateSelected(selection, true);

    // Leads never sound and don't drive the chord sync.
    if (kind === "scale") return;

    if (!nowSelected) {
      onChordSelectionChange?.(null);
      stopPlayback();
    } else {
      flashPlayButton();
      const notes = [...getAudibleNotes(selection)];
      lastNotesRef.current = notes;
      onChordSelectionChange?.(selection);
      playNotes(notes);
    }
  };

  const cycleChord = (direction: -1 | 1) => {
    if (chordSelections.length === 0) return;

    const currentIndex = chordSelections.findIndex(({ row, column, item }) =>
      selectedChord ? isSameSelection(selectedChord, { row, column, item }) : false,
    );
    const nextIndex =
      currentIndex < 0 ? 0 : (currentIndex + direction + chordSelections.length) % chordSelections.length;

    setSelection(chordSelections[nextIndex]);
  };

  const moveChordRow = (direction: -1 | 1) => {
    const eligibleRows = rows.flatMap((_, rowIndex) =>
      getChordSelectionsForRow(rowIndex).length > 0 ? [rowIndex] : [],
    );
    if (eligibleRows.length === 0) return;

    const sourceRow = activeRow !== null ? activeRow : (selectedChord?.row ?? eligibleRows[0]);
    const currentEligibleIndex = eligibleRows.indexOf(sourceRow);
    const sourceEligibleIndex =
      currentEligibleIndex >= 0 ? currentEligibleIndex : eligibleRows.findIndex((rowIndex) => rowIndex > sourceRow);
    const normalizedEligibleIndex = sourceEligibleIndex >= 0 ? sourceEligibleIndex : eligibleRows.length - 1;

    const targetEligibleIndex = Math.max(0, Math.min(eligibleRows.length - 1, normalizedEligibleIndex + direction));
    const targetRow = eligibleRows[targetEligibleIndex];
    if (targetRow === undefined || targetRow === sourceRow) return;

    const sourceChords = getChordSelectionsForRow(sourceRow);
    const sourceIndex = selectedChord
      ? sourceChords.findIndex((selection) => isSameSelection(selection, selectedChord))
      : -1;
    const targetChords = getChordSelectionsForRow(targetRow);
    const targetIndex = Math.min(sourceIndex >= 0 ? sourceIndex : 0, targetChords.length - 1);
    const targetSelection = targetChords[targetIndex];
    if (!targetSelection) return;
    setSelection(targetSelection);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      cycleChord(event.key === "ArrowLeft" ? -1 : 1);
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      moveChordRow(event.key === "ArrowUp" ? -1 : 1);
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      if (selectedChord) onChordSelectionChange?.(null);
      setSelected([]);
      return;
    }

    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      handlePrimaryAction();
    }
  };

  // The first committed selection (#1) always drives the interval labels — even
  // while hovering. Hover only previews the *secondary* (#2) relationship pill; it
  // never overrides the primary. With nothing committed, a hover previews as #1.
  const primarySelection = selected[0] ?? hoveredSelection ?? null;
  const secondarySelection = (() => {
    if (hoveredSelection && (!primarySelection || !isSameSelection(hoveredSelection, primarySelection))) {
      return hoveredSelection;
    }
    return selected.find((sel) => !primarySelection || !isSameSelection(sel, primarySelection)) ?? null;
  })();

  const previewPair = [primarySelection, secondarySelection].filter((sel): sel is CellSelection => sel !== null);

  // Badges show only for a chord↔lead pair — a committed pair, or a hover that
  // previews one across the chord/lead boundary. Same-kind hovers (e.g. hovering a
  // chord while a chord is selected) show no badges.
  const previewIsRelationship =
    previewPair.length === 2 && getSelectionKind(previewPair[0]) !== getSelectionKind(previewPair[1]);

  const primaryNotes = useMemo(
    () => (primarySelection ? getShownNotes(primarySelection) : new Set<string>()),
    [getShownNotes, primarySelection],
  );
  const secondaryNotes = useMemo(
    () => (secondarySelection ? getShownNotes(secondarySelection) : new Set<string>()),
    [getShownNotes, secondarySelection],
  );
  const overlapNotes = useMemo(
    () => new Set<string>([...primaryNotes].filter((note) => secondaryNotes.has(note))),
    [primaryNotes, secondaryNotes],
  );
  const hasPreview = Boolean(primarySelection);

  // Per-note highlight end time. A note normally lights for its full duration.
  // But when it is immediately re-struck — another note of the same pitch and
  // layer (melody vs chord/bass) begins right where it ends — its highlight is
  // released slightly early so successive repeats read as distinct strikes
  // rather than one held note. Held / naturally-gapped notes are untouched.
  const litEndByNote = useMemo(() => {
    const ends = new Map<MidiNote, number>();
    const notes = midiPlayback?.notes;
    if (!notes) return ends;
    const isChordLayer = (note: MidiNote) => note.role === "chord" || note.role === "bass";
    for (const note of notes) {
      const end = note.time + Math.max(0.02, note.duration);
      let nextOnset = Infinity;
      for (const other of notes) {
        if (
          other === note ||
          other.pitch !== note.pitch ||
          isChordLayer(other) !== isChordLayer(note) ||
          other.time <= note.time
        ) {
          continue;
        }
        if (other.time < nextOnset) nextOnset = other.time;
      }
      const reStruck = nextOnset <= end + 1e-6;
      ends.set(note, reStruck ? Math.max(note.time + MIN_LIT_SECONDS, nextOnset - RELEASE_GAP_SECONDS) : end);
    }
    return ends;
  }, [midiPlayback?.notes]);

  const {
    active: midiActiveNotes,
    accent: midiAccentNotes,
    sounding: midiSoundingNotes,
  } = useMemo(
    () =>
      getMidiFrame({
        notes: midiPlayback?.notes ?? [],
        time: midiPlayback?.time ?? 0,
        playing: !!midiPlayback?.playing,
        hasPills: firstPopulatedRow >= 0,
        shownParts,
        litEndByNote,
      }),
    [firstPopulatedRow, litEndByNote, midiPlayback, shownParts],
  );

  // Compute interval labels: derive chord root + degree-by-pitch-class map
  // when a chord is active (either from MIDI playback or pill selection).
  const intervalContext = useMemo(() => {
    if (midiSoundingNotes.size > 0 && midiPlayback) {
      // Find the bass note (chord root) among currently sounding notes
      const time = Math.max(0, midiPlayback.time);
      let bassNote: string | null = null;
      for (const note of midiPlayback.notes) {
        const duration = Math.max(0.02, note.duration);
        if (time >= note.time && time < note.time + duration && note.role === "bass") {
          bassNote = note.pitch;
          break;
        }
      }
      const rootNote = bassNote ?? [...midiSoundingNotes][0] ?? null;
      if (!rootNote) return null;
      const rootPc = parseNotePitchClass(rootNote);
      if (rootPc === null) return null;
      // Label every key lit during playback: the sounding notes plus the selected
      // chord's tones, which stay lit via the anchor even after a note is restruck
      // or released. This keeps the interval labels and the key highlights in sync
      // (the lit set is exactly midiActiveNotes ∪ primaryNotes). Quality flags are
      // read from the same union with every part switched on, so the spelling
      // stays stable across the chord and when a part is switched off.
      const labelNotes = new Set([...midiActiveNotes, ...primaryNotes]);
      const chordNotes = primarySelection
        ? getResolvedNotes(primarySelection.row, primarySelection.column, primarySelection.item)
        : [];
      const noteOffsets = [...midiSoundingNotes, ...chordNotes].map((n) => {
        const pc = parseNotePitchClass(n);
        return pc !== null ? (pc - rootPc + 12) % 12 : -1;
      });
      const hasSeventh = noteOffsets.includes(10) || noteOffsets.includes(11);
      const hasMinorThird = noteOffsets.includes(3) && !noteOffsets.includes(4);
      const hasThird = noteOffsets.includes(3) || noteOffsets.includes(4);
      return {
        notesToLabel: labelNotes,
        degreeByPc: buildDegreeByPitchClass(rootPc, hasSeventh, hasMinorThird, hasThird),
      };
    }
    // Otherwise label by the primary (#1) selection's own kind: a scale spells
    // scale degrees from its tonic; a chord spells chord degrees. The secondary
    // (#2) pill's notes are also labeled — relative to the primary's root — so a
    // hovered/second chord (or lead) shows interval numbers on its extra notes,
    // even though those keys are not highlighted (see noteColor).
    if (primarySelection) {
      const item = getItemAtSelection(primarySelection);
      if (!item) return null;
      if (isScaleName(item) || isScale(item)) {
        const rootPc = getScaleRootPitchClass(item);
        if (rootPc === null) return null;
        return {
          notesToLabel: new Set([...expandScale(item, startOctave, octaves), ...secondaryNotes]),
          degreeByPc: buildScaleDegreeByPitchClass(rootPc),
        };
      }
      const rootPc = getChordRootPitchClass(item);
      if (rootPc === null) return null;
      const hasSeventh = item.notes.some((n) => {
        const pc = parseNotePitchClass(n);
        if (pc === null) return false;
        const offset = (pc - rootPc + 12) % 12;
        return offset === 10 || offset === 11;
      });
      const itemOffsets = item.notes.map((n) => {
        const pc = parseNotePitchClass(n);
        return pc !== null ? (pc - rootPc + 12) % 12 : -1;
      });
      const hasMinorThird = itemOffsets.includes(3) && !itemOffsets.includes(4);
      const hasThird = itemOffsets.includes(3) || itemOffsets.includes(4);
      return {
        notesToLabel: new Set([...primaryNotes, ...secondaryNotes]),
        degreeByPc: buildDegreeByPitchClass(rootPc, hasSeventh, hasMinorThird, hasThird),
      };
    }
    return null;
  }, [
    getItemAtSelection,
    getResolvedNotes,
    midiActiveNotes,
    midiPlayback,
    midiSoundingNotes,
    octaves,
    primaryNotes,
    primarySelection,
    secondaryNotes,
    startOctave,
  ]);

  const whiteKeyActiveDim = `color-mix(in srgb, ${accentColor} 55%, transparent)`;
  const blackKeyActiveDim = `color-mix(in srgb, ${accentColor} 42%, transparent)`;

  // The key stays lit for the full duration of every sounding note: dim for a
  // single note (chord or melody), full when a melody doubles a chord tone. The
  // per-strike cut overlay rides on top to mark re-strikes — it does not own the
  // lit color.
  const getColor = (note: string, full: string, dim: string, bg: string): string =>
    noteColor(
      note,
      full,
      dim,
      bg,
      midiActiveNotes,
      midiAccentNotes,
      primaryNotes,
      overlapNotes,
      new Set<string>(),
      hasPreview ? 0 : null,
    );

  const totalWhite = octaves * 7 + 1;
  const wPct = 100 / totalWhite;
  const bPct = wPct * 0.6;

  const whiteKeys = buildWhiteKeys(totalWhite, startOctave);
  const blackKeys = buildBlackKeys(totalWhite, startOctave, wPct);
  const playRangeStart = playRange ? whiteKeys.findIndex(({ note }) => note === playRange.start) : -1;
  const playRangeEnd = playRange ? whiteKeys.findIndex(({ note }) => note === playRange.end) : -1;
  const showPlayRange = playRangeStart >= 0 && playRangeEnd >= playRangeStart;

  const litNotes = new Set([...midiActiveNotes, ...primaryNotes, ...(midiPlayback?.playing ? [] : secondaryNotes)]);
  const litKeys = [
    ...whiteKeys.map(({ note }, index) => ({
      note,
      position: (index + 0.5) / totalWhite,
    })),
    ...blackKeys.map(({ note, leftPct }) => ({
      note,
      position: (leftPct + bPct / 2) / 100,
    })),
  ].flatMap(({ note, position }) => (litNotes.has(note) ? [position] : []));

  const tableHasContent = columns.length > 0 && rows.length > 0;
  // Categories can be conveyed by row labels instead of column headers, so the
  // header row is only shown when at least one column is labeled.
  const showColumnHeader = columns.some((column) => column.label);

  // Renders the pills for one cell's items, wired to the shared selection/preview
  // state. Used by both the grid cells and the full-height columns.
  const renderPills = (items: (Chord | Scale | ScaleName)[], rowIndex: number, columnIndex: number) =>
    items.map((item, itemIndex) => {
      const isScaleItem = isScaleName(item) || isScale(item);
      const rawLabel = isScaleName(item) ? item : item.label;
      const label = useFlats && !isScaleItem ? respellFlat(rawLabel) : rawLabel;
      const labelSubscript = isScaleItem ? (isScale(item) ? item.labelSubscript : undefined) : item.labelSubscript;
      const prefix = isScaleItem ? undefined : item.numeral;
      const prefixSubscript = isScaleItem ? undefined : item.numeralSubscript;
      const selection = { row: rowIndex, column: columnIndex, item: itemIndex };
      const isSelected = selected.some((sel) => isSameSelection(sel, selection));
      // Badges number a chord↔lead pair (#1 primary / first-selected, #2 the other),
      // including a cross-boundary hover preview — but not same-kind hovers.
      const badgeIndex = previewIsRelationship ? previewPair.findIndex((sel) => isSameSelection(sel, selection)) : -1;
      return (
        <Pill
          key={`${label}-${itemIndex}`}
          label={label}
          labelSubscript={labelSubscript}
          prefix={prefix}
          prefixSubscript={prefixSubscript}
          mode={isSelected ? "single" : undefined}
          loading={isSelected && !isScaleItem && playerLoading}
          badge={badgeIndex >= 0 ? badgeIndex + 1 : undefined}
          onClick={() => handleClick(rowIndex, columnIndex, itemIndex)}
          onHoverChange={(hovered) => setHoveredSelection(hovered ? selection : null)}
        />
      );
    });

  const partsToggle = parts && parts.available.length > 0 && (
    <Toggle
      mode="multi"
      ariaLabel={TEXT.PARTS_ARIA}
      options={parts.available.map((part) => ({
        value: part,
        label: TEXT.PARTS[part],
      }))}
      value={parts.shown}
      onValueChange={handlePartsChange}
      size={isNarrow ? "xs" : "compact"}
      accentColor={accentColor}
    />
  );

  const keyboard = (
    <div style={styles.keyboard(borderless)}>
      {whiteKeys.map(({ note }) => {
        const pc = parseNotePitchClass(note);
        const degree =
          intervalContext?.notesToLabel.has(note) && pc !== null ? intervalContext.degreeByPc[pc] : undefined;
        const isAccent = midiAccentNotes.has(note) || (hasPreview && overlapNotes.has(note));
        return (
          <div
            key={note}
            style={styles.whiteKey(getColor(note, TOKENS.COLORS.UI.ACCENT, whiteKeyActiveDim, WHITE_KEY_BG))}
          >
            <span style={styles.keyLabel(false, isAccent, degree !== undefined)}>{degree ?? ""}</span>
          </div>
        );
      })}
      {blackKeys.map(({ note, leftPct }) => {
        const pc = parseNotePitchClass(note);
        const degree =
          intervalContext?.notesToLabel.has(note) && pc !== null ? intervalContext.degreeByPc[pc] : undefined;
        const isAccent = midiAccentNotes.has(note) || (hasPreview && overlapNotes.has(note));
        return (
          <div
            key={note}
            style={styles.blackKey(getColor(note, accentColor, blackKeyActiveDim, BLACK_KEY_BG), leftPct, bPct)}
          >
            <span style={styles.keyLabel(true, isAccent, degree !== undefined)}>{degree ?? ""}</span>
          </div>
        );
      })}
      {showPlayRange &&
        [playRangeStart, playRangeEnd + 1].map((boundary) => (
          <div key={boundary} aria-hidden style={styles.playRangeEdge(boundary * wPct)} />
        ))}
    </div>
  );

  const knobs = [
    {
      letter: "V",
      label: "Volume",
      value: effectiveVolume,
      onChange: setEffectiveVolume,
    },
    {
      letter: "D",
      label: "Drive",
      value: effectiveDrive,
      onChange: setEffectiveDrive,
    },
    {
      letter: "T",
      label: "Tone",
      value: effectiveTone,
      onChange: setEffectiveTone,
    },
    {
      letter: "A",
      label: "Attack",
      value: effectiveAttack,
      onChange: setEffectiveAttack,
    },
    {
      letter: "D",
      label: "Decay",
      value: effectiveDecay,
      onChange: setEffectiveDecay,
    },
    {
      letter: "R",
      label: "Reverb",
      value: effectiveReverb,
      onChange: setEffectiveReverb,
    },
  ].map(({ letter, label, value, onChange }) => (
    <Knob
      key={label}
      // The panel has room for full names.
      centerLabel={isBarCompact ? undefined : letter}
      label={label}
      value={value}
      onChange={onChange}
      size={isBarCompact ? KNOB_SIZE_PANEL : KNOB_SIZE}
      accentColor={accentColor}
      showLabel={isBarCompact}
    />
  ));

  return (
    <Panel
      accentColor={accentColor}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      ariaLabel="Piano"
      paddingX={borderless ? 0 : 12}
      borderless={borderless}
    >
      <div style={styles.container}>
        {showControls && (
          <ControlBar
            accentColor={accentColor}
            toggle={isBarCompact && partsToggle}
            settingsLabel={TEXT.SOUND}
            settings={
              isBarCompact ? (
                <div style={styles.knobsPanel}>{knobs}</div>
              ) : (
                <>
                  <div style={styles.knobsRow(!!partsToggle)}>{knobs}</div>
                  {partsToggle}
                </>
              )
            }
          >
            {tableHasContent && (
              <>
                <Button
                  mode="icon"
                  variant="ghost"
                  active={playActive || playButtonLoading || midiPlaying}
                  loading={playButtonLoading}
                  loadingLabel={TEXT.LOADING_SAMPLES}
                  onClick={handlePrimaryAction}
                  accentColor={accentColor}
                  aria-label={playButtonLoading ? TEXT.LOADING_SAMPLES : midiPlaying ? TEXT.PAUSE_ARIA : TEXT.PLAY_ARIA}
                  title={playButtonLoading ? TEXT.LOADING_SAMPLES : midiPlaying ? TEXT.PAUSE : TEXT.PLAY}
                >
                  {midiPlaying ? <PauseIcon /> : <Play size={14} />}
                </Button>
                <Button
                  mode="icon"
                  variant="ghost"
                  active={muted}
                  onClick={() => setMuted((m) => !m)}
                  accentColor={accentColor}
                  aria-label={muted ? TEXT.UNMUTE : TEXT.MUTE}
                  title={muted ? TEXT.UNMUTE : TEXT.MUTE}
                >
                  <VolumeX size={15} />
                </Button>
              </>
            )}
          </ControlBar>
        )}
        {isNarrow ? (
          <ScrollingKeyboard
            accentColor={accentColor}
            litKeys={litKeys}
            home={
              showPlayRange
                ? {
                    start: playRangeStart / totalWhite,
                    end: (playRangeEnd + 1) / totalWhite,
                  }
                : KEYBOARD_CENTER
            }
            playing={midiPlaying}
            whiteKeyCount={totalWhite}
          >
            {keyboard}
          </ScrollingKeyboard>
        ) : (
          keyboard
        )}
        {tableHasContent && (
          <div style={styles.table(columns.length, showRowLabels, isNarrow)}>
            {showColumnHeader && (
              <div style={styles.tableHeader}>
                {showRowLabels && <div style={styles.sectionLabelCell(isNarrow, true)} />}
                <div style={styles.columnsRow}>
                  {columns.map((column, columnIndex) => (
                    <div key={column.id} style={styles.columnCell(isNarrow, false, true, columnIndex === 0)}>
                      <span style={styles.columnLabel}>{column.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {rows.map((section, rowIndex) => {
              const showDivider = rowIndex < rows.length - 1;
              return (
                <div key={section.id} style={styles.sectionRow}>
                  {showRowLabels && (
                    <div style={styles.sectionLabelCell(isNarrow, false, showDivider)}>
                      <span style={styles.sectionLabel}>{section.label}</span>
                    </div>
                  )}
                  <div style={styles.columnsRow}>
                    {columns.map((column, columnIndex) => (
                      <div
                        key={`${section.id}-${column.id}`}
                        style={styles.columnCell(isNarrow, showDivider, false, columnIndex === 0)}
                      >
                        <div style={styles.pillsRow(isNarrow, column.align)}>
                          {renderPills(section.cells[column.id] ?? [], rowIndex, columnIndex)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Panel>
  );
};

Piano.displayName = "Piano";
