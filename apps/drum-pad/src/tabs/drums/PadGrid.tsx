import { useValue } from "@connorjohnlind/midi/ui";
import { useEffect, useState } from "react";
import { device } from "../../services.ts";
import { noteOf } from "./drums.ts";
import { Pads } from "./pads.ts";

const PAD_COUNT = 16;
const pads = new Pads(device.sendTo);
device.onLeave(() => pads.releaseAll());

/** Sixteen pads to play by hand. */
export const PadGrid = () => {
  const { output } = useValue(device.state);
  // Which pad each finger or key holds.
  const [held, setHeld] = useState<Record<string, number>>({});

  useEffect(() => {
    const releaseAll = () => {
      pads.releaseAll();
      setHeld({});
    };
    const onHidden = () => document.hidden && releaseAll();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", releaseAll);
    window.addEventListener("blur", releaseAll);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", releaseAll);
      window.removeEventListener("blur", releaseAll);
      pads.releaseAll();
    };
  }, []);

  const press = (key: string, pad: number) => {
    if (output) pads.press(key, { outputId: output.id, ...noteOf(pad) });
    setHeld((now) => ({ ...now, [key]: pad }));
  };
  const release = (key: string) => {
    pads.release(key);
    setHeld(({ [key]: _, ...rest }) => rest);
  };

  return (
    <div className={`card pads${output ? "" : " off"}`} onContextMenu={(event) => event.preventDefault()}>
      {Array.from({ length: PAD_COUNT }, (_, pad) => (
        <button
          key={pad}
          type="button"
          className={Object.values(held).includes(pad) ? "on" : ""}
          aria-label={`Pad ${pad + 1}`}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            press(String(event.pointerId), pad);
          }}
          onPointerUp={(event) => release(String(event.pointerId))}
          onPointerCancel={(event) => release(String(event.pointerId))}
          onLostPointerCapture={(event) => release(String(event.pointerId))}
          onKeyDown={(event) => {
            if (event.repeat || ![" ", "Enter"].includes(event.key)) return;
            event.preventDefault();
            press(`key${pad}`, pad);
          }}
          onKeyUp={() => release(`key${pad}`)}
        >
          {pad + 1}
        </button>
      ))}
    </div>
  );
};
