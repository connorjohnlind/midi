import { Toggle } from "@connorjohnlind/ui";
import { useState } from "react";
import "./controls.css";
import { LinesPage } from "../../LinesPage.tsx";
import { ChaosPage, PatternsPage, ReactPage } from "./living/pages.tsx";

const PAGES = { Patterns: PatternsPage, Chaos: ChaosPage, React: ReactPage, "All lines": LinesPage };
type PageName = keyof typeof PAGES;

/** The right card: four ways of working on the same pattern. */
export const DrumControls = () => {
  const [name, setName] = useState<PageName>("Patterns");
  const Page = PAGES[name];
  return (
    <section className="card half drum-controls" aria-label="Controls">
      <Toggle
        options={Object.keys(PAGES).map((value) => ({ value, label: value }))}
        value={name}
        onValueChange={(next) => setName(next as PageName)}
        ariaLabel="Page of controls"
        uniformWidth
        fullWidth
      />
      <Page />
    </section>
  );
};
