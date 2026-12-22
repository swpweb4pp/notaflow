/* ============================================================================
 * grafik.js — Grafik SVG buatan sendiri (tanpa pustaka): area arus kas,
 * garis tren multi-seri, donat anggaran, sparkline. Kurva monoton (tidak
 * melampaui data), tooltip saat disentuh/diarahkan, gambar ulang saat ukuran berubah.
 * ========================================================================== */
var Grafik = (function () {
  var uid = 0;
  function jalurMulus(p) {
    if (!p.length) return '';
    if (p.length === 1) return 'M' + p[0][0] + ',' + p[0][1];
    var n = p.length, dx = [], dy = [], m = [], t = [];
    for (var i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; dy[i] = p[i + 1][1] - p[i][1]; m[i] = dy[i] / (dx[i] || 1); }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
      var a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
      if (s > 9) { var k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
    }
    var d = 'M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1);
    for (i = 0; i < n - 1; i++) {
      var h = dx[i] / 3;
      d += 'C' + (p[i][0] + h).toFixed(1) + ',' + (p[i][1] + t[i] * h).toFixed(1) + ' ' + (p[i + 1][0] - h).toFixed(1) + ',' + (p[i + 1][1] - t[i + 1] * h).toFixed(1) + ' ' + p[i + 1][0].toFixed(1) + ',' + p[i + 1][1].toFixed(1);
    }
    return d;
  }
  function langkahBulat(maks) {
    if (maks <= 0) return 1;
    var e = Math.pow(10, Math.floor(Math.log10(maks))), f = maks / e;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
  }

  /* Pasang grafik pada elemen: gambar sekarang + gambar ulang saat lebar berubah */
  function pasang(el, gambar) {
    var lebar = 0;
    var jalankan = function () { var w = Math.floor(el.clientWidth); if (w && w !== lebar) { lebar = w; el.innerHTML = ''; gambar(el, w); } };
    jalankan();
    if (window.ResizeObserver) { var ro = new ResizeObserver(debounce(jalankan, 60)); ro.observe(el); }
  }

  function interaktif(el, svg, xs, isiTip, gambarSorot) {
    var garis = svg.querySelector('.sorot');
    var gerak = function (e) {
      var r = svg.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left, i = 0, best = Infinity;
      xs.forEach(function (x, j) { var d = Math.abs(x - cx); if (d < best) { best = d; i = j; } });
      if (garis) { garis.setAttribute('x1', xs[i]); garis.setAttribute('x2', xs[i]); garis.style.opacity = 1; }
      if (gambarSorot) gambarSorot(i);
      Tip.tampil(r.left + xs[i], r.top + 16, isiTip(i));
    };
    var keluar = function () { if (garis) garis.style.opacity = 0; if (gambarSorot) gambarSorot(-1); Tip.sembunyi(); };
    svg.addEventListener('mousemove', gerak); svg.addEventListener('touchstart', gerak, { passive: true }); svg.addEventListener('touchmove', gerak, { passive: true });
    svg.addEventListener('mouseleave', keluar); svg.addEventListener('touchend', function () { setTimeout(keluar, 1500); });
  }

  /* Area chart arus kas (2 seri, isi gradien seperti referensi) */
  function area(el, o) {
    pasang(el, function (el, W) {
      var H = o.tinggi || 300, padB = 30, padT = 14, padX = 6, id = 'g' + (++uid);
      var n = o.label.length, maks = 0;
      o.seri.forEach(function (s) { s.data.forEach(function (v) { maks = Math.max(maks, v); }); });
      maks = maks ? maks * 1.12 : 1;
      var xs = o.label.map(function (_, i) { return n === 1 ? W / 2 : padX + i * (W - padX * 2) / (n - 1); });
      var y = function (v) { return padT + (H - padT - padB) * (1 - v / maks); };
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" height="' + H + '" role="img" aria-label="' + esc(o.aria || 'Grafik') + '"><defs>';
      o.seri.forEach(function (sr, k) { s += '<linearGradient id="' + id + 'f' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sr.warna + '" stop-opacity="' + (k ? .28 : .42) + '"/><stop offset="1" stop-color="' + sr.warna + '" stop-opacity="0"/></linearGradient>'; });
      s += '</defs>';
      o.seri.forEach(function (sr, k) {
        var p = sr.data.map(function (v, i) { return [xs[i], y(v)]; }), d = jalurMulus(p);
        s += '<path d="' + d + 'L' + xs[n - 1] + ',' + (H - padB) + 'L' + xs[0] + ',' + (H - padB) + 'Z" fill="url(#' + id + 'f' + k + ')"/>';
        s += '<path d="' + d + '" fill="none" stroke="' + sr.warna + '" stroke-width="3.2" stroke-linecap="round"/>';
      });
      s += '<line class="sorot" y1="' + padT + '" y2="' + (H - padB) + '" stroke="rgba(255,255,255,.25)" stroke-dasharray="4 4" style="opacity:0"/>';
      o.seri.forEach(function (sr, k) { s += '<circle class="titik-' + k + '" r="5" fill="' + sr.warna + '" stroke="#262539" stroke-width="2.5" style="opacity:0"/>'; });
      var langkah = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 80))));
      o.label.forEach(function (l, i) {
        if (i % langkah && i !== n - 1) return;
        var anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
        s += '<text class="sumbu" x="' + xs[i] + '" y="' + (H - 6) + '" text-anchor="' + anchor + '">' + esc(l) + '</text>';
      });
      el.innerHTML = s + '</svg>';
      var svg = el.querySelector('svg');
      interaktif(el, svg, xs, function (i) {
        return '<b>' + esc(o.labelPanjang ? o.labelPanjang[i] : o.label[i]) + '</b>' + o.seri.map(function (sr) { return '<span style="color:' + sr.warna + '">●</span> ' + esc(sr.nama) + ': ' + rp(sr.data[i]); }).join('<br>');
      }, function (i) {
        o.seri.forEach(function (sr, k) { var c = svg.querySelector('.titik-' + k); if (i < 0) { c.style.opacity = 0; return; } c.setAttribute('cx', xs[i]); c.setAttribute('cy', y(sr.data[i])); c.style.opacity = 1; });
      });
    });
  }

  /* Garis tren multi-seri dengan sumbu Y & grid putus-putus */
  function garis(el, o) {
    pasang(el, function (el, W) {
      var H = o.tinggi || 260, padB = 30, padT = 10, padL = 44, padR = 10, n = o.label.length, maks = 0;
      o.seri.forEach(function (s) { s.data.forEach(function (v) { maks = Math.max(maks, v); }); });
      var step = langkahBulat((maks || 1) / 3), atas = Math.max(step, Math.ceil(maks / step) * step);
      var xs = o.label.map(function (_, i) { return n === 1 ? (padL + W - padR) / 2 : padL + 10 + i * (W - padL - padR - 20) / (n - 1); });
      var y = function (v) { return padT + (H - padT - padB) * (1 - v / atas); };
      var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" height="' + H + '" role="img" aria-label="' + esc(o.aria || 'Grafik tren') + '">';
      for (var v = 0; v <= atas + 1e-9; v += step) {
        s += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#3a3954" stroke-dasharray="3 5"/>';
        s += '<text class="sumbu" x="' + (padL - 10) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + rpRingkas(v).replace('Rp ', '').replace(' ', '') + '</text>';
      }
      o.seri.forEach(function (sr) { s += '<path d="' + jalurMulus(sr.data.map(function (v, i) { return [xs[i], y(v)]; })) + '" fill="none" stroke="' + sr.warna + '" stroke-width="3" stroke-linecap="round"/>'; });
      s += '<line class="sorot" y1="' + padT + '" y2="' + (H - padB) + '" stroke="rgba(255,255,255,.22)" stroke-dasharray="4 4" style="opacity:0"/>';
      o.label.forEach(function (l, i) { s += '<text class="sumbu" x="' + xs[i] + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(l) + '</text>'; });
      el.innerHTML = s + '</svg>';
      interaktif(el, el.querySelector('svg'), xs, function (i) {
        return '<b>' + esc(o.labelPanjang ? o.labelPanjang[i] : o.label[i]) + '</b>' + o.seri.map(function (sr) { return '<span style="color:' + sr.warna + '">●</span> ' + esc(sr.nama) + ': ' + rp(sr.data[i]); }).join('<br>');
      });
    });
  }

  /* Donat anggaran: cincin gradien ungu→pink, ujung membulat */
  function donat(frac, ukuran, tebal) {
    ukuran = ukuran || 196; tebal = tebal || 20;
    var id = 'd' + (++uid), r = (ukuran - tebal) / 2, c = ukuran / 2, kel = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
    var lewat = frac > 1;
    return '<svg width="' + ukuran + '" height="' + ukuran + '" viewBox="0 0 ' + ukuran + ' ' + ukuran + '" role="img" aria-label="Anggaran terpakai ' + Math.round(frac * 100) + '%">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B449F6"/><stop offset="1" stop-color="' + (lewat ? '#ff4d7d' : '#F25C9B') + '"/></linearGradient></defs>' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="#3A2F5C" stroke-width="' + tebal + '"/>' +
      '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="url(#' + id + ')" stroke-width="' + tebal + '" stroke-linecap="round" stroke-dasharray="' + (kel * f).toFixed(1) + ' ' + kel.toFixed(1) + '" transform="rotate(-90 ' + c + ' ' + c + ')" style="transition:stroke-dasharray .6s ease"/></svg>';
  }

  /* Sparkline untuk kartu statistik */
  function spark(data, warna) {
    if (!data || data.length < 2) data = [0, 0];
    var maks = Math.max.apply(null, data), min = Math.min.apply(null, data), rentang = (maks - min) || 1, n = data.length;
    var p = data.map(function (v, i) { return [i * 100 / (n - 1), 34 - (v - min) / rentang * 26]; });
    return '<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="' + jalurMulus(p) + '" fill="none" stroke="' + warna + '" stroke-width="2.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  }

  return { area: area, garis: garis, donat: donat, spark: spark, pasang: pasang };
})();
