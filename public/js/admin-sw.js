// LOCO Admin : reçoit les notifications (nouvelle commande, message…) même quand l'admin est fermée
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'LOCO Admin', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || 'LOCO Admin', {
      body: d.body || '', icon: '/admin-assets/icon-192.png', badge: '/admin-assets/icon-192.png',
      tag: d.tag || undefined, renotify: Boolean(d.tag), data: { url: d.url || '/admin' },
    });
    // Admin ouverte : elle joue le son de caisse et met la cloche à jour
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    list.forEach((c) => c.postMessage({ type: 'loco-push', data: d }));
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/admin', self.location.origin).href;
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = list.find((c) => new URL(c.url).pathname.startsWith('/admin'));
    if (win) { await win.focus(); if ('navigate' in win) return win.navigate(url); return undefined; }
    return self.clients.openWindow(url);
  })());
});
