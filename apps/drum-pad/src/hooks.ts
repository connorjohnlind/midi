import type { Player } from "@connorjohnlind/midi/engine";
import { useEffect, useState, useSyncExternalStore } from "react";
import { transport } from "./services.ts";

export const useIsOn = (player: Player): boolean => useSyncExternalStore(player.onChange, () => player.on);

/** The step sounding now, or null while the player is off or nothing plays. */
export const useCurrentStep = (player: Player): number | null => {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      setStep(player.on ? transport.stepAt(performance.now()) : null);
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [player]);
  return step;
};
