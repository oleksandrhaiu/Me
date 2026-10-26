// Пустой service worker. Push появится на этапе 3, офлайн-кэш на этапе 5.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
