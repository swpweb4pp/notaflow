/* sw.js — Service worker NotaFlow
 *  • Aset statis: cache-dulu + segarkan di latar (aplikasi terbuka instan)
 *  • Navigasi: jaringan-dulu dengan cadangan offline
 *  • API Google Apps Script & login Google: TIDAK PERNAH di-cache
 *  • Share target: foto yang dibagikan dari WA/Galeri → halaman Scan
 * Naikkan VERSI setiap rilis. */
var VERSI = 'notaflow-1.0.0';
var ASET = ['./', './index.html', './manifest.json', './css/style.css?v=1.0.0', './js/config.js?v=1.0.0', './js/ikon.js?v=1.0.0', './js/inti.js?v=1.0.0', './js/grafik.js?v=1.0.0',
  './js/toko.js?v=1.0.0', './js/hal-utama.js?v=1.0.0', './js/hal-nota.js?v=1.0.0', './js/hal-admin.js?v=1.0.0', './js/app.js?v=1.0.0',
  './img/logo.webp', './img/logo-mark.webp', './img/icon-192.png', './img/favicon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== VERSI && k !== 'nf-berbagi'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  // Share target (POST dari menu Bagikan Android)
  if (req.method === 'POST' && url.pathname.endsWith('/bagikan')) {
    e.respondWith((async function () {
      try {
        var form = await req.formData(), files = form.getAll('foto'), c = await caches.open('nf-berbagi'), i = 0;
        for (var f of files) { if (f && f.size) { await c.put(new Request('./berbagi/' + Date.now() + '-' + (i++) + '/' + encodeURIComponent(f.name || 'nota.jpg')), new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } })); } }
      } catch (err) { }
      return Response.redirect('./index.html#/scan?berbagi=1', 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  if (/script\.google(usercontent)?\.com|accounts\.google\.com|googleapis\.com\/(?!css)/.test(url.href)) return;   // API & login: selalu jaringan
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { var salin = r.clone(); caches.open(VERSI).then(function (c) { c.put('./index.html', salin); }); return r; }).catch(function () { return caches.match('./index.html'); }));
    return;
  }
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.match(req).then(function (hit) {
      var jaringan = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) { var salin = r.clone(); caches.open(VERSI).then(function (c) { c.put(req, salin); }); } return r; }).catch(function () { return hit; });
      return hit || jaringan;
    }));
  }
});
