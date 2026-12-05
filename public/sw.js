// Service worker do Calcula.car: cache apenas do proprio site (app e telas).
// Dados do Supabase, do Banco Central e de outros dominios NUNCA sao guardados.
// v2: troca o service worker e apaga os caches antigos (telas internas em HTML estavam desatualizadas)
const VERSAO = 'calcula-car-v2';
const ESTATICOS = ['/', '/manifest.webmanifest', '/favicon.png', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ESTATICOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  // Navegacao: rede primeiro; sem internet, abre o app ja guardado
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/')));
    return;
  }
  // Arquivos com hash (/assets/): nome muda a cada versão, então podem ficar em cache
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(
      caches.open(VERSAO).then(async (c) => {
        const guardado = await c.match(req);
        if (guardado) return guardado;
        const r = await fetch(req);
        if (r.ok) c.put(req, r.clone());
        return r;
      })
    );
    return;
  }
  // Demais arquivos (telas internas em HTML, ícones etc.): sempre da rede; cache só sem internet
  e.respondWith(
    fetch(req)
      .then((r) => { if (r.ok) caches.open(VERSAO).then((c) => c.put(req, r.clone())); return r; })
      .catch(() => caches.match(req))
  );
});
