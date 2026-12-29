/* Faz o app abrir sem internet. Rede primeiro: com internet sempre pega a versão nova; sem internet usa a última guardada.
   Os dados da Kelly nunca passam por aqui: ficam no IndexedDB, cifrados. */
var CACHE = 'consultorio';
var ARQUIVOS = ['./', 'index.html', 'regras.js', 'cofre.js', 'planilha.js', 'financeiro.js', 'recibos.js', 'mensagens.js', 'manifest.json',
  'icone-192.png', 'icone-512.png', 'fontes/manrope-latin.woff2', 'fontes/manrope-latin-ext.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARQUIVOS); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copia); }); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
