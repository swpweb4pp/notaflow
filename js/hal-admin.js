/* ============================================================================
 * hal-admin.js — Laporan PDF & Cetak (M6), Arsip (M7), Pengaturan (M8).
 * ========================================================================== */

/* ======================================================================
 * DOKUMEN LAPORAN (pratinjau A4, cetak, PDF, CSV)
 * ==================================================================== */
function susunLaporan(o) {
  var semua = Toko.rentang(o.dari, o.sampai).filter(function (t) { return !o.kat.length || o.kat.indexOf(t.kat) >= 0; })
    .sort(function (a, b) { return a.tgl.localeCompare(b.tgl) || String(a.pada).localeCompare(String(b.pada)); });
  var j = Toko.jumlah(semua), perKat = {};
  semua.forEach(function (t) { var k = perKat[t.kat] = perKat[t.kat] || { masuk: 0, keluar: 0, n: 0 }; k[t.tipe === 'Masuk' ? 'masuk' : 'keluar'] += t.nom; k.n++; });
  var nota = semua.filter(function (t) { return t.nota; });
  var ruang = (Sesi.boot.ruang || {}).NAMA_RUANG || 'Ruang Kerja';
  var satuBulan = o.dari.slice(0, 7) === o.sampai.slice(0, 7) && o.dari.slice(8) === '01' && +o.sampai.slice(8) === hariDalamBulan(o.dari.slice(0, 7));
  var judulPer = satuBulan ? namaBulan(o.dari.slice(0, 7)) : tglPendek(o.dari) + ' – ' + tglPendek(o.sampai);
  var noDok = 'NF/' + o.dari.slice(0, 4) + '/' + o.dari.slice(5, 7) + '/' + String(Math.abs(hashData([o, j.n, ruang])) % 1000).padStart(3, '0');
  return { list: semua, j: j, perKat: perKat, nota: nota, ruang: ruang, judulPer: judulPer, noDok: noDok, o: o };
}
function dokumenHTML(L, untukPdf) {
  var o = L.o, detail = o.format === 'detail';
  var kotak = function (kelas, label, nilai) { return '<div class="dk-kotak ' + kelas + '"><small>' + label + '</small><b>' + nilai + '</b></div>'; };
  var ringkas = untukPdf
    ? '<table style="width:100%;border-collapse:separate;border-spacing:12px 0;margin:26px -12px 30px"><tr>' + [['masuk', 'Total Pemasukan', rp(L.j.masuk), '#059669', '#fafafa'], ['keluar', 'Total Pengeluaran', rp(L.j.keluar), '#e11d48', '#fafafa'], ['saldo', 'Saldo Bersih', rp(L.j.saldo), '#6b21a8', '#faf5ff']].map(function (x) { return '<td style="border:1px solid #e5e7eb;border-radius:10px;padding:14px 16px;background:' + x[4] + '"><div style="color:#6b7280;font-size:12px">' + x[1] + '</div><div style="font-size:18px;font-weight:700;color:' + x[3] + '">' + x[2] + '</div></td>'; }).join('') + '</tr></table>'
    : '<div class="dk-ringkas">' + kotak('masuk', 'Total Pemasukan', rp(L.j.masuk)) + kotak('keluar', 'Total Pengeluaran', rp(L.j.keluar)) + kotak('saldo', 'Saldo Bersih', rp(L.j.saldo)) + '</div>';
  var rinci = detail ? '<h4>Rincian Transaksi</h4>' + (L.list.length ? '<table><thead><tr><th>TANGGAL</th><th>KETERANGAN</th><th>KATEGORI</th><th class="j">JUMLAH (' + esc(mataUang()) + ')</th></tr></thead><tbody>' +
    L.list.map(function (t) { var m = t.tipe === 'Masuk'; return '<tr><td class="tgl">' + tglPanjang(t.tgl) + '</td><td>' + esc(t.mer || t.cat || t.kat) + (t.mer && t.cat ? '<br><span style="color:#9ca3af;font-size:12px">' + esc(t.cat) + '</span>' : '') + '</td><td><span class="dk-pill' + (m ? ' m' : '') + '">' + esc(t.kat) + '</span></td><td class="j ' + (m ? 'pm' : 'pk') + '">' + rp(m ? t.nom : -t.nom, true) + '</td></tr>'; }).join('') +
    '</tbody></table>' : '<div class="dk-kosong">Tidak ada transaksi pada periode ini.</div>') : '';
  var kat = Object.keys(L.perKat).sort(function (a, b) { return (L.perKat[b].keluar + L.perKat[b].masuk) - (L.perKat[a].keluar + L.perKat[a].masuk); });
  var ringkasKat = '<div class="' + (detail ? 'dk-bagian' : '') + '"><h4>Ringkasan per Kategori</h4>' + (kat.length ? '<table><thead><tr><th>KATEGORI</th><th class="j">TRANSAKSI</th><th class="j">PEMASUKAN</th><th class="j">PENGELUARAN</th></tr></thead><tbody>' +
    kat.map(function (k) { var x = L.perKat[k]; return '<tr><td>' + esc(k) + '</td><td class="j" style="font-weight:400">' + x.n + '</td><td class="j pm">' + (x.masuk ? rp(x.masuk) : '–') + '</td><td class="j pk">' + (x.keluar ? rp(x.keluar) : '–') + '</td></tr>'; }).join('') +
    '</tbody></table>' : '<div class="dk-kosong">Tidak ada data.</div>') + '</div>';
  var nota = detail && L.nota.length ? '<div class="dk-bagian"><h4>Daftar Nota Terlampir</h4>' + (untukPdf
    ? '<table>' + L.nota.map(function (t) { return '<tr><td>📄 ' + esc(t.tgl + '_' + (t.mer || 'nota').replace(/\s+/g, '-') + '_' + t.nota) + '</td><td style="color:#6b7280">' + esc((t.mer || t.kat) + ' · ' + tglPendek(t.tgl)) + '</td><td class="j">' + rp(t.nom) + '</td></tr>'; }).join('') + '</table>'
    : '<div class="dk-nota">' + L.nota.slice(0, 40).map(function (t) { return '<div><span class="ikn">≡</span><span style="min-width:0"><b>' + esc(t.tgl + '_' + (t.mer || 'nota').replace(/\s+/g, '-') + '_' + t.nota) + '</b><small>' + esc((t.mer || t.kat) + ' • ' + tglPendek(t.tgl)) + '</small></span><em>' + rp(t.nom) + '</em></div>'; }).join('') + '</div>') + '</div>' : '';
  return '<div class="dk-atas"><div><div class="dk-ruang"><i></i>' + esc(L.ruang) + '</div><h2>Laporan Keuangan NotaFlow</h2><div class="dk-periode">Periode: <b>' + esc(L.judulPer) + '</b> (' + tglPanjang(o.dari) + ' - ' + tglPanjang(o.sampai) + ')</div>' +
    (o.kat.length ? '<div class="dk-periode" style="font-size:13px;margin-top:4px">Kategori: ' + esc(o.kat.join(', ')) + '</div>' : '') + '</div>' +
    '<div class="dk-meta">No. Dokumen: <b>' + L.noDok + '</b><br>Dicetak: <b>' + tglPanjang(hariIni()) + '</b><br>Mata Uang: <b>' + esc(mataUang()) + (mataUang() === 'IDR' ? ' (Rp)' : '') + '</b><br>Format: <b>' + (detail ? 'Detail' : 'Ringkas') + '</b></div></div>' +
    ringkas + rinci + ringkasKat + nota +
    '<div class="dk-kaki"><span>Dihasilkan secara otomatis oleh NotaFlow · ' + esc(Sesi.me.nama || Sesi.me.email) + '</span><span>' + L.j.n + ' transaksi</span></div>';
}
var CSS_PDF = 'body{font-family:Arial,Helvetica,sans-serif;color:#1f2937;font-size:12px;margin:0}.dk-atas{border-bottom:1px solid #e5e7eb;padding-bottom:18px}.dk-ruang{color:#8b1fd6;font-weight:bold;letter-spacing:2px;font-size:12px;text-transform:uppercase}h2{font-size:22px;margin:6px 0;color:#111827}.dk-periode{color:#6b7280;font-size:13px}.dk-meta{color:#6b7280;font-size:11px;margin-top:8px}h4{font-size:14px;margin:18px 0 10px;color:#111827}table{width:100%;border-collapse:collapse}th{text-align:left;color:#6b7280;font-size:10px;padding:6px 4px;border-bottom:1px solid #e5e7eb}td{padding:7px 4px;border-bottom:1px solid #f1f1f4;font-size:11px;vertical-align:top}.j{text-align:right;white-space:nowrap;font-weight:bold}.pm{color:#059669}.pk{color:#e11d48}.tgl{color:#6b7280;white-space:nowrap}.dk-pill{background:#f3f4f6;padding:1px 6px;border-radius:4px}.dk-kaki{border-top:1px solid #e5e7eb;margin-top:24px;padding-top:12px;color:#9ca3af;font-size:10px}.dk-bagian{margin-top:20px}.dk-kosong{color:#9ca3af;padding:10px 0}';
function unduhPdf(L, btn) {
  var nama = 'Laporan NotaFlow ' + L.judulPer;
  if (API.demo()) { toast('Mode demo: pilih "Simpan sebagai PDF" di dialog cetak.', 'warn'); setTimeout(function () { window.print(); }, 400); return Promise.resolve(); }
  sibuk(btn, true);
  var html = '<html><head><meta charset="utf-8"><style>' + CSS_PDF + '</style></head><body>' + dokumenHTML(L, true) + '</body></html>';
  return T('laporan.pdf', { html: html, nama: nama }, { batasMs: 90000, tanpaEpoch: true }).then(function (r) {
    sibuk(btn, false); unduh(r.nama, dataUrlKeBlob(r.data));
    toast('PDF diunduh' + (r.url ? ' · salinan tersimpan di Drive' : ''), 'ok');
  }, function (e) { sibuk(btn, false); toast('PDF gagal dibuat di server (' + e.message + '). Gunakan Cetak → Simpan sebagai PDF.', 'galat'); });
}
function csvLaporan(L) {
  var rows;
  if (L.o.format === 'detail') {
    rows = [['Tanggal', 'Tipe', 'Kategori', 'Merchant', 'Catatan', 'Metode', 'Tag', 'Nominal', 'ID Nota']];
    L.list.forEach(function (t) { rows.push([t.tgl, t.tipe, t.kat, t.mer, t.cat, t.met, t.tag, t.tipe === 'Masuk' ? t.nom : -t.nom, t.nota]); });
  } else {
    rows = [['Kategori', 'Jumlah Transaksi', 'Pemasukan', 'Pengeluaran']];
    Object.keys(L.perKat).forEach(function (k) { var x = L.perKat[k]; rows.push([k, x.n, x.masuk, x.keluar]); });
  }
  rows.push([]); rows.push(['Total Pemasukan', L.j.masuk]); rows.push(['Total Pengeluaran', L.j.keluar]); rows.push(['Saldo Bersih', L.j.saldo]);
  unduh('Laporan NotaFlow ' + L.judulPer + '.csv', csv(rows), 'text/csv;charset=utf-8');
}

