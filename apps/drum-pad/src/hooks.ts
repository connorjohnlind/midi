import type { Player, Sync } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { type RefObject, useLayoutEffect, useEffect, useState, useSyncExternalStore } from "react";
import { opened, type Part } from "./opened.ts";
import { transport } from "./services.ts";

/** Matches the two columns in `app.css`. */
const WIDE = window.matchMedia("(min-width: 800px)");
const onWideChange = (handler: () => void) => {
  WIDE.addEventListener("change", handler);
  return () => WIDE.removeEventListener("change", handler);
};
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

/** Whether the page has its two halves side by side. */
export const useIsWide = () => useSyncExternalStore(onWideChange, () => WIDE.matches);

/** What the page plays in time with now. */
export const useSync = (): Sync =>
  useSyncExternalStore(
    (onChange) => {
      const timer = setInterval(onChange, SYNC_CHECK_MS);
      return () => clearInterval(timer);
    },
    () => transport.sync,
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
