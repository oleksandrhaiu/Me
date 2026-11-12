// Push-уведомления. Офлайн-кэш появится на этапе 5.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  const { kind, title, body } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: kind,
      renotify: true,
      icon: "/icons/icon-192.png",
      requireInteraction: kind === "session_end",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(([client]) => (client ? client.focus() : self.clients.openWindow("/"))),
  );
});
