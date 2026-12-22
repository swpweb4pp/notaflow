/* ============================================================================
 * app.js — Kerangka aplikasi: layar masuk (Google + akses darurat), boot
 * 1 panggilan, F5 tanpa menunggu, sidebar/topbar/navigasi bawah, pencarian
 * global, panel notifikasi, prefetch niat, polling adaptif, PWA.
 * ========================================================================== */
window.VERSI_APP = '1.0.0';

var NAV = [
  { id: 'dashboard', label: 'Dashboard', ikon: 'dashboard' },
  { id: 'analisa', label: 'Analisa', ikon: 'analytics' },
  { id: 'kotak-masuk', label: 'Kotak Masuk Nota', ikon: 'inbox', badge: true },
  { id: 'transaksi', label: 'Transaksi', ikon: 'receipt_long' },
  { id: 'laporan', label: 'Laporan', ikon: 'description' },
  { id: 'arsip', label: 'Arsip', ikon: 'archive', admin: true },
  { id: 'pengaturan', label: 'Pengaturan', ikon: 'settings' }
];

var Shell = {
  gambar: function () {
    var me = Sesi.me || {}, ruang = ((Sesi.boot || {}).ruang || {}).NAMA_RUANG || 'Pembukuan UMKM';
    var nav = NAV.filter(function (n) { return !n.admin || Sesi.admin(); });
    $('#app').innerHTML =
      '<aside class="sidebar" aria-label="Navigasi utama"><a class="brand" href="#/dashboard"><span class="logo-kotak" role="img" aria-label="Logo NotaFlow"></span><span class="teks"><b>NotaFlow</b><small>Pembukuan UMKM</small></span></a>' +
      '<button class="cta" type="button" data-tambah title="Tambah Transaksi">' + ik('add', 's18') + '<span class="lbl">Tambah Transaksi</span></button>' +
      '<nav class="nav">' + nav.map(function (n) { return '<a href="#/' + n.id + '" data-nav="' + n.id + '" title="' + n.label + '">' + ik(n.ikon) + '<span class="lbl">' + n.label + '</span>' + (n.badge ? '<span class="badge" data-badge hidden>0</span>' : '') + '</a>'; }).join('') + '</nav>' +
      '<div class="sidebar-bawah"><div class="kartu-sinkron" id="sinkron"></div><button class="kartu-pengguna" type="button" onclick="location.hash=\'#/pengaturan/akun\'"><span class="avatar">' + esc(inisial(me.nama || me.email)) + '</span><span style="min-width:0"><b>' + esc(me.nama || me.email || '') + '</b><small>' + esc(ruang) + '</small></span></button></div></aside>' +
      '<div class="kolom-utama"><header class="topbar"><span class="logo-kotak hanya-hp" role="img" aria-label="NotaFlow" onclick="location.hash=\'#/dashboard\'"></span><span class="judul-hal" id="judulTop"></span>' +
      '<div class="cari" id="cari">' + ik('search') + '<input id="cariIn" type="search" placeholder="Cari transaksi atau merchant" autocomplete="off" aria-label="Cari transaksi atau merchant"><div class="hasil-cari" id="hasilCari" hidden></div></div>' +
      '<div class="topbar-kanan"><button class="ikon-btn hanya-hp" id="cariHp" aria-label="Cari">' + ik('search', 's22') + '</button><button class="ikon-btn" id="lonceng" aria-label="Notifikasi">' + ik('notifications', 's22') + '<span class="titik-notif" id="titikNotif" hidden></span></button>' +
      '<a class="ikon-btn hanya-desktop" href="#/pengaturan" aria-label="Pengaturan">' + ik('settings', 's22') + '</a><a class="avatar hanya-hp" href="#/pengaturan/akun" style="width:42px;height:42px;font-size:14px;background:var(--accent-soft);color:var(--lavender)">' + esc(inisial(me.nama || me.email)) + '</a></div></header>' +
      '<main id="isi" tabindex="-1"></main></div>' +
      '<nav class="nav-bawah" aria-label="Navigasi bawah"><a href="#/dashboard" data-nav="dashboard"><span class="ikn">' + ik('dashboard', 's22') + '</span>Dashboard</a>' +
      '<a href="#/kotak-masuk" data-nav="kotak-masuk"><span class="ikn">' + ik('inbox', 's22') + '</span>Kotak Masuk<span class="badge" data-badge hidden>0</span></a>' +
      '<a href="#/scan" class="fab-scan" data-nav="scan"><span class="bulat">' + ik('qr_scan', 's28') + '</span><span>+ Scan</span></a>' +
      '<a href="#/transaksi" data-nav="transaksi"><span class="ikn">' + ik('receipt_long', 's22') + '</span>Transaksi</a>' +
      '<button type="button" id="lainnya" data-nav="lainnya"><span class="ikn">' + ik('more_horiz', 's22') + '</span>Lainnya</button></nav>';
    this.gambarBadge(); this.gambarSinkron(); this.pasang();
  },
  gambarBadge: function () {
    var n = (Sesi.boot && Sesi.boot.badge && Sesi.boot.badge.nota) || 0;
    $$('[data-badge]').forEach(function (b) { b.textContent = n > 99 ? '99+' : n; b.hidden = !n; });
    var t = $('#titikNotif'); if (t) t.hidden = !this.notifikasi().length;
  },
  gambarSinkron: function () {
    var el = $('#sinkron'); if (!el) return;
    el.innerHTML = API.putus ? '<b class="mati"><span class="titik mati"></span>Offline</b>Menampilkan data tersimpan. Perubahan dikirim saat tersambung.'
      : API.demo() ? '<b style="color:var(--warning)"><span class="titik" style="background:var(--warning)"></span>Mode Demo</b>Data contoh tersimpan di browser ini. Isi alamat server di js/config.js.'
        : '<b><span class="titik"></span>Sinkronisasi Aktif</b>WhatsApp & Email otomatis membaca nota masuk Anda.';
  },
  aktifkan: function (id, def) {
    var nav = def.induk || id;
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('aktif', a.dataset.nav === nav || (a.dataset.nav === 'lainnya' && ['analisa', 'laporan', 'arsip', 'pengaturan'].indexOf(nav) >= 0)); });
    document.title = (def.judul || 'NotaFlow') + ' · NotaFlow';
    var j = $('#judulTop'); if (j) { var tampil = id === 'transaksi' && window.innerWidth >= 1000; j.textContent = tampil ? 'Transaksi & Kategori' : ''; j.style.display = tampil ? 'block' : 'none'; }
    var p = $('#panelNotif'); if (p) p.remove();
    var c = $('#cari'); if (c) c.classList.remove('buka');
    this.gambarBadge();
  },
  notifikasi: function () {
    if (!Sesi.boot) return [];
    var out = [], n = (Sesi.boot.badge || {}).nota || 0, per = periodeIni();
    if (n) out.push({ ikon: 'inbox', kelas: 'ik-teal', judul: n + ' nota menunggu verifikasi', sub: 'Kotak Masuk Nota', href: '#/kotak-masuk' });
    if (Data.lihat('trx.semua')) {
      Toko.anggaran(per).filter(function (a) { return a.persen >= 80; }).forEach(function (a) { out.push({ ikon: 'warning', kelas: a.persen >= 100 ? 'ik-pink' : 'ik-ungu', judul: 'Anggaran ' + a.kat.nama + ' ' + Math.round(a.persen) + '%', sub: rp(a.pakai) + ' dari ' + rp(a.batas), href: '#/analisa' }); });
      Toko.tagihan(per).filter(function (t) { return !t.lunas && t.jatuh <= tglGeser(hariIni(), 3); }).forEach(function (t) { out.push({ ikon: 'calendar', kelas: 'ik-pink', judul: 'Tagihan ' + (t.tpl.mer || t.tpl.kat), sub: (t.jatuh < hariIni() ? 'Lewat jatuh tempo ' : 'Jatuh tempo ') + tglPendek(t.jatuh) + ' · ' + rp(t.tpl.nom), bayar: t.tpl.id, tgl: t.jatuh }); });
      var lalu = periodeGeser(per, -1);
      if (Sesi.admin() && Toko.bulan(lalu).length && !Toko.terkunci(lalu) && +hariIni().slice(8) >= 3) out.push({ ikon: 'lock', kelas: 'ik-ungu', judul: 'Rekap ' + namaBulan(lalu) + ' belum dikunci', sub: 'Arsip → Kunci periode', href: '#/arsip' });
    }
    return out;
  },
  bukaNotif: function () {
    var ada = $('#panelNotif'); if (ada) { ada.remove(); return; }
    var list = this.notifikasi(), p = document.createElement('div');
    p.className = 'panel-notif'; p.id = 'panelNotif'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Notifikasi');
    p.innerHTML = '<h4>Notifikasi <span class="teks-2" style="font-weight:500;font-size:12.5px">' + list.length + ' item</span></h4>' + (list.length ? list.map(function (x, i) { return '<div class="notif-item" data-i="' + i + '"><span class="ikon-kotak ' + x.kelas + '">' + ik(x.ikon, 's18') + '</span><div><b>' + esc(x.judul) + '</b><small>' + esc(x.sub) + '</small></div></div>'; }).join('') : '<div class="kosong-mini">Tidak ada notifikasi baru.</div>');
    $('.kolom-utama').appendChild(p);
    p.addEventListener('click', function (e) { var it = e.target.closest('[data-i]'); if (!it) return; var x = list[+it.dataset.i]; p.remove(); if (x.bayar) bukaBayarTagihan(x.bayar, x.tgl); else location.hash = x.href; });
    setTimeout(function () { document.addEventListener('click', function tutup(e) { if (!p.contains(e.target) && !e.target.closest('#lonceng,[data-buka-notif]')) { p.remove(); document.removeEventListener('click', tutup); } }); }, 0);
  },
  lainnya: function () {
    var lap = document.createElement('div'); lap.className = 'lapisan';
    var item = [['analisa', 'Analisa', 'analytics'], ['laporan', 'Laporan', 'description']].concat(Sesi.admin() ? [['arsip', 'Arsip', 'archive']] : []).concat([['pengaturan', 'Pengaturan', 'settings']]);
    lap.innerHTML = '<div class="lembar" role="dialog" aria-label="Menu lainnya"><div class="pegangan"></div>' + item.map(function (x) { return '<a href="#/' + x[0] + '">' + ik(x[2]) + x[1] + '</a>'; }).join('') +
      '<button class="item" type="button" data-tambah>' + ik('add') + 'Tambah transaksi manual</button><button class="item" type="button" id="lKeluar">' + ik('logout') + 'Keluar</button></div>';
    document.body.appendChild(lap);
    lap.addEventListener('click', function (e) { if (e.target === lap || e.target.closest('a,button')) { if (e.target.closest('#lKeluar')) App.keluar(); lap.remove(); } });
  },
  pasang: function () {
    var self = this;
    $('#app').addEventListener('click', function (e) {
      if (e.target.closest('[data-tambah]')) { bukaFormTransaksi(); return; }
      if (e.target.closest('#lonceng')) { self.bukaNotif(); return; }
      if (e.target.closest('#lainnya')) { self.lainnya(); return; }
      if (e.target.closest('#cariHp')) { var c = $('#cari'); c.classList.add('buka'); $('#cariIn').focus(); return; }
    });
    document.addEventListener('click', function (e) { if (e.target.closest('.lembar [data-tambah]')) bukaFormTransaksi(); });
    // Pencarian global (dari cache, tanpa panggilan server)
    var inp = $('#cariIn'), box = $('#hasilCari'), sorot = -1, hasil = [];
    var gambar = function () {
      var q = inp.value.trim().toLowerCase(); sorot = -1;
      if (!q) { box.hidden = true; return; }
      var qa = angka(q);
      var trx = Toko.trx().filter(function (t) { return (t.mer + ' ' + t.cat + ' ' + t.kat + ' ' + t.tag).toLowerCase().indexOf(q) >= 0 || (qa > 99 && Math.round(t.nom) === Math.round(qa)); }).sort(function (a, b) { return b.tgl.localeCompare(a.tgl); }).slice(0, 6);
      var nota = Toko.nota().filter(function (n) { return (n.mer + ' ' + n.dari + ' ' + n.cat).toLowerCase().indexOf(q) >= 0; }).slice(0, 3);
      hasil = trx.map(function (t) { return { aksi: function () { bukaTransaksi(t.id); }, html: ikonKat(t.kat, true) + '<div class="teks" style="flex:1;min-width:0"><b style="color:#fff;display:block">' + esc(t.mer || t.kat) + '</b><small class="teks-2">' + tglPendek(t.tgl) + ' · ' + esc(t.kat) + '</small></div><b class="' + (t.tipe === 'Masuk' ? 'hijau' : '') + '" style="white-space:nowrap">' + rp(t.tipe === 'Masuk' ? t.nom : -t.nom, true) + '</b>' }; })
        .concat(nota.map(function (n) { return { aksi: function () { location.hash = '#/verifikasi/' + encodeURIComponent(n.id); }, html: '<span class="ikon-bulat kecil">' + ik('receipt_long', 's18') + '</span><div style="flex:1;min-width:0"><b style="color:#fff;display:block">' + esc(n.mer || fmtPengirim(n)) + '</b><small class="teks-2">Nota · ' + esc(n.st) + '</small></div>' + pillSumber(n.src) }; }))
        .concat([{ aksi: function () { location.hash = '#/transaksi?q=' + encodeURIComponent(inp.value.trim()); }, html: '<span class="ikon-bulat kecil">' + ik('search', 's18') + '</span><div><b style="color:var(--lavender)">Lihat semua hasil untuk “' + esc(inp.value.trim()) + '”</b></div>' }]);
      box.innerHTML = (trx.length + nota.length ? '' : '<div class="kosong">Tidak ada yang cocok.</div>') + hasil.map(function (h, i) { return '<div class="baris-cari" data-i="' + i + '">' + h.html + '</div>'; }).join('');
      box.hidden = false;
    };
    var pilih = function (i) { var h = hasil[i]; if (!h) return; box.hidden = true; inp.value = ''; inp.blur(); $('#cari').classList.remove('buka'); h.aksi(); };
    inp.addEventListener('input', debounce(gambar, 120));
    inp.addEventListener('focus', function () { if (inp.value) gambar(); Data.prefetch([['trx.semua', {}], ['nota.list', {}]], true); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sorot = Math.max(0, Math.min(hasil.length - 1, sorot + (e.key === 'ArrowDown' ? 1 : -1))); $$('.baris-cari', box).forEach(function (x, i) { x.classList.toggle('sorot', i === sorot); }); }
      else if (e.key === 'Enter') { e.preventDefault(); pilih(sorot >= 0 ? sorot : hasil.length - 1); }
      else if (e.key === 'Escape') { box.hidden = true; inp.blur(); $('#cari').classList.remove('buka'); }
    });
    box.addEventListener('mousedown', function (e) { var r = e.target.closest('[data-i]'); if (r) { e.preventDefault(); pilih(+r.dataset.i); } });
    inp.addEventListener('blur', function () { setTimeout(function () { box.hidden = true; if (!inp.value) $('#cari').classList.remove('buka'); }, 150); });
    document.addEventListener('keydown', function (e) { if ((e.key === '/' || (e.key === 'k' && (e.ctrlKey || e.metaKey))) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('.lapisan')) { e.preventDefault(); inp.focus(); } });
  }
};

