// غيّر رقم الإصدار عند كل تحديث للملفات
const CACHE = "daily-production-v9";
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
const LOCAL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
const REMOTE = [FB + "firebase-app.js", FB + "firebase-auth.js", FB + "firebase-firestore.js", "https://cdn.tailwindcss.com/"];
const HOSTS = ["www.gstatic.com", "cdn.tailwindcss.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(LOCAL);
  await Promise.allSettled(REMOTE.map(async url => {
    const mode = url.startsWith(FB) ? "cors" : "no-cors";
    await cache.put(url, await fetch(url, { mode }));
  }));
  await self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  const local = url.origin === location.origin;
  // طلبات قاعدة البيانات والدخول تمر دون تدخل
  if (req.method !== "GET" || (!local && !HOSTS.includes(url.hostname))) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: local });
    if (!local && cached) return cached;
    try {
      const res = await fetch(req);
      if (res.ok || res.type === "opaque") await cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (cached) return cached;
      if (req.mode === "navigate") return cache.match("index.html");
      throw err;
    }
  })());
});

// إشعار فوري من الخادم (يصل والتطبيق مغلق)
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "إشعار", body: e.data ? e.data.text() : "" }; }
  e.waitUntil((async () => {
    // إن كان التطبيق مفتوحاً أمام العامل فالتنبيه داخله يكفي
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = list.filter(c => c.visibilityState === "visible");
    if (open.length) { open.forEach(c => c.postMessage({ type: "push", title: d.title || "", body: d.body || "" })); return; }
    await self.registration.showNotification(d.title || "معمل البرنس", {
      body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", tag: d.tag || "job", renotify: true,
      requireInteraction: true, vibrate: [300, 150, 300, 150, 600], silent: false, data: { url: d.url || "./" }
    });
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => list[0] ? list[0].focus() : self.clients.openWindow(url)));
});
