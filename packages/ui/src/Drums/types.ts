import type { KeyboardEvent as ReactKeyboardEvent, MutableRefObject, ReactNode, RefObject } from "react";
import type { StepLevel } from "../StepRow/types.ts";

/** How strongly a step plays, the levels a `StepCell` shows. */
export type Velocity = StepLevel;

export type StepDef = {
  /** 1-indexed step position. Valid range: 1..totalSteps (default 1..16). */
  step: number;
  velocity?: Velocity;
  /** Pitch marker arrow rendered in the step label slot. */
  pitch?: "up" | "down";
  /** Signed semitone delta rendered as text, e.g. -2, +3. */
  semitones?: number;
  flam?: boolean;
  reverse?: boolean;
  mute?: boolean;
  substeps?: number;
  microtiming?: string;
};

export type InstrumentVariationSteps = {
  variations: true;
  rows: StepDef[][];
};

export type DrumPage = {
  steps: Record<string, StepDef[] | InstrumentVariationSteps>;
  totalSteps?: number;
  /** Explicit divider interval for this page only; overrides tempo-derived dividers. */
  groupSize?: number;
  notes?: ReactNode;
  label?: string;
  /** Resets inherited divider context; without tempoMultiplier, dividers return to groups of 4. */
  bpm?: number;
  /** Renders tempo metadata and updates inherited divider spacing/phase, e.g. 1.5 => groups of 6. */
  tempoMultiplier?: number;
  swing?: number;
};

export type DrumsProps = {
  pages: DrumPage[];
  accentColor?: string;
  reveal?: boolean;
  expanded?: boolean;
  playback?: boolean;
  /** Makes what plays the hits. Leave it out for a pattern to look at only. */
  createPlayer?: () => DrumPlayer;
  /**
   * Called during each press that is about to make sound, before anything loads. `stop` ends the
   * sound or the wait for it, and is safe to call at any later time.
   */
  onPlay?: (stop: () => void) => void;
};

export type DrumRow = {
  rowKey: string;
  instrument: string;
  steps: StepDef[];
  variationIndex: number;
  variationCount: number;
};

export type DrumHit = {
  instrument: string;
  rowKey?: string;
  time: number;
  velocity: Velocity;
  semitones?: number;
};

export type DrumMuteOptions = {
  alignToNextCycle?: boolean;
};

export type DrumPlayOptions = {
  loop?: boolean;
  mutedRowKeys?: readonly string[];
};

/** Plays a pattern's hits: a sampler, or a MIDI output. */
export type DrumPlayer = {
  /** Whether this instrument can be heard. Asked after `load`. Every one can when left out. */
  canPlay?: (instrument: string) => boolean;
  load: () => Promise<void>;
  play: (
    hits: DrumHit[],
    duration: number,
    options?: DrumPlayOptions,
  ) => Promise<{ startTime: number; performanceTime: number }>;
  /**
   * When the start of what is playing is heard, on the clock of `performance.now()`, worked out afresh on
   * each call. It keeps the steps in time after the sound is held up. Null when nothing plays.
   */
  getStartTime?: () => number | null;
  stop: () => void;
  setOnIdle: (handler: (() => void) | null) => void;
  setHitFilter: (handler: ((hit: DrumHit) => boolean) | null) => void;
  setMutedRows: (rowKeys: readonly string[], options?: DrumMuteOptions) => { performanceTime: number };
};

export type PlaybackHit = DrumHit & {
  rowKey: string;
  pulseKey: string;
  audible: boolean;
  muted: boolean;
};

export type StartPlaybackPulses = (playback: {
  hits: PlaybackHit[];
  duration: number;
  performanceTime: number;
  loop: boolean;
  mutedRowKeys: readonly string[];
  getStartTime?: () => number | null;
}) => void;

export type DrumsViewProps = {
  accentColor?: string;
  activeBtnRef: RefObject<HTMLButtonElement>;
  activeRows: DrumRow[];
  allRowsMutedOnPage: boolean;
  changePage: (next: number) => void;
  expandedRows: boolean;
  handleKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  hasHiddenRowsOnPage: boolean;
  hasMicrotiming: boolean;
  hasMutableRowsOnPage: boolean;
  hasPageHeader: boolean;
  hasPagination: boolean;
  hasPendingMuteRows: (targetPage: number, rows: DrumRow[]) => boolean;
  hoveredHiddenRow: { page: number; rowKey: string } | null;
  isPlaybackLoading: boolean;
  isPlayingPattern: boolean;
  isRowHidden: (targetPage: number, rowKey: string) => boolean;
  isRowRevealing: (targetPage: number, rowKey: string) => boolean;
  isRowMutePending: (targetPage: number, rowKey: string) => boolean;
  isRowMuted: (targetPage: number, rowKey: string) => boolean;
  isRowVisuallyMuted: (targetPage: number, rowKey: string) => boolean;
  loopPlayback: boolean;
  masterMuteHovered: boolean;
  mutePendingAnimationName: string;
  onPlayToggle: () => void;
  onRevealToggle: () => void;
  orderedPageRows: DrumRow[][];
  pageDividerSteps: Set<number>[];
  pageIndex: number;
  pageLabels: string[];
  pages: DrumPage[];
  paginationStripRef: RefObject<HTMLDivElement>;
  playback: boolean;
  referenceTotalSteps: number;
  registerStepBorder: (key: string, node: HTMLDivElement | null) => void;
  reveal?: boolean;
  revealRow: (targetPage: number, rowKey: string) => void;
  rootRef: RefObject<HTMLDivElement>;
  setExpandedRows: (expanded: boolean) => void;
  setHoveredHiddenRow: (row: { page: number; rowKey: string } | null) => void;
  setLoopPlayback: (loop: boolean | ((prev: boolean) => boolean)) => void;
  setMasterMuteHovered: (hovered: boolean) => void;
  showHeaderControls: boolean;
  showLayoutToggle: boolean;
  stackedRows: ((index: number) => DrumRow[]) | null;
  toggleAllRowsMuted: (targetPage: number, rows: DrumRow[]) => void;
  toggleRowMute: (targetPage: number, rowKey: string) => void;
};

export type UseDrumPlaybackParams = {
  activeRows: DrumRow[];
  /** Makes what plays the hits. Leave it out for a pattern to look at only. */
  onPlay?: (stop: () => void) => void;
  createPlayer?: () => DrumPlayer;
  clearMuteVisualApplyTimer: () => void;
  clearPlaybackPulses: () => void;
  drumPlayerRef: MutableRefObject<DrumPlayer | null>;
  getMutedRowKeysForPage: (targetPage: number, rowsByPage?: Record<number, Record<string, true>>) => string[];
  isRowMuted: (targetPage: number, rowKey: string) => boolean;
  loopPlaybackRef: MutableRefObject<boolean>;
  mutedRowsByPage: Record<number, Record<string, true>>;
  mutePlaybackPulses: (mutedRowKeys: readonly string[], applyTime: number) => void;
  pageIndex: number;
  pages: DrumPage[];
  playback: boolean;
  setVisuallyMutedRowsByPage: (rowsByPage: Record<number, Record<string, true>>) => void;
  startPlaybackPulses: StartPlaybackPulses;
};
