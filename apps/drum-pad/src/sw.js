// Keeps a copy of the page on the phone, so it opens without a connection. The build fills in both values.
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
  const { pathname } = new URL(event.request.url);
  // The preview page and its videos need a connection.
  if (event.request.method !== "GET" || pathname.startsWith("/preview")) return;
  event.respondWith(
    // Checks for a newer copy each time, so an update never mixes old and new files.
    fetch(event.request, { cache: "no-cache" }).catch(async () => {
      const key = event.request.mode === "navigate" ? "index.html" : event.request;
      return (await caches.match(key, { ignoreVary: true })) ?? Response.error();
    }),
  );
});
