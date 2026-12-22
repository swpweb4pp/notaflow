/* ============================================================================
 * hal-nota.js — Kotak Masuk Nota (M2), Verifikasi Nota, Scan & Unggah (M3).
 * Foto dikompres di peramban (maks ±2 MB) sebelum dikirim (PRD 6).
 * ========================================================================== */

var THUMB = {};                   // thumbnail nota di memori (tidak disimpan ke storage)
function ambilThumb(ids, selesai) {
  var perlu = ids.filter(function (id) { return THUMB[id] === undefined; });
  if (!perlu.length) return selesai && selesai();
  perlu.forEach(function (id) { THUMB[id] = null; });
  API.panggil('nota.thumbs', { ids: perlu.slice(0, 24) }, { diam: true }).then(function (m) {
    Object.keys(m || {}).forEach(function (id) { THUMB[id] = m[id] || ''; });
    if (selesai) selesai();
  }).catch(function () { perlu.forEach(function (id) { delete THUMB[id]; }); });
}
function gambarThumb(root) {
  $$('[data-thumb]', root).forEach(function (el) { var t = THUMB[el.dataset.thumb]; if (t) { el.style.backgroundImage = 'url("' + t + '")'; el.innerHTML = ''; } });
}
function terapkanBootDari(res) {
  var s = res && res.sesudah;
  if (s) s.forEach(function (r) { if (r && r.ok && r.data && r.data.me && r.data.kategori) { Sesi.terapkanBoot(r.data); Shell.gambarBadge(); } });
}

/* ======================================================================
 * KOTAK MASUK NOTA
 * ==================================================================== */
