import "@connorjohnlind/ui/theme.css";
import "./app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { openLink, opened } from "./opened.ts";
import { start } from "./services.ts";
import { startSurface } from "./surface.ts";
import { tab } from "./tab.ts";
import { bass } from "./tabs/bass/bass.ts";
import { chords, isEmpty } from "./tabs/chords/chords.ts";
import { melodics } from "./tabs/melodics/melodics.ts";

const isTabEmpty = {
  drums: () => false,
  bass: () => !bass.get().isWritten,
  chords: () => isEmpty(chords.get()),
  melodics: () => melodics.state.get().lines.every(({ melody }) => !melody.notes.length),
};
// The tab from the last visit opens again, unless nothing was written there.
if (isTabEmpty[tab.get()]()) tab.set("drums");
openLink(location.hash);
window.addEventListener("hashchange", () => openLink(location.hash));
// Once a link is kept or closed, reloading the page shows your own pattern.
opened.onChange((link) => link || history.replaceState(null, "", location.pathname + location.search));
start();
startSurface();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
if (import.meta.env.PROD) navigator.serviceWorker?.register("sw.js");
