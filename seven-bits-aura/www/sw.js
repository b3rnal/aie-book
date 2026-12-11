/* AURA · Service worker: funciona offline; red primero para tener siempre la versión nueva. */
const CACHE = 'aura-v5';
const CORE = [
  './', './index.html', './css/aura.css', './manifest.webmanifest', './icons/icon.svg',
  './js/core/util.js', './js/core/sensors.js', './js/core/gl.js', './js/core/genome.js', './js/core/context.js', './js/core/narrator.js', './js/core/director.js', './js/core/store.js', './js/core/styles.js', './js/core/profile.js', './js/core/calendar.js', './js/core/reminders.js', './js/core/insights.js', './js/core/themes.js', './js/ui/profile-form.js', './js/ui/studio.js', './js/ui/magazine.js',
  './js/scenes/registry.js', './js/scenes/flow.js', './js/scenes/glyphs.js', './js/scenes/aurora.js',
  './js/scenes/typo.js', './js/scenes/glass.js', './js/scenes/neural.js', './js/scenes/fluid.js', './js/scenes/planet.js', './js/scenes/swarm.js', './js/scenes/clouds.js', './js/scenes/phyllo.js', './js/scenes/physarum.js', './js/scenes/turing.js', './js/core/engine.js', './js/app.js',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // clima/geo: siempre en vivo
  e.respondWith(
    fetch(e.request).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request)),
  );
});
