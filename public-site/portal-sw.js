'use strict';
// No private data caching. All document access remains behind portal authentication.
self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('Bharat Patni', {
    body: 'A new update is available in your account.',
    tag: 'bharat-patni-inbox',
    data: { url: '/account/#account/inbox' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL('/account/#account/inbox', self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).pathname === '/account/');
    if (existing) { await existing.navigate(url); return existing.focus(); }
    return self.clients.openWindow(url);
  })());
});
