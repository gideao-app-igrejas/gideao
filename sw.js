// Funcionamento sem internet:
// - telas do app (html): busca na internet e guarda uma cópia; sem internet, usa a cópia
// - arquivos com ?v= (css, js): abre a cópia na hora e confere a versão nova em segundo plano (1.73)
// - livros da Bíblia: usa a cópia guardada; se não tiver, busca e guarda
// - biblioteca do Supabase e fontes: cópia guardada, atualizada em segundo plano
// Dados do Supabase (login, progresso, anotações) nunca passam por aqui.
const V = '1.85.2'; // igual à VERSAO do comum.js
const APP = 'bs-app-v107', BIBLIA = 'bs-biblia-v1', EXTRA = 'bs-extra-v1';
const BASICOS = ['./', 'assets/app.css', 'assets/config.js', 'assets/comum.js', 'assets/biblia.js', 'assets/livros.js', 'assets/glossario.js', 'assets/citacoes.js', 'assets/quiz.js', 'assets/planos.js', 'assets/contrib.js', 'assets/app.js', 'manifest.webmanifest', 'assets/icone-192.png'];

// Só guarda resposta inteira e do tipo certo: nunca arquivo vazio (13/12) nem a página do site no lugar de um js/css
async function guardar(c, chave, n) {
  if (!n || !n.ok) return;
  const r = n.clone(), p = new URL(n.url || chave.url || chave, self.location).pathname;
  if (/\.(js|css)$/.test(p) && /text\/html/.test(r.headers.get('content-type') || '')) return;
  const b = await r.blob(); if (!b.size) return;
  await c.put(chave, new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers }));
}
const conferidos = new Set(); // cada arquivo é conferido uma vez a cada vez que o app acorda

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => Promise.all(BASICOS.map(async a => {
    const u = /\.(js|css)$/.test(a) ? a + '?v=' + V : a;
    try { await guardar(c, u, await fetch(u, { cache: 'no-cache' })); } catch (x) {}
  }))).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![APP, BIBLIA, EXTRA].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const segundo = p => { try { e.waitUntil(p); } catch (x) {} };
  const u = new URL(req.url);

  if (u.origin === location.origin) {
    if (u.pathname.includes('/assets/biblia/')) {
      e.respondWith(caches.open(BIBLIA).then(async c => {
        const r = await c.match(req); if (r) return r;
        const n = await fetch(req); if (n.ok) c.put(req, n.clone()); return n;
      }));
      return;
    }
    // 1.73 · arquivo com versão: abre a cópia na hora; confere em segundo plano e, se mudou, vale na próxima abertura
    if (u.pathname.includes('/assets/') && u.searchParams.has('v')) {
      const rede = async c => { const n = await fetch(req, { cache: 'no-cache' }); const g = guardar(c, req, n).catch(() => {}); return [n, g]; };
      e.respondWith((async () => {
        const c = await caches.open(APP), r = await c.match(req);
        if (r) { if (!conferidos.has(req.url)) { conferidos.add(req.url); segundo(rede(c).then(x => x[1]).catch(() => conferidos.delete(req.url))); } return r; }
        try { const [n, g] = await rede(c); segundo(g); conferidos.add(req.url); return n; }
        catch (err) { const a = await c.match(req, { ignoreSearch: true }); if (a) return a; throw err; }
      })());
      return;
    }
    // telas do app: internet primeiro, cópia guardada se estiver sem internet
    e.respondWith((async () => {
      const c = await caches.open(APP);
      try {
        const n = await fetch(req, { cache: 'no-cache' }); // sempre confere se há versão nova
        if (n.ok && !u.search.includes('convite=') && !/\/(presenca|verificar)(\.html)?$/.test(u.pathname)) segundo(guardar(c, req, n).catch(() => {})); // 1.48: link do QR muda a cada 30 s, não guarda (1.84: nem o da verificação)
        return n;
      } catch (err) {
        const r = await c.match(req, { ignoreSearch: true }); // 1.49: ignora o ?v= dos arquivos
        if (r) return r;
        if (req.mode === 'navigate') { // 1.72.1: a Cloudflare tira o .html; procura a mesma tela dos dois jeitos
          const p = u.pathname, b = /\/index(\.html)?$/.test(p) ? null : await c.match(p.endsWith('.html') ? p.slice(0, -5) : p + '.html', { ignoreSearch: true });
          const i = b || await c.match('./'); if (i) return i;
        }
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
