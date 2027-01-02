import { type Behavior, BEHAVIORS } from "@connorjohnlind/midi";
import { Button, useValue } from "@connorjohnlind/ui";
import { Places } from "../../KnobPanel.tsx";
import { knobsChanged } from "../../surface.ts";
import { Chips } from "./Chips.tsx";
import { anchorKnobs } from "./controls.ts";
import { kit } from "./state.ts";
import { orderNow, setAnchor, setWay, shuffleLines, wayOf, writeOther } from "./writer.ts";

const WAYS: Record<Behavior, string> = {
  drive: "Drives",
  answer: "Answers",
  flow: "Flows",
  color: "Colors",
  chase: "Chases",
  gaps: "Gaps",
  pulse: "Pulses",
  burst: "Bursts",
  keep: "Stays",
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
        columns={5}
        wideColumns={BEHAVIORS.length}
        options={BEHAVIORS.map((value) => ({ value, label: WAYS[value] }))}
        value={way}
        onChoose={(next) => setWay(chosen, next as Behavior)}
      />
      <Places knobs={anchorKnobs()} name="anchor" />
      <div className="page-row">
        <Button type="button" aria-pressed={isAnchor} disabled={isAnchor} onClick={() => setAnchor(chosen)}>
          Make anchor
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
