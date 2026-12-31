var CACHE_NAME = 'boser-gym-v26';
var urlsToCache = [
  './index.html',
  './diet.js',
  './sync.js',
  './scan.js',
  './sheets.js',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
  './manifest.json'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      /* bypass the browser's own cache so a new version never installs old files */
      return cache.addAll(urlsToCache.map(function(u) { return new Request(u, { cache: 'reload' }); }));
    })
  );
  self.skipWaiting();
});

self.addEventListener('fetch', function(event) {
  /* the sync service is never cached or intercepted */
  if (event.request.method !== 'GET' || event.request.url.indexOf('.up.railway.app/') > 0) return;
  // Network-first for the page and its script (so updates are picked up), cache-first for icons
  var path = event.request.url.split('?')[0];
  if (path.endsWith('.html') || path.endsWith('/') || path.endsWith('.js')) {
    event.respondWith(
      fetch(event.request).then(function(response) {
        var clone = response.clone();
        caches.open(CACHE_NAME).then(function(cache) {
          cache.put(event.request, clone);
        });
        return response;
      }).catch(function() {
        return caches.match(event.request, { ignoreSearch: true });
      })
    );
  } else {
    event.respondWith(
      caches.match(event.request).then(function(response) {
        return response || fetch(event.request).then(function(fetchResponse) {
          var clone = fetchResponse.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(event.request, clone);
          });
          return fetchResponse;
        });
      })
    );
  }
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(names) {
      return Promise.all(
        names.filter(function(name) { return name !== CACHE_NAME; })
          .map(function(name) { return caches.delete(name); })
      );
    })
  );
  self.clients.claim();
});
