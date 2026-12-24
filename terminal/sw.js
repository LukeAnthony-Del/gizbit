const CACHE = "gizbit-terminal-v112";
const ASSETS = [
  "./",
  "index.html",
  "styles.css",
  "app.js",
  "../link.js",
  "../vendor/firebase-app-compat.js",
  "../vendor/firebase-auth-compat.js",
  "../vendor/firebase-database-compat.js",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "../gov-tax.png",
  "../gov-safe.png",
  "tax-drop.png",
  "sign-pen.png",
  "success.mp3",
  "vault-lock.mp3",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(self.registration.showNotification(data.title || "Gizbit Terminal", {
    body: data.body || data.message || "Open Gizbit Terminal to see the latest amounts.",
    tag: data.id || "gizbit-terminal-push",
    data: { id: data.id || "" },
  }));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;
  // The Firebase files are large and only change with a new cache name, so the saved copy is served first.
  if (url.pathname.includes("/vendor/")) {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((saved) => saved || fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }))
    );
    return;
  }
  const freshUrl = new URL(event.request.url);
  freshUrl.searchParams.set("gv", "78");
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    const network = fetch(new Request(freshUrl, { cache: "no-store" })).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
      }
      return response;
    });
    if (!cached) {
      try {
        return await network;
      } catch {
        return caches.match("./");
      }
    }
    try {
      const fresh = await Promise.race([
        network,
        new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), 2500)),
      ]);
      if (fresh && fresh.ok) return fresh;
    } catch {
      /* Keep the saved Terminal shell if the network stalls. */
    }
    network.catch(() => {});
    return cached;
  })());
});
