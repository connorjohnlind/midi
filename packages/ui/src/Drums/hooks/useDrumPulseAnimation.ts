import { useCallback, useRef } from "react";
import {
  PULSE_ATTACK_MS,
  PULSE_HOLD_MS,
  PULSE_RELEASE_MS,
  PULSE_SYNC_INTERVAL_MS,
  PULSE_SYNC_TOLERANCE_MS,
} from "../CONSTANTS.ts";
import type { PlaybackHit, StartPlaybackPulses } from "../types.ts";
import { changePulseWindow, getMuteCycle, getPulseStart, type PulseWindow } from "../utils/index.ts";

type PulseState = {
  hitsByKey: Map<string, PlaybackHit>;
  windows: Map<string, PulseWindow>;
  animations: Map<string, { node: HTMLDivElement; animation: Animation; from: number }>;
  durationMs: number;
  /** When cycle 0 is heard, on the clock of `performance.now()`. */
  cycleStart: number;
  loop: boolean;
  syncTimer: ReturnType<typeof setInterval>;
};

const getPulseKeyframes = (hit: PlaybackHit, durationMs: number): Keyframe[] => {
  const easing = "cubic-bezier(0.45, 0, 0.2, 1)";
  const rest = { transform: "scale(1)", easing };
  return [
    { ...rest, offset: 0 },
    {
      transform: `scale(${hit.velocity === "ghost" ? 1.3 : 1.2})`,
      easing,
      offset: Math.min(0.45, PULSE_ATTACK_MS / durationMs),
    },
    { ...rest, offset: Math.min(0.95, (PULSE_ATTACK_MS + PULSE_HOLD_MS + PULSE_RELEASE_MS) / durationMs) },
    { ...rest, offset: 1 },
  ];
};

/**
 * Pulses each step as its hit is heard. Every pulse is given its start time on the player's clock, never
 * left to start when the browser first draws it, so a step drawn late is still in time with the others.
 */
export const useDrumPulseAnimation = () => {
  const stepBorderRefs = useRef(new Map<string, HTMLDivElement>());
  const pulseStateRef = useRef<PulseState | null>(null);

  const clearPlaybackPulses = useCallback(() => {
    const state = pulseStateRef.current;
    if (!state) return;
    pulseStateRef.current = null;
    clearInterval(state.syncTimer);
    state.animations.forEach(({ animation }) => animation.cancel());
  }, []);

  const drawPulse = useCallback((state: PulseState, key: string) => {
    state.animations.get(key)?.animation.cancel();
    state.animations.delete(key);
    const node = stepBorderRefs.current.get(key);
    const hit = state.hitsByKey.get(key);
    const window = hit && state.windows.get(hit.rowKey);
    if (!node || !window || window.until <= window.from) return;

    const animation = node.animate(getPulseKeyframes(hit, state.durationMs), {
      duration: state.durationMs,
      iterations: window.until - window.from,
    });
    animation.startTime = getPulseStart(state.cycleStart, hit.time, state.durationMs, window.from);
    state.animations.set(key, { node, animation, from: window.from });
  }, []);

  const registerStepBorder = useCallback(
    (key: string, node: HTMLDivElement | null) => {
      if (!node) {
        stepBorderRefs.current.delete(key);
        return;
      }
      stepBorderRefs.current.set(key, node);
      const state = pulseStateRef.current;
      if (state && state.animations.get(key)?.node !== node) drawPulse(state, key);
    },
    [drawPulse],
  );

  const startPlaybackPulses = useCallback<StartPlaybackPulses>(
    ({ hits, duration, performanceTime, loop, mutedRowKeys, getStartTime }) => {
      clearPlaybackPulses();
      const hitsByKey = new Map<string, PlaybackHit>();
      const windows = new Map<string, PulseWindow>();
      hits
        .filter((hit) => hit.audible)
        .forEach((hit) => {
          if (!hitsByKey.has(hit.pulseKey)) hitsByKey.set(hit.pulseKey, hit);
          if (!mutedRowKeys.includes(hit.rowKey)) windows.set(hit.rowKey, { from: 0, until: loop ? Infinity : 1 });
        });
      if (hitsByKey.size === 0) return;

      const durationMs = Math.max(1, duration * 1000);
      const sync = () => {
        const cycleStart = getStartTime?.();
        if (cycleStart == null || Math.abs(cycleStart - state.cycleStart) < PULSE_SYNC_TOLERANCE_MS) return;
        state.cycleStart = cycleStart;
        state.animations.forEach(({ animation, from }, key) => {
          animation.startTime = getPulseStart(cycleStart, hitsByKey.get(key)!.time, durationMs, from);
        });
      };
      const state: PulseState = {
        hitsByKey,
        windows,
        animations: new Map(),
        durationMs,
        cycleStart: getStartTime?.() ?? performanceTime,
        loop,
        syncTimer: setInterval(sync, PULSE_SYNC_INTERVAL_MS),
      };
      pulseStateRef.current = state;
      hitsByKey.forEach((_, key) => drawPulse(state, key));
    },
    [clearPlaybackPulses, drawPulse],
  );

  /** Stops the pulses of muted rows, and brings back the rest, in the cycle that starts at `applyTime`. */
  const mutePlaybackPulses = useCallback(
    (mutedRowKeys: readonly string[], applyTime: number) => {
      const state = pulseStateRef.current;
      if (!state) return;
      const cycle = getMuteCycle(applyTime, state.cycleStart, state.durationMs, state.loop);
      const changed = new Set<string>();
      new Set([...state.hitsByKey.values()].map((hit) => hit.rowKey)).forEach((rowKey) => {
        const current = state.windows.get(rowKey);
        const next = changePulseWindow(current, mutedRowKeys.includes(rowKey), cycle, state.loop ? Infinity : 1);
        if (!next || (next.from === current?.from && next.until === current.until)) return;
        state.windows.set(rowKey, next);
        changed.add(rowKey);
      });
      state.hitsByKey.forEach((hit, key) => changed.has(hit.rowKey) && drawPulse(state, key));
    },
    [drawPulse],
  );

  return {
    clearPlaybackPulses,
    mutePlaybackPulses,
    registerStepBorder,
    startPlaybackPulses,
  };
};
