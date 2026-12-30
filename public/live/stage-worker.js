// Store one generic, data-free document. Never cache admin HTML, API replies,
// lyrics pages, media or audience data. Only handle a full stage navigation.
const bucket = "maxupport-stage-shell-v1";
const fallback = "/live/stage-offline.html";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(bucket);
      await cache.add(new Request(fallback, { cache: "reload" }));
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.mode !== "navigate" ||
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname !== "/live/stage"
  )
    return;
  event.respondWith(
    (async () => {
      try {
        // A real HTTP response (including a login page) always wins.
        return await fetch(request);
      } catch {
        const cached = await (await caches.open(bucket)).match(fallback);
        return cached || Response.error();
      }
    })(),
  );
});
