// Recebe os avisos com o app fechado. Não guarda páginas nem dados.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Sem texto legível, mostra o aviso padrão abaixo
  }
  event.waitUntil(
    self.registration.showNotification(message.title ?? "vyk", {
      body: message.body ?? "Abra o app para ver.",
      icon: "/icon-192.png?v=2",
      badge: "/badge-96.png",
      tag: message.tag,
      data: { url: message.url ?? "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window" });
      const open = windows[0];
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url);
    })()
  );
});
