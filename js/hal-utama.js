/* ============================================================================
 * hal-utama.js — Dashboard (M1), Analisa (M5), Transaksi & Kategori (M4),
 * modal tambah/ubah transaksi dan modal kategori.
 * ========================================================================== */

var ILUSTRASI = '<svg viewBox="0 0 164 164" width="164" height="164" aria-hidden="true"><defs>' +
  '<linearGradient id="ilBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E2450"/><stop offset="1" stop-color="#1B1930"/></linearGradient>' +
  '<linearGradient id="ilG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B449F6"/><stop offset="1" stop-color="#F25C9B"/></linearGradient></defs>' +
  '<rect width="164" height="164" rx="14" fill="url(#ilBg)"/>' +
  '<circle cx="124" cy="36" r="30" fill="#F25C9B" opacity=".13"/><circle cx="34" cy="128" r="26" fill="#B449F6" opacity=".16"/>' +
  '<rect x="44" y="30" width="62" height="108" rx="12" fill="#14121f" stroke="url(#ilG)" stroke-width="2.5"/>' +
  '<rect x="52" y="44" width="46" height="60" rx="4" fill="#f4f1fb"/>' +
  '<path d="M58 54h26M58 62h34M58 70h20M58 78h30" stroke="#c8b9e6" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M58 92h16" stroke="#B449F6" stroke-width="3.4" stroke-linecap="round"/><path d="M80 92h12" stroke="#F25C9B" stroke-width="3.4" stroke-linecap="round"/>' +
  '<path d="M52 104l5.75-4 5.75 4 5.75-4 5.75 4 5.75-4 5.75 4 5.75-4V104" fill="#f4f1fb"/>' +
  '<rect x="64" y="116" width="22" height="10" rx="5" fill="url(#ilG)"/>' +
  '<g transform="translate(108 70) rotate(14)"><rect width="38" height="46" rx="6" fill="#262539" stroke="#5FD4C6" stroke-width="2"/><path d="M8 12h22M8 20h16M8 28h20" stroke="#5FD4C6" stroke-width="2.6" stroke-linecap="round" opacity=".85"/></g>' +
  '<g transform="translate(14 52) rotate(-12)"><rect width="34" height="40" rx="6" fill="#262539" stroke="#B449F6" stroke-width="2"/><path d="M7 11h20M7 18h14M7 25h18" stroke="#E5B4FF" stroke-width="2.4" stroke-linecap="round" opacity=".8"/></g>' +
  '<path d="M126 22l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" fill="#FFB0CA"/><path d="M30 26l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="#E5B4FF"/>' +
  '<circle cx="140" cy="132" r="9" fill="url(#ilG)"/><text x="140" y="136" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="Inter,sans-serif">Rp</text></svg>';

/* ======================================================================
 * DASHBOARD
 * ==================================================================== */
