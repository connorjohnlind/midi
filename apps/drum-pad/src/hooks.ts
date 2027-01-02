import type { Player, Sync } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { type RefObject, useLayoutEffect, useEffect, useState, useSyncExternalStore } from "react";
import { opened, type Part } from "./opened.ts";
import { transport } from "./services.ts";

/** A hook for whether the window matches a query. */
function createMediaHook(query: string) {
  const media = window.matchMedia(query);
  const onChange = (handler: () => void) => {
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  };
  return () => useSyncExternalStore(onChange, () => media.matches);
}
const SYNC_CHECK_MS = 250;

export const useIsOn = (player: Player): boolean => useSyncExternalStore(player.onChange, () => player.on);

/** The step that is heard, or null when nothing plays or it isn't wanted. */
export const useSongStep = (wanted: boolean, every = 1): number | null => {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const now = wanted ? transport.stepAt(performance.now()) : null;
      setStep(now === null ? null : now - (now % every));
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [wanted, every]);
  return step;
};

/** Whether the page has its two halves side by side, as in `app.css`. */
export const useIsWide = createMediaHook("(min-width: 800px)");
/** Whether the two halves are under each other on a screen for fingers, as on a phone. */
export const useIsTouch = createMediaHook("(max-width: 799.98px) and (pointer: coarse)");
/** Whether the page is as narrow as the smallest phones. */
export const useIsSmall = createMediaHook("(max-width: 379.98px)");

/** What the page plays in time with now. */
export const useSync = (): Sync =>
  useSyncExternalStore(
    (onChange) => {
      const timer = setInterval(onChange, SYNC_CHECK_MS);
      return () => clearInterval(timer);
    },
    () => transport.sync,
  );

/** The tempo of a box that sends a clock, or null. */
export const useBoxBpm = (): number | null =>
  useSyncExternalStore(
    (onChange) => {
      const timer = setInterval(onChange, SYNC_CHECK_MS);
      return () => clearInterval(timer);
    },
    () => transport.boxBpm,
  );

/** Whether a tab shows what a link brought. */
export const useIsFromLink = (part: Part) => {
  const link = useValue(opened);
  return link !== null && "parts" in link && link.parts.includes(part);
};

export const FIRST_WIDTH = 335;
export const useWidth = (ref: RefObject<Element | null>) => useSize(ref, "width", FIRST_WIDTH);
/** One side of an element in whole pixels, and `first` until it is known. */
export function useSize(ref: RefObject<Element | null>, side: "width" | "height", first: number) {
  const [size, setSize] = useState(first);
  useLayoutEffect(() => {
    const measure = () => setSize(Math.round(ref.current!.getBoundingClientRect()[side]) || first);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return size;
}
