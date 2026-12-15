// غيّر رقم الإصدار عند كل تحديث للملفات
const CACHE = "daily-production-v7";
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

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(list => list[0] ? list[0].focus() : self.clients.openWindow("./")));
});
