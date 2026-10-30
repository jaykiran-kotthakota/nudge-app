// Service worker for closed-tab reminders. FCM delivers a standard Web Push payload, so no SDK is needed here.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    return;
  }
  const n = payload.notification || {};
  const data = payload.data || {};
  const key = n.tag || data.key;
  // A tab that's open already showed this alert with the same tag; showing again just replaces it.
  event.waitUntil(self.registration.showNotification(n.title || data.title || 'Nudge', {
    body: n.body || data.body || '',
    tag: key,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    requireInteraction: !!n.requireInteraction,
    data: { key, url: (payload.fcmOptions && payload.fcmOptions.link) || '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = tabs.find((c) => new URL(c.url).origin === self.location.origin);
    if (open) return open.focus();
    return self.clients.openWindow(url);
  })());
});
