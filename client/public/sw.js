/*
 * Service worker للموقع:
 * 1) تنبيهات Web Push (استقبال الإشعار وفتح الصفحة عند الضغط).
 * 2) عمل مؤقت بدون شبكة (PWA) عبر كاش القشرة + آخر بيانات أسعار ناجحة.
 *
 * ملاحظات مهمة:
 * - لا نكاش أبدًا مسارات /api (الأسعار يجب أن تكون حديثة) — فقط آخر استجابة ناجحة
 *   تُخزَّن كخطة احتياطية عند انقطاع الشبكة.
 * - رفع رقم CACHE_VERSION عند تغيير هذه الاستراتيجية لتفريغ الكاش القديم.
 */
const CACHE_VERSION = "v3";
const SHELL_CACHE = `gold-shell-${CACHE_VERSION}`;
const DATA_CACHE = `gold-data-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";
const SHELL_ASSETS = ["/", "/offline.html", "/manifest.webmanifest", "/favicon.svg", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(key => key !== SHELL_CACHE && key !== DATA_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // الأسعار: شبكة أولًا، ونسخة مخزنة عند الفشل فقط
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(DATA_CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) {
            const headers = new Headers(cached.headers);
            headers.set("X-Offline-Replay", "1");
            return new Response(await cached.blob(), { status: 200, headers });
          }
          return new Response(JSON.stringify({ error: "offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          });
        })
    );
    return;
  }

  // التنقل بين الصفحات: شبكة أولًا ثم الصفحة المخزنة ثم صفحة «بدون اتصال»
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
            const copy = fresh.clone();
            caches.open(SHELL_CACHE).then(cache => cache.put("/", copy));
          }
          return fresh;
        } catch {
          return (await caches.match("/")) || (await caches.match(OFFLINE_URL)) || Response.error();
        }
      })()
    );
    return;
  }

  // أصول ثابتة (JS/CSS/خطوط/صور): من الكاش فورًا مع تحديث في الخلفية
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      const network = fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    })()
  );
});

self.addEventListener("push", event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "تنبيه سعر";
  const options = {
    body: payload.body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    dir: "rtl",
    lang: "ar",
    tag: payload.tag || "price-alert",
    data: { url: payload.url || "/#alerts" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
