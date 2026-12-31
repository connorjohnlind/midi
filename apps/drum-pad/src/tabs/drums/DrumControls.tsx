import { Toggle } from "@connorjohnlind/ui";
import { useState } from "react";
import "./controls.css";
import { MixPage } from "../../MixPage.tsx";
import { RhythmPage } from "./pages/RhythmPage.tsx";
import { VaryPage } from "./pages/VaryPage.tsx";
import { WritePage } from "./pages/WritePage.tsx";

const PAGES = { Write: WritePage, Rhythm: RhythmPage, Vary: VaryPage, Mix: MixPage };
type PageName = keyof typeof PAGES;

/** The right card: one page for each part of making a beat. */
export const DrumControls = () => {
  const [name, setName] = useState<PageName>("Write");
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
