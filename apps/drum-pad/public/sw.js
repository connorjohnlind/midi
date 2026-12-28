// Keeps a copy of the page on the phone, so it opens without a connection.
const CACHE = "drum-pad";
const FILES = [
  "index.html",
  "style.css",
  "main.js",
  "pads.js",
  "midi-port.js",
  "clock.js",
  "engine.js",
  "sequencer.js",
  "sequencer-view.js",
  "knob.js",
  "timing.js",
  "fonts/Selawik-Regular.woff2",
  "fonts/Selawik-Semibold.woff2",
  "manifest.webmanifest",
  "favicon.svg",
  "icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // The preview page and its videos need a connection.
  if (new URL(event.request.url).pathname.startsWith("/preview")) return;
  event.respondWith(
    // Checks for a newer copy each time, so an update never mixes old and new files.
    fetch(event.request, { cache: "no-cache" })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(event.request, copy)));
        }
        return response;
      })
      .catch(async () => {
        const key = event.request.mode === "navigate" ? "index.html" : event.request;
        return (await caches.match(key)) ?? Response.error();
      }),
  );
});
