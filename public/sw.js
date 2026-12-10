const CACHE = "niskaram-v1";
const SHELL = ["/offline.html", "/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Pages are never cached: they hold personal data and must be current.
self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") {
    e.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
  } else if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(
      caches.match(request).then((hit) => hit || fetch(request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)));
        }
        return res;
      })),
    );
  }
});

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* show the generic text below */ }
  e.waitUntil(self.registration.showNotification(m.title || "നിസ്കാരം 40", {
    body: m.body || "",
    icon: "/icon-192.png",
    badge: "/badge.png",
    tag: m.tag,
    renotify: Boolean(m.tag),
    lang: "ml",
    vibrate: [120, 60, 120],
    data: { url: m.url || "/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/", location.origin).href;
  e.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = windows[0];
    if (open) {
      await open.focus().catch(() => {});
      const moved = await open.navigate(url).catch(() => null);
      if (moved) return;
    }
    await self.clients.openWindow(url);
  })());
});

self.addEventListener("pushsubscriptionchange", (e) => {
  e.waitUntil((async () => {
    const options = e.oldSubscription?.options;
    const sub = e.newSubscription || (options && await self.registration.pushManager.subscribe(options));
    if (!sub) return;
    await fetch("/api/push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...sub.toJSON(), old: e.oldSubscription?.endpoint }),
    });
  })());
});
