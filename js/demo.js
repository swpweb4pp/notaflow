/* ============================================================================
 * demo.js — MODE DEMO: menjalankan backend ASLI (demo-backend.js, dibangun dari
 * backend/*.gs) di peramban di atas simulator GAS (demo-sim.js). Data contoh
 * disimpan di localStorage browser ini. Aktif bila js/config.js belum berisi
 * URL server, atau alamat diberi ?demo=1. Tidak pernah dipakai di produksi.
 * ========================================================================== */
(function () {
  'use strict';
  var AWALAN = 'nfdemo_';
  var store = { load: function (k) { return localStorage.getItem(AWALAN + k); }, save: function (k, v) { try { localStorage.setItem(AWALAN + k, v); } catch (e) { } } };
  var acak = (function (s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; })(20261221);
  var pilih = function (a) { return a[Math.floor(acak() * a.length)]; };
  var bulat = function (a, b, k) { k = k || 500; return Math.round((a + acak() * (b - a)) / k) * k; };

  function ocrPalsu() {
    var tgl = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/');
    var item = [['KOPI ARABIKA 250G', 68000], ['SUSU UHT 1L', 19500], ['GULA AREN 500G', 24000], ['CUP PLASTIK 50PCS', 32500], ['ES BATU', 8000]];
    var n = 2 + Math.floor(Math.random() * 3), tot = 0, baris = [];
    for (var i = 0; i < n; i++) { var it = item[(i + Math.floor(Math.random() * 5)) % 5]; tot += it[1]; baris.push(it[0] + '    ' + it[1].toLocaleString('id-ID')); }
    return 'TOKO GROSIR MAKMUR JAYA\nJl. Pasar Baru No. 8\n' + tgl + ' 10:12\n' + baris.join('\n') + '\nSUBTOTAL ' + tot.toLocaleString('id-ID') + '\nTOTAL ' + tot.toLocaleString('id-ID') + '\nTUNAI 500.000\nKEMBALI ' + (500000 - tot).toLocaleString('id-ID');
  }

  var sim = SimGAS.buatSim({
    store: store, pemilik: 'budi@contoh.id', ocrPalsu: ocrPalsu,
    tokenInfo: function () { return { aud: 'demo.apps.googleusercontent.com', email: 'budi@contoh.id', email_verified: 'true', name: 'Budi Santoso' }; }
  });
  var BE = NotaFlowBackend(sim), _ = BE._;
  var eks = function (fn) { BE.reset(); return fn(); };

  /* ---------- Gambar struk contoh (digambar di canvas → JPEG, sinkron) ---------- */
  function struk(merchant, tgl, item, total, catatan) {
    var W = 360, H = 230 + item.length * 26, c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), mono = '"Courier New", Courier, monospace', y = 104;
    g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e9e4d6'; for (var z = 0; z < W; z += 12) { g.beginPath(); g.moveTo(z, H); g.lineTo(z + 6, H - 7); g.lineTo(z + 12, H); g.fill(); }
    g.fillStyle = '#222'; g.textAlign = 'center'; g.font = 'bold 21px ' + mono; g.fillText(merchant.toUpperCase(), W / 2, 44);
    g.font = '12px ' + mono; g.fillStyle = '#555'; g.fillText('Jl. Contoh Raya No. 12, Jakarta', W / 2, 66);
    g.textAlign = 'left'; g.fillStyle = '#444'; g.fillText(tgl.split('-').reverse().join('/') + '  10:24   KASIR 02', 22, 92);
    var garis = function (yy) { g.strokeStyle = '#9a958a'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(22, yy); g.lineTo(W - 22, yy); g.stroke(); g.setLineDash([]); };
    garis(100);
    g.font = '14px ' + mono; g.fillStyle = '#222';
    item.forEach(function (it) { y += 26; g.textAlign = 'left'; g.fillText(it[0], 22, y); g.textAlign = 'right'; g.fillText(it[1].toLocaleString('id-ID'), W - 22, y); });
    y += 18; garis(y); y += 30;
    g.font = 'bold 17px ' + mono; g.textAlign = 'left'; g.fillStyle = '#111'; g.fillText('TOTAL', 22, y); g.textAlign = 'right'; g.fillText(total.toLocaleString('id-ID'), W - 22, y);
    y += 26; g.font = '14px ' + mono; g.fillStyle = '#333'; g.textAlign = 'left'; g.fillText(catatan || 'QRIS', 22, y); g.textAlign = 'right'; g.fillText(total.toLocaleString('id-ID'), W - 22, y);
    g.textAlign = 'center'; g.fillStyle = '#666'; g.font = '12px ' + mono; g.fillText('TERIMA KASIH', W / 2, y + 40);
    var teks = merchant.toUpperCase() + '\nJl. Contoh Raya No. 12\n' + tgl.split('-').reverse().join('/') + ' 10:24\n' + item.map(function (it) { return it[0] + '  ' + it[1].toLocaleString('id-ID'); }).join('\n') + '\nTOTAL ' + total.toLocaleString('id-ID') + '\n' + (catatan || 'QRIS') + ' ' + total.toLocaleString('id-ID');
    return { b64: c.toDataURL('image/jpeg', .72).split(',')[1], teks: teks };
  }

  /* ---------- Data contoh ---------- */
  function seed() {
    var P = sim._data.props, hari = _.hariIni_(), per = hari.slice(0, 7);
    var geserBln = function (p, n) { var y = +p.slice(0, 4), m = +p.slice(5) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); };
    var akhir = function (p) { return new Date(Date.UTC(+p.slice(0, 4), +p.slice(5), 0)).getUTCDate(); };
    var ctx = function (e) { return { user: { email: e } }; };
    var waktu = function (tgl) { return tgl + ' ' + ('0' + (8 + Math.floor(acak() * 11))).slice(-2) + ':' + ('0' + Math.floor(acak() * 60)).slice(-2) + ':00'; };
    eks(function () {
      _.setPropSegera_({ GOOGLE_CLIENT_ID: 'demo.apps.googleusercontent.com', FONNTE_TOKEN: 'demo-token-fonnte-123' });
      _.kunci_(function () {
        var DB = _.DB;
        [['NAMA_RUANG', 'Warung Kopi Nusantara'], ['WA_NOMOR_APP', '0811-2233-4455'], ['NOTIF_WA_AKTIF', 'on'], ['APP_URL', location.origin + location.pathname.replace(/index\.html$/, '')]].forEach(function (kv) { DB.update('Pengaturan', kv[0], { Nilai: kv[1] }); });
        DB.update('Pengguna', 'budi@contoh.id', { Nama: 'Budi Santoso', 'No WA': '081234567890', 'Ruang Kerja': 'Warung Kopi Nusantara', 'Terakhir Masuk': _.waktu_() });
        DB.insert('Pengguna', [
          { Email: 'sari@contoh.id', Peran: 'Pengguna', 'Ruang Kerja': 'Warung Kopi Nusantara', Status: 'Aktif', Nama: 'Sari Nusantara', 'No WA': '081277788899', 'Status WA': 'Terdaftar', 'Opt Out': false, 'Dibuat Pada': _.waktu_(), 'Terakhir Masuk': '' },
          { Email: 'andi@contoh.id', Peran: 'Pengguna', 'Ruang Kerja': 'Warung Kopi Nusantara', Status: 'Aktif', Nama: 'Andi Kurir', 'No WA': '081199887766', 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': _.waktu_(), 'Terakhir Masuk': '' }
        ]);
        DB.insert('Sumber Masuk', [
          { Jenis: 'WhatsApp', Identitas: '081234567890', 'Ruang Kerja': 'Warung Kopi Nusantara', Aktif: true, Nama: 'Budi (HP pribadi)', 'Email Pengguna': 'budi@contoh.id', 'Status WA': 'Terdaftar', 'Opt Out': false, 'Dibuat Pada': _.waktu_() },
          { Jenis: 'WhatsApp', Identitas: '081199887766', 'Ruang Kerja': 'Warung Kopi Nusantara', Aktif: true, Nama: 'Andi Kurir', 'Email Pengguna': 'andi@contoh.id', 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': _.waktu_() },
          { Jenis: 'Email', Identitas: 'kasir@warungkopi.id', 'Ruang Kerja': 'Warung Kopi Nusantara', Aktif: true, Nama: 'Kasir Outlet', 'Email Pengguna': 'sari@contoh.id', 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': _.waktu_() }
        ]);
        DB.insert('Kategori', [{ Nama: 'Bahan Baku', Tipe: 'Keluar', Warna: '#E5B4FF', Ikon: 'inventory_2', 'Batas Anggaran': 9000000, Urutan: 9, Aktif: true }]);
        [['Makanan', 2500000], ['Transportasi', 1500000], ['Tagihan', 5500000], ['Operasional', 3000000], ['Belanja', 1500000]].forEach(function (b) { DB.update('Kategori', b[0], { 'Batas Anggaran': b[1] }); });

        var rows = [], tambah = function (t, oleh) { var r = _.trxBaru_(t, ctx(oleh || pilih(['budi@contoh.id', 'budi@contoh.id', 'sari@contoh.id']))); r['Dibuat Pada'] = waktu(t.Tanggal); rows.push(r); return r; };
        var T = function (tgl, tipe, nom, kat, mer, met, tag, cat, ber) { return { Tanggal: tgl, Tipe: tipe, Nominal: nom, Kategori: kat, Merchant: mer, 'Metode Bayar': met || 'Tunai', Tag: tag || '', Catatan: cat || '', Berulang: ber || 'Tidak' }; };
        var mulai = geserBln(per, -5);
        var biznet = tambah(T(mulai + '-10', 'Keluar', 375000, 'Tagihan', 'Internet Biznet', 'Transfer', 'rutin', 'Langganan internet outlet', 'Bulanan'), 'budi@contoh.id');
        var sewa = tambah(T(mulai + '-18', 'Keluar', 3500000, 'Tagihan', 'Sewa Ruko Bulanan', 'Transfer', 'rutin', 'Sewa ruko outlet', 'Bulanan'), 'budi@contoh.id');
        for (var b = -5; b <= 0; b++) {
          var p = geserBln(per, b), n = b === 0 ? +hari.slice(8) : akhir(p), naik = 1 + (b + 5) * .05;
          var d = function (x) { return p + '-' + ('0' + Math.min(x, n)).slice(-2); };
          for (var h = 1; h <= n; h += 1 + Math.floor(acak() * 2)) tambah(T(d(h), 'Masuk', bulat(450000, 1350000, 5000) * naik, 'Penjualan', pilih(['Penjualan Harian Outlet', 'Penjualan Harian Outlet', 'Pesanan Katering Kantor', 'Penjualan GoFood']), pilih(['QRIS', 'Tunai', 'Transfer']).replace('QRIS', 'E-wallet'), 'kasir-utama'));
          [3, 11, 19, 26].forEach(function (x) { if (x <= n) tambah(T(d(x), 'Keluar', bulat(900000, 2600000, 5000), 'Bahan Baku', pilih(['Supplier Kopi Gayo', 'Pasar Induk', 'Toko Grosir Makmur']), 'Transfer', 'stok-mingguan', pilih(['Biji kopi arabika 5kg', 'Susu & gula', 'Bahan baku dapur']))); });
          [5, 13, 22, 28].forEach(function (x) { if (x <= n) tambah(T(d(x), 'Keluar', bulat(25000, 160000, 500), 'Transportasi', pilih(['Gojek', 'SPBU Pertamina', 'Grab', 'Parkir']), pilih(['E-wallet', 'Tunai']), 'logistik', 'Kurir pengiriman')); });
          [7, 17, 25].forEach(function (x) { if (x <= n) tambah(T(d(x), 'Keluar', bulat(30000, 260000, 500), pilih(['Makanan', 'Belanja']), pilih(['Indomaret', 'Kopi Kenangan', 'Alfamart', 'Warteg Bahari']), 'E-wallet', pilih(['pribadi', '', 'rapat']))); });
          if (12 <= n) tambah(T(d(12), 'Keluar', bulat(780000, 1450000, 1000), 'Tagihan', 'PLN', 'Transfer', 'rutin', 'Tagihan listrik outlet'));
          if (15 <= n) tambah(T(d(15), 'Keluar', bulat(250000, 950000, 5000), 'Operasional', pilih(['Kemasan Ramah Lingkungan', 'Tokopedia', 'ATK Sumber Jaya']), 'Transfer', 'packaging'));
          if (b > -5 && 10 <= n) tambah(T(d(10), 'Keluar', 375000, 'Tagihan', 'Internet Biznet', 'Transfer', 'rutin', ''), 'budi@contoh.id')['ID Induk'] = biznet.ID;
          if (b > -5 && b < 0 && 18 <= n) tambah(T(d(18), 'Keluar', 3500000, 'Tagihan', 'Sewa Ruko Bulanan', 'Transfer', 'rutin', ''), 'budi@contoh.id')['ID Induk'] = sewa.ID;
          if (b === -3 || b === 0) tambah(T(d(1), 'Masuk', 2500000, 'Lainnya', 'Modal tambahan pemilik', 'Transfer', 'pribadi'), 'budi@contoh.id');
        }
        rows.forEach(function (r) { r.Nominal = Math.round(r.Nominal / 500) * 500; });
        // Periode terkunci: 3 bulan sebelum bulan lalu
        [-4, -3, -2].forEach(function (b) {
          var p = geserBln(per, b), masuk = 0, keluar = 0, k = 0;
          rows.forEach(function (r) { if (r.Tanggal.slice(0, 7) === p) { r['Periode Terkunci'] = true; k++; if (r.Tipe === 'Masuk') masuk += r.Nominal; else keluar += r.Nominal; } });
          DB.insert('Periode', [{ Periode: p, Status: 'Terkunci', Pemasukan: masuk, Pengeluaran: keluar, 'Jumlah Transaksi': k, 'Dikunci Oleh': 'budi@contoh.id', 'Dikunci Pada': geserBln(p, 1) + '-02 09:12:00' }]);
        });
        rows.sort(function (a, b) { return a.Tanggal.localeCompare(b.Tanggal); });

        // Nota contoh (foto struk SVG)
        var folder = sim.DriveApp.getFolderById(P.FOLDER_NOTA), nota = [];
        var buatNota = function (o) {
          var st = struk(o.mer, o.tgl, o.item, o.nom, o.bayar);
          var blob = sim.Utilities.newBlob(sim.Utilities.base64Decode(st.b64), 'image/jpeg', o.tgl + '_' + o.mer + '.jpg'); blob._ocr = st.teks;
          var f = folder.createFile(blob), id = _.idBaru_('N') + nota.length;
          var saran = o.st === 'Antre' ? {} : Object.assign(_.parseNota_(st.teks), { ai: 'drive' });
          if (o.dup) saran.dup = [{ jenis: 'trx', id: 'x', mer: o.mer, nom: o.nom, tgl: o.tgl }];
          nota.push({ 'ID Nota': id, 'ID Transaksi': o.trx || '', Sumber: o.src, Pengirim: o.dari, 'Link Foto': 'https://drive.google.com/file/d/' + f.getId() + '/view', 'Hasil OCR Mentah': o.st === 'Antre' ? '' : st.teks, Status: o.st, 'Diterima Pada': o.at, 'ID File': f.getId(), Saran: JSON.stringify(saran), Catatan: o.cat || '', 'Diproses Oleh': o.st === 'Terverifikasi' || o.st === 'Ditolak' ? 'budi@contoh.id' : '', 'Diproses Pada': o.st === 'Terverifikasi' || o.st === 'Ditolak' ? o.at : '', 'Percobaan OCR': 1 });
          return id;
        };
        var jam = function (menit) { return new Date(Date.now() + 7 * 3600e3 - menit * 60000).toISOString().slice(0, 19).replace('T', ' '); };
        var kemarin = _.tglGeser_(hari, -1);
        buatNota({ mer: 'Indomaret', tgl: hari, item: [['AQUA 1500ML x6', 42000], ['TISU NICE 250', 18500], ['GULA PASIR 1KG', 17500], ['SABUN CUCI', 23500], ['KANTONG SAMPAH', 18500]], nom: 120000, src: 'WhatsApp', dari: '081234567890', st: 'Perlu Verifikasi', at: jam(10), cat: 'Belanja kebutuhan operasional & air mineral' });
        var trxPln = rows.filter(function (r) { return r.Merchant === 'PLN' && r.Tanggal.slice(0, 7) === per; })[0];
        if (trxPln) { var idPln = buatNota({ mer: 'PLN', tgl: trxPln.Tanggal, item: [['TAGIHAN LISTRIK', trxPln.Nominal]], nom: trxPln.Nominal, src: 'Email', dari: 'kasir@warungkopi.id', st: 'Terverifikasi', at: trxPln.Tanggal + ' 09:40:00', cat: 'Tagihan listrik toko bulan berjalan', trx: trxPln.ID, bayar: 'TRANSFER' }); trxPln['ID Nota'] = idPln; }
        buatNota({ mer: 'Kopi Kenangan', tgl: hari, item: [['KOPI KENANGAN MANTAN x3', 72000], ['CROISSANT x2', 60000]], nom: 132000, src: 'Galeri', dari: 'sari@contoh.id', st: 'Perlu Verifikasi', at: jam(65), cat: 'Konsumsi rapat tim & klien UMKM' });
        buatNota({ mer: 'SPBU Pertamina', tgl: kemarin, item: [['PERTALITE 15 L', 150000]], nom: 150000, src: 'WhatsApp', dari: '081199887766', st: 'Perlu Verifikasi', at: jam(130), cat: 'BBM operasional kurir pengiriman', dup: true, bayar: 'TUNAI' });
        buatNota({ mer: 'Tokopedia', tgl: kemarin, item: [['HEADPHONE BLUETOOTH', 310000]], nom: 310000, src: 'Email', dari: 'kasir@warungkopi.id', st: 'Ditolak', at: kemarin + ' 16:40:00', cat: 'Bukan pengeluaran usaha UMKM' });
        buatNota({ mer: 'Alfamart', tgl: hari, item: [['ES BATU KRISTAL x4', 32000], ['SUSU UHT 1L x2', 39000]], nom: 71000, src: 'WhatsApp', dari: '081234567890', st: 'Antre', at: jam(2), cat: 'stok es & susu' });
        var trxGo = rows.filter(function (r) { return r.Merchant === 'Gojek' && r.Tanggal.slice(0, 7) === per; })[0];
        if (trxGo) { var idGo = buatNota({ mer: 'Gojek', tgl: trxGo.Tanggal, item: [['GOSEND INSTANT', trxGo.Nominal]], nom: trxGo.Nominal, src: 'Kamera', dari: 'andi@contoh.id', st: 'Terverifikasi', at: trxGo.Tanggal + ' 11:05:00', trx: trxGo.ID, bayar: 'GOPAY' }); trxGo['ID Nota'] = idGo; }
        DB.insert('Transaksi', rows);
        DB.insert('Nota', nota.sort(function (a, b) { return a['Diterima Pada'].localeCompare(b['Diterima Pada']); }));
      });
      _.setPropSegera_({ OCR_ADA: '1' });
    });
  }

  var siap = new Promise(function (ok, gagal) {
    try {
      if (!sim._data.props.SPREADSHEET_ID || store.load('versi') !== '1') {
        Object.keys(localStorage).filter(function (k) { return k.indexOf(AWALAN) === 0; }).forEach(function (k) { localStorage.removeItem(k); });
        sim = SimGAS.buatSim({ store: store, pemilik: 'budi@contoh.id', ocrPalsu: ocrPalsu, tokenInfo: function () { return { aud: 'demo.apps.googleusercontent.com', email: 'budi@contoh.id', email_verified: 'true', name: 'Budi Santoso' }; } });
        BE = NotaFlowBackend(sim); _ = BE._;
        eks(function () { BE.setupAppEnvironment(); });
        seed();
        sim._simpanSekarang();
        store.save('versi', '1');
      }
      ok();
    } catch (e) { console.error(e); gagal(e); }
  });

  window.DemoServer = {
    sandi: '-',
    siap: siap,
    kirim: function (req) {
      if (req.action === 'auth.darurat') req = { action: 'auth.google', payload: { accessToken: 'demo' } };   // demo: masuk sebagai Budi (Admin)
      var lambat = req.action === 'nota.unggah' ? 2200 : 70 + Math.random() * 70;                             // latensi buatan
      return new Promise(function (ok) {
        setTimeout(function () {
          var res;
          try { res = eks(function () { return JSON.parse(BE.doPost({ parameter: {}, postData: { contents: JSON.stringify(req) } }).getContent()); }); }
          catch (e) { res = { ok: false, error: { code: 'SERVER', message: e.message } }; }
          ok(res);
        }, lambat);
      });
    },
    reset: function () { Object.keys(localStorage).filter(function (k) { return k.indexOf(AWALAN) === 0; }).forEach(function (k) { localStorage.removeItem(k); }); },
    pemicu: function () { try { eks(function () { BE.pemicuMenit(); }); } catch (e) { console.warn(e); } }
  };
  setInterval(function () { window.DemoServer.pemicu(); }, 20000);           // tiru pemicu tiap menit (dipercepat)
})();
