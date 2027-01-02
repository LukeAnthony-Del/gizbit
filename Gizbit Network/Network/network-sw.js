// Shell cache only — never touch localStorage / IndexedDB / account data.
const SHELL = "201";
const CACHE = `gizbit-v${SHELL}`;
const ASSETS = [
  "./",
  "network.html",
  "network.css",
  "network.js",
  "network-features.js",
  "network-updates.js",
  "network-more.js",
  "network-link.js",
  "vendor/network-firebase-app-compat.js",
  "vendor/network-firebase-auth-compat.js",
  "vendor/network-firebase-database-compat.js",
  "network-manifest.json",
  "network-icon-192.png",
  "network-icon-512.png",
  "network-apple-touch-icon.png",
  "network-sign-pen.png",
  "network-mark-in.png",
  "network-mark-out.png",
  "fonts/network-outfit-latin.woff2",
  "network-success.mp3",
  "network-ringtone.mp3",
  "network-cash-in.mp3",
  "network-tax-stamp.mp3",
  "network-vault-lock.mp3",
  "network-session-bell.mp3",
  "network-low-balance.mp3",
  "network-tab-sessions.png",
  "network-tab-documents.png",
  "network-casino-tab.png",
  "network-gov-funds.png",
  "network-gov-tax.png",
  "network-gov-safe.png",
  "network-gov-law.png",
  "network-birthday-cake.png",
];

async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.all(ASSETS.map(async (asset) => {
    try {
      // Bypass HTTP cache so install never seals in a stale shell.
      const response = await fetch(asset, { cache: "no-store" });
      if (response.ok) await cache.put(asset, response.clone());
    } catch {
      /* One missing asset must not block the new worker. */
    }
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    clients.forEach((client) => {
      client.postMessage({ type: "gizbit-sw-updated", shell: SHELL });
    });
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Gizbit Network";
  const body = data.body || data.message || "Open Gizbit Network to see the latest amounts.";
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag: data.id || "gizbit-push",
    data: { id: data.id || "" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const id = event.notification.data && event.notification.data.id ? event.notification.data.id : "";
  const target = new URL(`./?tab=requests&request=${encodeURIComponent(id)}`, self.registration.scope).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of all) {
      const path = new URL(client.url).pathname;
      if (path.includes("/terminal")) continue;
      client.postMessage({ type: "open-request", id });
      if (client.focus) await client.focus();
      return;
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;

  // The Firebase files are large and only change with a new shell number, so the saved copy is served first.
  if (url.pathname.includes("/vendor/")) {
    event.respondWith((async () => {
      const saved = await caches.match(event.request, { ignoreSearch: true });
      if (saved) return saved;
      const response = await fetch(event.request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE);
        cache.put(event.request, response.clone()).catch(() => {});
      }
      return response;
    })());
    return;
  }

  // Prefer a fresh shell, but a slow or hung network must fall back to the saved copy.
  // Waiting forever is what left phones on the empty "still loading" screen.
  event.respondWith((async () => {
    const cached = (await caches.match(event.request, { ignoreSearch: true }))
      || (await caches.match(url.pathname, { ignoreSearch: true }));
    const network = fetch(event.request, { cache: "no-store" }).then(async (response) => {
      if (response && response.ok) {
        const cache = await caches.open(CACHE);
        cache.put(event.request, response.clone()).catch(() => {});
      }
      return response;
    });
    if (!cached) {
      try {
        return await network;
      } catch {
        return (await caches.match("./")) || Response.error();
      }
    }
    try {
      // App files get longer so a slow GitHub Pages fetch does not leave the phone on yesterday's code.
      const shellFile = /(?:^|\/)(?:network\.js|network-link\.js|network-sw\.js|network\.html)?$/.test(url.pathname);
      const fresh = await Promise.race([
        network,
        new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), shellFile ? 8000 : 2500)),
      ]);
      if (fresh && fresh.ok) return fresh;
    } catch {
      /* Use the saved shell so the phone can still open with its balances. */
    }
    network.catch(() => {});
    return cached;
  })());
});