Router.daftar('laporan', {
  judul: 'Laporan PDF & Cetak',
  muat: function () { return [['trx.semua', {}]]; },
  render: function (ctx) {
    return Q('trx.semua').then(function () {
      if (ctx.basi()) return;
      var bolehDetail = Sesi.admin();                // PRD 3.3: Pengguna = laporan ringkas
      var S = HST.laporan = HST.laporan || { dari: periodeIni() + '-01', sampai: periodeIni() + '-' + hariDalamBulan(periodeIni()), kat: [], format: bolehDetail ? 'detail' : 'ringkas' };
      if (ctx.q.per) { S.dari = ctx.q.per + '-01'; S.sampai = ctx.q.per + '-' + hariDalamBulan(ctx.q.per); history.replaceState(null, '', '#/laporan'); }
      if (!bolehDetail) S.format = 'ringkas';
      var katDipakai = Toko.kategori().map(function (k) { return k.nama; });
      var L = susunLaporan(S);
      ctx.el.innerHTML = '<div class="kepala-hal"><div><h1>Laporan PDF & Cetak</h1><p>Atur filter periode dan kategori untuk menghasilkan laporan keuangan siap cetak.</p></div></div>' +
        '<div class="lap-tata"><section class="kartu lap-filter"><div class="kartu-kepala" style="margin:0;align-items:center"><h3>Filter Laporan</h3><button class="tautan" id="reset" style="font-weight:600;font-size:13px">Reset</button></div>' +
        '<div class="grid-form" style="gap:14px"><div class="isian"><label for="lDari">Tanggal Mulai</label><input type="date" class="masukan" id="lDari" value="' + S.dari + '"></div><div class="isian"><label for="lSampai">Tanggal Akhir</label><input type="date" class="masukan" id="lSampai" value="' + S.sampai + '"></div></div>' +
        '<div class="chips" style="gap:8px">' + [['ini', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['kuartal', 'Kuartal ini'], ['tahun', 'Tahun ini']].map(function (x) { return '<button type="button" class="chip kecil" data-cepat="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="isian"><span class="label">Kategori Transaksi</span><div class="chips" style="gap:8px" id="lKat"><button type="button" class="chip kecil ungu-aktif ' + (!S.kat.length ? 'aktif' : '') + '" data-k="">Semua</button>' +
        katDipakai.map(function (k) { return '<button type="button" class="chip kecil ungu-aktif ' + (S.kat.indexOf(k) >= 0 ? 'aktif' : '') + '" data-k="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') + '</div></div>' +
        '<div class="isian"><span class="label">Format Tampilan</span><div class="segmen penuh" id="lFmt"><button type="button" data-f="ringkas" class="' + (S.format === 'ringkas' ? 'aktif' : '') + '">Ringkas</button><button type="button" data-f="detail" class="' + (S.format === 'detail' ? 'aktif' : '') + '" ' + (bolehDetail ? '' : 'disabled title="Laporan detail khusus Admin"') + '>Detail</button></div>' + (bolehDetail ? '' : '<small class="bantu">Anggota dapat membuat laporan ringkas (per kategori).</small>') + '</div>' +
        '<button class="tombol utama besar lebar" id="buat">' + ik('sparkle') + 'Buat Laporan</button><button class="tombol garis besar lebar" id="excel">' + ik('table') + 'Unduh Excel</button></section>' +
        '<div style="min-width:0"><section class="kartu lap-alat"><h3>' + ik('eye') + 'Pratinjau Dokumen A4 <span class="pill">' + (S.format === 'detail' ? 'Detail' : 'Ringkas') + '</span></h3><div class="kanan"><button class="tombol hantu" id="cetak">' + ik('print', 's18') + 'Cetak</button><button class="tombol utama" id="pdf">' + ik('download', 's18') + 'Unduh PDF</button></div></section>' +
        '<div class="a4-wadah"><div class="dokumen" id="dok">' + dokumenHTML(L) + '</div></div></div></div>';
      var ulang = function () { Router.tampilkan({ diam: true }); };
      ctx.on('change', '#lDari', function (e, el) { if (el.value) { S.dari = el.value; if (S.sampai < S.dari) S.sampai = S.dari; ulang(); } });
      ctx.on('change', '#lSampai', function (e, el) { if (el.value) { S.sampai = el.value; if (S.dari > S.sampai) S.dari = S.sampai; ulang(); } });
      ctx.on('click', '[data-cepat]', function (e, b) {
        var p = periodeIni(), c = b.dataset.cepat;
        if (c === 'ini') { S.dari = p + '-01'; S.sampai = p + '-' + hariDalamBulan(p); }
        else if (c === 'lalu') { var l = periodeGeser(p, -1); S.dari = l + '-01'; S.sampai = l + '-' + hariDalamBulan(l); }
        else if (c === 'kuartal') { var q = Math.floor((+p.slice(5) - 1) / 3) * 3 + 1, a = p.slice(0, 4) + '-' + ('0' + q).slice(-2), z = periodeGeser(a, 2); S.dari = a + '-01'; S.sampai = z + '-' + hariDalamBulan(z); }
        else { S.dari = p.slice(0, 4) + '-01-01'; S.sampai = p.slice(0, 4) + '-12-31'; }
        ulang();
      });
      ctx.on('click', '#lKat [data-k]', function (e, b) { var k = b.dataset.k; if (!k) S.kat = []; else { var i = S.kat.indexOf(k); if (i >= 0) S.kat.splice(i, 1); else S.kat.push(k); } ulang(); });
      ctx.on('click', '#lFmt [data-f]', function (e, b) { S.format = b.dataset.f; ulang(); });
      ctx.on('click', '#reset', function () { delete HST.laporan; ulang(); });
      ctx.on('click', '#buat', function () { ulang(); toast('Laporan diperbarui', 'ok'); if (window.innerWidth < 1200) $('#dok', ctx.el).scrollIntoView({ behavior: 'smooth' }); });
      ctx.on('click', '#excel', function () { csvLaporan(L); toast('Laporan diunduh (CSV, dapat dibuka di Excel)', 'ok'); });
      ctx.on('click', '#cetak', function () { window.print(); });
      ctx.on('click', '#pdf', function (e, b) { unduhPdf(L, b); });
    });
  }
});

/* ======================================================================
 * ARSIP (Admin)
 * ==================================================================== */
Router.daftar('arsip', {
  judul: 'Arsip', admin: true,
  muat: function () { return [['trx.semua', {}]]; },
  render: function (ctx) {
    var S = HST.arsip = HST.arsip || { tab: 'periode', tahun: periodeIni().slice(0, 4) };
    var janji = [Q('trx.semua')]; if (S.tab === 'terhapus') janji.push(Q('trx.terhapus'));
    return Promise.all(janji).then(function (h) {
      if (ctx.basi()) return;
      var tahunAda = {}; tahunAda[periodeIni().slice(0, 4)] = 1;
      Toko.trx().forEach(function (t) { tahunAda[t.tgl.slice(0, 4)] = 1; }); Toko.periode().forEach(function (p) { tahunAda[p.p.slice(0, 4)] = 1; });
      var isi;
      if (S.tab === 'periode') {
        var bulan = {};
        Toko.trx().forEach(function (t) { if (t.tgl.slice(0, 4) === S.tahun) bulan[t.tgl.slice(0, 7)] = 1; });
        Toko.periode().forEach(function (p) { if (p.p.slice(0, 4) === S.tahun) bulan[p.p] = 1; });
        var daftar = Object.keys(bulan).sort().reverse();
        isi = daftar.length ? '<div class="arsip-grid">' + daftar.map(function (p) {
          var info = Toko.periode().filter(function (x) { return x.p === p; })[0], kunci = info && info.status === 'Terkunci', j = Toko.jumlah(Toko.bulan(p));
          var berjalan = p === periodeIni();
          return '<section class="kartu arsip-kartu"><div class="atas"><span class="ikon-bulat kecil">' + ik('calendar', 's18') + '</span><div class="teks"><b>' + namaBulan(p) + '</b><small>1 – ' + hariDalamBulan(p) + ' ' + BLN3[+p.slice(5) - 1] + ' ' + p.slice(0, 4) + ' · ' + j.n + ' transaksi</small></div>' +
            (kunci ? '<span class="pill">' + ik('lock', 's16') + 'Terkunci</span>' : berjalan ? '<span class="pill teal">Berjalan</span>' : '<span class="pill abu">Terbuka</span>') + '</div>' +
            '<div class="isi"><div><small>Pemasukan</small><b class="hijau">+' + rp(j.masuk) + '</b></div><div><small>Pengeluaran</small><b class="pink">-' + rp(j.keluar) + '</b></div></div>' +
            (kunci && info.oleh ? '<div class="teks-2" style="font-size:12.5px;margin:-6px 0 14px">Dikunci ' + esc(Toko.anggota(info.oleh)) + ' · ' + esc(relatif(info.pada)) + '</div>' : '') +
            '<div class="aksi"><button class="tombol" data-pdf="' + p + '">' + ik('description', 's16') + 'Unduh PDF</button><button class="tombol" data-csv="' + p + '">' + ik('table', 's16') + 'CSV</button>' +
            (kunci ? '<button class="tombol" data-buka="' + p + '" style="color:#c9c7da">' + ik('restore', 's16') + 'Restore</button>' : '<button class="tombol" data-kunci="' + p + '">' + ik('lock', 's16') + 'Kunci</button>') + '</div></section>';
        }).join('') + '</div>' : kosongHTML('archive', 'Belum ada data di tahun ' + S.tahun, 'Transaksi yang dicatat akan dikelompokkan per bulan di sini.');
      } else {
        var del = h[1] || [];
        isi = '<section class="kartu">' + (del.length ? '<div class="daftar-baris">' + del.map(function (t) {
          return '<div class="baris" style="cursor:default">' + ikonKat(t.kat, true) + '<div class="teks"><b>' + esc(t.mer || t.kat) + '</b><small>' + tglPendek(t.tgl) + ' · ' + esc(t.kat) + ' · dihapus ' + esc(Toko.anggota(t.oleh)) + ' ' + esc(relatif(t.pada)) + '</small></div><div class="jumlah ' + (t.tipe === 'Masuk' ? 'hijau' : 'pink') + '">' + rp(t.tipe === 'Masuk' ? t.nom : -t.nom, true) + '</div><button class="tombol kecil" data-pulih="' + esc(t.id) + '">' + ik('restore', 's16') + 'Pulihkan</button></div>';
        }).join('') + '</div>' : '<div class="kosong"><div class="ikon-bulat">' + ik('delete', 's28') + '</div><b>Tidak ada transaksi terhapus</b></div>') + '</section>';
      }
      ctx.el.innerHTML = '<div class="kepala-hal"><div><h1>Arsip</h1><p>Rekap per periode, kunci bulan yang sudah ditutup, ekspor cadangan, dan pemulihan.</p></div></div>' +
        '<div style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:24px"><div class="segmen">' + [['periode', 'Arsip Periode'], ['terhapus', 'Transaksi Terhapus']].map(function (t) { return '<button type="button" data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? 'aktif' : '') + '" style="height:40px;padding:0 22px">' + t[1] + '</button>'; }).join('') + '</div>' +
        (S.tab === 'periode' ? '<div style="display:flex;gap:12px;flex-wrap:wrap"><select class="pilih kapsul" id="tahun" style="width:150px">' + Object.keys(tahunAda).sort().reverse().map(function (y) { return '<option' + (y === S.tahun ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select><button class="tombol utama" id="kunciBaru">' + ik('lock', 's18') + 'Kunci Periode Baru</button></div>' : '') + '</div>' + isi;
      ctx.on('click', '[data-tab]', function (e, b) { S.tab = b.dataset.tab; Router.tampilkan({ diam: true }); });
      ctx.on('change', '#tahun', function (e, el) { S.tahun = el.value; Router.tampilkan({ diam: true }); });
      ctx.on('click', '[data-csv]', function (e, b) { var p = b.dataset.csv; csvLaporan(susunLaporan({ dari: p + '-01', sampai: p + '-' + hariDalamBulan(p), kat: [], format: 'detail' })); toast('CSV ' + namaBulan(p) + ' diunduh', 'ok'); });
      ctx.on('click', '[data-pdf]', function (e, b) { var p = b.dataset.pdf; if (API.demo()) { location.hash = '#/laporan?per=' + p; return; } unduhPdf(susunLaporan({ dari: p + '-01', sampai: p + '-' + hariDalamBulan(p), kat: [], format: 'detail' }), b); });
      var kunci = function (p) {
        var j = Toko.jumlah(Toko.bulan(p)), tunda = Toko.nota().filter(function (n) { return (n.st === 'Perlu Verifikasi' || n.st === 'Antre') && String(n.tgl).slice(0, 7) === p; }).length;
        return konfirmasi('Kunci ' + namaBulan(p) + '?', 'Rekap <b>' + j.n + ' transaksi</b> (pemasukan ' + rp(j.masuk) + ', pengeluaran ' + rp(j.keluar) + ') akan dikunci: tidak dapat diubah atau dihapus sampai di-restore.' + (tunda ? '<br><br><span class="kuning">Masih ada ' + tunda + ' nota bulan ini yang belum diverifikasi.</span>' : ''), { ya: 'Kunci periode' }).then(function (ya) {
          if (!ya) return;
          return T('periode.kunci', { periode: p }, { sesudah: [['trx.semua', {}]] }).then(function () { toast(namaBulan(p) + ' dikunci', 'ok'); Router.tampilkan({ diam: true }); }, toastGalat);
        });
      };
      ctx.on('click', '[data-kunci]', function (e, b) { kunci(b.dataset.kunci); });
      ctx.on('click', '[data-buka]', function (e, b) {
        var p = b.dataset.buka;
        konfirmasi('Restore ' + namaBulan(p) + '?', 'Kunci dibuka sehingga transaksi bulan ini dapat diubah lagi. Tindakan tercatat di log audit.', { ya: 'Buka kunci' }).then(function (ya) {
          if (ya) T('periode.buka', { periode: p }, { sesudah: [['trx.semua', {}]] }).then(function () { toast(namaBulan(p) + ' dibuka kembali', 'ok'); Router.tampilkan({ diam: true }); }, toastGalat);
        });
      });
      ctx.on('click', '#kunciBaru', function () {
        var opsi = []; for (var i = 1; i <= 18; i++) { var p = periodeGeser(periodeIni(), -i + 1); if (!Toko.terkunci(p)) opsi.push(p); }
        Modal.buka({ judul: 'Kunci Periode Baru', ukuran: 'sempit', isi: '<div class="isian"><label for="perK">Pilih bulan</label><select class="pilih" id="perK">' + opsi.map(function (p) { return '<option value="' + p + '"' + (p === periodeGeser(periodeIni(), -1) ? ' selected' : '') + '>' + namaBulan(p) + ' (' + Toko.bulan(p).length + ' transaksi)</option>'; }).join('') + '</select></div>',
          kaki: '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol utama" id="lanjutK">Lanjut</button>', saatBuka: function (el, m) { $('#lanjutK', el).onclick = function () { var p = $('#perK', el).value; m.tutup(); kunci(p); }; } });
      });
      ctx.on('click', '[data-pulih]', function (e, b) { sibuk(b, true); T('trx.pulihkan', { id: b.dataset.pulih }, { sesudah: [['trx.semua', {}]] }).then(function () { toast('Transaksi dipulihkan', 'ok'); Router.tampilkan({ diam: true }); }, function (er) { sibuk(b, false); toastGalat(er); }); });
    });
  }
});

/* ======================================================================
 * PENGATURAN
 * ==================================================================== */
var TAB_SET = [['umum', 'Ruang Kerja', 'home'], ['anggota', 'Anggota & Peran', 'group'], ['sumber', 'Sumber Masuk', 'inbox'], ['notifikasi', 'Notifikasi & Kontak', 'notifications'], ['integrasi', 'Integrasi', 'link'], ['data', 'Data & Backup', 'database'], ['akun', 'Akun', 'person']];
Router.daftar('pengaturan', {
  judul: 'Pengaturan', tanpaSegarDiam: true,
  render: function (ctx) {
    var admin = Sesi.admin(), tabs = admin ? TAB_SET : TAB_SET.filter(function (t) { return t[0] === 'akun'; });
    var tab = ctx.param[0] || (HST.setTab) || tabs[0][0];
    if (!tabs.some(function (t) { return t[0] === tab; })) tab = tabs[0][0];
    HST.setTab = tab;
    var muat = { umum: ['setelan.get'], anggota: ['pengguna.list'], sumber: ['sumber.list', 'setelan.get'], notifikasi: ['setelan.get', 'kontak.list', 'notif.riwayat'], integrasi: ['setelan.get'], data: ['setelan.get'], akun: [] }[tab];
    return Promise.all(muat.map(function (a) { return Q(a, {}); })).then(function (h) {
      if (ctx.basi()) return;
      var d = {}; muat.forEach(function (a, i) { d[a] = h[i]; });
      ctx.el.innerHTML = '<div class="kepala-hal"><div><h1>Pengaturan</h1><p>' + (admin ? 'Kelola ruang kerja, anggota, sumber nota WhatsApp/email, notifikasi, dan backup.' : 'Kelola akun dan aplikasi di perangkat ini.') + '</p></div></div>' +
        '<div class="set-tata"><nav class="set-menu">' + tabs.map(function (t) { return '<button type="button" data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'aktif' : '') + '">' + ik(t[2], 's18') + t[1] + '</button>'; }).join('') + '</nav>' +
        '<div class="set-bagian" id="setIsi">' + SET[tab].html(d) + '</div></div>';
      ctx.on('click', '[data-tab]', function (e, b) { location.hash = '#/pengaturan/' + b.dataset.tab; });
      SET[tab].pasang(ctx, d);
    });
  }
});
function ulangSet() { Router.tampilkan({ diam: true }); }
function barisSet(judul, sub, kanan) { return '<div class="baris-set"><div><b>' + judul + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><div class="kanan">' + kanan + '</div></div>'; }
var SET = {};

SET.umum = {
  html: function (d) {
    var u = d['setelan.get'].umum, o = d['setelan.get'].opsi, appUrl = u.APP_URL || (location.origin + location.pathname).replace(/index\.html$/, '');
    return '<section class="kartu"><div class="kartu-kepala"><div><h3>Ruang Kerja</h3><div class="sub">Tampil di laporan, notifikasi, dan kartu profil.</div></div></div><form id="fUmum" class="grid-form" novalidate>' +
      '<div class="isian penuh"><label for="uNama">Nama ruang kerja</label><input class="masukan" id="uNama" name="NAMA_RUANG" value="' + esc(u.NAMA_RUANG) + '" maxlength="60"></div>' +
      '<div class="isian"><label for="uMu">Mata uang</label><select class="pilih" id="uMu" name="MATA_UANG">' + o.mataUang.map(function (x) { return '<option' + (u.MATA_UANG === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select><small class="bantu">Bawaan IDR (Rupiah).</small></div>' +
      '<div class="isian"><label for="uZona">Zona waktu</label><select class="pilih" id="uZona" name="ZONA_WAKTU">' + o.zona.map(function (x) { return '<option' + (u.ZONA_WAKTU === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div class="isian penuh"><label for="uUrl">Alamat aplikasi (GitHub Pages)</label><input class="masukan" id="uUrl" name="APP_URL" value="' + esc(appUrl) + '"><small class="bantu">Dipakai sebagai tautan di email/WA undangan dan rekap.</small></div>' +
      '</form><div class="aksi-bawah"><button class="tombol utama" id="simpanUmum">Simpan</button></div></section>';
  },
  pasang: function (ctx) {
    ctx.on('click', '#simpanUmum', function (e, b) {
      var f = $('#fUmum', ctx.el), ubah = {}; $$('[name]', f).forEach(function (i) { ubah[i.name] = i.value.trim(); });
      sibuk(b, true);
      T('setelan.simpan', { ubah: ubah }, { sesudah: [['setelan.get', {}]] }).then(function (r) { Sesi.boot.ruang = r.ruang; Sesi.terapkanBoot(Sesi.boot); Shell.gambar(); toast('Pengaturan ruang kerja tersimpan', 'ok'); ulangSet(); }, function (er) { sibuk(b, false); if (er.fields) tandaiGalat(f, er.fields); toastGalat(er); });
    });
  }
};

SET.anggota = {
  html: function (d) {
    var list = d['pengguna.list'];
    return '<section class="kartu"><div class="kartu-kepala"><div><h3>Anggota & Peran</h3><div class="sub">Admin: akses penuh. Pengguna/Staf: input transaksi, scan & verifikasi nota, lihat laporan ringkas.</div></div><button class="tombol utama" id="undang">' + ik('add', 's18') + 'Undang Anggota</button></div>' +
      '<div class="daftar-baris">' + list.map(function (u) {
        return '<div class="baris" data-email="' + esc(u.email) + '"><span class="avatar ' + (u.peran === 'Admin' ? '' : 'lembut') + '" style="width:40px;height:40px;font-size:13px">' + esc(inisial(u.nama || u.email)) + '</span><div class="teks"><b>' + esc(u.nama || u.email.split('@')[0]) + (u.email === Sesi.uid() ? ' <span class="teks-2" style="font-weight:400">(Anda)</span>' : '') + '</b><small>' + esc(u.email) + (u.wa ? ' · ' + esc(u.wa) : '') + (u.masuk ? ' · masuk ' + esc(relatif(u.masuk)) : ' · belum pernah masuk') + '</small></div>' +
          '<span class="pill ' + (u.peran === 'Admin' ? '' : 'indigo') + '">' + esc(u.peran) + '</span>' + (u.status !== 'Aktif' ? '<span class="pill abu">Nonaktif</span>' : '') + '<span class="teks-2">' + ik('chevron_right', 's18') + '</span></div>';
      }).join('') + '</div></section>' +
      '<section class="kartu"><h3 style="font-size:16px;margin-bottom:10px">Matriks hak akses</h3><div class="tabel-wadah" style="display:block"><table class="matriks" style="min-width:420px"><thead><tr><th>FITUR</th><th class="c">ADMIN</th><th class="c">PENGGUNA</th></tr></thead><tbody>' +
      [['Lihat dashboard, scan & verifikasi nota, input transaksi', 1, 1], ['Edit transaksi orang lain', 1, 0], ['Hapus transaksi', 1, 0], ['Kelola kategori & batas anggaran', 1, 0], ['Atur nomor WA & email yang diizinkan', 1, 0], ['Undang anggota, kunci periode, arsip & restore', 1, 0], ['Laporan PDF / Excel', 1, 'Ringkas'], ['Pengaturan ruang kerja', 1, 0]].map(function (r) { return '<tr><td>' + r[0] + '</td><td class="c hijau">✓</td><td class="c">' + (r[2] === 1 ? '<span class="hijau">✓</span>' : r[2] ? '<span class="ungu">' + r[2] + '</span>' : '<span class="teks-dim">—</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  },
  pasang: function (ctx, d) {
    var buka = function (u) {
      var baru = !u; u = u || { email: '', nama: '', peran: 'Pengguna', status: 'Aktif', wa: '' };
      Modal.buka({ judul: baru ? 'Undang Anggota' : 'Ubah Anggota',
        isi: '<form id="fAng" class="grid-form" novalidate><div class="isian penuh"><label for="aEmail">Email akun Google</label><input class="masukan" type="email" id="aEmail" name="email" value="' + esc(u.email) + '" ' + (baru ? 'autofocus' : 'readonly') + ' placeholder="nama@gmail.com"></div>' +
          '<div class="isian"><label for="aNama">Nama</label><input class="masukan" id="aNama" name="nama" value="' + esc(u.nama) + '"></div><div class="isian"><label for="aWa">No. WhatsApp (opsional)</label><input class="masukan" id="aWa" name="wa" inputmode="tel" value="' + esc(u.wa) + '" placeholder="0812…"></div>' +
          '<div class="isian"><label for="aPeran">Peran</label><select class="pilih" id="aPeran" name="peran"><option' + (u.peran === 'Pengguna' ? ' selected' : '') + '>Pengguna</option><option' + (u.peran === 'Admin' ? ' selected' : '') + '>Admin</option></select></div>' +
          '<div class="isian"><label for="aStatus">Status</label><select class="pilih" id="aStatus" name="status"><option' + (u.status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option' + (u.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
          (baru ? '<label class="penuh" style="display:flex;gap:12px;align-items:center"><input type="checkbox" class="cek" id="aUndang" checked> Kirim undangan lewat email/WA (bila notifikasi aktif)</label>' : '') +
          '<p class="penuh teks-2" style="font-size:13px">Anggota masuk dengan tombol <b>Masuk dengan Google</b> memakai email di atas. Folder Drive nota otomatis dibagikan (lihat saja), tanpa tautan publik.</p></form>',
        kaki: '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol utama" id="aSimpan">Simpan</button>',
        saatBuka: function (el, m) {
          $('#aSimpan', el).onclick = function () {
            var b = this, f = $('#fAng', el); sibuk(b, true);
            T('pengguna.simpan', { baru: baru, undang: baru && $('#aUndang', el).checked, pengguna: { email: $('#aEmail', el).value.trim(), nama: $('#aNama', el).value.trim(), wa: $('#aWa', el).value.trim(), peran: $('#aPeran', el).value, status: $('#aStatus', el).value } }, { sesudah: [['pengguna.list', {}], ['auth.boot', {}]], lengkap: true })
              .then(function (res) { terapkanBootDari(res); m.tutup(); toast(baru ? 'Anggota ditambahkan' : 'Anggota diperbarui', 'ok'); ulangSet(); }, function (er) { sibuk(b, false); if (er.fields) tandaiGalat(f, er.fields); toastGalat(er); });
          };
        } });
    };
    ctx.on('click', '#undang', function () { buka(); });
    ctx.on('click', '[data-email]', function (e, r) { buka(d['pengguna.list'].filter(function (u) { return u.email === r.dataset.email; })[0]); });
  }
};

SET.sumber = {
  html: function (d) {
    var list = d['sumber.list'], st = d['setelan.get'], u = st.umum, info = st.info;
    var grup = function (jenis, ikon) {
      var x = list.filter(function (s) { return s.jenis === jenis; });
      return '<div style="margin-top:8px"><div class="label" style="display:flex;gap:8px;align-items:center;margin-bottom:6px">' + ik(ikon, 's18') + (jenis === 'WhatsApp' ? 'Nomor WhatsApp yang diizinkan' : 'Alamat email yang diizinkan') + ' (' + x.length + ')</div>' +
        (x.length ? x.map(function (s) {
          return '<div class="baris" data-sumber="' + esc(s.id) + '"><span class="ikon-bulat kecil" style="' + (jenis === 'WhatsApp' ? 'background:rgba(74,222,128,.12);color:#4ADE80' : '') + '">' + ik(ikon, 's18') + '</span><div class="teks"><b>' + esc(s.id) + '</b><small>' + esc(s.nama || 'Tanpa nama') + (s.email ? ' · dicatat atas nama ' + esc(Toko.anggota(s.email)) : '') + (s.statusWA ? ' · WA ' + esc(s.statusWA) : '') + '</small></div>' +
            (s.aktif ? '<span class="pill hijau">Aktif</span>' : '<span class="pill abu">Nonaktif</span>') + '<span class="teks-2">' + ik('chevron_right', 's18') + '</span></div>';
        }).join('') : '<div class="kosong-mini" style="text-align:left">Belum ada. Nota dari ' + (jenis === 'WhatsApp' ? 'nomor' : 'alamat') + ' yang tidak terdaftar akan diabaikan.</div>') + '</div>';
    };
    return '<section class="kartu"><div class="kartu-kepala"><div><h3>Sumber Masuk</h3><div class="sub">Hanya pengirim di daftar ini yang notanya masuk ke Kotak Masuk.</div></div><button class="tombol utama" id="tambahSumber">' + ik('add', 's18') + 'Tambah Sumber</button></div>' +
      grup('WhatsApp', 'whatsapp') + '<div style="height:18px"></div>' + grup('Email', 'mail') + '</section>' +
      '<section class="kartu"><h3 style="font-size:16px;margin-bottom:6px">' + ik('whatsapp', 's18') + ' Cara kerja WhatsApp</h3><ol class="langkah-ol"><li>Daftarkan nomor WhatsApp khusus NotaFlow di <b>Fonnte</b> lalu isi tokennya di <b>Integrasi</b>' + (u.WA_NOMOR_APP ? ' (nomor: <b>' + esc(u.WA_NOMOR_APP) + '</b>)' : '') + '.</li><li>Di dashboard Fonnte → <b>Device</b> → <b>Webhook</b>, tempel URL webhook di bawah, aktifkan <b>Get media</b>.</li><li>Pengguna terdaftar cukup mengirim foto nota ke nomor itu. Nota masuk ke Kotak Masuk dalam ±1 menit.</li></ol>' +
      '<div class="isian" style="margin-top:14px"><label for="waApp">Nomor WhatsApp NotaFlow (untuk ditampilkan ke pengguna)</label><div style="display:flex;gap:10px"><input class="masukan" id="waApp" value="' + esc(u.WA_NOMOR_APP) + '" placeholder="0812…"><button class="tombol" id="simpanWaApp">Simpan</button></div></div>' +
      '<div class="isian" style="margin-top:14px"><span class="label">URL webhook (rahasia — jangan dibagikan)</span><div id="whBox" class="kode">••••••••••••••••••••</div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="tombol kecil" id="lihatWh">' + ik('eye', 's16') + 'Tampilkan & salin</button><button class="tombol kecil hantu" id="rotasiWh">' + ik('sync', 's16') + 'Buat ulang token</button></div>' + (info.webApp ? '' : '<small class="bantu kuning">URL web app belum terbaca. Pastikan sudah Deploy sebagai Aplikasi web.</small>') + '</div></section>' +
      '<section class="kartu"><h3 style="font-size:16px;margin-bottom:6px">' + ik('mail', 's18') + ' Cara kerja Email</h3><ol class="langkah-ol"><li>Di Gmail pemilik (<b>' + esc(info.pemilik || 'akun pemilik') + '</b>), buat filter: <b>Ke</b> = <code>' + esc((info.pemilik || 'nama@gmail.com').replace('@', '+nota@')) + '</code> → <b>Terapkan label</b> <code>' + esc(u.LABEL_GMAIL) + '</code>.</li><li>Pengirim terdaftar meneruskan email berisi foto/PDF nota ke alamat itu.</li><li>Pemicu membaca label tiap 5 menit, menyimpan lampiran ke Drive, dan menandai email sudah dibaca.</li></ol>' +
      '<div class="isian" style="margin-top:14px"><label for="lblGmail">Label Gmail</label><div style="display:flex;gap:10px"><input class="masukan" id="lblGmail" value="' + esc(u.LABEL_GMAIL) + '"><button class="tombol" id="simpanLabel">Simpan</button></div></div></section>' +
      '<section class="kartu"><h3 style="font-size:16px;margin-bottom:6px">' + ik('smartphone', 's18') + ' Bagikan dari HP</h3><p class="teks-2" style="font-size:13.5px;line-height:1.6">Setelah NotaFlow dipasang di HP (Pengaturan → Akun → Pasang aplikasi), pengguna Android dapat membagikan foto dari WhatsApp atau Galeri langsung ke NotaFlow. Foto akan terbuka di halaman Scan.</p></section>';
  },
  pasang: function (ctx, d) {
    var buka = function (s) {
      var baru = !s; s = s || { jenis: 'WhatsApp', id: '', nama: '', email: '', aktif: true };
      var anggota = (Sesi.boot.anggota || []).filter(function (a) { return a.status === 'Aktif'; });
      Modal.buka({ judul: baru ? 'Tambah Sumber Masuk' : 'Ubah Sumber Masuk',
        isi: '<form id="fSum" class="grid-form" novalidate><div class="isian"><label for="sJenis">Jenis</label><select class="pilih" id="sJenis" ' + (baru ? '' : 'disabled') + '><option' + (s.jenis === 'WhatsApp' ? ' selected' : '') + '>WhatsApp</option><option' + (s.jenis === 'Email' ? ' selected' : '') + '>Email</option></select></div>' +
          '<div class="isian"><label for="sId">' + (s.jenis === 'Email' ? 'Alamat email' : 'Nomor WhatsApp') + '</label><input class="masukan" id="sId" name="id" value="' + esc(s.id) + '" ' + (baru ? 'autofocus' : 'readonly') + ' placeholder="0812… / nama@email.com"></div>' +
          '<div class="isian"><label for="sNama">Nama pengirim</label><input class="masukan" id="sNama" value="' + esc(s.nama) + '" placeholder="mis. Bu Sari (Kasir)"></div>' +
          '<div class="isian"><label for="sEmail">Anggota terkait (opsional)</label><select class="pilih" id="sEmail" name="email"><option value="">—</option>' + anggota.map(function (a) { return '<option value="' + esc(a.email) + '"' + (s.email === a.email ? ' selected' : '') + '>' + esc(a.nama) + '</option>'; }).join('') + '</select></div>' +
          '<label class="penuh" style="display:flex;gap:12px;align-items:center"><span class="saklar"><input type="checkbox" id="sAktif" ' + (s.aktif ? 'checked' : '') + '><span></span></span>Aktif (nonaktifkan kapan saja tanpa menghapus)</label></form>',
        kaki: (baru ? '' : '<button class="tombol bahaya kiri" id="sHapus">' + ik('delete', 's18') + 'Hapus</button>') + '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol utama" id="sSimpan">Simpan</button>',
        saatBuka: function (el, m) {
          $('#sSimpan', el).onclick = function () {
            var b = this; sibuk(b, true);
            T('sumber.simpan', { baru: baru, idLama: baru ? '' : s.id, sumber: { jenis: $('#sJenis', el).value, id: $('#sId', el).value.trim(), nama: $('#sNama', el).value.trim(), email: $('#sEmail', el).value, aktif: $('#sAktif', el).checked } }, { sesudah: [['sumber.list', {}]] })
              .then(function () { m.tutup(); toast('Sumber masuk tersimpan', 'ok'); ulangSet(); }, function (er) { sibuk(b, false); if (er.fields) tandaiGalat($('#fSum', el), er.fields); toastGalat(er); });
          };
          var h = $('#sHapus', el);
          if (h) h.onclick = function () { konfirmasi('Hapus ' + esc(s.id) + '?', 'Nota dari pengirim ini tidak akan diterima lagi.', { ya: 'Hapus', bahaya: true }).then(function (ya) { if (ya) T('sumber.hapus', { id: s.id }, { sesudah: [['sumber.list', {}]] }).then(function () { m.tutup(); ulangSet(); toast('Sumber dihapus', 'ok'); }, toastGalat); }); };
        } });
    };
    ctx.on('click', '#tambahSumber', function () { buka(); });
    ctx.on('click', '[data-sumber]', function (e, r) { buka(d['sumber.list'].filter(function (s) { return s.id === r.dataset.sumber; })[0]); });
    var simpan1 = function (k, v, b) { sibuk(b, true); T('setelan.simpan', { ubah: (function () { var o = {}; o[k] = v; return o; })() }, { sesudah: [['setelan.get', {}]] }).then(function (r) { Sesi.boot.ruang = r.ruang; sibuk(b, false); toast('Tersimpan', 'ok'); }, function (er) { sibuk(b, false); toastGalat(er); }); };
    ctx.on('click', '#simpanWaApp', function (e, b) { simpan1('WA_NOMOR_APP', $('#waApp', ctx.el).value.trim(), b); });
    ctx.on('click', '#simpanLabel', function (e, b) { simpan1('LABEL_GMAIL', $('#lblGmail', ctx.el).value.trim(), b); });
    ctx.on('click', '#lihatWh', function (e, b) { sibuk(b, true); T('webhook.url', {}, { tanpaEpoch: true }).then(function (r) { sibuk(b, false); $('#whBox', ctx.el).textContent = r.url || '(Deploy web app dulu)'; if (r.url) salinTeks(r.url); }, function (er) { sibuk(b, false); toastGalat(er); }); });
    ctx.on('click', '#rotasiWh', function () { konfirmasi('Buat ulang token webhook?', 'URL lama berhenti berfungsi. Anda perlu menempel URL baru di Fonnte.', { ya: 'Buat ulang' }).then(function (ya) { if (ya) T('webhook.rotasi', {}, { tanpaEpoch: true }).then(function (r) { $('#whBox', ctx.el).textContent = r.url; salinTeks(r.url); }, toastGalat); }); });
  }
};

SET.notifikasi = {
  html: function (d) {
    var st = d['setelan.get'], u = st.umum, kontak = d['kontak.list'], riw = d['notif.riwayat'];
    var tokenAda = st.rahasia.FONNTE_TOKEN.ada;
    return '<section class="kartu"><div class="kartu-kepala"><div><h3>Saklar Utama</h3><div class="sub">Semua pesan dikirim lewat antrean oleh pemicu tiap menit, sehingga aplikasi tetap cepat.</div></div></div>' +
      barisSet('WhatsApp (Fonnte)', tokenAda ? 'Token terpasang: ' + esc(st.rahasia.FONNTE_TOKEN.samar) : '<span class="kuning">Token Fonnte belum diisi (Integrasi)</span>', '<label class="saklar"><input type="checkbox" id="swWA" ' + (u.NOTIF_WA_AKTIF === 'on' ? 'checked' : '') + '><span></span></label>') +
      barisSet('Email (Gmail pemilik)', 'Sisa kuota hari ini: ' + (st.info.kuotaEmail >= 0 ? st.info.kuotaEmail : '?') + ' email · rekap dikirim sekali sehari', '<label class="saklar"><input type="checkbox" id="swEM" ' + (u.NOTIF_EMAIL_AKTIF === 'on' ? 'checked' : '') + '><span></span></label>') +
      '</section><section class="kartu"><div class="kartu-kepala"><div><h3>Kejadian</h3><div class="sub">Atur kanal per kejadian.</div></div><button class="tombol kecil" id="simpanMatriks">Simpan</button></div><div class="tabel-wadah" style="display:block"><table class="matriks" style="min-width:420px"><thead><tr><th>KEJADIAN</th><th class="c">WA</th><th class="c">EMAIL</th></tr></thead><tbody>' +
      st.matriks.map(function (m) { return '<tr data-ev="' + m.kode + '"><td>' + esc(m.label) + '</td><td class="c"><input type="checkbox" class="cek" data-k="wa" ' + (m.wa ? 'checked' : '') + '></td><td class="c"><input type="checkbox" class="cek" data-k="email" ' + (m.email ? 'checked' : '') + '></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px;align-items:end"><div class="isian" style="flex:1;min-width:220px"><label for="tesTujuan">Kirim tes ke</label><input class="masukan" id="tesTujuan" placeholder="0812… atau email"></div><button class="tombol" id="kirimTes">' + ik('send', 's18') + 'Kirim tes</button></div></section>' +
      '<section class="kartu"><div class="kartu-kepala"><div><h3>Kontak & Pesan Massal</h3><div class="sub">Gabungan anggota dan pengirim nota. Kontak opt-out tidak menerima pesan massal.</div></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="tombol kecil hantu" id="cekWA">' + ik('shield', 's16') + 'Cek nomor WA</button><button class="tombol kecil utama" id="blast">' + ik('send', 's16') + 'Kirim pesan</button></div></div>' +
      (kontak.length ? '<div class="tabel-wadah" style="display:block"><table class="tabel" style="min-width:560px"><thead><tr><th style="width:36px"><input type="checkbox" class="cek" id="pilihSemua" aria-label="Pilih semua"></th><th>KONTAK</th><th>JENIS</th><th>STATUS WA</th><th>OPT-OUT</th></tr></thead><tbody>' +
        kontak.map(function (k) { return '<tr><td><input type="checkbox" class="cek" data-kontak="' + esc(k.kunci) + '" ' + (k.optOut ? 'disabled' : '') + '></td><td><b style="color:#fff">' + esc(k.nama) + '</b><br><small class="teks-2">' + esc([k.wa, k.email].filter(Boolean).join(' · ')) + '</small></td><td class="teks-2">' + esc(k.peran) + '</td><td>' + (k.statusWA ? '<span class="pill ' + (k.statusWA === 'Terdaftar' ? 'hijau' : 'pink') + '">' + esc(k.statusWA) + '</span>' : '<span class="teks-dim">—</span>') + '</td><td><label class="saklar"><input type="checkbox" data-optout="' + esc(k.kunci) + '" data-sumber="' + esc(k.sumber) + '" ' + (k.optOut ? 'checked' : '') + '><span></span></label></td></tr>'; }).join('') +
        '</tbody></table></div>' : '<div class="kosong-mini">Belum ada kontak.</div>') +
      '<div class="grid-form" style="margin-top:18px"><div class="isian"><label for="bBatch">Ukuran batch</label><select class="pilih" id="bBatch">' + ['10', '20', '50'].map(function (x) { return '<option' + (u.BLAST_BATCH === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select><small class="bantu">Pesan per menit (anti-blokir).</small></div><div class="isian"><label for="bJeda">Jeda antar pesan (detik)</label><select class="pilih" id="bJeda">' + ['3', '4', '5', '6', '7', '8'].map(function (x) { return '<option' + (u.BLAST_JEDA === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div></section>' +
      '<section class="kartu"><div class="kartu-kepala"><h3>Riwayat Antrean</h3><button class="tombol kecil hantu" id="segarRiw">' + ik('sync', 's16') + 'Segarkan</button></div>' +
      (riw.length ? '<div class="daftar-baris">' + riw.slice(0, 40).map(function (r) { return '<div class="baris" style="cursor:default"><span class="ikon-bulat kecil">' + ik(r.kanal === 'WA' ? 'whatsapp' : 'mail', 's18') + '</span><div class="teks"><b>' + esc(r.nama || r.tujuan) + ' <span class="teks-2" style="font-weight:400">· ' + esc(r.event) + '</span></b><small>' + esc(r.pesan) + '</small></div><div style="text-align:right"><span class="pill ' + (r.status === 'Terkirim' ? 'hijau' : r.status === 'Gagal' ? 'pink' : 'abu') + '">' + esc(r.status) + '</span><br><small class="teks-2">' + esc(relatif(r.kirim || r.dibuat)) + '</small></div></div>'; }).join('') + '</div>' : '<div class="kosong-mini">Belum ada notifikasi.</div>') + '</section>';
  },
  pasang: function (ctx, d) {
    var simpan = function (ubah, pesan) { return T('setelan.simpan', { ubah: ubah }, { sesudah: [['setelan.get', {}]] }).then(function () { toast(pesan || 'Tersimpan', 'ok'); }, function (e) { toastGalat(e); ulangSet(); }); };
    ctx.on('change', '#swWA', function (e, el) { simpan({ NOTIF_WA_AKTIF: el.checked ? 'on' : 'off' }, 'WhatsApp ' + (el.checked ? 'aktif' : 'nonaktif')); });
    ctx.on('change', '#swEM', function (e, el) { simpan({ NOTIF_EMAIL_AKTIF: el.checked ? 'on' : 'off' }, 'Email ' + (el.checked ? 'aktif' : 'nonaktif')); });
    ctx.on('change', '#bBatch', function (e, el) { simpan({ BLAST_BATCH: el.value }); });
    ctx.on('change', '#bJeda', function (e, el) { simpan({ BLAST_JEDA: el.value }); });
    ctx.on('click', '#simpanMatriks', function (e, b) {
      var m = {}; $$('[data-ev]', ctx.el).forEach(function (tr) { m[tr.dataset.ev] = { wa: $('[data-k=wa]', tr).checked, email: $('[data-k=email]', tr).checked }; });
      sibuk(b, true); simpan({ NOTIF_MATRIKS: JSON.stringify(m) }, 'Pengaturan kejadian tersimpan').then(function () { sibuk(b, false); });
    });
    ctx.on('click', '#kirimTes', function (e, b) {
      var t = $('#tesTujuan', ctx.el).value.trim(); if (!t) return toast('Isi nomor WA atau email tujuan', 'galat');
      sibuk(b, true); T('notif.tes', { kanal: /@/.test(t) ? 'EMAIL' : 'WA', tujuan: t }, { batasMs: 60000 }).then(function (r) { sibuk(b, false); toast('Tes: ' + r.status + (r.respon ? ' (' + r.respon + ')' : ''), r.status === 'Terkirim' ? 'ok' : 'galat'); }, function (er) { sibuk(b, false); toastGalat(er); });
    });
    ctx.on('change', '#pilihSemua', function (e, el) { $$('[data-kontak]:not([disabled])', ctx.el).forEach(function (c) { c.checked = el.checked; }); });
    ctx.on('change', '[data-optout]', function (e, el) { T('kontak.optout', { sumber: el.dataset.sumber, kunci: el.dataset.optout, nilai: el.checked }, { sesudah: [['kontak.list', {}]] }).then(function () { toast(el.checked ? 'Kontak opt-out' : 'Kontak aktif lagi', 'ok'); ulangSet(); }, toastGalat); });
    ctx.on('click', '#cekWA', function (e, b) { sibuk(b, true); T('kontak.cekWA', {}, { batasMs: 60000, sesudah: [['kontak.list', {}]] }).then(function (r) { toast(r.terdaftar + ' dari ' + r.diperiksa + ' nomor terdaftar di WhatsApp', 'ok'); ulangSet(); }, function (er) { sibuk(b, false); toastGalat(er); }); });
    ctx.on('click', '#segarRiw', function () { Q('notif.riwayat', {}, { paksa: true }).then(ulangSet); });
    ctx.on('click', '#blast', function () {
      var dipilih = $$('[data-kontak]:checked', ctx.el).map(function (c) { return c.dataset.kontak; });
      if (!dipilih.length) return toast('Centang kontak yang akan dikirimi pesan dulu.', 'warn');
      Modal.buka({ judul: 'Kirim Pesan ke ' + dipilih.length + ' Kontak',
        isi: '<div class="grid-form"><div class="isian"><label for="bKanal">Kanal</label><select class="pilih" id="bKanal"><option value="WA">WhatsApp</option><option value="EMAIL">Email</option></select></div><div class="isian"><label for="bJudul">Judul (email)</label><input class="masukan" id="bJudul" placeholder="Opsional"></div>' +
          '<div class="isian penuh"><label for="bPesan">Pesan</label><textarea class="masukan" id="bPesan" placeholder="Halo {nama}, …"></textarea><small class="bantu">Gunakan {nama} dan {ruang}. Dikirim bertahap per batch dengan jeda acak.</small></div></div>',
        kaki: '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol utama" id="bKirim">' + ik('send', 's18') + 'Masukkan antrean</button>',
        saatBuka: function (el, m) { $('#bKirim', el).onclick = function () { var b = this; sibuk(b, true); T('notif.blast', { kanal: $('#bKanal', el).value, judul: $('#bJudul', el).value, pesan: $('#bPesan', el).value, kontak: dipilih }).then(function (r) { m.tutup(); toast(r.jumlah + ' pesan masuk antrean (±' + r.perkiraanMenit + ' menit)' + (r.dilewati ? ', ' + r.dilewati + ' dilewati' : ''), 'ok'); }, function (er) { sibuk(b, false); toastGalat(er); }); }; } });
    });
  }
};

SET.integrasi = {
  html: function (d) {
    var st = d['setelan.get'], r = st.rahasia, origin = location.origin;
    var kolom = function (k, judul, sub, ph) {
      return '<section class="kartu"><div class="kartu-kepala"><div><h3>' + judul + '</h3><div class="sub">' + sub + '</div></div>' + (r[k].ada ? '<span class="pill hijau">Terpasang</span>' : '<span class="pill abu">Belum</span>') + '</div>' +
        (r[k].ada ? '<div class="kode" style="margin-bottom:12px">' + esc(r[k].samar) + '</div>' : '') +
        '<div style="display:flex;gap:10px;flex-wrap:wrap"><input class="masukan" style="flex:1;min-width:220px" data-rahasia="' + k + '" placeholder="' + esc(ph) + '" autocomplete="off" spellcheck="false"><button class="tombol utama" data-simpan-r="' + k + '">Simpan</button>' + (r[k].ada ? '<button class="tombol hantu" data-hapus-r="' + k + '">Hapus</button>' : '') + '</div></section>';
    };
    return kolom('GOOGLE_CLIENT_ID', ik('google', 's18') + ' Login Google (OAuth Client ID)', 'Buat di Google Cloud Console → Clients → Web application. Tambahkan <b>Authorized JavaScript origin</b>: <code>' + esc(origin) + '</code>', '1234567890-abc.apps.googleusercontent.com') +
      kolom('FONNTE_TOKEN', ik('whatsapp', 's18') + ' WhatsApp Gateway (Fonnte)', 'Token perangkat dari fonnte.com → Device → Token. Disimpan di Script Properties, hanya tampil tersamar.', 'Tempel token Fonnte') +
      kolom('GEMINI_API_KEY', ik('sparkle', 's18') + ' Pembaca Nota AI (opsional)', 'Tanpa kunci ini NotaFlow memakai OCR bawaan Google Drive (gratis). Dengan kunci Gemini dari aistudio.google.com, pembacaan total/tanggal/merchant lebih akurat.', 'AIza…') +
      '<section class="kartu">' + barisSet('Model AI', 'Model Gemini yang dipakai bila kunci diisi', '<input class="masukan" id="model" style="width:220px" value="' + esc(st.umum.GEMINI_MODEL) + '"><button class="tombol" id="simpanModel">Simpan</button>') + '</section>';
  },
  pasang: function (ctx) {
    var kirim = function (k, nilai, b) {
      sibuk(b, true);
      T('rahasia.simpan', { kunci: k, nilai: nilai }, { sesudah: [['setelan.get', {}], ['auth.boot', {}]], lengkap: true }).then(function (res) { terapkanBootDari(res); toast(nilai === '__HAPUS__' ? 'Dihapus' : 'Tersimpan aman di Script Properties', 'ok'); ulangSet(); }, function (er) { sibuk(b, false); toastGalat(er); });
    };
    ctx.on('click', '[data-simpan-r]', function (e, b) { var k = b.dataset.simpanR, v = $('[data-rahasia="' + k + '"]', ctx.el).value.trim(); if (!v) return toast('Isi nilainya dulu', 'galat'); kirim(k, v, b); });
    ctx.on('click', '[data-hapus-r]', function (e, b) { var k = b.dataset.hapusR; konfirmasi('Hapus ' + k + '?', 'Fitur yang memakai kunci ini akan berhenti bekerja.', { ya: 'Hapus', bahaya: true }).then(function (ya) { if (ya) kirim(k, '__HAPUS__', b); }); });
    ctx.on('click', '#simpanModel', function (e, b) { sibuk(b, true); T('setelan.simpan', { ubah: { GEMINI_MODEL: $('#model', ctx.el).value.trim() } }).then(function () { sibuk(b, false); toast('Model tersimpan', 'ok'); }, function (er) { sibuk(b, false); toastGalat(er); }); });
  }
};

SET.data = {
  html: function (d) {
    var info = d['setelan.get'].info;
    return '<section class="kartu"><div class="kartu-kepala"><div><h3>Backup & Ekspor</h3><div class="sub">Salinan spreadsheet disimpan di folder Drive/Backup.</div></div></div>' +
      barisSet('Backup spreadsheet sekarang', 'Membuat salinan lengkap database di Google Drive', '<button class="tombol" id="backup">' + ik('cloud_done', 's18') + 'Backup</button>') +
      barisSet('Unduh seluruh data (JSON)', 'Transaksi, nota, kategori, anggota, sumber masuk, periode, pengaturan', '<button class="tombol" id="eksporJson">' + ik('download', 's18') + 'Unduh</button>') +
      barisSet('Unduh semua transaksi (CSV)', 'Dapat dibuka di Excel atau Google Sheets', '<button class="tombol" id="eksporCsvAll">' + ik('table', 's18') + 'Unduh</button>') +
      barisSet('Segarkan data dari Sheets', 'Pakai setelah mengedit spreadsheet secara langsung', '<button class="tombol hantu" id="bersih">' + ik('sync', 's18') + 'Bersihkan cache</button>') + '</section>' +
      '<section class="kartu"><div class="kartu-kepala"><div><h3>Migrasi dari Spreadsheet Lama</h3><div class="sub">Spreadsheet lama hanya dibaca. Jalankan <b>Pindai</b> dulu; impor aman diulang (tidak membuat data ganda).</div></div></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><input class="masukan" id="migSumber" style="flex:1;min-width:240px" placeholder="URL atau ID spreadsheet lama (akun Google yang sama)"><button class="tombol" id="migPindai">' + ik('search', 's18') + 'Pindai</button><button class="tombol utama" id="migJalan" disabled>' + ik('database', 's18') + 'Jalankan</button></div><div id="migHasil" style="margin-top:16px"></div></section>' +
      '<section class="kartu"><div class="kartu-kepala"><h3>Informasi Sistem</h3><button class="tombol kecil hantu" id="lihatLog">' + ik('history', 's16') + 'Log audit</button></div>' +
      barisSet('Versi', 'Frontend ' + esc(window.VERSI_APP || '') + ' · Server ' + esc(info.versi), '') +
      barisSet('Spreadsheet database', info.spreadsheet ? '<a class="tautan" target="_blank" rel="noopener" href="' + esc(info.spreadsheet) + '">Buka di Google Sheets ↗</a>' : '-', '') +
      barisSet('Folder Drive', info.folder ? '<a class="tautan" target="_blank" rel="noopener" href="' + esc(info.folder) + '">Buka folder nota & laporan ↗</a>' : '-', '') +
      barisSet('Pemicu terjadwal', info.pemicu.length ? esc(info.pemicu.join(', ')) + ' (tiap 1 menit)' : '<span class="kuning">Belum ada — jalankan setupAppEnvironment()</span>', '') +
      barisSet('Waktu respons terakhir', (API.lastMs || 0) + ' ms di server', '') + '</section>';
  },
  pasang: function (ctx) {
    ctx.on('click', '#backup', function (e, b) { sibuk(b, true); T('backup.buat', {}, { batasMs: 90000, tanpaEpoch: true }).then(function (r) { sibuk(b, false); toast('Backup dibuat: ' + r.nama, 'ok', { label: 'Buka', fn: function () { window.open(r.url, '_blank', 'noopener'); } }); }, function (er) { sibuk(b, false); toastGalat(er); }); });
    ctx.on('click', '#eksporJson', function (e, b) { sibuk(b, true); Q('ekspor.semua', {}, { paksa: true }).then(function (r) { sibuk(b, false); unduh('NotaFlow-data-' + hariIni() + '.json', JSON.stringify(r, null, 1), 'application/json'); }, function (er) { sibuk(b, false); toastGalat(er); }); });
    ctx.on('click', '#eksporCsvAll', function () { Halaman.transaksi.ekspor(Toko.trx(), 'semua'); });
    ctx.on('click', '#bersih', function (e, b) { sibuk(b, true); T('cache.bersihkan', {}).then(function () { Data.hapusSemua(); toast('Cache dibersihkan. Data dimuat ulang.', 'ok'); App.muatBoot().then(function () { sibuk(b, false); }); }, function (er) { sibuk(b, false); toastGalat(er); }); });
    var hasil = function (r, jalan) {
      return '<div class="kode" style="font-family:var(--f);font-size:13.5px"><b style="color:#fff">' + (jalan ? '✅ Migrasi selesai' : '🔎 Hasil pindai') + ' — "' + esc(r.sumber) + '"</b><table class="matriks" style="margin-top:8px"><thead><tr><th>TABEL</th><th>SUMBER</th><th class="c">BARIS</th><th class="c">TAMBAH</th><th class="c">PERBARUI</th><th class="c">LEWATI</th></tr></thead><tbody>' +
        Object.keys(r.tabel).map(function (t) { var s = r.tabel[t]; return '<tr><td>' + t + '</td><td class="teks-2">' + esc(s.ditemukan || '—') + '</td><td class="c">' + s.baris + '</td><td class="c hijau">' + s.tambah + '</td><td class="c ungu">' + s.perbarui + '</td><td class="c teks-2">' + s.lewati + '</td></tr>'; }).join('') + '</tbody></table>' +
        (r.peringatan.length ? '<ul style="margin:10px 0 0;padding-left:18px;color:#fcd34d">' + r.peringatan.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    };
    ctx.on('click', '#migPindai', function (e, b) { var s = $('#migSumber', ctx.el).value.trim(); if (!s) return toast('Isi URL spreadsheet lama', 'galat'); sibuk(b, true); T('migrasi.pindai', { sumber: s }, { batasMs: 300000, tanpaEpoch: true }).then(function (r) { sibuk(b, false); $('#migHasil', ctx.el).innerHTML = hasil(r); $('#migJalan', ctx.el).disabled = false; }, function (er) { sibuk(b, false); toastGalat(er); }); });
    ctx.on('click', '#migJalan', function (e, b) {
      var s = $('#migSumber', ctx.el).value.trim();
      konfirmasi('Jalankan migrasi?', 'Data dari spreadsheet lama akan ditambahkan. Data yang sudah ada di NotaFlow tidak ditimpa (hanya kolom kosong yang diisi).', { ya: 'Jalankan' }).then(function (ya) {
        if (!ya) return; sibuk(b, true);
        T('migrasi.jalankan', { sumber: s }, { batasMs: 330000, sesudah: [['trx.semua', {}], ['auth.boot', {}]], lengkap: true }).then(function (res) { terapkanBootDari(res); sibuk(b, false); $('#migHasil', ctx.el).innerHTML = hasil(res.data, true); toast('Migrasi selesai', 'ok'); }, function (er) { sibuk(b, false); toastGalat(er); });
      });
    });
    ctx.on('click', '#lihatLog', function () {
      Q('log.list', {}, { paksa: true }).then(function (log) {
        Modal.buka({ judul: 'Log Audit', ukuran: 'lebar', isi: '<div class="daftar-baris">' + log.map(function (l) { return '<div class="baris" style="cursor:default"><div class="teks"><b style="white-space:normal">' + esc(l.a) + (l.r ? ' <span class="teks-2" style="font-weight:400">· ' + esc(l.r) + '</span>' : '') + '</b><small>' + esc(Toko.anggota(l.e)) + ' · ' + esc(l.w) + (l.d ? ' · ' + esc(l.d).slice(0, 160) : '') + '</small></div></div>'; }).join('') + '</div>', kaki: '<button class="tombol" data-tutup>Tutup</button>' });
      }, toastGalat);
    });
  }
};

SET.akun = {
  html: function () {
    var me = Sesi.me, ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = window.matchMedia('(display-mode: standalone)').matches;
    return '<section class="kartu profil-kartu"><span class="avatar besar">' + esc(inisial(me.nama || me.email)) + '</span><div class="teks"><b>' + esc(me.nama || me.email) + '</b><small>' + esc(me.email) + ' · ' + esc(me.peran) + ' · ' + esc((Sesi.boot.ruang || {}).NAMA_RUANG || '') + '</small></div></section>' +
      '<section class="kartu">' +
      barisSet('Pasang aplikasi di perangkat ini', standalone ? 'Sudah terpasang' : ios ? 'iPhone: Safari → Bagikan → Tambahkan ke Layar Utama' : 'Buka seperti aplikasi, bisa menerima foto yang dibagikan', standalone ? '<span class="pill hijau">Terpasang</span>' : '<button class="tombol" id="pasangApp" ' + (window.PromptPasang ? '' : 'disabled title="Gunakan menu browser → Instal aplikasi"') + '>' + ik('install', 's18') + 'Pasang</button>') +
      barisSet('Keluar', 'Akhiri sesi di perangkat ini', '<button class="tombol" id="keluar">' + ik('logout', 's18') + 'Keluar</button>') +
      (me.darurat ? '' : barisSet('Keluar dari semua perangkat', 'Semua sesi akun Anda berakhir', '<button class="tombol hantu" id="keluarSemua">Keluar semua</button>')) +
      (Sesi.admin() ? barisSet('Ganti sandi akses darurat', 'Dipakai bila login Google bermasalah. Simpan di tempat aman.', '<button class="tombol hantu" id="gantiDarurat">' + ik('key', 's18') + 'Ganti</button>') : '') +
      (API.demo() ? barisSet('Mode demo', 'Data contoh tersimpan di browser ini saja', '<button class="tombol bahaya" id="resetDemo">Reset data demo</button>') : '') +
      '</section><p class="teks-dim" style="font-size:12.5px">NotaFlow ' + esc(window.VERSI_APP || '') + (API.versiServer ? ' · server ' + esc(API.versiServer) : '') + '</p>';
  },
  pasang: function (ctx) {
    ctx.on('click', '#keluar', function () { App.keluar(); });
    ctx.on('click', '#keluarSemua', function () { konfirmasi('Keluar dari semua perangkat?', 'Anda harus masuk lagi di setiap perangkat.', { ya: 'Keluar semua', bahaya: true }).then(function (ya) { if (ya) T('auth.keluar', { semua: true }).finally(function () { App.keluar(); }); }); });
    ctx.on('click', '#pasangApp', function () { if (window.PromptPasang) { window.PromptPasang.prompt(); window.PromptPasang = null; } });
    ctx.on('click', '#resetDemo', function () { konfirmasi('Reset data demo?', 'Semua data contoh di browser ini dihapus dan dibuat ulang.', { ya: 'Reset', bahaya: true }).then(function (ya) { if (ya) { window.DemoServer.reset(); App.keluar(); location.reload(); } }); });
    ctx.on('click', '#gantiDarurat', function () {
      Modal.buka({ judul: 'Ganti Sandi Akses Darurat', ukuran: 'sempit', isi: '<div class="isian"><label for="sBaru">Sandi baru</label><input class="masukan" type="password" id="sBaru" name="baru" autocomplete="new-password" minlength="10"><small class="bantu">Minimal 10 karakter, kombinasi huruf dan angka. Semua sesi darurat lama berakhir.</small></div>',
        kaki: '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol utama" id="sGanti">Ganti sandi</button>',
        saatBuka: function (el, m) { $('#sGanti', el).onclick = function () { var b = this; sibuk(b, true); T('darurat.ganti', { baru: $('#sBaru', el).value }, { tanpaEpoch: true }).then(function () { m.tutup(); toast('Sandi akses darurat diganti', 'ok'); if (Sesi.me.darurat) App.keluar(); }, function (er) { sibuk(b, false); toastGalat(er); }); }; } });
    });
  }
};
