import { Toggle } from "@connorjohnlind/ui";
import { useState } from "react";
import "./controls.css";
import { LinesPage as AllLinesPage } from "../../LinesPage.tsx";
import { EvolvePage, ReactPage, TimePage } from "./living/pages.tsx";

const PAGES = { Evolve: EvolvePage, React: ReactPage, Time: TimePage, "All lines": AllLinesPage };
type PageName = keyof typeof PAGES;

/** The right card: how the beat behaves, how its lines hear each other, and what happens to all of them at once. */
export const DrumControls = () => {
  const [name, setName] = useState<PageName>("Evolve");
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
