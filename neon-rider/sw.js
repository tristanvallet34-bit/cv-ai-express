/**
 * Service worker : le jeu fonctionne hors ligne et se relance instantanément.
 * Stratégie « cache d'abord, mise à jour en arrière-plan » pour tous les fichiers du jeu.
 * Changer CACHE à chaque version publiée pour forcer le renouvellement.
 */
const CACHE = 'neon-rider-v1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  "./js/audio.js",
  "./js/autopilot.js",
  "./js/bike.js",
  "./js/bikeart.js",
  "./js/camera.js",
  "./js/config.js",
  "./js/data.js",
  "./js/effects.js",
  "./js/game.js",
  "./js/i18n.js",
  "./js/input.js",
  "./js/main.js",
  "./js/missions.js",
  "./js/missionsui.js",
  "./js/motion.js",
  "./js/physics.js",
  "./js/progression.js",
  "./js/render.js",
  "./js/rewards.js",
  "./js/save.js",
  "./js/scenery.js",
  "./js/score.js",
  "./js/shop.js",
  "./js/themes.js",
  "./js/track.js",
  "./js/ui.js",
  "./js/util.js",
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((res) => {
        if (res && res.ok && (new URL(req.url).origin === location.origin || req.url.includes('fonts.g'))) cache.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || net;
    }),
  );
});
