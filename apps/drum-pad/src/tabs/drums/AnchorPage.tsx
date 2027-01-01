import { type Behavior, BEHAVIORS } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { Places } from "../../KnobPanel.tsx";
import { knobsChanged } from "../../surface.ts";
import { Chips } from "./Chips.tsx";
import { anchorKnobs } from "./controls.ts";
import { kit } from "./state.ts";
import { orderNow, setAnchor, setWay, shuffleLines, wayOf, writeOther } from "./writer.ts";

const WAYS: Record<Behavior, { label: string; does: string }> = {
  drive: { label: "Drives", does: "lands where the bar falls" },
  answer: { label: "Answers", does: "comes back at the others" },
  flow: { label: "Flows", does: "runs along" },
  color: { label: "Colors", does: "turns up where little happens" },
  keep: { label: "Stays", does: "keeps what it plays, and the others fit around it" },
};

/** Who fits around whom, and how far each one goes. */
export const AnchorPage = () => {
  useValue(knobsChanged);
  const now = useValue(kit);
  const { parts, chosen } = now;
  const way = wayOf(parts[chosen], chosen);
  const isAnchor = orderNow(now)[0] === chosen;
  const track = `Track ${parts[chosen].pad + 1}`;
  return (
    <div className="page">
      <Chips
        label={`How ${track} moves`}
        columns={BEHAVIORS.length}
        options={BEHAVIORS.map((value) => ({ value, label: WAYS[value].label }))}
        value={way}
        onChoose={(next) => setWay(chosen, next as Behavior)}
      />
      <p className="page-note">
        {track} {WAYS[way].does}.
      </p>
      <Places knobs={anchorKnobs()} name="anchor" />
      <div className="page-row">
        <Button type="button" aria-pressed={isAnchor} disabled={isAnchor} onClick={() => setAnchor(chosen)}>
          {isAnchor ? `${track} is the anchor` : `Anchor ${track.toLowerCase()}`}
        </Button>
        <Button type="button" variant="ghost" onClick={shuffleLines}>
          Shuffle
        </Button>
        <Button type="button" variant="ghost" onClick={writeOther}>
          New beat
        </Button>
      </div>
    </div>
  );
};
