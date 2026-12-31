import "@connorjohnlind/ui/theme.css";
import "./app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { openLink, opened } from "./opened.ts";
import { start } from "./services.ts";
import { startSurface } from "./surface.ts";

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
