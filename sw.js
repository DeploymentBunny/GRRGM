const CACHE = 'grrgm-v77';
const ASSETS = [
  './','index.html','css/style.css','js/app.js','js/db.js','js/distance.js','js/schedules.js','js/models.js','js/specifications.js','manifest.webmanifest',
  'data/catalog.json','data/nhtsa-models.json','data/schedules/common-m8.json','data/schedules/2001-sportster-1200c.json','data/schedules/2012-flhtcuse7.json','data/schedules/2017-m8.json','data/schedules/2017-twincam-dyna.json','data/schedules/2018-m8.json','data/schedules/2019-touring.json','data/schedules/2020-m8.json','data/schedules/2021-touring.json','data/schedules/2022-m8.json','data/schedules/2023-m8.json','data/schedules/2024-m8.json','data/schedules/2025-m8.json','data/schedules/2026-m8.json','data/schedules/2027-touring.json','data/schedules/2027-cvo.json','data/procedures.json','data/specifications.json','data/specifications-2001.json','data/specifications-2012.json','data/specifications-2017.json','data/specifications-2018.json','data/specifications-2019.json','data/specifications-2020.json','data/specifications-2021.json','data/specifications-2022.json','data/specifications-2023.json','data/specifications-2024.json','data/specifications-2025.json','data/specifications-2026.json','data/specifications-2027.json','data/sources.json',
  'assets/icon-192.png','assets/icon-512.png','assets/motorcycle-silhouette.png'
];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const sameOrigin = new URL(event.request.url).origin === location.origin;
  if (!sameOrigin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(event.request, copy));
    }
    return response;
  }).catch(() => caches.match('index.html'))));
});
