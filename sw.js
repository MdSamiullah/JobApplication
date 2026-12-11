/* JobPack service worker: makes the site installable and usable offline.
 * Built files are listed at build time (scripts/build-sw.mjs) and saved on first visit.
 * Pages: network first, then the saved copy. Built files: saved copy first (their names change with each version).
 * Server requests (/api, the Cloudflare Worker, AI services) are never saved. */
const VERSION = '1976eeb56fe0';
const FILES = ["./","assets/docxTemplate-BbCzUOn0.js","assets/freeTier-VV-VTNMa.js","assets/index-CvoKM_UO.js","assets/index-DEVVwzFW.css","assets/latexXe-COwBK7N1.js","assets/pdf.worker.min-DDwCJoSP.js","assets/pdf.worker.min-rsCePomN.mjs","assets/vendor-DMc3EUtv.js","assets/worker-BzDtYIsj.js","auth-redirect.html","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","jobpack-save-extension.zip","latex/LICENSE-SwiftLaTeX.txt","latex/README.txt","latex/swiftlatexpdftex.js","latex/swiftlatexpdftex.wasm","manifest.webmanifest","index.html"];
const CACHE = `jobpack-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new URL(f, self.registration.scope).href))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('jobpack-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// A new version waits until the person chooses "Reload", so nothing changes in the middle of their work.
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

/** What to do with a request: 'skip' (let the browser handle it), 'page' or 'file'. Exposed for tests. */
function strategy(url, mode, scope) {
  if (!url.startsWith(scope)) return 'skip'; // other sites: Google Fonts, the Worker, AI services
  const path = url.slice(scope.length);
  if (path.startsWith('api/') || path.startsWith('cdn-cgi/') || path.includes('/api/')) return 'skip';
  return mode === 'navigate' ? 'page' : 'file';
}
self.__strategy = strategy;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const how = strategy(req.url, req.mode, self.registration.scope);
  if (how === 'skip') return;
  if (how === 'page') {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(new URL('index.html', self.registration.scope).href, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(new URL('index.html', self.registration.scope).href)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
    return res;
  })));
});