Router.daftar('kotak-masuk', {
  judul: 'Kotak Masuk Nota',
  muat: function () { return [['nota.list', {}]]; },
  render: function (ctx) {
    return Q('nota.list').then(function (semua) {
      if (ctx.basi()) return;
      var S = HST.kotak = HST.kotak || { src: 'semua', st: 'semua' };
      var hp = function (n) { return ['Kamera', 'Galeri', 'Scan'].indexOf(n.src) >= 0; };
      var hitung = { semua: semua.length, WhatsApp: 0, Email: 0, HP: 0 };
      semua.forEach(function (n) { if (n.src === 'WhatsApp') hitung.WhatsApp++; else if (n.src === 'Email') hitung.Email++; else hitung.HP++; });
      var list = semua.filter(function (n) {
        if (S.src === 'WhatsApp' && n.src !== 'WhatsApp') return false;
        if (S.src === 'Email' && n.src !== 'Email') return false;
        if (S.src === 'HP' && !hp(n)) return false;
        if (S.st === 'menunggu' && n.st !== 'Perlu Verifikasi' && n.st !== 'Antre') return false;
        if (S.st === 'Terverifikasi' && n.st !== 'Terverifikasi') return false;
        if (S.st === 'Ditolak' && n.st !== 'Ditolak') return false;
        return true;
      });
      var menunggu = semua.filter(function (n) { return n.st === 'Perlu Verifikasi' || n.st === 'Antre'; }).length;
      var tampil = list.slice(0, S.batas || 30);
      ctx.el.innerHTML = '<div class="kepala-hal"><div><h1>Kotak Masuk Nota</h1><p>Tinjau dan verifikasi struk yang masuk dari WhatsApp, Email, dan galeri HP Anda.</p></div>' +
        '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="pill besar"><span class="titik" style="background:var(--accent-secondary)"></span>' + menunggu + ' Perlu Verifikasi</span>' +
        '<a class="tombol utama hanya-desktop" href="#/scan">' + ik('qr_scan', 's18') + 'Scan Nota</a></div></div>' +
        '<div style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:26px"><div class="chips gulir" id="fSrc">' +
        [['semua', 'Semua'], ['WhatsApp', 'WhatsApp'], ['Email', 'Email'], ['HP', 'Dari HP']].map(function (c) { return '<button type="button" class="chip ' + (S.src === c[0] ? 'aktif' : '') + '" data-src="' + c[0] + '">' + c[1] + ' (' + hitung[c[0]] + ')</button>'; }).join('') + '</div>' +
        '<select class="pilih kapsul" id="fSt" style="width:auto;min-width:200px" aria-label="Status nota">' + [['semua', 'Semua status'], ['menunggu', 'Perlu verifikasi'], ['Terverifikasi', 'Terverifikasi'], ['Ditolak', 'Ditolak']].map(function (s) { return '<option value="' + s[0] + '"' + (S.st === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></div>' +
        (tampil.length ? '<div class="nota-daftar">' + tampil.map(function (n) {
          var redup = n.st === 'Ditolak';
          return '<a class="kartu nota-kartu' + (redup ? ' redup' : '') + '" href="#/verifikasi/' + encodeURIComponent(n.id) + '">' +
            '<div class="thumb" data-thumb="' + esc(n.id) + '" style="' + (THUMB[n.id] ? 'background-image:url(&quot;' + THUMB[n.id] + '&quot;)' : '') + '">' + (THUMB[n.id] ? '' : ik(SUMBER[n.src] ? SUMBER[n.src].ikon : 'receipt_long', 's22')) + '</div>' +
            '<div style="min-width:0"><div class="meta">' + pillSumber(n.src) + '<span>' + esc(relatif(n.at)) + '</span>' + (n.hal > 1 ? '<span>· ' + n.hal + ' halaman</span>' : '') + '</div>' +
            '<h3>' + esc(fmtPengirim(n)) + (n.mer ? ' • ' + esc(n.mer) : '') + '</h3><p>' + esc(n.cat || (n.kat ? n.kat + (n.tgl ? ' · ' + tglPendek(n.tgl) : '') : (n.st === 'Antre' ? 'Sedang dibaca otomatis…' : 'Belum ada keterangan'))) + '</p></div>' +
            '<div class="kanan"><b>' + (n.nom ? rp(n.nom) : '—') + '</b>' + pillStatusNota(n) + '</div><span class="tombol tinjau">' + (n.st === 'Perlu Verifikasi' || n.st === 'Antre' ? 'Tinjau' : 'Lihat') + '</span></a>';
        }).join('') + '</div>' + (list.length > tampil.length ? '<div style="text-align:center;margin-top:20px"><button class="tombol garis" id="lebih">Tampilkan lebih banyak (' + (list.length - tampil.length) + ')</button></div>' : '')
          : '<div class="kartu kosong"><div class="ikon-bulat">' + ik('inbox', 's28') + '</div><b>Kotak masuk kosong</b><div>Nota dari WhatsApp & email yang terdaftar akan muncul di sini.<br>Atau <a class="tautan" href="#/scan">scan nota sekarang</a>.</div></div>');
      ctx.on('click', '[data-src]', function (e, b) { S.src = b.dataset.src; S.batas = 30; Router.tampilkan({ diam: true }); });
      ctx.on('change', '#fSt', function (e, el) { S.st = el.value; S.batas = 30; Router.tampilkan({ diam: true }); });
      ctx.on('click', '#lebih', function () { S.batas = (S.batas || 30) + 30; Router.tampilkan({ diam: true }); });
      ctx.nanti(function () { ambilThumb(tampil.map(function (n) { return n.id; }), function () { if (!ctx.basi()) gambarThumb(ctx.el); }); });
    });
  }
});

/* ======================================================================
 * VERIFIKASI NOTA
 * ==================================================================== */
Router.daftar('verifikasi', {
  judul: 'Verifikasi Nota', tanpaSegarDiam: true, induk: 'kotak-masuk',
  render: function (ctx) {
    var id = ctx.param[0];
    if (!id) { location.replace('#/kotak-masuk'); return; }
    return Promise.all([Q('nota.get', { id: id }, { ttl: 15000 }), Q('nota.list')]).then(function (h) {
      if (ctx.basi()) return;
      var n = h[0], d = (n.saran && n.saran.draf) || {}, s = n.saran || {};
      var v = { nom: d.nom || n.nom || '', tgl: d.tgl || n.tgl || hariIni(), mer: d.mer || n.mer || '', kat: d.kat || n.kat || '', tipe: d.tipe || s.tipe || 'Keluar', met: d.met || s.metode || 'Tunai', tag: d.tag || '', cat: d.cat || n.cat || '' };
      var trx = n.trx ? Toko.trx().filter(function (t) { return t.id === n.trx; })[0] : null;
      if (trx) v = { nom: trx.nom, tgl: trx.tgl, mer: trx.mer, kat: trx.kat, tipe: trx.tipe, met: trx.met, tag: trx.tag, cat: trx.cat };
      var selesai = n.st === 'Terverifikasi' || n.st === 'Ditolak', ro = selesai ? ' disabled' : '';
      var tipe = v.tipe;
      var opsiKat = function (tp, pilih) { return '<option value="">Pilih kategori…</option>' + Toko.kategori().filter(function (k) { return (k.aktif !== false || k.nama === pilih) && (k.tipe === 'Keduanya' || k.tipe === tp); }).map(function (k) { return '<option' + (k.nama === pilih ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join(''); };
      var statusPill = n.st === 'Terverifikasi' ? '<span class="pill hijau besar" style="background:rgba(74,222,128,.14);color:#5ee38f">Terverifikasi</span>' : n.st === 'Ditolak' ? '<span class="pill abu besar">Ditolak</span>' : n.st === 'Antre' ? '<span class="pill besar">Membaca OCR…</span>' : '<span class="pill" style="height:30px;padding:0 14px;font-size:13px;background:var(--accent-soft);color:#e5b4ff">Menunggu Verifikasi</span>';
      var dup = (n.dupDetail || [])[0];
      var banner = '';
      if (dup && !selesai) banner += '<div class="peringatan">' + ik('warning_isi') + '<div>Peringatan: Nota serupa dengan nominal <b>' + rp(dup.nom) + '</b>' + (dup.mer ? ' di <b>' + esc(dup.mer) + '</b>' : '') + ' sudah ' + (dup.jenis === 'trx' ? 'tercatat' : 'ada di kotak masuk') + ' ' + (dup.tgl === hariIni() ? 'hari ini' : 'pada ' + tglPendek(dup.tgl)) + '. ' +
        '<a class="tautan" style="color:#fde68a;text-decoration:underline" href="' + (dup.jenis === 'trx' ? '#/transaksi?q=' + encodeURIComponent(dup.nom) : '#/verifikasi/' + encodeURIComponent(dup.id)) + '">Lihat</a></div></div>';
      if (s.ai === 'gagal' && !selesai) banner += '<div class="peringatan info">' + ik('info') + '<div>Teks nota tidak terbaca otomatis. Silakan isi data sesuai foto, lalu setujui.</div></div>';
      if (n.st === 'Ditolak') banner += '<div class="peringatan info">' + ik('info') + '<div>Nota ditolak' + (n.oleh ? ' oleh ' + esc(Toko.anggota(n.oleh)) : '') + '. Alasan: <b>' + esc(n.cat || '-') + '</b></div></div>';
      if (n.st === 'Terverifikasi') banner += '<div class="peringatan info" style="border-color:rgba(74,222,128,.4);background:rgba(74,222,128,.08);color:#a7f3c4">' + ik('check') + '<div>Sudah dicatat sebagai transaksi' + (n.oleh ? ' oleh ' + esc(Toko.anggota(n.oleh)) : '') + (n.pada ? ' · ' + esc(relatif(n.pada)) : '') + '.</div></div>';
      var hal = HST['foto_' + id] || { i: 0, zoom: 1, rot: 0 }; HST['foto_' + id] = hal;

      ctx.el.innerHTML = '<div class="kepala-hal" style="align-items:center"><div><div class="jejak"><a href="#/kotak-masuk">Kotak Masuk Nota</a>' + ik('chevron_right', 's16') + '<b>Verifikasi Nota</b></div><h1>Verifikasi Nota</h1></div>' + statusPill + '</div>' +
        '<div class="verif"><section class="kartu pratinjau"><div class="kartu-kepala" style="align-items:center"><h3>Pratinjau Nota</h3><div class="alat-zoom"><button type="button" data-zoom="-1" aria-label="Perkecil">' + ik('zoom_out') + '</button><span id="zoomTeks">' + Math.round(hal.zoom * 100) + '%</span><button type="button" data-zoom="1" aria-label="Perbesar">' + ik('zoom_in') + '</button><i></i><button type="button" id="putar" aria-label="Putar">' + ik('rotate') + '</button></div></div>' +
        '<div class="layar-foto" id="layar"><div class="memuat-foto">' + ik('image', 's28') + '<span>Memuat foto…</span></div></div>' +
        (n.hal > 1 ? '<div class="halaman-foto">' + Array.apply(null, Array(n.hal)).map(function (_, i) { return '<button type="button" data-hal="' + i + '" class="' + (i === hal.i ? 'aktif' : '') + '">' + (i + 1) + '</button>'; }).join('') + '</div>' : '') +
        '<details class="ocr-mentah"><summary>Teks hasil OCR' + (s.ai === 'gemini' ? ' (dibaca AI)' : s.ai === 'drive' ? ' (Drive OCR)' : '') + '</summary>' +
        (s.items && s.items.length ? '<div class="item-ocr">' + s.items.slice(0, 15).map(function (it) { return '<div><span>' + esc(it.n) + (it.q > 1 ? ' ×' + it.q : '') + '</span><span>' + rp(it.h) + '</span></div>'; }).join('') + '</div>' : '') +
        '<pre>' + esc(n.ocr || '(belum ada teks)') + '</pre>' + (!selesai ? '<button type="button" class="tombol kecil garis" id="ocrUlang" style="margin-top:10px">' + ik('sync', 's18') + 'Baca ulang</button>' : '') + '</details></section>' +
        '<div style="display:grid;gap:22px;align-content:start">' + banner +
        '<section class="kartu" style="padding:28px 30px"><form id="fVerif" class="grid-form" novalidate>' +
        '<div class="isian"><label for="vNom">Nominal</label><div class="masukan-rp"><span>Rp</span><input class="masukan" id="vNom" name="nom" inputmode="decimal" value="' + (v.nom ? tampilRp(v.nom) : '') + '"' + ro + '></div></div>' +
        '<div class="isian"><label for="vTgl">Tanggal</label><input type="date" class="masukan" id="vTgl" name="tgl" max="' + tglGeser(hariIni(), 1) + '" value="' + esc(v.tgl) + '"' + ro + '></div>' +
        '<div class="isian"><label for="vMer">Merchant</label><input class="masukan" id="vMer" name="mer" maxlength="80" value="' + esc(v.mer) + '"' + ro + '></div>' +
        '<div class="isian"><label for="vKat">Kategori</label><select class="pilih" id="vKat" name="kat"' + ro + '>' + opsiKat(tipe, v.kat) + '</select></div>' +
        '<div class="isian"><span class="label">Tipe</span><div class="segmen penuh" id="vTipe" style="padding:5px">' + ['Masuk', 'Keluar'].map(function (x) { return '<button type="button" data-t="' + x + '" class="' + (tipe === x ? 'aktif' : '') + '"' + ro + '>' + x + '</button>'; }).join('') + '</div></div>' +
        '<div class="isian"><label for="vMet">Metode Bayar</label><select class="pilih" id="vMet" name="met"' + ro + '>' + (Sesi.boot.metode || []).map(function (x) { return '<option' + (v.met === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
        '<div class="isian penuh"><label for="vTag">Tag</label><input class="masukan" id="vTag" name="tag" value="' + esc(v.tag) + '" placeholder="mis. pribadi, proyek-x"' + ro + '></div>' +
        '<div class="isian penuh"><label for="vCat">Catatan</label><textarea class="masukan" id="vCat" name="cat" maxlength="500"' + ro + '>' + esc(v.cat) + '</textarea></div></form>' +
        '<div class="aksi-bawah">' + (selesai
          ? (n.st === 'Ditolak' ? '<button class="tombol garis" id="bBuka">' + ik('restore', 's18') + 'Buka kembali</button>' : '') + (trx ? '<button class="tombol utama" id="bLihatTrx">' + ik('receipt_long', 's18') + 'Lihat transaksi</button>' : '') + '<a class="tombol hantu" href="#/kotak-masuk">Kembali</a>'
          : '<button class="tombol hantu" id="bTolak" type="button">Tolak</button><button class="tombol garis" id="bDraf" type="button">Simpan sebagai Draf</button><button class="tombol utama besar" id="bSetuju" type="button">Setujui & Simpan</button>') +
        '</div></section></div></div>';

      // Foto: dimuat setelah tampil (1 panggilan, di-cache per halaman)
      var muatFoto = function () {
        var layar = $('#layar', ctx.el);
        Q('nota.foto', { id: id, hal: hal.i }, { ttl: 3600000 }).then(function (f) {
          if (ctx.basi()) return;
          var gaya = 'transform:scale(' + hal.zoom + ') rotate(' + hal.rot + 'deg)';
          layar.innerHTML = /pdf/.test(f.mime) ? '<iframe title="Nota PDF" src="' + URL.createObjectURL(dataUrlKeBlob(f.data)) + '" style="' + gaya + '"></iframe>' : '<img alt="Foto nota halaman ' + (hal.i + 1) + '" src="' + f.data + '" style="' + gaya + '">';
        }, function (e) { if (!ctx.basi()) layar.innerHTML = '<div class="memuat-foto">' + ik('warning', 's28') + '<span>' + esc(e.message) + '</span></div>'; });
      };
      var terapZoom = function () { var m = $('#layar img, #layar iframe', ctx.el); if (m) m.style.transform = 'scale(' + hal.zoom + ') rotate(' + hal.rot + 'deg)'; $('#zoomTeks', ctx.el).textContent = Math.round(hal.zoom * 100) + '%'; };
      ctx.nanti(muatFoto);
      ctx.on('click', '[data-zoom]', function (e, b) { hal.zoom = Math.max(.5, Math.min(3, Math.round((hal.zoom + (+b.dataset.zoom) * .25) * 100) / 100)); terapZoom(); });
      ctx.on('click', '#putar', function () { hal.rot = (hal.rot + 90) % 360; terapZoom(); });
      ctx.on('click', '[data-hal]', function (e, b) { hal.i = +b.dataset.hal; $$('[data-hal]', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('#layar', ctx.el).innerHTML = '<div class="memuat-foto">' + ik('image', 's28') + '<span>Memuat foto…</span></div>'; muatFoto(); });
      var nom = $('#vNom', ctx.el); if (nom) formatRibuan(nom);
      ctx.on('click', '#vTipe button', function (e, b) { if (selesai) return; tipe = b.dataset.t; $$('#vTipe button', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); var k = $('#vKat', ctx.el), val = k.value; k.innerHTML = opsiKat(tipe, val); });
      var baca = function () { return { tipe: tipe, nom: nilaiRp($('#vNom', ctx.el).value), tgl: $('#vTgl', ctx.el).value, mer: $('#vMer', ctx.el).value.trim(), kat: $('#vKat', ctx.el).value, met: $('#vMet', ctx.el).value, tag: $('#vTag', ctx.el).value.trim(), cat: $('#vCat', ctx.el).value.trim() }; };
      var berikut = function () {
        var antre = (Data.lihat('nota.list') || []).filter(function (x) { return x.id !== id && (x.st === 'Perlu Verifikasi' || x.st === 'Antre'); });
        location.hash = antre.length ? '#/verifikasi/' + encodeURIComponent(antre[antre.length - 1].id) : '#/kotak-masuk';
      };
      var sesudah = [['nota.list', {}], ['trx.semua', {}], ['auth.boot', {}]];
      ctx.on('click', '#bSetuju', function (e, b) {
        var t = baca(), f = {};
        if (!(t.nom > 0)) f.nom = 'Nominal wajib angka positif.';
        if (!t.tgl) f.tgl = 'Tanggal wajib diisi.'; else if (t.tgl > tglGeser(hariIni(), 1)) f.tgl = 'Tanggal tidak boleh lebih dari 1 hari ke depan.'; else if (Toko.terkunci(t.tgl.slice(0, 7))) f.tgl = 'Periode ' + namaBulan(t.tgl.slice(0, 7)) + ' sudah dikunci.';
        if (!t.kat) f.kat = 'Kategori wajib dipilih.';
        if (Object.keys(f).length) return tandaiGalat($('#fVerif', ctx.el), f);
        tandaiGalat($('#fVerif', ctx.el), null); sibuk(b, true);
        T('nota.setujui', { id: id, trx: t }, { lengkap: true, sesudah: sesudah }).then(function (res) {
          terapkanBootDari(res); delete Data.c[Data.kunci('nota.get', { id: id })];
          toast('Nota disetujui dan dicatat sebagai transaksi ' + rp(t.nom), 'ok'); berikut();
        }, function (e) { sibuk(b, false); if (e.fields) tandaiGalat($('#fVerif', ctx.el), e.fields); toastGalat(e); });
      });
      ctx.on('click', '#bDraf', function (e, b) {
        sibuk(b, true);
        T('nota.draf', { id: id, draf: baca() }, { sesudah: [['nota.list', {}]] }).then(function () { Data.c[Data.kunci('nota.get', { id: id })] && (Data.c[Data.kunci('nota.get', { id: id })].d.saran.draf = baca()); sibuk(b, false); toast('Draf tersimpan', 'ok'); }, function (e) { sibuk(b, false); toastGalat(e); });
      });
      ctx.on('click', '#bTolak', function () {
        tanya('Tolak nota', 'Alasan penolakan (dikirim ke pengirim bila dari WA/email)', 'Bukan pengeluaran usaha', { ya: 'Tolak nota' }).then(function (alasan) {
          if (alasan == null) return;
          T('nota.tolak', { id: id, alasan: alasan }, { lengkap: true, sesudah: sesudah }).then(function (res) { terapkanBootDari(res); delete Data.c[Data.kunci('nota.get', { id: id })]; toast('Nota ditolak', 'ok'); berikut(); }, toastGalat);
        });
      });
      ctx.on('click', '#bBuka', function () { T('nota.buka', { id: id }, { lengkap: true, sesudah: sesudah }).then(function (res) { terapkanBootDari(res); delete Data.c[Data.kunci('nota.get', { id: id })]; Router.tampilkan(); }, toastGalat); });
      ctx.on('click', '#bLihatTrx', function () { bukaTransaksi(trx.id); });
      ctx.on('click', '#ocrUlang', function (e, b) {
        sibuk(b, true);
        T('nota.ocrUlang', { id: id }, { batasMs: 120000 }).then(function (r) { Data.isi('nota.get', { id: id }, r.nota); toast('Nota dibaca ulang', 'ok'); Router.tampilkan({ diam: true }); }, function (e) { sibuk(b, false); toastGalat(e); });
      });
    });
  }
});

/* ======================================================================
 * SCAN & UNGGAH NOTA
 * ==================================================================== */
var BERKAS_SCAN = [];             // halaman nota yang dipilih (bertahan saat pindah menu)
var TIPE_OK = /^image\/(jpeg|png|heic|heif|webp)$|^application\/pdf$/;
function bacaDataUrl(file) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = gagal; r.readAsDataURL(file); }); }
function muatGambar(file) {
  if (window.createImageBitmap) return createImageBitmap(file).catch(function () { return muatImg(file); });
  return muatImg(file);
}
function muatImg(file) { return new Promise(function (ok, gagal) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { gagal(new Error('Gambar tidak dapat dibaca')); }; im.src = u; }); }
function kanvas(img, maks, q) {
  var w = img.width, h = img.height, s = Math.min(1, maks / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
function kompres(file) {
  var tipe = (file.type || '').toLowerCase() || (/\.(heic|heif)$/i.test(file.name) ? 'image/heic' : '');
  if (!TIPE_OK.test(tipe)) return Promise.reject(new Error(file.name + ': format tidak didukung (gunakan JPG, PNG, atau HEIC).'));
  if (tipe === 'application/pdf') {
    if (file.size > 5 * 1048576) return Promise.reject(new Error(file.name + ': PDF melebihi 5 MB.'));
    return bacaDataUrl(file).then(function (d) { return { data: d, mime: tipe, nama: file.name, thumb: '', ukuran: file.size }; });
  }
  return muatGambar(file).then(function (img) {
    var d = kanvas(img, 1600, .82);
    if (d.length * .75 > 2 * 1048576) d = kanvas(img, 1280, .72);
    return { data: d, mime: 'image/jpeg', nama: file.name.replace(/\.\w+$/, '') + '.jpg', thumb: kanvas(img, 220, .62), ukuran: Math.round(d.length * .75) };
  }, function () {
    if (file.size > 5 * 1048576) throw new Error(file.name + ': foto HEIC melebihi 5 MB dan tidak dapat dikompres di peramban ini.');
    return bacaDataUrl(file).then(function (d) { return { data: d, mime: tipe, nama: file.name, thumb: '', ukuran: file.size }; });
  });
}

Router.daftar('scan', {
  judul: 'Scan & Unggah Nota', tanpaSegarDiam: true,
  render: function (ctx) {
    var S = HST.scan = HST.scan || { sumber: 'Galeri' };
    var gambar = function () {
      var n = BERKAS_SCAN.length;
      $('#halNota', ctx.el).hidden = !n;
      $('#jmlHal', ctx.el).textContent = n;
      $('#ubin', ctx.el).innerHTML = BERKAS_SCAN.map(function (b, i) {
        return '<div class="ubin" draggable="true" data-i="' + i + '" style="' + (b.thumb ? 'background-image:url(&quot;' + b.thumb + '&quot;)' : 'display:grid;place-items:center;color:#9A98B0') + '" title="' + esc(b.nama) + '">' + (b.thumb ? '' : ik('description', 's28')) +
          '<button type="button" class="hapus" data-hapus="' + i + '" aria-label="Hapus halaman ' + (i + 1) + '">' + ik('close', 's16') + '</button><span class="no">' + (i + 1) + '</span></div>';
      }).join('') + '<button type="button" class="ubin tambah" data-pilih="galeri">' + ik('add') + 'Tambah</button>';
      $('#kirim', ctx.el).hidden = !n;
    };
    ctx.el.innerHTML = '<div class="scan-wadah"><div class="kepala-hal"><div><h1>Scan & Unggah Nota</h1><p>Unggah foto struk atau nota belanja untuk ekstraksi data otomatis dengan OCR.</p></div>' +
      '<button class="tombol garis" type="button" id="manual">' + ik('edit', 's18') + 'Catat tanpa nota</button></div>' +
      '<section class="kartu" style="padding:40px"><div class="zona" id="zona"><div class="awan">' + ik('cloud_upload', 's28') + '</div><h3>Seret foto nota ke sini atau pilih dari galeri</h3><p>Maksimal 5 MB per foto, JPG, PNG, atau HEIC · bisa beberapa halaman untuk satu nota</p>' +
      '<div class="row"><button class="tombol utama besar" type="button" data-pilih="kamera">' + ik('camera') + 'Ambil Foto</button><button class="tombol garis besar" type="button" data-pilih="galeri">' + ik('image') + 'Pilih dari Galeri</button></div></div>' +
      '<input type="file" id="inKamera" accept="image/*" capture="environment" hidden><input type="file" id="inGaleri" accept="image/jpeg,image/png,image/heic,image/heif,image/webp,application/pdf,.heic,.heif" multiple hidden>' +
      '<div class="halaman-nota" id="halNota" hidden><div class="kepala"><span>Halaman Nota (<span id="jmlHal">0</span>)</span><small>Seret untuk mengurutkan sesuai halaman</small></div><div class="ubin-baris" id="ubin"></div>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:24px"><button class="tombol utama besar" type="button" id="kirim">' + ik('sparkle') + 'Proses OCR</button></div></div>' +
      '<div class="proses" id="proses" hidden><div class="kepala jalan" id="prKepala"><span style="display:flex;gap:10px;align-items:center">' + ik('sync', 's18') + '<b style="font-weight:500" id="prTeks">Memproses OCR… 0%</b></span><small id="prSub">Mengekstrak detail nota</small></div><div class="bilah"><i id="prBilah"></i></div>' +
      '<div class="hasil-ocr"><div class="sel"><small>Merchant</small><b id="hMer"><div class="kerangka" style="width:70%"></div></b></div><div class="sel"><small>Nominal</small><b id="hNom"><div class="kerangka" style="width:48%"></div></b></div><div class="sel"><small>Tanggal</small><b id="hTgl"><div class="kerangka" style="width:62%"></div></b></div></div></div>' +
      '</section></div>';
    gambar();

    var tambah = function (files, sumber) {
      files = Array.prototype.slice.call(files || []);
      if (!files.length) return;
      S.sumber = sumber;
      if (BERKAS_SCAN.length + files.length > 6) { toast('Maksimal 6 halaman untuk satu nota.', 'galat'); files = files.slice(0, 6 - BERKAS_SCAN.length); }
      Promise.all(files.map(function (f) { return kompres(f).catch(function (e) { toast(e.message, 'galat'); return null; }); })).then(function (h) {
        h.filter(Boolean).forEach(function (x) { BERKAS_SCAN.push(x); });
        if (!ctx.basi()) gambar();
      });
    };
    ctx.on('click', '[data-pilih]', function (e, b) { $(b.dataset.pilih === 'kamera' ? '#inKamera' : '#inGaleri', ctx.el).click(); });
    ctx.on('change', '#inKamera', function (e, el) { tambah(el.files, 'Kamera'); el.value = ''; });
    ctx.on('change', '#inGaleri', function (e, el) { tambah(el.files, 'Galeri'); el.value = ''; });
    ctx.on('click', '[data-hapus]', function (e, b) { e.stopPropagation(); BERKAS_SCAN.splice(+b.dataset.hapus, 1); gambar(); });
    ctx.on('click', '#manual', function () { bukaFormTransaksi(); });
    var zona = $('#zona', ctx.el);
    ['dragenter', 'dragover'].forEach(function (ev) { zona.addEventListener(ev, function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) { e.preventDefault(); zona.classList.add('seret'); } }); });
    ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function () { zona.classList.remove('seret'); }); });
    zona.addEventListener('drop', function (e) { if (e.dataTransfer.files.length) { e.preventDefault(); tambah(e.dataTransfer.files, 'Scan'); } });
    var dari = -1;
    ctx.on('dragstart', '.ubin[data-i]', function (e, el) { dari = +el.dataset.i; el.classList.add('seret'); e.dataTransfer.effectAllowed = 'move'; });
    ctx.on('dragover', '.ubin[data-i]', function (e) { if (dari >= 0) e.preventDefault(); });
    ctx.on('drop', '.ubin[data-i]', function (e, el) { if (dari < 0) return; e.preventDefault(); var ke = +el.dataset.i, x = BERKAS_SCAN.splice(dari, 1)[0]; BERKAS_SCAN.splice(ke, 0, x); dari = -1; gambar(); });
    ctx.on('dragend', '.ubin', function () { dari = -1; $$('.ubin', ctx.el).forEach(function (u) { u.classList.remove('seret'); }); });

    ctx.on('click', '#kirim', function (e, b) {
      if (!BERKAS_SCAN.length) return;
      sibuk(b, true);
      var pr = $('#proses', ctx.el), bilah = $('#prBilah', ctx.el), teks = $('#prTeks', ctx.el), sub = $('#prSub', ctx.el), nilai = 0;
      pr.hidden = false; pr.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var setel = function (p, s) { nilai = p; bilah.style.width = p + '%'; teks.textContent = 'Memproses OCR… ' + Math.round(p) + '%'; if (s) sub.textContent = s; };
      setel(12, 'Mengunggah ' + BERKAS_SCAN.length + ' halaman');
      var jalan = setInterval(function () { if (nilai < 92) setel(nilai + (nilai < 40 ? 6 : nilai < 75 ? 2.5 : .8), nilai < 40 ? 'Mengunggah foto' : 'Mengekstrak detail nota'); }, 400);
      var halaman = BERKAS_SCAN.map(function (x) { return { data: x.data, mime: x.mime, nama: x.nama }; });
      T('nota.unggah', { halaman: halaman, sumber: S.sumber, thumb: (BERKAS_SCAN[0] || {}).thumb || '' }, { batasMs: 150000, lengkap: true, sesudah: [['nota.list', {}], ['auth.boot', {}]] }).then(function (res) {
        clearInterval(jalan);
        var nota = res.data.nota;
        terapkanBootDari(res);
        Data.isi('nota.get', { id: nota.id }, nota);
        if (BERKAS_SCAN[0] && BERKAS_SCAN[0].thumb) THUMB[nota.id] = BERKAS_SCAN[0].thumb;
        setel(100, 'Selesai');
        $('#prKepala', ctx.el).classList.remove('jalan');
        $('#hMer', ctx.el).textContent = nota.mer || '—'; $('#hNom', ctx.el).textContent = nota.nom ? rp(nota.nom) : '—'; $('#hTgl', ctx.el).textContent = nota.tgl ? tglPendek(nota.tgl) : '—';
        BERKAS_SCAN = [];
        setTimeout(function () { if (!ctx.basi()) location.hash = '#/verifikasi/' + encodeURIComponent(nota.id); }, 900);
      }, function (err) { clearInterval(jalan); sibuk(b, false); pr.hidden = true; toastGalat(err); });
    });

    // Foto yang dibagikan dari aplikasi lain (PWA share target → sw.js)
    if (ctx.q.berbagi && window.caches) {
      history.replaceState(null, '', '#/scan');
      caches.open('nf-berbagi').then(function (c) {
        return c.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return c.match(k).then(function (r) { return r.blob().then(function (b) { c.delete(k); return new File([b], decodeURIComponent(k.url.split('/').pop()) || 'nota.jpg', { type: b.type }); }); }); }));
        });
      }).then(function (files) { if (files.length) { tambah(files, 'Galeri'); toast(files.length + ' foto diterima dari aplikasi lain', 'ok'); } }).catch(function () { });
    }
  }
});
