// Recibe los avisos cuando la app está cerrada, en la dirección de GitHub.
// Se copia a la raíz al construir. La dirección de Cloudflare lleva el suyo dentro (servidor/worker.txt).
const HOME = self.registration.scope;
self.addEventListener('install', () => self.skipWaiting());
// Apunta qué avisos ha enseñado y cuándo: así la app, al abrirse, no los repite y sabe si están llegando
async function noted(keys) {
  try {
    const c = await caches.open('avisos'), old = (await (await c.match('entregados'))?.json()) || { at: 0, keys: {} }, now = Date.now();
    const kept = Object.entries(old.keys).filter(([, t]) => now - t < 3 * 864e5);
    await c.put('entregados', new Response(JSON.stringify({ at: keys.length ? now : old.at, keys: Object.fromEntries([...kept, ...keys.map((k) => [k, now])]) })));
  } catch {}
}
self.addEventListener('activate', (e) => e.waitUntil(Promise.all([self.clients.claim(), noted([])])));
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let items = [];
  try {
    const sub = await self.registration.pushManager.getSubscription();
    const r = await fetch('https://agenda-tdah.pozocomunicacion.workers.dev/api/push/pull', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) });
    items = (await r.json()).items || [];
  } catch {}
  if (!items.length) items = [{ key: 'aviso', title: 'BrainHouse', body: 'Tienes un aviso', url: '#/hoy' }];
  for (const i of items) {
    await self.registration.showNotification(i.title, {
      body: i.body, tag: i.key, data: { url: i.url }, vibrate: [120, 60, 120],
      actions: /^(t|sp|h):/.test(i.key) ? [{ action: 'done', title: 'Hecho' }] : [],
    });
  }
  await noted(items.map((i) => i.key));
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const done = e.action === 'done' ? e.notification.tag : '';
  const url = HOME + (done ? `#/hoy?done=${encodeURIComponent(done)}` : e.notification.data?.url || '#/hoy');
  e.waitUntil((async () => {
    // En github.io puede haber abiertas otras webs de la misma cuenta: solo vale una ventana de la app
    const open = (await self.clients.matchAll({ type: 'window' })).find((c) => c.url.startsWith(HOME));
    if (!open) return self.clients.openWindow(url);
    const win = await open.focus();
    if (done) { win.postMessage({ done }); return win; }
    return win.navigate(url);
  })());
});
