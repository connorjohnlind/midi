import { Button, useValue } from "@connorjohnlind/ui";
import { Group } from "./Group.tsx";
import { knobsChanged, partsByTab } from "./surface.ts";

/** Mutes the parts of every tab. It is the same page on each of them. */
export const MixPage = () => {
  useValue(knobsChanged);
  const tabs = partsByTab().filter(({ parts }) => parts.length);
  const muted = tabs.flatMap(({ parts }) => parts).filter((part) => part.muted);
  return (
    <div className="groups mix">
      {tabs.map(({ name, label, parts }) => (
        <Group key={name} title={label}>
          <div className="mutes">
            {parts.map((part, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Mute ${part.label}`}
                aria-pressed={part.muted}
                onClick={() => part.setMuted(!part.muted)}
              >
                {part.label}
              </button>
            ))}
          </div>
        </Group>
      ))}
      <Button type="button" variant="ghost" disabled={!muted.length} onClick={() => unmuteAll()}>
        Unmute all
      </Button>
    </div>
  );
};

/** Each change can replace the list, so it is read again every time. */
function unmuteAll() {
  const next = () =>
    partsByTab()
      .flatMap(({ parts }) => parts)
      .find((part) => part.muted);
  for (let part = next(); part; part = next()) part.setMuted(false);
}
