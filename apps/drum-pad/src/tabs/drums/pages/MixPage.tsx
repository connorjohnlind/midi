import { Button, useValue } from "@connorjohnlind/ui";
import { Icon, SPEAKER_OFF, SPEAKER_ON } from "../../../components.tsx";
import { knobsChanged, partsOf } from "../../../surface.ts";
import { TAB_OPTIONS } from "../../../tab.ts";

/** Bring parts in and out while the song plays. The same on every tab. */
export const MixPage = () => {
  useValue(knobsChanged);
  const every = () => TAB_OPTIONS.flatMap(({ value }) => partsOf(value));
  return (
    <div className="page mix">
      {TAB_OPTIONS.map(({ value, label }) => (
        <section key={value} aria-label={label}>
          <h2>{label}</h2>
          <div className="mix-parts">
            {partsOf(value).map(({ label: name, muted, setMuted }, i) => (
              <button key={i} type="button" className="mix-line" aria-pressed={!muted} onClick={() => setMuted(!muted)}>
                <Icon path={muted ? SPEAKER_OFF : SPEAKER_ON} />
                {name}
              </button>
            ))}
          </div>
        </section>
      ))}
      <Button
        type="button"
        variant="ghost"
        disabled={every().every(({ muted }) => !muted)}
        onClick={() => every().forEach((_, i) => every()[i].setMuted(false))}
      >
        All on
      </Button>
    </div>
  );
};
