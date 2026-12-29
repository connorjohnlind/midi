import type { Player } from "@connorjohnlind/midi";
import { useValue } from "@connorjohnlind/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { opened, type Part } from "./opened.ts";
import { transport } from "./services.ts";

export const useIsOn = (player: Player): boolean => useSyncExternalStore(player.onChange, () => player.on);

/** The step sounding now, or null while the player is off or nothing plays. */
export const useCurrentStep = (player: Player): number | null => useSongStep(useIsOn(player));

/** The step the song is on, or null when nothing plays or it isn't wanted. */
export const useSongStep = (wanted: boolean): number | null => {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      setStep(wanted ? transport.stepAt(performance.now()) : null);
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [wanted]);
  return step;
};

/** Whether a tab shows what a link brought. */
export const useIsFromLink = (part: Part) => {
  const link = useValue(opened);
  return link !== null && "parts" in link && link.parts.includes(part);
};