Router.daftar('dashboard', {
  judul: 'Dashboard',
  muat: function () { return [['trx.semua', {}], ['nota.list', {}]]; },
  render: function (ctx) {
    var self = this;
    return Promise.all(this.muat().map(function (x) { return Q(x[0], x[1]); })).then(function () {
      if (ctx.basi()) return;
      var S = HST.dashboard = HST.dashboard || { rentang: 'Bulanan', kal: periodeIni(), hari: hariIni() };
      var per = periodeIni(), lalu = periodeGeser(per, -1);
      var ini = Toko.jumlah(Toko.bulan(per)), sebelum = Toko.jumlah(Toko.bulan(lalu));
      var nota = Toko.nota(), menunggu = nota.filter(function (n) { return n.st === 'Perlu Verifikasi' || n.st === 'Antre'; });
      var nama = (Sesi.me.nama || '').split(' ')[0] || 'Anda';

      // Sparkline 8 minggu
      var minggu = [], m0 = Toko.minggu(hariIni());
      for (var i = 7; i >= 0; i--) minggu.push(tglGeser(m0, -7 * i));
      var perMinggu = minggu.map(function (awal) { return Toko.jumlah(Toko.rentang(awal, tglGeser(awal, 6))); });
      var saldoJalan = 0, sparkSaldo = perMinggu.map(function (x) { saldoJalan += x.saldo; return saldoJalan; });
      var notaHarian = []; for (i = 7; i >= 0; i--) { var h = tglGeser(hariIni(), -i); notaHarian.push(nota.filter(function (n) { return String(n.at).slice(0, 10) === h; }).length); }

      var delta = function (a, b, kebalik) {
        if (!b && !a) return '<div class="ubah">Belum ada data bulan lalu</div>';
        var p = persen(a, b), baik = kebalik ? p <= 0 : p >= 0;
        return '<div class="ubah"><span class="' + (baik ? 'hijau' : 'pink') + '">' + (p >= 0 ? '▲ ' : '▼ ') + fmtPersen(Math.abs(p)).replace('+', '') + '</span> vs bulan lalu</div>';
      };
      var kartuStat = function (label, nilai, ikon, kelas, warna, spark, ubah) {
        return '<div class="kartu stat"><div class="atas"><div class="label">' + label + '</div><span class="ikon-kotak ' + kelas + '">' + ik(ikon, 's18') + '</span></div>' +
          '<div class="nilai">' + nilai + '</div>' + (ubah || '') + Grafik.spark(spark, warna) + '</div>';
      };

      // Anggaran & kategori
      var ang = Toko.anggaran(per), totBatas = 0, totPakai = 0;
      ang.forEach(function (a) { totBatas += a.batas; totPakai += Math.min(a.pakai, a.batas * 3); });
      var fracAng = totBatas ? totPakai / totBatas : 0;
      var katKeluar = Toko.perKategori(Toko.bulan(per), 'Keluar').slice(0, 4), maksKat = katKeluar.length ? katKeluar[0].total : 1;

      var html = '<div class="dash"><div class="dash-kiri">' +
        '<section class="kartu sapaan"><div><div class="salam">' + esc(salam() + ', ' + nama) + '</div><h2>Pantau arus kas Anda hari ini</h2>' +
        '<p>Ringkasan transaksi dan nota terbaru bulan ' + esc(namaBulan(per)) + '</p></div><div class="ilustrasi">' + ILUSTRASI + '</div></section>' +
        '<section class="stat-baris">' +
        kartuStat('Total<br>Pemasukan', rp(ini.masuk), 'trending_up', 'ik-hijau', '#4ADE80', perMinggu.map(function (x) { return x.masuk; }), delta(ini.masuk, sebelum.masuk)) +
        kartuStat('Total<br>Pengeluaran', rp(ini.keluar), 'trending_down', 'ik-pink', '#F25C9B', perMinggu.map(function (x) { return x.keluar; }), delta(ini.keluar, sebelum.keluar, true)) +
        kartuStat('Saldo Bersih', rp(ini.saldo), 'wallet', 'ik-ungu', '#B449F6', sparkSaldo, delta(ini.saldo, sebelum.saldo)) +
        '<a href="#/kotak-masuk" class="kartu stat" style="cursor:pointer"><div class="atas"><div class="label">Nota Menunggu<br>Verifikasi</div><span class="ikon-kotak ik-teal">' + ik('pending', 's18') + '</span></div>' +
        '<div class="nilai">' + menunggu.length + '</div><div class="ubah">' + (menunggu.length ? 'Ketuk untuk meninjau' : 'Semua nota sudah ditinjau') + '</div>' + Grafik.spark(notaHarian, '#5FD4C6') + '</a>' +
        '</section>' +
        '<section class="kartu"><div class="kartu-kepala"><div><h3>Arus Kas</h3><div class="legenda"><span><i style="background:#B449F6"></i>Pemasukan</span><span><i style="background:#5FD4C6"></i>Pengeluaran</span></div></div>' +
        '<div class="segmen" id="segArus">' + ['Harian', 'Mingguan', 'Bulanan'].map(function (r) { return '<button type="button" data-r="' + r + '" class="' + (S.rentang === r ? 'aktif' : '') + '">' + r + '</button>'; }).join('') + '</div></div>' +
        '<div class="grafik-wadah" id="gArus" style="height:300px"></div></section>' +
        '<section class="dua-kartu">' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Anggaran</h3><span class="teks-2" style="font-size:13.5px">' + BLN3[+per.slice(5) - 1] + ' ' + per.slice(0, 4) + '</span></div>' +
        (totBatas ? '<div class="donat-wadah">' + Grafik.donat(fracAng, 196, 20) + '<div class="tengah"><b>' + Math.round(fracAng * 100) + '%</b><small>Budget terpakai</small></div></div>' +
          '<div class="anggaran-bawah"><span>Terpakai: <b>' + rpRingkas(totPakai) + '</b></span><span>Limit: <b>' + rpRingkas(totBatas) + '</b></span></div>'
          : '<div class="kosong-mini">Belum ada batas anggaran. ' + (Sesi.admin() ? '<a class="tautan" href="#/transaksi">Atur di Manajer Kategori</a>' : 'Admin dapat mengaturnya di Manajer Kategori.') + '</div>') + '</div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Pengeluaran per Kategori</h3><span class="teks-2" style="font-size:13.5px">Bulan Ini</span></div>' +
        (katKeluar.length ? '<div class="batang-pil" id="batangKat">' + katKeluar.map(function (k) {
          var kt = Toko.kat(k.kat);
          return '<div class="kol"><div class="bar" data-kat="' + esc(k.kat) + '" data-nilai="' + k.total + '" style="height:' + Math.max(8, k.total / maksKat * 82) + '%;background:' + kt.warna + '"></div><span>' + esc(k.kat) + '</span></div>';
        }).join('') + '</div>' : '<div class="kosong-mini">Belum ada pengeluaran bulan ini.</div>') + '</div>' +
        '</section>' +
        '<section class="kartu"><div class="kartu-kepala" style="margin-bottom:6px"><h3>Nota Terbaru</h3><a class="tautan" href="#/kotak-masuk">Lihat semua</a></div>' +
        (nota.length ? '<div class="daftar-baris">' + nota.slice(0, 4).map(function (n) {
          var kt = Toko.kat(n.kat);
          return '<a class="baris" href="#/verifikasi/' + encodeURIComponent(n.id) + '"><span class="ikon-bulat kecil">' + ik(n.kat ? kt.ikon : 'receipt_long', 's18') + '</span>' +
            '<div class="teks"><b>' + esc(n.mer || fmtPengirim(n)) + '</b><small>' + esc(tglPendek(n.tgl || n.at)) + '</small></div>' + pillSumber(n.src) +
            '<div class="jumlah">' + (n.nom ? rp(n.nom) : '<span class="teks-2">—</span>') + '</div></a>';
        }).join('') + '</div>' : '<div class="kosong-mini">Belum ada nota. <a class="tautan" href="#/scan">Scan nota pertama</a></div>') + '</section>' +
        '</div>' +
        '<div class="dash-kanan">' + self.kanan(S) + '</div></div>';
      ctx.el.innerHTML = html;

      var gambarArus = function () {
        var d = self.dataArus(S.rentang);
        Grafik.area($('#gArus', ctx.el), { label: d.label, labelPanjang: d.panjang, seri: [{ nama: 'Pemasukan', warna: '#B449F6', data: d.masuk }, { nama: 'Pengeluaran', warna: '#5FD4C6', data: d.keluar }], tinggi: 300, aria: 'Grafik arus kas ' + S.rentang });
      };
      ctx.nanti(gambarArus);
      ctx.on('click', '#segArus button', function (e, b) {
        S.rentang = b.dataset.r; $$('#segArus button', ctx.el).forEach(function (x) { x.classList.toggle('aktif', x === b); });
        var g = $('#gArus', ctx.el); g.innerHTML = ''; var baru = g.cloneNode(false); g.parentNode.replaceChild(baru, g); gambarArus();
      });
      ctx.on('mousemove', '.batang-pil .bar', function (e, b) { var r = b.getBoundingClientRect(); Tip.tampil(r.left + r.width / 2, r.top, '<b>' + esc(b.dataset.kat) + '</b>' + rp(+b.dataset.nilai)); });
      ctx.on('mouseout', '.batang-pil .bar', function () { Tip.sembunyi(); });
      ctx.on('click', '.batang-pil .bar', function (e, b) { Tip.sembunyi(); HST.transaksi = Object.assign(HST.transaksi || {}, { per: per, kat: b.dataset.kat, tipe: 'Keluar', hal: 1 }); location.hash = '#/transaksi'; });
      self.pasangKanan(ctx, S);
    });
  },

  dataArus: function (r) {
    var label = [], panjang = [], masuk = [], keluar = [], i, j;
    if (r === 'Harian') {
      for (i = 13; i >= 0; i--) { var h = tglGeser(hariIni(), -i), x = Toko.jumlah(Toko.rentang(h, h)); label.push(+h.slice(8) + ''); panjang.push(tglPendek(h)); masuk.push(x.masuk); keluar.push(x.keluar); }
    } else if (r === 'Mingguan') {
      var m0 = Toko.minggu(hariIni());
      for (i = 7; i >= 0; i--) { var a = tglGeser(m0, -7 * i), y = Toko.jumlah(Toko.rentang(a, tglGeser(a, 6))); label.push(+a.slice(8) + ' ' + BLN3[+a.slice(5, 7) - 1]); panjang.push('Minggu ' + tglPendek(a) + ' – ' + tglPendek(tglGeser(a, 6))); masuk.push(y.masuk); keluar.push(y.keluar); }
    } else {
      for (j = 5; j >= 0; j--) { var p = periodeGeser(periodeIni(), -j), z = Toko.jumlah(Toko.bulan(p)); label.push(BLN3[+p.slice(5) - 1]); panjang.push(namaBulan(p)); masuk.push(z.masuk); keluar.push(z.keluar); }
    }
    return { label: label, panjang: panjang, masuk: masuk, keluar: keluar };
  },

  /* Kolom kanan: profil, kalender (tagihan berulang), tugas saya */
  kanan: function (S) {
    var me = Sesi.me, ruang = (Sesi.boot.ruang || {}).NAMA_RUANG || 'Ruang Kerja';
    return '<section class="kartu profil-kartu"><span class="avatar besar">' + esc(inisial(me.nama || me.email)) + '</span><div class="teks"><b>' + esc(me.nama || me.email) + '</b><small>' + (Sesi.admin() ? 'Admin' : 'Anggota') + ' · ' + esc(ruang) + '</small></div>' +
      '<button class="ikon-btn bulat" data-buka-notif aria-label="Notifikasi">' + ik('notifications') + '</button></section>' +
      '<section class="kartu kalender" id="kalender">' + this.kalender(S) + '</section>' +
      '<section class="kartu" id="tugasSaya">' + this.tugas() + '</section>';
  },
  kalender: function (S) {
    var per = S.kal, y = +per.slice(0, 4), m = +per.slice(5, 7), awal = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, n = hariDalamBulan(per);
    var tag = Toko.tagihan(per), hariTag = {};
    tag.forEach(function (t) { hariTag[t.jatuh] = 1; });
    var sel = '', prevN = hariDalamBulan(periodeGeser(per, -1));
    for (var i = 0; i < awal; i++) sel += '<button type="button" class="luar" disabled>' + (prevN - awal + 1 + i) + '</button>';
    for (var d = 1; d <= n; d++) {
      var tgl = per + '-' + ('0' + d).slice(-2), k = [];
      if (hariTag[tgl]) k.push('acara');
      if (tgl === S.hari && tgl !== hariIni()) k.push('pilih-hari');
      if (tgl === hariIni()) k.push('hari-ini');
      sel += '<button type="button" data-tgl="' + tgl + '" class="' + k.join(' ') + '" aria-label="' + tglPendek(tgl) + '">' + d + '</button>';
    }
    var item = this.agenda(S.hari);
    return '<div class="kepala-kal"><h3>' + esc(namaBulan(per)) + '</h3><div style="display:flex;gap:2px"><button class="ikon-btn" data-kal="-1" aria-label="Bulan sebelumnya" style="width:34px;height:34px">' + ik('chevron_left', 's18') + '</button><button class="ikon-btn" data-kal="1" aria-label="Bulan berikutnya" style="width:34px;height:34px">' + ik('chevron_right', 's18') + '</button></div></div>' +
      '<div class="kal-grid">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (h) { return '<div class="hr">' + h + '</div>'; }).join('') + sel + '</div>' +
      '<div class="kal-sub"><h4>' + (S.hari === hariIni() ? 'Tagihan & Jadwal Hari Ini' : 'Tagihan & Jadwal ' + esc(tglPendek(S.hari))) + '</h4>' +
      (item.length ? item.join('') : '<div class="kosong-mini">Tidak ada tagihan atau transaksi.</div>') + '</div>';
  },
  agenda: function (hari) {
    var out = [];
    Toko.tagihan(hari.slice(0, 7)).filter(function (t) { return t.jatuh === hari; }).forEach(function (t) {
      out.push('<div class="item-dalam" data-bayar="' + esc(t.tpl.id) + '" data-tgl="' + hari + '" style="cursor:pointer"><div><b>' + esc(t.tpl.mer || t.tpl.kat) + '</b><small>' + (t.lunas ? '<span class="hijau">Sudah dibayar</span>' : 'Tagihan bulanan · ketuk untuk catat bayar') + '</small></div><span class="rp">' + rp(t.tpl.nom) + '</span></div>');
    });
    Toko.trx().filter(function (t) { return t.tgl === hari && !(t.ber === 'Bulanan' && t.tgl === hari && out.length && false); }).slice(0, 3).forEach(function (t) {
      out.push('<div class="item-dalam" data-trx="' + esc(t.id) + '" style="cursor:pointer"><div><b>' + esc(t.mer || t.kat) + '</b><small>' + esc(t.kat) + (t.pada ? ' · ' + String(t.pada).slice(11, 16) + ' WIB' : '') + '</small></div><span class="rp" style="color:' + (t.tipe === 'Masuk' ? 'var(--success)' : '#d38bff') + '">' + rp(t.nom) + '</span></div>');
    });
    return out;
  },
  tugas: function () {
    var t = [], nota = Toko.nota(), per = periodeIni();
    var tunggu = nota.filter(function (n) { return n.st === 'Perlu Verifikasi' || n.st === 'Antre'; });
    if (tunggu.length) {
      var lama = tunggu.some(function (n) { return String(n.at).slice(0, 10) < tglGeser(hariIni(), -1); });
      var sumber = {}; tunggu.forEach(function (n) { sumber[n.src] = 1; });
      t.push({ judul: 'Verifikasi ' + tunggu.length + ' nota ' + (Object.keys(sumber).length === 1 ? Object.keys(sumber)[0] : ''), sub: 'Kotak Masuk Nota', label: lama ? 'Mendesak' : 'Normal', href: '#/kotak-masuk' });
    }
    Toko.tagihan(per).filter(function (x) { return !x.lunas && x.jatuh <= tglGeser(hariIni(), 7); }).forEach(function (x) {
      var sisa = Math.round((new Date(x.jatuh) - new Date(hariIni())) / 864e5);
      t.push({ judul: 'Bayar ' + (x.tpl.mer || x.tpl.kat), sub: sisa < 0 ? 'Lewat ' + (-sisa) + ' hari' : sisa === 0 ? 'Jatuh tempo hari ini' : sisa === 1 ? 'Jatuh tempo besok' : 'Jatuh tempo ' + tglPendek(x.jatuh), label: sisa <= 1 ? 'Mendesak' : 'Normal', bayar: x.tpl.id, tgl: x.jatuh });
    });
    if (Sesi.admin()) {
      var lalu = periodeGeser(per, -1);
      if (Toko.bulan(lalu).length && !Toko.terkunci(lalu)) t.push({ judul: 'Kunci rekap ' + namaBulan(lalu), sub: 'Arsip · tutup buku bulan lalu', label: 'Normal', href: '#/arsip' });
      if (!Sesi.boot.googleAktif) t.push({ judul: 'Aktifkan login Google', sub: 'Pengaturan → Integrasi', label: 'Normal', href: '#/pengaturan/integrasi' });
    }
    return '<div class="kartu-kepala"><h3>Tugas Saya</h3><span class="teks-2" style="font-size:13.5px">' + t.length + ' tersisa</span></div>' +
      (t.length ? '<div class="tugas">' + t.map(function (x) {
        return '<div class="tugas-item" ' + (x.href ? 'data-href="' + x.href + '"' : 'data-bayar="' + esc(x.bayar) + '" data-tgl="' + x.tgl + '"') + '><input type="checkbox" class="cek" aria-label="Selesaikan"><div><b>' + esc(x.judul) + '</b><small>' + esc(x.sub) + '</small></div><span class="pill ' + (x.label === 'Mendesak' ? 'pink' : '') + '">' + x.label + '</span></div>';
      }).join('') + '</div>' : '<div class="kosong-mini">Semua beres. Tidak ada tugas tertunda 🎉</div>');
  },
  pasangKanan: function (ctx, S) {
    var self = this;
    ctx.on('click', '[data-kal]', function (e, b) { S.kal = periodeGeser(S.kal, +b.dataset.kal); $('#kalender', ctx.el).innerHTML = self.kalender(S); });
    ctx.on('click', '.kal-grid button[data-tgl]', function (e, b) { S.hari = b.dataset.tgl; $('#kalender', ctx.el).innerHTML = self.kalender(S); });
    ctx.on('click', '[data-bayar]', function (e, b) { e.preventDefault(); bukaBayarTagihan(b.dataset.bayar, b.dataset.tgl); });
    ctx.on('click', '[data-trx]', function (e, b) { bukaTransaksi(b.dataset.trx); });
    ctx.on('click', '[data-href]', function (e, b) { location.hash = b.dataset.href; });
    ctx.on('click', '[data-buka-notif]', function () { Shell.bukaNotif(); });
  }
});

