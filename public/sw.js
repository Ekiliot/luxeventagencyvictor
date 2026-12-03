/* Service Worker for Cross-Platform Web Push Notifications (Windows, Android, iOS PWA) */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'LUXE AGENCY — Новая заявка!',
    body: 'Получено новое обращение с сайта.',
    url: '/logadmin',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const tag = payload.tag || 'luxe-lead-' + Date.now();
  const options = {
    body: payload.body,
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    tag: tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [250, 120, 250],
    data: {
      url: payload.url || '/logadmin',
    },
  };

  const notifyAndBroadcast = async () => {
    // 1. Broadcast to any open /logadmin window immediately (in-app alert + sound + diagnostics proof)
    try {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        client.postMessage({
          type: 'LUXE_PUSH_RECEIVED',
          payload: payload,
          receivedAt: Date.now(),
        });
      }
    } catch {
      // ignore client broadcast errors
    }

    // 2. Show native OS / Browser notification (with Safari/WebKit minimal fallback)
    try {
      await self.registration.showNotification(payload.title, options);
    } catch {
      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/icon-192.png',
        data: { url: payload.url || '/logadmin' },
      });
    }
  };

  event.waitUntil(notifyAndBroadcast());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/logadmin';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes('/logadmin') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
