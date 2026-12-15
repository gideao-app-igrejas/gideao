// Funcionamento sem internet:
// - telas do app (html, css, js): busca na internet e guarda uma cópia; sem internet, usa a cópia
// - livros da Bíblia: usa a cópia guardada; se não tiver, busca e guarda
// - biblioteca do Supabase e fontes: cópia guardada, atualizada em segundo plano
// Dados do Supabase (login, progresso, anotações) nunca passam por aqui.
const APP = 'bs-app-v86', BIBLIA = 'bs-biblia-v1', EXTRA = 'bs-extra-v1';
const BASICOS = ['./', 'index.html', 'assets/app.css', 'assets/config.js', 'assets/comum.js', 'assets/biblia.js', 'assets/livros.js', 'assets/glossario.js', 'assets/citacoes.js', 'assets/quiz.js', 'assets/planos.js', 'assets/contrib.js', 'assets/app.js', 'manifest.webmanifest', 'assets/icone-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(BASICOS)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![APP, BIBLIA, EXTRA].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);

  if (u.origin === location.origin) {
    if (u.pathname.includes('/assets/biblia/')) {
      e.respondWith(caches.open(BIBLIA).then(async c => {
        const r = await c.match(req); if (r) return r;
        const n = await fetch(req); if (n.ok) c.put(req, n.clone()); return n;
      }));
      return;
    }
    // telas do app: internet primeiro, cópia guardada se estiver sem internet
    e.respondWith((async () => {
      const c = await caches.open(APP);
      try {
        const n = await fetch(req, { cache: 'no-cache' }); // sempre confere se há versão nova
        if (n.ok && !u.search.includes('convite=') && !u.pathname.endsWith('presenca.html')) c.put(req, n.clone()); // 1.48: link do QR muda a cada 30 s, não guarda
        return n;
      } catch (err) {
        const r = await c.match(req, { ignoreSearch: true }); // 1.49: ignora o ?v= dos arquivos
        if (r) return r;
        if (req.mode === 'navigate') { const i = await c.match('index.html'); if (i) return i; }
        throw err;
      }
    })());
    return;
  }

  // biblioteca do Supabase (jsDelivr) e Google Fonts
  if (u.hostname === 'cdn.jsdelivr.net' || u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.open(EXTRA).then(async c => {
      const r = await c.match(req);
      const rede = fetch(req).then(n => { if (n.ok || n.type === 'opaque') c.put(req, n.clone()); return n; }).catch(() => r);
      return r || rede;
    }));
  }
});

// ---------- notificações (enviadas pela função "notificacoes" do Supabase) ----------
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (err) { m = { title: 'Gideão', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Gideão', {
    body: m.body || '', icon: 'assets/icone-192.png', badge: 'assets/icone-192.png', tag: m.tag, data: { url: m.url || '#inicio' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.url) || '', alvo = new URL(u.startsWith('admin.html') ? u : 'index.html' + u, self.registration.scope).href;
  e.waitUntil((async () => {
    const abertas = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of abertas) if (c.url.startsWith(self.registration.scope)) { await c.focus(); return c.navigate(alvo).catch(() => {}); }
    return clients.openWindow(alvo);
  })());
});
