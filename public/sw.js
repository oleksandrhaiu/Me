// Push-уведомления и офлайн-копия экранов.
const CACHE = "me-v7";
const PAGES = ["/", "/focus", "/sleep", "/games", "/me", "/progress", "/settings"];
const MAX_ENTRIES = 250;
// При разработке файлы меняются, не меняя имени, и кэш отдавал бы старые.
const DEVELOPMENT = self.location.hostname === "localhost";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

// Сохраняет экран вместе со скриптами и стилями, без которых он не оживёт.
async function cachePage(path, response) {
  if (!response.ok || response.redirected) return;
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  await cache.put(path, response);
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g));
  await Promise.allSettled(
    [...assets].map(async (asset) => (await cache.match(asset)) || cache.add(asset)),
  );
  // Файлы прошлых сборок вытесняются, начиная с самых старых.
  const keys = await cache.keys();
  const old = keys.filter((request) => !PAGES.includes(new URL(request.url).pathname));
  for (const request of old.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) {
    await cache.delete(request);
  }
}

async function openPage(event, path) {
  try {
    const response = await fetch(event.request);
    // Прошлые месяцы календаря не сохраняем: офлайн откроется текущий.
    if (response.ok && !response.redirected && !new URL(event.request.url).search) {
      event.waitUntil(
        (async () => {
          await cachePage(path, response.clone());
          // Остальные экраны сохраняем заранее: офлайн их уже не открыть впервые.
          const cache = await caches.open(CACHE);
          for (const page of PAGES) {
            if (!(await cache.match(page))) await cachePage(page, await fetch(page));
          }
        })().catch(() => {}),
      );
    }
    return response;
  } catch (error) {
    const cached = await caches.match(path);
    if (cached) return cached;
    throw error;
  }
}

async function openAsset(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (DEVELOPMENT) return;
  if (request.mode === "navigate" && PAGES.includes(url.pathname)) {
    event.respondWith(openPage(event, url.pathname));
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(openAsset(request));
  }
});

self.addEventListener("push", (event) => {
  const { kind, title, body, url = "/" } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: kind,
      renotify: true,
      icon: "/icons/icon-192.png",
      requireInteraction: kind === "session_end",
      data: { url },
    }),
  );
});

// Браузер сменил адрес доставки: сообщаем серверу новый, иначе уведомления тихо прекратятся.
self.addEventListener("pushsubscriptionchange", (event) => {
  const options = event.oldSubscription?.options;
  event.waitUntil(
    (async () => {
      const fresh =
        event.newSubscription ??
        (options && (await self.registration.pushManager.subscribe(options)));
      if (!fresh) return;
      await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fresh),
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? "/";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(([client]) => {
        if (!client) return self.clients.openWindow(url);
        // Обычное уведомление просто возвращает в приложение, с адресом — открывает нужный экран.
        if (url !== "/") void client.navigate(url).catch(() => {});
        return client.focus();
      }),
  );
});
