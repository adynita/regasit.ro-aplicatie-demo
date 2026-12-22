// Afișează notificările, inclusiv când site-ul e închis. Nu păstrează nimic offline.
self.addEventListener("push", (e) => {
  let n = {};
  try {
    n = e.data.json();
  } catch {}
  e.waitUntil(
    self.registration.showNotification(n.title || "regasit.ro", {
      body: n.body || "Ai noutăți pe site.",
      tag: n.tag,
      renotify: !!n.tag,
      icon: "icon-192.png",
      data: n.view || "anunturi",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL("./#" + e.notification.data, self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (all) => {
      const open = all.find((c) => c.url.startsWith(self.registration.scope));
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      open.postMessage({ view: e.notification.data });
    }),
  );
});
