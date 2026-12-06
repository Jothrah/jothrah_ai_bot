const CACHE_NAME = "jothrah-admin-pwa-v6";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  return;
});

self.addEventListener("push", (event) => {
  let data = {
    title: "محادثة جديدة في جذرة",
    body: "افتح لوحة المحادثات للرد.",
    url: "/admin/conversations"
  };

  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {}

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/app-192.png",
      badge: "/icons/app-192.png",
      data: {
        url: data.url || "/admin/conversations"
      }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const raw = event.notification.data?.url || "/admin/conversations";
  const url = new URL(raw, self.location.origin).href;

  event.waitUntil(
    // نحفظ الرابط المطلوب: الصفحة تقراه أول ما تفتح أو ترجع للواجهة (أضمن طريقة على الآيفون)
    caches.open("jothrah-nav")
      .then((c) => c.put("/__pending_open", new Response(JSON.stringify({ url, at: Date.now() }))))
      .catch(() => {})
      .then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true }))
      .then((clients) => {
      // التطبيق مفتوح: نطلب من الصفحة تنتقل للمحادثة/الطلب نفسه (أضمن على الآيفون من navigate)
      const client = clients.find((c) => c.url.startsWith(self.location.origin + "/admin")) || clients[0];
      if (client) {
        client.postMessage({ type: "jothrah-open", url });
        return client.focus ? client.focus().catch(() => {}) : undefined;
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
