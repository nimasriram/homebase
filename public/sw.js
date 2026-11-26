// Offline shell + notifications.
const CACHE = 'homebase-v2';
const SHELL = ['/', '/css/app.css', '/js/app.js', '/js/components.js', '/js/core.js', '/js/garden.js', '/js/shared/calendar.js', '/js/shared/care.js', '/js/shared/defaults.js', '/js/shared/game.js', '/js/shared/messages.js', '/js/shared/richtext.js', '/js/shared/tasks.js', '/js/shared/time.js', '/js/ui.js', '/js/views/care.js', '/js/views/moments.js', '/js/views/plan.js', '/js/views/settings.js', '/js/views/today.js', '/js/widget.js', '/manifest.webmanifest', '/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/t/')) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('/'))),
  );
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { title: 'Homebase', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(data.title || 'Homebase', {
    body: data.body || '',
    tag: data.tag || undefined,
    icon: '/icons/icon-192.png',
    data: { url: data.url || '/' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || '/', self.location.origin);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const win = list.find((c) => new URL(c.url).origin === self.location.origin);
    if (win) { win.postMessage({ go: target.searchParams.get('go') || 'today' }); return win.focus(); }
    return self.clients.openWindow(target.href);
  }));
});