var App = {
  mulai: function () {
    window.addEventListener('hashchange', function () { if (Sesi.me && Sesi.boot) Router.tampilkan(); });
    this.pasangPrefetchNiat();
    this.pasangPWA();
    if (API.demo()) { var pita = document.createElement('div'); pita.className = 'demo-pita'; pita.textContent = 'Mode demo · data contoh'; document.body.appendChild(pita); }
    if (Sesi.muat()) {
      var bootLama = Sesi.bootTersimpan();
      if (bootLama) {                                     // F5: tampil dari boot tersimpan, segarkan di latar
        Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); Shell.gambar(); Router.tampilkan();
        API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
          if (hashData(b) !== hashData(bootLama)) { var gantiMenu = b.me.peran !== bootLama.me.peran; Sesi.terapkanBoot(b); if (gantiMenu) { Shell.gambar(); Router.tampilkan(); } else Shell.gambarBadge(); }
        }).catch(function (er) { if (er.code !== 'AUTH_REQUIRED') { API.putus = true; Shell.gambarSinkron(); } });
        this.sesudahBoot();
        return;
      }
      $('#app').innerHTML = '<div class="masuk"><div class="kerangka-hal" style="width:min(560px,90vw)"><div class="k1"></div><div class="k2"></div></div></div>';
      this.muatBoot().catch(function (er) { if (er.code !== 'AUTH_REQUIRED') App.layarMasuk(er.message); });
      return;
    }
    this.layarMasuk();
  },
  muatBoot: function () {
    var self = this;
    return Promise.all([API.panggil('auth.boot', {}), Q('trx.semua'), Q('nota.list')]).then(function (h) {
      Sesi.terapkanBoot(h[0]); Shell.gambar(); Router.tampilkan(); self.sesudahBoot();
    });
  },
  sesudahBoot: function () {
    if (this._sudah) return; this._sudah = true;
    var self = this;
    // Prefetch per peran saat idle: data inti dipakai hampir semua halaman
    Data.prefetch([['trx.semua', {}], ['nota.list', {}]]);
    if (Sesi.admin()) setTimeout(function () { Data.prefetch([['setelan.get', {}]]); }, 4000);
    // Polling adaptif: hanya bila tab terlihat; 60 dtk saat aktif, 180 dtk saat diam
    var aktifTerakhir = Date.now();
    ['mousemove', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
    var tik = function () {
      var jeda_ = Date.now() - aktifTerakhir > 120000 ? 180000 : 60000;
      setTimeout(function () {
        if (document.visibilityState === 'visible' && Sesi.me && Sesi.boot) self.cekBadge().finally(tik); else tik();
      }, jeda_);
    };
    tik();
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Sesi.me && Date.now() - (self._cekTerakhir || 0) > 60000) self.cekBadge(); });
    window.addEventListener('online', function () { API.putus = false; Shell.gambarSinkron(); self.cekBadge(); });
    window.addEventListener('offline', function () { API.putus = true; Shell.gambarSinkron(); });
  },
  cekBadge: function () {
    var self = this; this._cekTerakhir = Date.now();
    return API.panggil('badge.cek', {}, { diam: true }).then(function (r) {
      API.putus = false; Shell.gambarSinkron();
      var berubah = Sesi.boot.vd !== r.vd;
      Sesi.boot.badge = { nota: r.nota }; Sesi.boot.vd = r.vd; Sesi.terapkanBoot(Sesi.boot); Shell.gambarBadge();
      if (berubah) {                                         // data diubah anggota lain → revalidasi di latar
        Object.keys(Data.c).forEach(function (k) { Data.c[k].basi = true; });
        var def = Halaman[Router.saatIni];
        Data.prefetch(((def && def.muat) ? def.muat({}) : []).concat([['trx.semua', {}], ['nota.list', {}]]), true);
        API.panggil('auth.boot', {}, { diam: true }).then(function (b) { Sesi.terapkanBoot(b); Shell.gambarBadge(); }).catch(function () { });
      }
    }).catch(function (e) { if (e.code === 'JARINGAN') { API.putus = true; Shell.gambarSinkron(); } });
  },
  pasangPrefetchNiat: function () {
    var niat = {};
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.boot) return;
        var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
        if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
        niat[id] = Date.now(); Data.prefetch(d.muat({}), true);
      }, { passive: true });
    });
  },
  pasangPWA: function () {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(function () { });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.PromptPasang = e; });
  },

  /* ---------- Layar masuk ---------- */
  layarMasuk: function (pesan) {
    this._sudah = false;
    Modal.tutupSemua();
    var cfg = {}; try { cfg = JSON.parse(localStorage.getItem('nf_cfg') || '{}'); } catch (e) { }
    var demo = API.demo();
    $('#app').innerHTML = '<main class="masuk"><div class="masuk-kartu"><div class="masuk-logo"><span class="logo-kotak" role="img" aria-label="Logo NotaFlow"></span><div><b>NotaFlow</b><small>Pembukuan UMKM</small></div></div>' +
      '<p class="lead">Catat keuangan & scan nota otomatis dalam hitungan detik</p><div id="pesanMasuk">' + (pesan ? '<div class="galat">' + esc(pesan) + '</div>' : '') + '</div>' +
      '<button class="cta" id="btnGoogle" type="button" style="height:56px;font-size:16px">' + ik('google', 's22') + 'Masuk dengan Google</button>' +
      '<form class="form-darurat" id="fDarurat" hidden><div class="isian"><label for="dUser">Nama pengguna</label><input class="masukan" id="dUser" autocomplete="username" value="darurat"></div><div class="isian"><label for="dPass">Kata sandi akses darurat</label><input class="masukan" id="dPass" type="password" autocomplete="current-password"></div><button class="tombol utama besar" type="submit">Masuk</button></form>' +
      '<p class="catatan">' + (demo ? 'Mode demo: tombol di atas masuk sebagai Admin contoh. Data hanya tersimpan di browser ini.' : 'Aman & terenkripsi untuk pembukuan pribadi dan UMKM') + '</p>' +
      (demo ? '' : '<button class="link-kecil" id="lnkDarurat" type="button">Masuk dengan akses darurat</button>') + '</div></main>';
    var tampilPesan = function (t, ok) { $('#pesanMasuk').innerHTML = t ? '<div class="' + (ok ? 'ok' : 'galat') + '">' + t + '</div>' : ''; };
    var selesai = function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var b = res.sesudah && res.sesudah[0];
      if (!b || !b.ok) return App.muatBoot();
      Sesi.terapkanBoot(b.data); Shell.gambar();
      if (!location.hash || location.hash === '#/') location.hash = '#/dashboard'; else Router.tampilkan();
      App.sesudahBoot();
    };
    var masuk = function (aksi, payload, btn) {
      Data.hapusSemua(); sibuk(btn, true); tampilPesan('');
      return T(aksi, payload, { lengkap: true, sesudah: [['auth.boot', {}], ['trx.semua', {}], ['nota.list', {}]] }).then(selesai, function (e) { sibuk(btn, false); tampilPesan(esc(e.message)); });
    };
    var btnG = $('#btnGoogle');
    btnG.onclick = function () {
      if (demo) return masuk('auth.darurat', { username: 'darurat', password: window.DemoServer.sandi }, btnG);
      var cid = cfg.clientId;
      if (!cid) { tampilPesan('Login Google belum diaktifkan oleh Admin. Gunakan <b>akses darurat</b> lalu isi Client ID di Pengaturan → Integrasi.'); $('#fDarurat').hidden = false; return; }
      var jalankan = function () {
        try {
          google.accounts.oauth2.initTokenClient({
            client_id: cid, scope: 'openid email profile', prompt: 'select_account',
            callback: function (r) { if (r.error || !r.access_token) { sibuk(btnG, false); return tampilPesan('Login Google dibatalkan.'); } masuk('auth.google', { accessToken: r.access_token }, btnG); },
            error_callback: function (e) { sibuk(btnG, false); tampilPesan(e && e.type === 'popup_closed' ? 'Jendela login ditutup.' : 'Login Google gagal. Pastikan alamat situs terdaftar di Authorized JavaScript origins.'); }
          }).requestAccessToken();
        } catch (e) { sibuk(btnG, false); tampilPesan('Google Sign-In gagal dimuat: ' + esc(e.message)); }
      };
      sibuk(btnG, true);
      if (window.google && google.accounts && google.accounts.oauth2) jalankan();
      else { var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = jalankan; s.onerror = function () { sibuk(btnG, false); tampilPesan('Tidak dapat memuat Google Sign-In. Periksa koneksi.'); }; document.head.appendChild(s); }
    };
    var lnk = $('#lnkDarurat'); if (lnk) lnk.onclick = function () { var f = $('#fDarurat'); f.hidden = !f.hidden; if (!f.hidden) $('#dPass').focus(); };
    $('#fDarurat').addEventListener('submit', function (e) { e.preventDefault(); masuk('auth.darurat', { username: $('#dUser').value.trim(), password: $('#dPass').value }, $('#fDarurat button')); });
    // Ambil Client ID terbaru (publik) & bangunkan server selagi pengguna membaca
    if (!demo) {
      API.hangatkan('masuk');
      API.panggil('auth.config', {}, { diam: true }).then(function (c) { cfg = c; try { localStorage.setItem('nf_cfg', JSON.stringify({ clientId: c.clientId, ruang: c.ruang })); } catch (e) { } if (!c.siap) tampilPesan('Server belum disetup. Jalankan <b>setupAppEnvironment</b> di Apps Script.'); }).catch(function (e) { tampilPesan(esc(e.message)); });
    }
  },
  keluar: function () { Sesi.hapus(); location.hash = '#/dashboard'; this.layarMasuk(); }
};

document.addEventListener('DOMContentLoaded', function () {
  var mulai = function () { App.mulai(); };
  if (window.DemoSiap) window.DemoSiap.then(mulai, function (e) { $('#app').innerHTML = '<div class="masuk"><div class="masuk-kartu"><div class="galat">Mode demo gagal dimuat: ' + esc(e.message) + '</div></div></div>'; });
  else mulai();
});
