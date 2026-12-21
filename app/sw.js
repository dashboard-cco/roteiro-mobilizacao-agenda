// App Rotas: guarda o app, as rotas abertas e o mapa já visto para funcionar sem internet.
// 20261221133718 é trocado a cada publicação (visualizacao.py), e o celular pega a versão nova.
const VERSAO = '20261221133718';
const CASCA = 'rotas-casca-' + VERSAO, DADOS = 'rotas-dados', MAPA = 'rotas-mapa', LIB = 'rotas-lib';
const LOCAIS = ['./', 'index.html', 'manifest.json', 'icone-192.png', 'icone-512.png', 'icone-180.png'];
const MAX_MAPA = 1500;          // pedaços de mapa guardados (~20 MB); os mais antigos saem

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CASCA).then(c => c.addAll(LOCAIS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('rotas-casca-') && k !== CASCA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const semBusca = req => { const u = new URL(req.url); u.search = ''; u.hash = ''; return u.href; };

// internet primeiro (sempre a versão publicada mais nova); sem internet, a cópia guardada
async function redePrimeiro(req, nome) {
  const cache = await caches.open(nome), chave = semBusca(req);
  try {
    const r = await fetch(req);
    if (r.ok) await cache.put(chave, r.clone());
    return r;
  } catch (erro) {
    const c = await cache.match(chave) || await caches.match(chave);
    if (c) return c;
    throw erro;
  }
}

// guardado primeiro (mapa e biblioteca não mudam)
async function guardadoPrimeiro(req, nome, limite) {
  const cache = await caches.open(nome);
  const c = await cache.match(req);
  if (c) return c;
  const r = await fetch(req);
  if (r.ok) {
    await cache.put(req, r.clone());
    if (limite) {
      const ks = await cache.keys();
      await Promise.all(ks.slice(0, Math.max(0, ks.length - limite)).map(k => cache.delete(k)));
    }
  }
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname.endsWith('tile.openstreetmap.org') || u.hostname === 'server.arcgisonline.com')
    e.respondWith(guardadoPrimeiro(req, MAPA, MAX_MAPA));
  else if (u.hostname === 'unpkg.com')
    e.respondWith(guardadoPrimeiro(req, LIB));
  else if (u.origin === location.origin)
    e.respondWith(redePrimeiro(req, u.pathname.endsWith('.json') ? DADOS : CASCA));
});