/* ======================================================================
 * ANALISA
 * ==================================================================== */
Router.daftar('analisa', {
  judul: 'Analisa',
  muat: function () { return [['trx.semua', {}]]; },
  render: function (ctx) {
    return Q('trx.semua').then(function () {
      if (ctx.basi()) return;
      var S = HST.analisa = HST.analisa || { mode: 'bulan' };
      var hari = hariIni(), per = periodeIni(), dari, sampai, dariL, sampaiL, label, labelL;
      if (S.mode === 'bulan') { dari = per + '-01'; sampai = hari; var pl = periodeGeser(per, -1); dariL = pl + '-01'; sampaiL = pl + '-' + hariDalamBulan(pl); label = 'Bulan Ini'; labelL = 'Bulan lalu'; }
      else if (S.mode === 'kuartal') { var q = Math.floor((+per.slice(5) - 1) / 3), y = per.slice(0, 4), m1 = q * 3 + 1; dari = y + '-' + ('0' + m1).slice(-2) + '-01'; sampai = hari; var ql = periodeGeser(dari.slice(0, 7), -3); dariL = ql + '-01'; var qa = periodeGeser(ql, 2); sampaiL = qa + '-' + hariDalamBulan(qa); label = 'Kuartal ' + (q + 1); labelL = 'Kuartal lalu'; }
      else { var th = per.slice(0, 4); dari = th + '-01-01'; sampai = hari; dariL = (th - 1) + '-01-01'; sampaiL = (th - 1) + '-12-31'; label = 'Tahun ' + th; labelL = 'Tahun lalu'; }
      var A = Toko.rentang(dari, sampai), B = Toko.rentang(dariL, sampaiL), a = Toko.jumlah(A), b = Toko.jumlah(B);
      var nHari = Math.max(1, Math.round((new Date(sampai) - new Date(dari)) / 864e5) + 1), rataH = a.keluar / nHari, rataM = a.keluar / Math.max(1, nHari / 7);
      var nHariL = Math.max(1, Math.round((new Date(sampaiL) - new Date(dariL)) / 864e5) + 1);
      var pill = function (p, kebalik) { if (!isFinite(p)) return ''; var baik = kebalik ? p <= 0 : p >= 0; return '<span class="pill ' + (baik ? 'hijau' : 'pink') + '">' + fmtPersen(p) + '</span>'; };
      var kartu = function (lbl, nilai, lalu, p, kebalik) { return '<div class="kartu"><div class="atas"><div class="label">' + lbl + '</div>' + pill(p, kebalik) + '</div><div class="nilai">' + rp(nilai) + '</div><div class="lalu">' + labelL + ': ' + rp(lalu) + '</div></div>'; };

      // Tren 6 bulan per kategori (top 4 pengeluaran)
      var bulan6 = []; for (var i = 5; i >= 0; i--) bulan6.push(periodeGeser(per, -i));
      var top = Toko.perKategori(Toko.rentang(bulan6[0] + '-01', hari), 'Keluar').slice(0, 4);
      var seri = top.map(function (t) { var k = Toko.kat(t.kat); return { nama: t.kat, warna: k.warna, data: bulan6.map(function (p) { return Toko.bulan(p).filter(function (x) { return x.tipe === 'Keluar' && x.kat === t.kat; }).reduce(function (s, x) { return s + x.nom; }, 0); }) }; });
      // Merchant terbanyak
      var mer = {}; A.filter(function (t) { return t.tipe === 'Keluar'; }).forEach(function (t) { var n = (t.mer || t.kat).trim(); mer[n] = mer[n] || { n: n, total: 0, x: 0 }; mer[n].total += t.nom; mer[n].x++; });
      var topMer = Object.keys(mer).map(function (k) { return mer[k]; }).sort(function (x, y) { return y.total - x.total; }).slice(0, 5);
      var warnaMer = ['linear-gradient(90deg,#B449F6,#9b1d6e)', '#7C6CF0', '#5FD4C6', '#FFB0CA', '#E5B4FF'];
      var ang = Toko.anggaran(per).filter(function (x) { return x.persen >= 80; });
      // Perbandingan per kategori
      var katA = {}, katB = {};
      A.forEach(function (t) { if (t.tipe === 'Keluar') katA[t.kat] = (katA[t.kat] || 0) + t.nom; });
      B.forEach(function (t) { if (t.tipe === 'Keluar') katB[t.kat] = (katB[t.kat] || 0) + t.nom; });
      var semuaKat = Object.keys(Object.assign({}, katA, katB)).sort(function (x, y) { return (katA[y] || 0) - (katA[x] || 0); });

      ctx.el.innerHTML = '<div class="kepala-hal"><div><h1>Analisa</h1><p>Perbandingan performa keuangan: ' + label + ' vs ' + labelL + '</p></div>' +
        '<div class="segmen gradien" id="segMode">' + [['bulan', 'Bulan Ini'], ['kuartal', 'Kuartal Ini'], ['tahun', 'Tahun Ini']].map(function (m) { return '<button type="button" data-m="' + m[0] + '" class="' + (S.mode === m[0] ? 'aktif' : '') + '">' + m[1] + '</button>'; }).join('') + '</div></div>' +
        '<section class="banding">' + kartu('Total<br>Pemasukan', a.masuk, b.masuk, persen(a.masuk, b.masuk)) + kartu('Total<br>Pengeluaran', a.keluar, b.keluar, persen(a.keluar, b.keluar), true) +
        kartu('Rata-rata Harian<br><small class="teks-2">pengeluaran / hari</small>', rataH, b.keluar / nHariL, persen(rataH, b.keluar / nHariL), true) +
        kartu('Rata-rata Mingguan<br><small class="teks-2">pengeluaran / minggu</small>', rataM, b.keluar / Math.max(1, nHariL / 7), persen(rataM, b.keluar / Math.max(1, nHariL / 7)), true) + '</section>' +
        '<div class="analisa" style="margin-top:26px">' +
        '<section class="kartu penuh"><div class="kartu-kepala"><div><h3>Tren Pengeluaran per Kategori</h3><div class="sub">Pergerakan 6 bulan terakhir</div>' +
        '<div class="legenda">' + seri.map(function (s) { return '<span><i style="background:' + s.warna + '"></i><b style="color:#c9c7da;font-weight:600">' + esc(s.nama) + '</b></span>'; }).join('') + '</div></div></div>' +
        (seri.length ? '<div class="grafik-wadah" id="gTren" style="height:260px"></div>' : '<div class="kosong-mini">Belum ada pengeluaran 6 bulan terakhir.</div>') + '</section>' +
        '<section class="kartu"><div class="kartu-kepala"><h3>Merchant Terbanyak</h3><span class="teks-2" style="font-weight:600;font-size:13.5px">Top ' + topMer.length + '</span></div>' +
        (topMer.length ? '<div class="peringkat">' + topMer.map(function (m, i) {
          return '<div><div class="atas"><span class="no">' + (i + 1) + '</span><b title="' + esc(m.n) + '">' + esc(m.n) + '</b><span>' + rp(m.total) + '</span></div><div class="bilah-sedang"><i style="width:' + (m.total / topMer[0].total * 100) + '%;background:' + warnaMer[i] + '"></i></div></div>';
        }).join('') + '</div>' : '<div class="kosong-mini">Belum ada pengeluaran pada periode ini.</div>') + '</section>' +
        '<section class="kartu"><div class="kartu-kepala"><h3>Peringatan Anggaran</h3>' + (ang.length ? '<span class="pill pink">Perlu Perhatian</span>' : '<span class="pill hijau">Aman</span>') + '</div>' +
        (ang.length ? '<div class="peringkat">' + ang.map(function (x) {
          var lewat = x.persen >= 100;
          return '<div><div class="atas"><b>' + esc(x.kat.nama) + '</b><span class="' + (lewat ? 'pink' : 'ungu') + '" style="font-size:13.5px">' + Math.round(x.persen) + '%</span></div><div class="bilah-sedang"><i style="width:' + Math.min(100, x.persen) + '%;background:' + (lewat ? '#9b1d6e' : '#B449F6') + '"></i></div><div class="teks-2" style="font-size:13px;margin-top:8px">' + rp(x.pakai) + ' / ' + rp(x.batas) + '</div></div>';
        }).join('') + '</div>' : '<div class="kosong-mini">Tidak ada kategori yang mendekati batas (80%) bulan ini.</div>') + '</section>' +
        '<section class="kartu penuh"><div class="kartu-kepala"><h3>Perbandingan per Kategori</h3><span class="teks-2" style="font-size:13.5px">Pengeluaran ' + label + ' vs ' + labelL.toLowerCase() + '</span></div>' +
        (semuaKat.length ? '<div class="tabel-wadah" style="display:block"><table class="tabel" style="min-width:520px"><thead><tr><th>KATEGORI</th><th class="jml">' + label.toUpperCase() + '</th><th class="jml">' + labelL.toUpperCase() + '</th><th class="jml">PERUBAHAN</th></tr></thead><tbody>' +
          semuaKat.map(function (k) { var x = katA[k] || 0, y = katB[k] || 0, p = persen(x, y); return '<tr><td><div class="ket">' + ikonKat(k, true) + '<b>' + esc(k) + '</b></div></td><td class="jml">' + rp(x) + '</td><td class="jml teks-2">' + rp(y) + '</td><td class="jml ' + (p > 0 ? 'pink' : 'hijau') + '">' + (y ? fmtPersen(p) : 'baru') + '</td></tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="kosong-mini">Belum ada data.</div>') + '</section></div>';

      ctx.nanti(function () {
        if (seri.length) Grafik.garis($('#gTren', ctx.el), { label: bulan6.map(function (p) { return BLN3[+p.slice(5) - 1]; }), labelPanjang: bulan6.map(namaBulan), seri: seri, tinggi: 260, aria: 'Tren pengeluaran per kategori' });
      });
      ctx.on('click', '#segMode button', function (e, b) { S.mode = b.dataset.m; Router.tampilkan({ diam: true }); });
    });
  }
});

/* ======================================================================
 * TRANSAKSI & KATEGORI
 * ==================================================================== */
Router.daftar('transaksi', {
  judul: 'Transaksi & Kategori',
  muat: function () { return [['trx.semua', {}]]; },
  render: function (ctx) {
    var self = this;
    return Q('trx.semua').then(function () {
      if (ctx.basi()) return;
      var S = HST.transaksi = Object.assign({ per: periodeIni(), dari: '', sampai: '', kat: '', tipe: '', met: '', tag: '', q: '', hal: 1 }, HST.transaksi || {});
      if (ctx.q.q != null) { S.q = ctx.q.q; S.per = 'semua'; S.hal = 1; history.replaceState(null, '', '#/transaksi'); }
      var list = self.saring(S), perHal = 10, nHal = Math.max(1, Math.ceil(list.length / perHal));
      if (S.hal > nHal) S.hal = nHal;
      var tampil = list.slice((S.hal - 1) * perHal, S.hal * perHal);
      var labelPer = S.per === 'semua' ? 'semua waktu' : S.per === 'kustom' ? tglPendek(S.dari) + ' – ' + tglPendek(S.sampai) : 'bulan ' + namaBulan(S.per);
      var perKat = S.per !== 'semua' && S.per !== 'kustom' ? S.per : periodeIni();
      var opsiKat = Toko.kategori().map(function (k) { return '<option value="' + esc(k.nama) + '"' + (S.kat === k.nama ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('');
      var opsiMet = (Sesi.boot.metode || []).map(function (m) { return '<option' + (S.met === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('');

      ctx.el.innerHTML = '<div class="kepala-hal hanya-hp"><div><h1>Transaksi & Kategori</h1></div></div>' +
        '<section class="kartu filter-kartu"><div class="filter-baris">' +
        '<button class="bulan-btn" id="pilihBulan" type="button">' + ik('calendar', 's18') + '<span>' + esc(S.per === 'semua' ? 'Semua Waktu' : S.per === 'kustom' ? tglPendek(S.dari) + ' – ' + tglPendek(S.sampai) : namaBulan(S.per)) + '</span>' + ik('chevron_down', 's18') + '</button>' +
        '<select class="pilih kapsul" id="fKat" aria-label="Kategori"><option value="">Semua Kategori</option>' + opsiKat + '</select>' +
        '<div class="segmen" id="fTipe">' + [['', 'Semua'], ['Masuk', 'Masuk'], ['Keluar', 'Keluar']].map(function (t) { return '<button type="button" data-t="' + t[0] + '" class="' + (S.tipe === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        '<select class="pilih kapsul" id="fMet" aria-label="Metode bayar"><option value="">Semua Metode</option>' + opsiMet + '</select>' +
        '<div class="masukan-ikon" style="flex:1;min-width:180px">' + ik('tag', 's18') + '<input class="masukan kapsul" id="fTag" placeholder="Filter #tag…" value="' + esc(S.tag) + '"></div></div>' +
        '<div class="cari-dalam">' + ik('search', 's18') + '<input class="masukan kapsul" id="fQ" placeholder="Cari keterangan, merchant, atau nominal…" value="' + esc(S.q) + '"></div></section>' +
        '<div class="trx-tata"><section class="kartu"><div class="kartu-kepala"><div><h3>Daftar Transaksi</h3><div class="sub">Menampilkan ' + tampil.length + ' dari ' + list.length + ' transaksi ' + esc(labelPer) + '</div></div>' +
        '<button class="tombol kecil hantu" id="eksporCsv" type="button">' + ik('download', 's18') + 'Ekspor CSV</button></div>' +
        (list.length ? self.tabel(tampil) + self.kartuHP(tampil) + self.paginasi(S.hal, nHal) : '<div class="kosong"><div class="ikon-bulat">' + ik('receipt_long', 's28') + '</div><b>Tidak ada transaksi</b><div>Ubah filter atau tambahkan transaksi baru.</div></div>') +
        '</section>' +
        '<section class="kartu" id="manajerKat">' + self.manajer(perKat) + '</section></div>' +
        '<button class="cta fab" type="button" data-tambah>' + ik('add', 's18') + 'Tambah Transaksi</button>';

      var ulang = function () { S.hal = 1; Router.tampilkan({ diam: true }); };
      ctx.on('change', '#fKat', function (e, el) { S.kat = el.value; ulang(); });
      ctx.on('change', '#fMet', function (e, el) { S.met = el.value; ulang(); });
      ctx.on('click', '#fTipe button', function (e, b) { S.tipe = b.dataset.t; ulang(); });
      var ketik = debounce(function (id, v) { S[id] = v; S.hal = 1; var pos = document.activeElement && document.activeElement.id; Router.tampilkan({ diam: true }); setTimeout(function () { var i = pos && document.getElementById(pos); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0); }, 250);
      ctx.on('input', '#fTag', function (e, el) { ketik('tag', el.value.trim()); });
      ctx.on('input', '#fQ', function (e, el) { ketik('q', el.value.trim()); });
      ctx.on('click', '[data-hal]', function (e, b) { S.hal = +b.dataset.hal; Router.tampilkan({ diam: true }); });
      ctx.on('click', '[data-id]', function (e, r) { bukaTransaksi(r.dataset.id); });
      ctx.on('click', '[data-tambah]', function () { bukaFormTransaksi(); });
      ctx.on('click', '#pilihBulan', function () { self.pilihPeriode(S); });
      ctx.on('click', '#eksporCsv', function () { self.ekspor(list, labelPer); });
      ctx.on('click', '[data-kat-edit]', function (e, b) { if (Sesi.admin()) bukaKategori(b.dataset.katEdit); else { S.kat = b.dataset.katEdit; ulang(); } });
      ctx.on('click', '#tambahKat', function () { bukaKategori(); });
    });
  },
  saring: function (S) {
    var q = S.q.toLowerCase(), tag = S.tag.replace(/^#/, '').toLowerCase(), qAngka = angka(S.q);
    return Toko.trx().filter(function (t) {
      if (S.per === 'kustom') { if (S.dari && t.tgl < S.dari) return false; if (S.sampai && t.tgl > S.sampai) return false; }
      else if (S.per !== 'semua' && t.tgl.slice(0, 7) !== S.per) return false;
      if (S.kat && t.kat !== S.kat) return false;
      if (S.tipe && t.tipe !== S.tipe) return false;
      if (S.met && t.met !== S.met) return false;
      if (tag && String(t.tag).toLowerCase().indexOf(tag) < 0) return false;
      if (q && (t.mer + ' ' + t.cat + ' ' + t.kat + ' ' + t.tag).toLowerCase().indexOf(q) < 0 && !(qAngka && Math.round(t.nom) === Math.round(qAngka))) return false;
      return true;
    }).sort(function (a, b) { return b.tgl.localeCompare(a.tgl) || String(b.pada).localeCompare(String(a.pada)); });
  },
  status: function (t) {
    if (t.kunci) return '<span class="pill abu">' + ik('lock', 's16') + 'Terkunci</span>';
    if (t.ber === 'Bulanan') return '<span class="pill">Berulang</span>';
    if (t.nota) return '<span class="pill hijau">Nota ✓</span>';
    if (String(t.id).indexOf('tmp') === 0) return '<span class="pill abu">Menyimpan…</span>';
    return '<span class="pill indigo">Manual</span>';
  },
  tabel: function (list) {
    var self = this;
    return '<div class="tabel-wadah"><table class="tabel"><thead><tr><th>TANGGAL</th><th>KETERANGAN</th><th>KATEGORI</th><th>METODE</th><th>STATUS</th><th class="jml">JUMLAH</th></tr></thead><tbody>' +
      list.map(function (t) {
        var tag = String(t.tag || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return '#' + x; }).join(' ');
        return '<tr class="klik" data-id="' + esc(t.id) + '"><td style="white-space:nowrap" class="teks-2">' + tglPendek(t.tgl) + '</td>' +
          '<td><div class="ket">' + ikonKat(t.kat, true) + '<div style="min-width:0"><b>' + esc(t.mer || t.cat || t.kat) + '</b><small>' + esc(tag || (t.mer && t.cat ? t.cat : '') || Toko.anggota(t.oleh)) + '</small></div></div></td>' +
          '<td style="color:#fff;font-weight:500">' + esc(t.kat) + '</td><td class="teks-2">' + esc(t.met) + '</td><td>' + self.status(t) + '</td>' +
          '<td class="jml ' + (t.tipe === 'Masuk' ? 'hijau' : 'pink') + '">' + rp(t.tipe === 'Masuk' ? t.nom : -t.nom, true) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  },
  kartuHP: function (list) {
    return '<div class="mobile-daftar daftar-baris">' + list.map(function (t) {
      return '<div class="baris" data-id="' + esc(t.id) + '">' + ikonKat(t.kat, true) + '<div class="teks"><b>' + esc(t.mer || t.cat || t.kat) + '</b><small>' + tglPendek(t.tgl) + ' · ' + esc(t.kat) + (t.kunci ? ' · 🔒' : '') + '</small></div><div class="jumlah ' + (t.tipe === 'Masuk' ? 'hijau' : '') + '">' + rp(t.tipe === 'Masuk' ? t.nom : -t.nom, true) + '</div></div>';
    }).join('') + '</div>';
  },
  paginasi: function (hal, n) {
    if (n <= 1) return '';
    var no = [], i;
    for (i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - hal) <= 1) no.push(i); else if (no[no.length - 1] !== '…') no.push('…');
    return '<div class="paginasi"><span>Halaman ' + hal + ' dari ' + n + '</span><div class="hal"><button type="button" data-hal="' + (hal - 1) + '" ' + (hal <= 1 ? 'disabled' : '') + ' aria-label="Sebelumnya">' + ik('chevron_left', 's18') + '</button>' +
      no.map(function (x) { return x === '…' ? '<button type="button" disabled>…</button>' : '<button type="button" data-hal="' + x + '" class="' + (x === hal ? 'aktif' : '') + '">' + x + '</button>'; }).join('') +
      '<button type="button" data-hal="' + (hal + 1) + '" ' + (hal >= n ? 'disabled' : '') + ' aria-label="Berikutnya">' + ik('chevron_right', 's18') + '</button></div></div>';
  },
  manajer: function (per) {
    var list = Toko.bulan(per), pakai = {};
    list.forEach(function (t) { pakai[t.kat] = (pakai[t.kat] || 0) + t.nom; });
    var kat = Toko.kategori().filter(function (k) { return k.aktif !== false; }).slice().sort(function (a, b) { return (b.batas ? 1 : 0) - (a.batas ? 1 : 0) || (pakai[b.nama] || 0) - (pakai[a.nama] || 0); });
    return '<div class="kartu-kepala"><div><h3>Manajer Kategori</h3><div class="sub">Anggaran bulan ' + esc(namaBulan(per)) + '</div></div>' + (Sesi.admin() ? '<button class="tombol" id="tambahKat" type="button">' + ik('add', 's18') + 'Kategori</button>' : '') + '</div>' +
      kat.map(function (k) {
        var p = pakai[k.nama] || 0, pr = k.batas ? p / k.batas * 100 : 0, lewat = pr >= 100;
        var info = k.batas ? '<small style="color:' + (lewat ? '#ff8fb8' : k.warna) + '">' + Math.round(pr) + '% terpakai</small>' : '<small class="teks-2">' + (k.tipe === 'Masuk' ? 'Pemasukan' : 'Tanpa batas') + '</small>';
        return '<div class="kat-kartu" data-kat-edit="' + esc(k.nama) + '" title="' + (Sesi.admin() ? 'Ubah kategori' : 'Saring kategori ini') + '"><div class="atas"><span class="titik" style="background:' + k.warna + ';width:12px;height:12px"></span><b>' + esc(k.nama) + '</b>' + info + '</div>' +
          '<div class="bilah-kecil"><i style="width:' + (k.batas ? Math.min(100, pr) : (p ? 100 : 0)) + '%;background:' + (lewat ? '#F25C9B' : k.warna) + ';opacity:' + (k.batas ? 1 : .35) + '"></i></div>' +
          '<div class="bawah"><span>' + rp(p) + '</span><span>' + (k.batas ? 'Batas: ' + rp(k.batas) : '') + '</span></div></div>';
      }).join('');
  },
  pilihPeriode: function (S) {
    var bulan = {}; Toko.trx().forEach(function (t) { var p = t.tgl.slice(0, 7); bulan[p] = (bulan[p] || 0) + 1; });
    bulan[periodeIni()] = bulan[periodeIni()] || 0;
    var daftar = Object.keys(bulan).sort().reverse().slice(0, 24);
    var m = Modal.buka({
      judul: 'Pilih periode', ukuran: 'sempit',
      isi: '<div style="display:grid;gap:8px;max-height:46vh;overflow:auto;margin-bottom:16px"><button class="chip ' + (S.per === 'semua' ? 'aktif' : '') + '" data-p="semua" style="justify-content:space-between">Semua waktu<span class="teks-2">' + Toko.trx().length + '</span></button>' +
        daftar.map(function (p) { return '<button class="chip ' + (S.per === p ? 'aktif' : '') + '" data-p="' + p + '" style="justify-content:space-between">' + namaBulan(p) + (Toko.terkunci(p) ? ' 🔒' : '') + '<span class="teks-2">' + bulan[p] + '</span></button>'; }).join('') + '</div>' +
        '<div class="label" style="margin-bottom:8px">Rentang kustom</div><div class="grid-form"><div class="isian"><label for="kDari">Dari</label><input type="date" class="masukan" id="kDari" value="' + (S.dari || periodeIni() + '-01') + '"></div><div class="isian"><label for="kSampai">Sampai</label><input type="date" class="masukan" id="kSampai" value="' + (S.sampai || hariIni()) + '"></div></div>',
      kaki: '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol utama" id="pakaiKustom">Pakai rentang</button>',
      saatBuka: function (el, m) {
        el.addEventListener('click', function (e) { var b = e.target.closest('[data-p]'); if (b) { S.per = b.dataset.p; S.hal = 1; m.tutup(); Router.tampilkan({ diam: true }); } });
        $('#pakaiKustom', el).onclick = function () { var d = $('#kDari', el).value, s = $('#kSampai', el).value; if (!d || !s || d > s) return toast('Rentang tanggal tidak valid', 'galat'); S.per = 'kustom'; S.dari = d; S.sampai = s; S.hal = 1; m.tutup(); Router.tampilkan({ diam: true }); };
      }
    });
  },
  ekspor: function (list, label) {
    var rows = [['Tanggal', 'Tipe', 'Nominal', 'Kategori', 'Merchant', 'Metode Bayar', 'Tag', 'Catatan', 'ID Nota', 'Berulang', 'Dibuat Oleh', 'ID']];
    list.forEach(function (t) { rows.push([t.tgl, t.tipe, t.nom, t.kat, t.mer, t.met, t.tag, t.cat, t.nota, t.ber, t.oleh, t.id]); });
    unduh('Transaksi NotaFlow ' + label.replace(/[^\w\- ]+/g, '') + '.csv', csv(rows), 'text/csv;charset=utf-8');
    toast(list.length + ' transaksi diekspor ke CSV', 'ok');
  }
});

/* ======================================================================
 * MODAL TRANSAKSI
 * ==================================================================== */
function bukaTransaksi(id) {
  var t = Toko.trx().filter(function (x) { return x.id === id; })[0];
  if (!t) return toast('Transaksi tidak ditemukan (mungkin sudah dihapus).', 'galat');
  var bolehUbah = !t.kunci && (Sesi.admin() || t.oleh === Sesi.uid());
  if (bolehUbah) return bukaFormTransaksi(t);
  var kt = Toko.kat(t.kat);
  Modal.buka({
    judul: 'Detail Transaksi',
    isi: '<div style="display:flex;gap:16px;align-items:center;margin-bottom:20px">' + ikonKat(t.kat) + '<div><div style="font-size:24px;font-weight:700" class="' + (t.tipe === 'Masuk' ? 'hijau' : 'pink') + '">' + rp(t.tipe === 'Masuk' ? t.nom : -t.nom, true) + '</div><div class="teks-2">' + esc(t.mer || t.kat) + '</div></div></div>' +
      (t.kunci ? '<div class="peringatan info" style="margin-bottom:16px">' + ik('lock') + '<div>Periode ' + esc(namaBulan(t.tgl.slice(0, 7))) + ' sudah dikunci. Transaksi tidak dapat diubah atau dihapus.</div></div>' : '<div class="peringatan info" style="margin-bottom:16px">' + ik('info') + '<div>Anda hanya dapat mengubah transaksi yang Anda buat sendiri.</div></div>') +
      '<div class="daftar-baris">' + [['Tanggal', tglPanjang(t.tgl)], ['Tipe', t.tipe], ['Kategori', t.kat], ['Metode Bayar', t.met], ['Tag', t.tag || '-'], ['Catatan', t.cat || '-'], ['Berulang', t.ber], ['Dicatat oleh', Toko.anggota(t.oleh) + (t.pada ? ' · ' + t.pada : '')]].map(function (r) { return '<div class="baris" style="cursor:default"><div class="teks"><small>' + r[0] + '</small><b style="white-space:normal">' + esc(r[1]) + '</b></div></div>'; }).join('') + '</div>',
    kaki: (t.nota ? '<a class="tombol garis kiri" href="#/verifikasi/' + encodeURIComponent(t.nota) + '" data-tutup>' + ik('receipt_long', 's18') + 'Lihat nota</a>' : '') + '<button class="tombol" data-tutup>Tutup</button>'
  });
}
function bukaBayarTagihan(idTpl, tgl) {
  var tpl = Toko.trx().filter(function (x) { return x.id === idTpl; })[0];
  if (!tpl) return toast('Tagihan tidak ditemukan.', 'galat');
  var per = (tgl || hariIni()).slice(0, 7), t = Toko.tagihan(per).filter(function (x) { return x.tpl.id === idTpl; })[0];
  if (t && t.lunas) return toast('Tagihan ' + (tpl.mer || tpl.kat) + ' bulan ' + namaBulan(per) + ' sudah dicatat.', 'ok');
  var tglBayar = tgl && tgl <= tglGeser(hariIni(), 1) ? tgl : hariIni();
  bukaFormTransaksi({ tipe: tpl.tipe, nom: tpl.nom, kat: tpl.kat, mer: tpl.mer, met: tpl.met, tag: tpl.tag, cat: tpl.cat, tgl: tglBayar, induk: tpl.id }, { judul: 'Catat Pembayaran Tagihan' });
}
function bukaFormTransaksi(t, o) {
  t = t || {}; o = o || {};
  var ubah = !!t.id, kategori = Toko.kategori();
  var tipe = t.tipe || 'Keluar';
  var opsiKat = function (tp, pilih) {
    return '<option value="">Pilih kategori…</option>' + kategori.filter(function (k) { return (k.aktif !== false || k.nama === pilih) && (k.tipe === 'Keduanya' || k.tipe === tp); })
      .map(function (k) { return '<option' + (k.nama === pilih ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('');
  };
  var m = Modal.buka({
    judul: o.judul || (ubah ? 'Ubah Transaksi' : 'Tambah Transaksi'),
    isi: '<form id="fTrx" novalidate><div class="segmen penuh" id="tTipe" style="margin-bottom:20px">' + ['Keluar', 'Masuk'].map(function (x) { return '<button type="button" data-t="' + x + '" class="' + (tipe === x ? 'aktif' : '') + '">' + (x === 'Keluar' ? 'Pengeluaran' : 'Pemasukan') + '</button>'; }).join('') + '</div>' +
      '<div class="grid-form"><div class="isian penuh"><label for="tNom">Nominal</label><div class="masukan-rp"><span>Rp</span><input class="masukan" id="tNom" name="nom" inputmode="decimal" autocomplete="off" placeholder="0" value="' + (t.nom ? tampilRp(t.nom) : '') + '" autofocus style="font-size:20px;height:56px"></div></div>' +
      '<div class="isian"><label for="tTgl">Tanggal</label><input type="date" class="masukan" id="tTgl" name="tgl" max="' + tglGeser(hariIni(), 1) + '" value="' + (t.tgl || hariIni()) + '"></div>' +
      '<div class="isian"><label for="tKat">Kategori</label><select class="pilih" id="tKat" name="kat">' + opsiKat(tipe, t.kat) + '</select></div>' +
      '<div class="isian"><label for="tMer">Merchant / Keterangan</label><input class="masukan" id="tMer" name="mer" maxlength="80" placeholder="mis. Indomaret, Gaji Desember" value="' + esc(t.mer || '') + '"></div>' +
      '<div class="isian"><label for="tMet">Metode Bayar</label><select class="pilih" id="tMet" name="met">' + (Sesi.boot.metode || []).map(function (x) { return '<option' + ((t.met || 'Tunai') === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
      '<div class="isian penuh"><label for="tTag">Tag <small class="teks-dim">(pisahkan dengan koma, mis. pribadi, proyek-x)</small></label><input class="masukan" id="tTag" name="tag" value="' + esc(t.tag || '') + '" placeholder="pribadi"></div>' +
      '<div class="isian penuh"><label for="tCat">Catatan</label><textarea class="masukan" id="tCat" name="cat" maxlength="500" style="min-height:80px" placeholder="Opsional">' + esc(t.cat || '') + '</textarea></div>' +
      (t.induk ? '' : '<label class="penuh" style="display:flex;align-items:center;gap:14px;cursor:pointer"><span class="saklar"><input type="checkbox" id="tBer" ' + (t.ber === 'Bulanan' ? 'checked' : '') + '><span></span></span><span><b style="color:#fff;font-weight:600">Ulangi tiap bulan</b><br><small class="teks-2">Untuk tagihan/langganan. Muncul di kalender & Tugas Saya.</small></span></label>') +
      '</div></form>',
    kaki: (ubah && Sesi.admin() ? '<button class="tombol bahaya kiri" id="tHapus" type="button">' + ik('delete', 's18') + 'Hapus</button>' : (!ubah ? '<a class="tombol hantu kiri" href="#/scan" data-tutup>' + ik('qr_scan', 's18') + 'Scan nota</a>' : '')) +
      '<button class="tombol hantu" data-tutup type="button">Batal</button><button class="tombol utama" id="tSimpan" type="button">' + ik('check', 's18') + 'Simpan</button>',
    saatBuka: function (el, m) {
      formatRibuan($('#tNom', el));
      el.addEventListener('click', function (e) {
        var b = e.target.closest('#tTipe button'); if (!b) return;
        tipe = b.dataset.t; $$('#tTipe button', el).forEach(function (x) { x.classList.toggle('aktif', x === b); });
        var k = $('#tKat', el), v = k.value; k.innerHTML = opsiKat(tipe, v);
      });
      var simpan = function () {
        var data = { tipe: tipe, nom: nilaiRp($('#tNom', el).value), tgl: $('#tTgl', el).value, kat: $('#tKat', el).value, mer: $('#tMer', el).value.trim(), met: $('#tMet', el).value, tag: $('#tTag', el).value.trim(), cat: $('#tCat', el).value.trim(), ber: $('#tBer', el) && $('#tBer', el).checked ? 'Bulanan' : 'Tidak' };
        if (ubah) data.id = t.id; if (t.induk) data.induk = t.induk;
        var f = {};
        if (!(data.nom > 0)) f.nom = 'Nominal wajib angka positif.';
        if (!data.tgl) f.tgl = 'Tanggal wajib diisi.'; else if (data.tgl > tglGeser(hariIni(), 1)) f.tgl = 'Tanggal tidak boleh lebih dari 1 hari ke depan.';
        else if (Toko.terkunci(data.tgl.slice(0, 7))) f.tgl = 'Periode ' + namaBulan(data.tgl.slice(0, 7)) + ' sudah dikunci.';
        if (!data.kat) f.kat = 'Kategori wajib dipilih.';
        if (Object.keys(f).length) return tandaiGalat($('#fTrx', el), f);
        var btn = $('#tSimpan', el); sibuk(btn, true);
        m.tutup();
        Toko.simpanTrx(data).then(function () { toast(ubah ? 'Transaksi diperbarui' : 'Transaksi tersimpan', 'ok'); }, function (e) { toastGalat(e); bukaFormTransaksi(Object.assign({}, t, data), o); });
      };
      $('#tSimpan', el).onclick = simpan;
      $('#fTrx', el).addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); simpan(); } });
      var h = $('#tHapus', el);
      if (h) h.onclick = function () {
        konfirmasi('Hapus transaksi?', 'Transaksi <b>' + esc(t.mer || t.kat) + '</b> sebesar <b>' + rp(t.nom) + '</b> akan dipindahkan ke Arsip → Terhapus dan dapat dipulihkan.', { ya: 'Hapus', bahaya: true }).then(function (ya) {
          if (!ya) return; m.tutup();
          Toko.hapusTrx(t.id).then(function () { toast('Transaksi dihapus', 'ok', { label: 'Urungkan', fn: function () { T('trx.pulihkan', { id: t.id }, { sesudah: [['trx.semua', {}]] }).then(function () { Router.segarkanDiam(); toast('Transaksi dipulihkan', 'ok'); }, toastGalat); } }); }, toastGalat);
        });
      };
    }
  });
}

/* ======================================================================
 * MODAL KATEGORI (Admin)
 * ==================================================================== */
var PALET = ['#B449F6', '#F25C9B', '#7C6CF0', '#5FD4C6', '#FFB0CA', '#E5B4FF', '#4ADE80', '#FBBF24', '#60A5FA', '#F97316', '#9A98B0'];
function bukaKategori(nama) {
  var k = nama ? Toko.kat(nama) : { nama: '', tipe: 'Keluar', warna: PALET[Toko.kategori().length % PALET.length], ikon: 'category', batas: 0, aktif: true };
  var baru = !nama;
  Modal.buka({
    judul: baru ? 'Kategori Baru' : 'Ubah Kategori',
    isi: '<form id="fKatM" class="grid-form" novalidate><div class="isian"><label for="kNama">Nama</label><input class="masukan" id="kNama" name="nama" maxlength="40" value="' + esc(k.nama) + '" ' + (baru ? 'autofocus' : 'readonly') + '>' + (baru ? '' : '<small class="bantu">Nama tidak dapat diubah agar riwayat transaksi tetap konsisten.</small>') + '</div>' +
      '<div class="isian"><label for="kTipe">Tipe</label><select class="pilih" id="kTipe" name="tipe">' + ['Keluar', 'Masuk', 'Keduanya'].map(function (x) { return '<option' + (k.tipe === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div class="isian penuh"><label>Warna</label><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">' + PALET.map(function (w) { return '<button type="button" class="warna-pil" data-w="' + w + '" aria-label="' + w + '" style="width:34px;height:34px;border-radius:50%;border:3px solid ' + (w === k.warna.toUpperCase() ? '#fff' : 'transparent') + ';background:' + w + '"></button>'; }).join('') +
      '<input class="masukan" id="kWarna" name="warna" value="' + esc(k.warna) + '" style="width:120px;height:40px" maxlength="7"></div></div>' +
      '<div class="isian penuh"><label>Ikon</label><div id="kIkon" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:8px">' + IKON_KATEGORI.map(function (i) { return '<button type="button" data-i="' + i + '" class="ikon-btn" style="width:46px;height:46px;border-radius:12px;background:' + (i === k.ikon ? 'var(--accent-soft)' : 'var(--bg-inner)') + ';color:' + (i === k.ikon ? 'var(--lavender)' : '#c9c7da') + '">' + ik(i) + '</button>'; }).join('') + '</div></div>' +
      '<div class="isian"><label for="kBatas">Batas anggaran / bulan</label><div class="masukan-rp"><span>Rp</span><input class="masukan" id="kBatas" name="batas" inputmode="numeric" value="' + (k.batas ? tampilRp(k.batas) : '') + '" placeholder="0 = tanpa batas"></div></div>' +
      '<label class="isian" style="align-content:end"><span class="label">Status</span><span style="display:flex;gap:12px;align-items:center;height:50px"><span class="saklar"><input type="checkbox" id="kAktif" ' + (k.aktif !== false ? 'checked' : '') + '><span></span></span>Aktif</span></label></form>',
    kaki: (baru ? '' : '<button class="tombol bahaya kiri" id="kHapus" type="button">' + ik('delete', 's18') + 'Hapus</button>') + '<button class="tombol hantu" data-tutup type="button">Batal</button><button class="tombol utama" id="kSimpan" type="button">Simpan</button>',
    saatBuka: function (el, m) {
      var ikon = k.ikon;
      formatRibuan($('#kBatas', el));
      el.addEventListener('click', function (e) {
        var w = e.target.closest('.warna-pil'); if (w) { $('#kWarna', el).value = w.dataset.w; $$('.warna-pil', el).forEach(function (x) { x.style.borderColor = x === w ? '#fff' : 'transparent'; }); }
        var i = e.target.closest('#kIkon button'); if (i) { ikon = i.dataset.i; $$('#kIkon button', el).forEach(function (x) { var on = x === i; x.style.background = on ? 'var(--accent-soft)' : 'var(--bg-inner)'; x.style.color = on ? 'var(--lavender)' : '#c9c7da'; }); }
      });
      var selesai = function (r, pesan) { Sesi.boot.kategori = r.kategori; Sesi.terapkanBoot(Sesi.boot); m.tutup(); Router.tampilkan({ diam: true }); toast(pesan, 'ok'); };
      $('#kSimpan', el).onclick = function () {
        var b = this; sibuk(b, true);
        T('kategori.simpan', { baru: baru, kat: { nama: $('#kNama', el).value.trim(), tipe: $('#kTipe', el).value, warna: $('#kWarna', el).value.trim(), ikon: ikon, batas: nilaiRp($('#kBatas', el).value), aktif: $('#kAktif', el).checked } })
          .then(function (r) { selesai(r, 'Kategori tersimpan'); }, function (e) { sibuk(b, false); if (e.fields) tandaiGalat($('#fKatM', el), e.fields); toastGalat(e); });
      };
      var h = $('#kHapus', el);
      if (h) h.onclick = function () {
        konfirmasi('Hapus kategori ' + esc(k.nama) + '?', 'Bila kategori sudah dipakai transaksi, kategori hanya <b>dinonaktifkan</b> agar riwayat tetap utuh.', { ya: 'Hapus', bahaya: true }).then(function (ya) {
          if (ya) T('kategori.hapus', { nama: k.nama }).then(function (r) { selesai(r, r.dinonaktifkan ? 'Kategori dinonaktifkan' : 'Kategori dihapus'); }, toastGalat);
        });
      };
    }
  });
}
