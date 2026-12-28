import { useCallback, useRef } from "react";
import { PULSE_ATTACK_MS, PULSE_HOLD_MS, PULSE_RELEASE_MS } from "../CONSTANTS.ts";
import type { PlaybackHit } from "../types.ts";

type PulseState = {
  hitsByKey: Map<string, PlaybackHit>;
  durationMs: number;
  name: string;
  performanceTime: number;
  loop: boolean;
};

const applyPulseToNode = (node: HTMLDivElement, hit: PlaybackHit, state: PulseState, elapsedMs: number) => {
  const delayMs = hit.pulseTime * 1000 - elapsedMs;
  node.style.setProperty("--drums-pulse-scale", hit.velocity === "ghost" ? "1.3" : "1.2");
  node.style.animationName = state.name;
  node.style.animationDuration = `${state.durationMs}ms`;
  node.style.animationDelay = `${delayMs}ms`;
  node.style.animationDirection = "normal";
  node.style.animationFillMode = "none";
  node.style.animationIterationCount = state.loop ? "infinite" : "1";
  node.style.animationPlayState = "running";
  node.style.animationTimingFunction = "cubic-bezier(0.45, 0, 0.2, 1)";
  node.style.willChange = "transform";
};

export const useDrumPulseAnimation = () => {
  const stepBorderRefs = useRef(new Map<string, HTMLDivElement>());
  const pulseAnimationNameRef = useRef(`drums-pulse-${Math.random().toString(36).slice(2)}`);
  const pulseStyleElementRef = useRef<HTMLStyleElement | null>(null);
  const pulseStateRef = useRef<PulseState | null>(null);

  const clearPlaybackPulses = useCallback(() => {
    pulseStateRef.current = null;
    stepBorderRefs.current.forEach((node) => {
      node.style.removeProperty("animation");
      node.style.removeProperty("animation-delay");
      node.style.removeProperty("animation-direction");
      node.style.removeProperty("animation-duration");
      node.style.removeProperty("animation-fill-mode");
      node.style.removeProperty("animation-iteration-count");
      node.style.removeProperty("animation-name");
      node.style.removeProperty("animation-play-state");
      node.style.removeProperty("animation-timing-function");
      node.style.removeProperty("--drums-pulse-scale");
      node.style.removeProperty("will-change");
    });
    pulseStyleElementRef.current?.remove();
    pulseStyleElementRef.current = null;
  }, []);

  const registerStepBorder = useCallback((key: string, node: HTMLDivElement | null) => {
    if (!node) {
      stepBorderRefs.current.delete(key);
      return;
    }
    stepBorderRefs.current.set(key, node);
    const state = pulseStateRef.current;
    if (!state) return;
    if (node.style.animationName === state.name) return;
    const hit = state.hitsByKey.get(key);
    if (!hit) return;
    const elapsedMs = Math.max(0, performance.now() - state.performanceTime);
    applyPulseToNode(node, hit, state, elapsedMs);
  }, []);

  const ensurePulseKeyframes = useCallback((durationMs: number): string => {
    const name = pulseAnimationNameRef.current;
    const peakPct = Math.min(45, (PULSE_ATTACK_MS / durationMs) * 100);
    const releasePct = Math.min(95, ((PULSE_ATTACK_MS + PULSE_HOLD_MS + PULSE_RELEASE_MS) / durationMs) * 100);
    const css = `@keyframes ${name}{0%{transform:scale(1)}${peakPct}%{transform:scale(var(--drums-pulse-scale,1.2))}${releasePct}%{transform:scale(1)}100%{transform:scale(1)}}`;

    if (!pulseStyleElementRef.current) {
      pulseStyleElementRef.current = document.createElement("style");
      document.head.appendChild(pulseStyleElementRef.current);
    }
    pulseStyleElementRef.current.textContent = css;
    return name;
  }, []);

  const startPlaybackPulses = useCallback(
    (hits: PlaybackHit[], duration: number, performanceTime: number, loop: boolean) => {
      clearPlaybackPulses();
      const hitsByKey = new Map<string, PlaybackHit>();
      hits
        .filter((hit) => hit.audible)
        .forEach((hit) => {
          if (!hitsByKey.has(hit.pulseKey)) {
            hitsByKey.set(hit.pulseKey, hit);
          }
        });
      if (hitsByKey.size === 0) return;

      const durationMs = Math.max(1, duration * 1000);
      const name = ensurePulseKeyframes(durationMs);
      const state: PulseState = {
        hitsByKey,
        durationMs,
        name,
        performanceTime,
        loop,
      };
      pulseStateRef.current = state;

      const elapsedMs = Math.max(0, performance.now() - performanceTime);
      hitsByKey.forEach((hit, key) => {
        const node = stepBorderRefs.current.get(key);
        if (!node) return;
        applyPulseToNode(node, hit, state, elapsedMs);
      });
    },
    [clearPlaybackPulses, ensurePulseKeyframes],
  );

  return {
    clearPlaybackPulses,
    registerStepBorder,
    startPlaybackPulses,
  };
};
