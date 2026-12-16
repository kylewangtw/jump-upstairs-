/* Service Worker：首次造訪就預先快取所有檔案，之後完全離線可玩。
 * 同源檔案用 stale-while-revalidate（先給快取、背景更新）；改版時請調高 VERSION。 */
var VERSION = 'v2';
var CACHE = 'jump-upstairs-' + VERSION;
var ASSETS = [
  './', 'index.html', 'retro.html', 'modern.html', 'future.html',
  'css/base.css', 'css/retro.css', 'css/modern.css', 'css/future.css',
  'js/engine.js', 'js/skin-retro.js', 'js/skin-modern.js', 'js/skin-future.js', 'js/pwa.js',
  'img/retro.jpg', 'img/modern.jpg', 'img/future.jpg',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (a) {
        return c.add(new Request(new URL(a, self.registration.scope).href, { cache: 'reload' }));
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('jump-upstairs-') === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(
      caches.open(CACHE).then(function (cache) {
        return cache.match(req, { ignoreSearch: true }).then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          }).catch(function () { return null; });
          if (hit) { e.waitUntil(net); return hit; }
          return net.then(function (res) {
            return res || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
          });
        });
      })
    );
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // 字型：第一次連網時快取，離線時沒有就退回系統字型
    e.respondWith(
      caches.open(CACHE).then(function (cache) {
        return cache.match(req).then(function (hit) {
          return hit || fetch(req).then(function (res) {
            cache.put(req, res.clone());
            return res;
          });
        });
      }).catch(function () { return Response.error(); })
    );
  }
});
