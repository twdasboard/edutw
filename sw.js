/* Service worker EduTW. Selalu mengambil versi terbaru dulu, dan memakai salinan hanya saat tidak ada sinyal.
   Data dari Apps Script (nilai, nama, login) tidak pernah disimpan di sini. */
var SIMPANAN = 'edutw-1.3.0';
var DASAR = ['./', 'css/gaya.css?v=1.3.0', 'js/config.js?v=1.3.0', 'js/api.js?v=1.3.0', 'js/xlsx.js?v=1.3.0', 'js/app.js?v=1.3.0', 'img/ikon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SIMPANAN).then(function (c) { return c.addAll(DASAR); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n.indexOf('edutw-') === 0 && n !== SIMPANAN; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).then(function (j) {
    if (j.ok) { var s = j.clone(); e.waitUntil(caches.open(SIMPANAN).then(function (c) { return c.put(r, s); })); }
    return j;
  }).catch(function () {
    return caches.match(r).then(function (j) { return j || (r.mode === 'navigate' ? caches.match('./') : Response.error()); });
  }));
});
