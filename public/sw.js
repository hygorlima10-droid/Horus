/* Service worker do Horus: só recebe notificações push e abre o app ao tocar nelas. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { titulo: 'Horus', corpo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Horus', { body: d.corpo || '', tag: d.tag || undefined, icon: '/icon-192.png', badge: '/icon-192.png', data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const bruto = (e.notification.data && e.notification.data.url) || '/';
  /* só endereços do próprio Horus; qualquer outra coisa vira a tela inicial */
  let destino = new URL('/', self.location.origin);
  try { const u = new URL(bruto, self.location.origin); if (u.origin === self.location.origin) destino = u; } catch (_) {}
  const soInicio = destino.pathname === '/' && !destino.search && !destino.hash;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (lista) => {
    for (const c of lista) {
      if (!('focus' in c)) continue;
      /* janela já aberta: se a notificação aponta para um lugar específico, leva a janela até lá (sem recarregar à toa quando o destino é só o início) */
      if (!soInicio && 'navigate' in c) { try { const r = await c.navigate(destino.href); return (r || c).focus(); } catch (_) {} }
      return c.focus();
    }
    return self.clients.openWindow(destino.href);
  }));
});
