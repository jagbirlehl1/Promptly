/* Shell cache + honest offline: API calls are not masked as HTML (FR-041, BASE-SPEC). */
const CACHE = "promptly-shell-v1";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/favicon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

function isApiRequest(url) {
  const p = url.pathname;
  return p.startsWith("/v1") || p === "/health" || p === "/metrics";
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  if (isApiRequest(url)) {
    e.respondWith(
      fetch(e.request).catch(() => {
        return new Response(
          JSON.stringify({
            code: "OFFLINE",
            message: "You appear to be offline. Reconnect and try again.",
            recoveryHint: "Check your network, then retry.",
          }),
          {
            status: 503,
            headers: { "Content-Type": "application/json" },
          },
        );
      }),
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).catch(() => {
        if (e.request.mode === "navigate") {
          return caches.match("/index.html").then((page) => {
            if (page) return page;
            return new Response("Offline — cached shell unavailable.", {
              status: 503,
              statusText: "Service Unavailable",
            });
          });
        }
        return new Response("Offline", { status: 503, statusText: "Service Unavailable" });
      });
    }),
  );
});
