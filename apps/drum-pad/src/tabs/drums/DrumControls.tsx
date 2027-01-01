import { createValue } from "@connorjohnlind/midi";
import { Toggle, useValue } from "@connorjohnlind/ui";
import "./controls.css";
import { LinesPage } from "../../LinesPage.tsx";
import { ChaosPage, PatternsPage, ReactPage } from "./living/pages.tsx";

const PAGES = { Patterns: PatternsPage, Chaos: ChaosPage, React: ReactPage, "All lines": LinesPage };
type PageName = keyof typeof PAGES;
/** The page that is open. It stays when you look at another tab. */
const page = createValue<PageName>("Patterns");

/** The right card: four ways of working on the same pattern. */
export const DrumControls = () => {
  const name = useValue(page);
  const Page = PAGES[name];
  return (
    <section className="card half drum-controls" aria-label="Controls">
      <Toggle
        options={Object.keys(PAGES).map((value) => ({ value, label: value }))}
        value={name}
        onValueChange={(next) => page.set(next as PageName)}
        ariaLabel="Page of controls"
        uniformWidth
        fullWidth
      />
      <Page />
    </section>
  );
};
