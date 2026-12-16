// Service worker: cache-first for the app's own files (offline + install). API data is never cached here;
// match data is cached in localStorage by app.js. ESPN API requests pass straight through; club logos are cached (fns-logos).
importScripts('version.js');
const CACHE_VERSION = 'fns-' + self.APP_VERSION;
// Klubbmärken offline (2026-12-08): bilder från a.espncdn.com (U6) sparas i en egen cache, högst LOGO_MAX, äldst ut.
const LOGO_CACHE = 'fns-logos', LOGO_HOST = 'https://a.espncdn.com', LOGO_MAX = 200;
const ASSETS = ['./', 'apps.js', 'boot-guard.js', 'index.html', 'styles.css', 'motion.css', 'glass.css', 'motion.js', 'glass.js', 'app.js', 'fx.js', 'views/table.js', 'views/matches.js', 'views/team.js', 'views/follow.js', 'views/settings.js', 'views/match.js', 'main.js', 'store.js', 'backup.js', 'i18n.js', 'install.js', 'i18n-en.js', 'version.js', 'manifest.webmanifest',
  'icons/icon.svg', 'docs/manual/install-android.webp', 'docs/manual/install-ios.webp', 'docs/manual/install-android-en.webp', 'docs/manual/install-ios-en.webp', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  // 2026-12-12: varje fil hämtas med versionen i adressen (?v=…). GitHub Pages cachar filer i upp till ~10 min, så utan den kunde
  // en ny index.html sparas ihop med gamla skript och stilar – appen fastnade då i en blandning av två versioner.
  e.waitUntil(caches.open(CACHE_VERSION).then((c) => Promise.all(ASSETS.map(async (a) => {
    const r = await fetch(new Request(a + (a.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(self.APP_VERSION), { cache: 'reload' }));
    if (!r.ok) throw new Error('Kunde inte hämta ' + a);
    await c.put(a, r);
  }))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('fns-') && k !== CACHE_VERSION && k !== LOGO_CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

async function logo(req) {
  const c = await caches.open(LOGO_CACHE), hit = await c.match(req);
  if (hit) return hit;
  // CORS-hämtning så att svaret inte blir "opaque" (sådana tar mycket lagringsutrymme); går den inte sparas inget.
  const res = await fetch(new Request(req.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' })).catch(() => null);
  if (!res) return fetch(req);
  if (res.ok && res.type === 'cors' && /^image\//.test(res.headers.get('content-type') || '')) {
    await c.put(req, res.clone());
    const keys = await c.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - LOGO_MAX))) await c.delete(k);
  }
  return res;
}
// 2026-12-16 (snabbare start): leta först efter exakt adress i appens egen cache. Apparna delar origin, så caches.match utan
// cachenamn sökte i alla appars cachar, och ignoreSearch gör att hela cachen gås igenom – för varje fil vid varje start.
// Reserv som förut (t.ex. en adress med ?-parametrar).
function fromCache(req) {
  return caches.open(CACHE_VERSION).then((c) => c.match(req)).then((r) => r || caches.match(req, { ignoreSearch: true }));
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.origin === LOGO_HOST && e.request.destination === 'image') { e.respondWith(logo(e.request).catch(() => fetch(e.request))); return; }
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fromCache(e.request).then((r) => r || fetch(e.request)));
});
