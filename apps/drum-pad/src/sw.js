// Keeps a copy of the page on the phone, so it opens without a connection. The build fills in both values.
// The sounds are large, so they are kept once the page asks for them.
const FILES = self.__FILES__;
const CACHE = `midi-${self.__VERSION__}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const clear = async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  };
  event.waitUntil(clear());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.url.endsWith(".flac")) {
    event.respondWith(keepSound(event.request));
    return;
  }
  event.respondWith(
    // Checks for a newer copy each time, so an update never mixes old and new files.
    fetch(event.request, { cache: "no-cache" }).catch(async () => {
      const key = event.request.mode === "navigate" ? "index.html" : event.request;
      return (await caches.match(key, { ignoreVary: true })) ?? Response.error();
    }),
  );
});

// A sound that changes gets another name, so a copy is always current.
async function keepSound(request) {
  const kept = await caches.match(request, { ignoreVary: true });
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    caches
      .open(CACHE)
      .then((cache) => cache.put(request, copy))
      .catch(() => {});
  }
  return response;
}
