/* demo-backend.js — DIBANGUN OTOMATIS dari backend/*.gs oleh alat/bangun-demo.js. Jangan diedit.
 * Hanya dimuat saat MODE DEMO aktif. Berisi kode server yang sama persis dengan Apps Script. */
(function (root) {
  function NotaFlowBackend(SIM) {
    var SpreadsheetApp = SIM.SpreadsheetApp, CacheService = SIM.CacheService, PropertiesService = SIM.PropertiesService, LockService = SIM.LockService, Utilities = SIM.Utilities, Session = SIM.Session, ContentService = SIM.ContentService, DriveApp = SIM.DriveApp, Drive = SIM.Drive, UrlFetchApp = SIM.UrlFetchApp, ScriptApp = SIM.ScriptApp, MailApp = SIM.MailApp, GmailApp = SIM.GmailApp, Logger = SIM.Logger, MimeType = SIM.MimeType;
/* ==== Config.gs ==== */
/* ============================================================================
 * Config.gs — Struktur tabel, peran, kategori bawaan, kejadian notifikasi,
 * dan pengaturan bawaan NotaFlow. Tidak ada rahasia di berkas ini (R1).
 * ========================================================================== */

var APP_NAME = 'NotaFlow';
var APP_VERSION = '1.0.0';
var SKEMA_VERSI = 1;               // naikkan bila struktur tabel berubah (lihat Migrasi.gs)

var ADMIN = ['Admin'];
var SEMUA = ['Admin', 'Pengguna'];

var TIPE_TRX = ['Masuk', 'Keluar'];
var METODE_BAYAR = ['Tunai', 'Transfer', 'Kartu', 'E-wallet', 'Lainnya'];
var SUMBER_NOTA = ['Kamera', 'Galeri', 'Scan', 'WhatsApp', 'Email'];
var STATUS_NOTA = ['Antre', 'Perlu Verifikasi', 'Terverifikasi', 'Ditolak'];
var MAKS_FOTO_BYTE = 5 * 1024 * 1024;   // PRD 5.3: maks 5 MB per berkas
var MAKS_HALAMAN = 6;

/* Skema tabel (nama tab → kolom). Kolom selain `angka` dan `bool` diformat teks (@)
 * agar tanggal, nomor WA, dan periode tidak diubah otomatis oleh Sheets. */
var TABEL = {
  'Transaksi': {
    key: 'ID',
    kolom: ['ID', 'Tanggal', 'Tipe', 'Nominal', 'Kategori', 'Merchant', 'Metode Bayar', 'Tag', 'Catatan',
      'ID Nota', 'Berulang', 'Periode Terkunci', 'Dibuat Oleh', 'Dibuat Pada', 'Diubah Oleh', 'Diubah Pada',
      'ID Induk', 'Dihapus'],
    angka: ['Nominal'], bool: ['Periode Terkunci', 'Dihapus']
  },
  'Nota': {
    key: 'ID Nota',
    kolom: ['ID Nota', 'ID Transaksi', 'Sumber', 'Pengirim', 'Link Foto', 'Hasil OCR Mentah', 'Status',
      'Diterima Pada', 'ID File', 'Saran', 'Catatan', 'Diproses Oleh', 'Diproses Pada', 'Percobaan OCR'],
    angka: ['Percobaan OCR'], bool: []
  },
  'Kategori': {
    key: 'Nama',
    kolom: ['Nama', 'Tipe', 'Warna', 'Ikon', 'Batas Anggaran', 'Urutan', 'Aktif'],
    angka: ['Batas Anggaran', 'Urutan'], bool: ['Aktif']
  },
  'Pengguna': {
    key: 'Email',
    kolom: ['Email', 'Peran', 'Ruang Kerja', 'Status', 'Nama', 'No WA', 'Status WA', 'Opt Out',
      'Dibuat Pada', 'Terakhir Masuk'],
    angka: [], bool: ['Opt Out']
  },
  'Sumber Masuk': {
    key: 'Identitas',
    kolom: ['Jenis', 'Identitas', 'Ruang Kerja', 'Aktif', 'Nama', 'Email Pengguna', 'Status WA', 'Opt Out', 'Dibuat Pada'],
    angka: [], bool: ['Aktif', 'Opt Out']
  },
  'Periode': {
    key: 'Periode',
    kolom: ['Periode', 'Status', 'Pemasukan', 'Pengeluaran', 'Jumlah Transaksi', 'Dikunci Oleh', 'Dikunci Pada'],
    angka: ['Pemasukan', 'Pengeluaran', 'Jumlah Transaksi'], bool: []
  },
  'Pengaturan': {
    key: 'Kunci',
    kolom: ['Kunci', 'Nilai', 'Keterangan'],
    angka: [], bool: []
  },
  'AntrianNotif': {
    key: 'AntrianID',
    kolom: ['AntrianID', 'Kanal', 'Tujuan', 'NamaPenerima', 'Subjek', 'Pesan', 'Event', 'RefID', 'BlastID',
      'Status', 'Percobaan', 'Respon', 'DibuatPada', 'DikirimPada'],
    angka: ['Percobaan'], bool: []
  },
  'Log': {
    key: 'ID',
    kolom: ['ID', 'Waktu', 'Email', 'Aksi', 'Ref', 'Detail'],
    angka: [], bool: []
  }
};

/* Kategori bawaan (dapat ditambah, diubah warna/ikon/batas anggaran oleh Admin) */
var KATEGORI_BAWAAN = [
  ['Makanan', 'Keluar', '#F25C9B', 'restaurant', 3000000],
  ['Transportasi', 'Keluar', '#5FD4C6', 'two_wheeler', 1500000],
  ['Tagihan', 'Keluar', '#B449F6', 'bolt', 2000000],
  ['Belanja', 'Keluar', '#7C6CF0', 'shopping_bag', 2500000],
  ['Operasional', 'Keluar', '#FFB0CA', 'inventory_2', 3000000],
  ['Gaji', 'Masuk', '#4ADE80', 'payments', 0],
  ['Penjualan', 'Masuk', '#4DE082', 'storefront', 0],
  ['Lainnya', 'Keduanya', '#9A98B0', 'category', 0]
];

/* Pengaturan biasa (Kelas C) — tersimpan di tab Pengaturan */
var SETELAN_BAWAAN = {
  NAMA_RUANG: ['Ruang Kerja Saya', 'Nama ruang kerja (tampil di laporan)'],
  MATA_UANG: ['IDR', 'Kode mata uang tampilan'],
  ZONA_WAKTU: ['Asia/Jakarta', 'Zona waktu laporan & pengingat'],
  APP_URL: ['', 'Alamat frontend (GitHub Pages) untuk tautan di notifikasi'],
  LABEL_GMAIL: ['NotaFlow', 'Label Gmail yang dibaca sebagai kotak masuk nota'],
  WA_NOMOR_APP: ['', 'Nomor WhatsApp NotaFlow (perangkat Fonnte), hanya untuk tampilan'],
  NOTIF_WA_AKTIF: ['off', 'Saklar utama notifikasi WhatsApp (on/off)'],
  NOTIF_EMAIL_AKTIF: ['on', 'Saklar utama notifikasi email (on/off)'],
  NOTIF_MATRIKS: ['', 'JSON saklar per kejadian (diatur dari menu Pengaturan)'],
  BLAST_BATCH: ['10', 'Jumlah pesan per batch blast (10/20/50)'],
  BLAST_JEDA: ['5', 'Jeda detik antar pesan blast (3–8)'],
  GEMINI_MODEL: ['gemini-2.5-flash', 'Model AI pembaca nota (bila kunci AI diisi)'],
  KEEP_WARM: ['on', 'Pemicu menit menghangatkan cache (on/off)']
};
/* Hanya kunci di daftar ini yang dikirim ke semua pengguna lewat auth.boot */
var SETELAN_PUBLIK = ['NAMA_RUANG', 'MATA_UANG', 'ZONA_WAKTU', 'APP_URL', 'WA_NOMOR_APP', 'LABEL_GMAIL'];

/* Rahasia yang boleh diisi Admin dari dashboard (R5 allowlist) */
var RAHASIA_DASHBOARD = {
  FONNTE_TOKEN: 'Token perangkat Fonnte (WhatsApp)',
  GEMINI_API_KEY: 'Kunci API Gemini (opsional, OCR lebih akurat)',
  GOOGLE_CLIENT_ID: 'OAuth Client ID untuk tombol Masuk dengan Google'
};

/* Registry kejadian notifikasi (gas-notifikasi-wa-crm) */
var NOTIF_EVENTS = {
  NOTA_DITERIMA: {
    label: 'Balasan otomatis saat nota diterima dari WA/email', wa: true, email: true,
    subjek: 'Nota diterima — {ruang}',
    pesan: 'Halo {nama}, nota Anda sudah masuk ke Kotak Masuk *{ruang}* dan menunggu verifikasi.\nKode nota: *{kode}*\n— NotaFlow'
  },
  NOTA_DIVERIFIKASI: {
    label: 'Kabar ke pengirim: nota sudah dicatat', wa: true, email: false,
    subjek: 'Nota {kode} sudah dicatat',
    pesan: 'Nota *{kode}* ({merchant}) sudah dicatat sebesar *{nominal}* tanggal {tanggal}.\n— {ruang}'
  },
  NOTA_DITOLAK: {
    label: 'Kabar ke pengirim: nota ditolak', wa: true, email: false,
    subjek: 'Nota {kode} tidak dicatat',
    pesan: 'Nota *{kode}* tidak dicatat. Alasan: {alasan}\n— {ruang}'
  },
  ANGGARAN: {
    label: 'Peringatan anggaran 80% & 100% (ke Admin)', wa: true, email: true,
    subjek: 'Anggaran {kategori} {persen}%',
    pesan: 'Peringatan anggaran {ruang}: kategori *{kategori}* sudah terpakai *{persen}%* ({terpakai} dari {batas}) bulan {bulan}.'
  },
  TAGIHAN_BESOK: {
    label: 'Pengingat tagihan berulang H-1 (ke Admin)', wa: true, email: false,
    subjek: 'Tagihan {merchant} jatuh tempo besok',
    pesan: 'Pengingat {ruang}: tagihan *{merchant}* sebesar *{nominal}* jatuh tempo besok ({tanggal}).'
  },
  REKAP_HARIAN: {
    label: 'Rekap harian (sekali sehari, ke Admin)', wa: false, email: true,
    subjek: 'Rekap NotaFlow {tanggal}',
    pesan: 'Rekap {ruang} untuk {tanggal}:\n• Pemasukan: {masuk}\n• Pengeluaran: {keluar}\n• Nota menunggu verifikasi: {nota}\n\nBuka aplikasi: {link}'
  },
  ANGGOTA_DIUNDANG: {
    label: 'Undangan anggota baru', wa: true, email: true,
    subjek: 'Anda diundang ke {ruang} di NotaFlow',
    pesan: 'Halo {nama}, Anda ditambahkan sebagai *{peran}* di ruang kerja *{ruang}*.\nMasuk dengan akun Google {email} di: {link}'
  }
};

/* ==== Core.gs ==== */
/* ============================================================================
 * Core.gs — Inti server: pintu masuk REST (doGet/doPost), batch, cache 2 lapis
 * (L1 tabel berversi + L2 respons per pengguna), mesin DB unit-of-work,
 * lock pendek, dan utilitas umum. Pola: gas-scale-turbo2 + gas-pro-api.
 * Kontrak: POST text/plain { action, token, payload } →
 *          { ok, data, error:{code,message,fields}, ms, v, cached?, tokenBaru?, nq?, sesudah? }
 * ========================================================================== */

/* ---------- Pintu masuk ---------- */
function doPost(e) {
  var t0 = Date.now(), req, res;
  var param = (e && e.parameter) || {};
  if (param.wh) {                                         // webhook gateway WhatsApp (Fonnte)
    try { res = terimaWebhookWA_(e); } catch (x) { console.error('webhook: ' + x.message); res = { ok: false }; }
    return json_(res);
  }
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  req.payload = req.payload || {};
  try {
    if (req.action === 'batch') {                         // maks. 10 aksi BACA dalam 1 eksekusi
      var calls = (req.payload.calls || []).slice(0, 10);
      res = { ok: true, data: calls.map(function (c) {
        var a = registri_()[c.action];
        if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
        return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
      }) };
    } else {
      var sesudah = req.payload._sesudah;
      if (sesudah) delete req.payload._sesudah;
      res = jalankan_(req);
      if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token);
    }
  } catch (err) {
    res = galatKeRespons_(err);
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (_NQ > 0) res.nq = _NQ;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.w) return json_({ ok: true, data: hangatkan_(String(p.w).slice(0, 20)) });
  var siap = !!prop_('SPREADSHEET_ID');
  return json_({ ok: true, app: APP_NAME, versi: APP_VERSION, siap: siap, pesan: siap ? 'Server NotaFlow aktif.' : 'Jalankan setupAppEnvironment() dulu.' });
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Registry aksi (dibangun saat permintaan pertama, setelah semua berkas termuat) ---------- */
var _A = null;
function registri_() {
  if (_A) return _A;
  _A = {};
  [aksiAuth_, aksiTransaksi_, aksiNota_, aksiKategori_, aksiArsip_, aksiPengaturan_, aksiNotifikasi_, aksiMigrasi_]
    .forEach(function (f) { var m = f(); Object.keys(m).forEach(function (k) { _A[k] = m[k]; }); });
  return _A;
}

/* Aksi baca berat yang hasilnya di-cache per pengguna (L2, 5 menit, kunci memuat versi data) */
var CACHE_AKSI = { 'auth.boot': 1, 'trx.semua': 1, 'nota.list': 1, 'pengguna.list': 1, 'sumber.list': 1, 'trx.terhapus': 1, 'kontak.list': 1 };

function jalankan_(req) {
  var a = registri_()[req.action], p = req.payload || {}, sesi = {}, kunci = null;
  if (!a) return { ok: false, error: { code: 'VALIDATION', message: 'Aksi "' + req.action + '" tidak dikenal.' } };
  var ctx = { action: req.action, user: null, tokenBaru: null };
  try {
    if (!a.publik) {
      var u = verifikasiSesi_(req.token, sesi);
      if (!u) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi berakhir. Silakan masuk kembali.' } };
      if (a.roles && a.roles.indexOf(u.peran) < 0) return { ok: false, error: { code: 'FORBIDDEN', message: 'Fitur ini khusus ' + a.roles.join('/') + '.' } };
      ctx.user = u; ctx.tokenBaru = sesi.tokenBaru || null;
    }
    var fresh = !!p._fresh; delete p._fresh;                    // tombol Segarkan: lewati baca cache, tetap isi ulang
    if (!a.tulis && CACHE_AKSI[req.action]) {
      kunci = 'r_' + versi_('data') + '_' + (ctx.user ? ctx.user.email : 'publik') + '_' + req.action + '_' + hashPendek_(JSON.stringify(p));
      var hit = fresh ? null : CacheX.get(kunci);
      if (hit) { hit.cached = true; if (ctx.tokenBaru) hit.tokenBaru = ctx.tokenBaru; return hit; }
    }
    var data = a.fn(ctx, p);
    var res = { ok: true, data: data === undefined ? null : data };
    if (kunci) CacheX.put(kunci, res, 300);
    if (ctx.tokenBaru) res = Object.assign({}, res, { tokenBaru: ctx.tokenBaru });
    if (Object.keys(_PEND).length || Object.keys(_PROP_UBAH).length) kunciDanFlush_();   // baca yang mencatat log/properti
    return res;
  } catch (err) {
    _PEND = {}; _PROP_UBAH = {};
    return galatKeRespons_(err);
  }
}

function galatKeRespons_(err) {
  var code = err && err.code ? err.code : 'SERVER';
  if (code === 'SERVER') console.error((err && err.stack) || err);
  var msg = code === 'SERVER' ? 'Terjadi kesalahan server: ' + (err && err.message ? err.message : err) : err.message;
  return { ok: false, error: { code: code, message: msg, fields: err && err.fields ? err.fields : null } };
}

/* [turbo2 §3.10] Tulis + baca dalam satu eksekusi */
function bacaSesudah_(daftar, res, tokenAwal) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = registri_()[c[0]];
    if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } };
    return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
  });
}

/* ---------- Galat ---------- */
function galat_(code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; }
function wajib_(kondisi, pesan, field) { if (!kondisi) { var f = null; if (field) { f = {}; f[field] = pesan; } throw galat_('VALIDATION', pesan, f); } }

/* ---------- Script Properties: baca sekali, tulis sekali (R2) ---------- */
var PROPS = PropertiesService.getScriptProperties();
var _PROP = null, _PROP_UBAH = {}, _PROP_HAPUS = {};
function prop_(k, def) { if (!_PROP) _PROP = PROPS.getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { if (!_PROP) _PROP = PROPS.getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); delete _PROP_HAPUS[k]; }
function delProp_(k) { if (!_PROP) _PROP = PROPS.getProperties(); delete _PROP[k]; delete _PROP_UBAH[k]; _PROP_HAPUS[k] = 1; }
function flushProp_() {
  if (Object.keys(_PROP_UBAH).length) { PROPS.setProperties(_PROP_UBAH); _PROP_UBAH = {}; }
  Object.keys(_PROP_HAPUS).forEach(function (k) { PROPS.deleteProperty(k); }); _PROP_HAPUS = {};
}
function setPropSegera_(obj) { if (!_PROP) _PROP = PROPS.getProperties(); Object.keys(obj).forEach(function (k) { _PROP[k] = String(obj[k]); }); PROPS.setProperties(obj); }

/* ---------- CacheX: nilai besar dipecah, kepala ditulis terakhir ---------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl); return true;
    } catch (e) { return false; }
  },
  del: function (key) { try { this.c().remove(key); } catch (e) { } }
};

/* ---------- Versi cache per lingkup ('tab_<nama>' dan 'data') ---------- */
var _VERS = null;
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) { _VERS[lingkup] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[lingkup];
}
function naikkanVersi_(lingkup) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  lingkup.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/* Jalankan manual setelah mengedit langsung di Google Sheets */
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; Logger.log('✅ Cache dibersihkan. Data dibaca ulang dari Sheets pada permintaan berikutnya.'); }

/* ---------- Mesin DB: tabel di memori + unit-of-work + cache tabel write-through (L1) ---------- */
var _SS = null, _DB = {}, _PEND = {}, _NQ = 0;
function ss_() { if (!_SS) { var id = prop_('SPREADSHEET_ID'); if (!id) throw galat_('SERVER', 'Server belum disetup. Jalankan setupAppEnvironment() di editor Apps Script.'); _SS = SpreadsheetApp.openById(id); } return _SS; }
function sheet_(t) { var sh = ss_().getSheetByName(t); if (!sh) throw galat_('SERVER', 'Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment() untuk migrasi skema.'); return sh; }
function keString_(v) {
  if (v instanceof Date) {
    var tz = Session.getScriptTimeZone(), jam = Utilities.formatDate(v, tz, 'HH:mm');
    return v.getFullYear() < 1901 ? jam : Utilities.formatDate(v, tz, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
  }
  return v;
}
function muatTabel_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (hit) { _DB[t] = { head: hit.head, rows: hit.rows, n0: hit.rows.length, idx: null }; return _DB[t]; }
  var sh = sheet_(t), last = Math.max(1, sh.getLastRow()), lastCol = Math.max(1, sh.getLastColumn());
  var semua = sh.getRange(1, 1, last, lastCol).getValues();          // header + data: 1 kali baca
  var head = semua[0].map(String), vals = semua.slice(1);
  var rows = vals.map(function (r) {
    var o = {}, kosong = true;
    head.forEach(function (h, j) { if (h) { o[h] = keString_(r[j]); if (o[h] !== '' && o[h] !== null) kosong = false; } });
    if (kosong) o.__kosong = true;
    return o;
  });
  _DB[t] = { head: head, rows: rows, n0: rows.length, idx: null };
  CacheX.put(key, { head: head, rows: rows }, 3600);
  return _DB[t];
}
function kunciTabel_(t) { return (TABEL[t] && TABEL[t].key) || 'ID'; }
function indeks_(t) {
  var d = muatTabel_(t), k = kunciTabel_(t);
  if (!d.idx || d.idxN !== d.rows.length || d.idxKotor) {
    d.idx = {}; d.rows.forEach(function (r, i) { if (!r.__kosong && r[k] !== '' && r[k] != null) d.idx[String(r[k])] = i; });
    d.idxN = d.rows.length; d.idxKotor = false;
  }
  return d.idx;
}
function sel_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;
  if (typeof v === 'string' && v.length > 49000) v = v.slice(0, 49000);
  return v;
}
var DB = {
  all: function (t) { return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; }); },
  get: function (t, id) { var i = indeks_(t)[String(id)]; return i === undefined ? null : muatTabel_(t).rows[i]; },
  insert: function (t, rows) {
    var d = muatTabel_(t), p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    rows.forEach(function (r) { d.rows.push(r); p.tambah.push(r); });
  },
  update: function (t, id, patch) {
    var d = muatTabel_(t), i = indeks_(t)[String(id)];
    if (i === undefined) throw galat_('NOT_FOUND', 'Data ' + id + ' tidak ditemukan di ' + t + '.');
    Object.keys(patch).forEach(function (k) { d.rows[i][k] = patch[k]; });
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1;
    if (patch[kunciTabel_(t)] !== undefined) d.idxKotor = true;
  },
  remove: function (t, id) {                               // kosongkan baris (indeks baris tetap)
    var d = muatTabel_(t), i = indeks_(t)[String(id)];
    if (i === undefined) return false;
    var kosong = { __kosong: true }; d.head.forEach(function (h) { if (h) kosong[h] = ''; });
    d.rows[i] = kosong; d.idxKotor = true;
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1; else { var j = p.tambah.indexOf(d.rows[i]); if (j >= 0) p.tambah.splice(j, 1); }
    return true;
  }
};
function flush_() {
  var ubahTab = [];
  Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t], d = _DB[t], sh = sheet_(t), head = d.head;
    var baris = function (r) { return head.map(function (c) { return c ? (r.__kosong ? '' : sel_(r[c])) : ''; }); };
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
    while (i < idx.length) {                                 // baris bersebelahan → 1 setValues per blok
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b <= 1) { i++; b = idx[i]; }
      sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(baris));
      i++;
    }
    if (p.tambah.length) {                                   // semua baris baru: 1 setValues
      var mulai = d.n0 + 2, perlu = mulai + p.tambah.length - 1, maks = sh.getMaxRows();
      if (perlu > maks) sh.insertRowsAfter(maks, perlu - maks + 500);
      sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(baris));
      d.n0 = d.rows.length;
    }
    ubahTab.push(t);
  });
  if (ubahTab.length) {
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['data']));
    ubahTab.forEach(function (t) { var d = _DB[t]; CacheX.put('t_' + t + '_' + versi_('tab_' + t), { head: d.head, rows: d.rows }, 3600); });
  }
  _PEND = {};
  flushProp_();
}

/* ---------- Lock pendek: hanya untuk tulis ---------- */
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  try { _DB = {}; _VERS = null; var r = fn(); flush_(); return r; }
  catch (e) { _PEND = {}; _DB = {}; _PROP_UBAH = {}; _PROP_HAPUS = {}; throw e; }
  finally { l.releaseLock(); }
}
function kunciDanFlush_() { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) return; try { flush_(); } finally { l.releaseLock(); } }
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s)).slice(0, 16); }

/* ---------- Hangatkan cache (ping dari frontend & pemicu menit) ---------- */
function hangatkan_(lingkup) {
  if (!prop_('SPREADSHEET_ID')) return 'belum-setup';
  var c = CacheService.getScriptCache(), flag = 'warm_' + lingkup;
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  ['Pengguna', 'Pengaturan', 'Kategori', 'Transaksi', 'Nota', 'Periode'].forEach(function (t) { try { muatTabel_(t); } catch (e) { } });
  return 'ok';
}

/* ---------- Utilitas umum ---------- */
function tz_() { return setelan_('ZONA_WAKTU', Session.getScriptTimeZone() || 'Asia/Jakarta'); }
function waktu_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function tglGeser_(tgl, hari) { var d = new Date(tgl + 'T12:00:00'); d.setDate(d.getDate() + hari); return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd'); }
function idBaru_(awalan) {
  return awalan + Utilities.formatDate(new Date(), tz_(), 'yyMMddHHmmss') + Utilities.getUuid().replace(/-/g, '').slice(0, 4).toUpperCase();
}
function bool_(v) { return v === true || /^(true|ya|yes|1)$/i.test(String(v)); }
function angka_(v) { if (typeof v === 'number') return v; var n = Number(String(v || '').replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; }
function teks_(v, maks) { v = v == null ? '' : String(v).trim(); return maks ? v.slice(0, maks) : v; }
function rupiah_(n) {
  n = Math.round(Number(n) || 0);
  var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 ? '-Rp ' : 'Rp ') + s;
}
function namaBulan_(periode) {
  var b = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var p = String(periode).split('-'); return b[(+p[1] || 1) - 1] + ' ' + p[0];
}
function emailValid_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }
function hp08_(v) {                                         // simpan: 08…
  var s = String(v || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (!s) return '';
  if (s.indexOf('62') === 0) s = '0' + s.slice(2);
  else if (s.indexOf('8') === 0) s = '0' + s;
  return s;
}
function hp62_(v) { var s = hp08_(v); return s ? '62' + s.slice(1) : ''; }    // kirim: 62…
function hpValid_(v) { return /^08\d{7,12}$/.test(hp08_(v)); }

/* Catat ke tab Log (ditulis bersama flush berikutnya) */
function log_(email, aksi, ref, detail) {
  DB.insert('Log', [{ ID: idBaru_('L'), Waktu: waktu_(), Email: email || '-', Aksi: aksi, Ref: ref || '', Detail: detail ? JSON.stringify(redaksi_(detail)).slice(0, 2000) : '' }]);
}

/* Pengaturan Kelas C (tab Pengaturan), memo per eksekusi lewat L1 */
function setelan_(k, def) {
  var r;
  try { r = DB.get('Pengaturan', k); } catch (e) { r = null; }
  if (r && r.Nilai !== '' && r.Nilai != null) return String(r.Nilai);
  if (def !== undefined) return def;
  return SETELAN_BAWAAN[k] ? SETELAN_BAWAAN[k][0] : '';
}
function setelanPublik_() {
  var o = {};
  SETELAN_PUBLIK.forEach(function (k) { o[k] = setelan_(k); });
  return o;
}

/* ==== Keamanan.gs ==== */
/* ============================================================================
 * Keamanan.gs — Rahasia di Script Properties (gas-rahasia-script-properties):
 * kriptografi, sesi HMAC stateless, login Google (verifikasi di server),
 * akses darurat dengan penguncian, redaksi log, serta aksi auth.*
 * ========================================================================== */

var SESI_JAM = 12;

/* ---------- Kriptografi (R3, R4) ---------- */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 16); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }

/* ---------- Sesi HMAC stateless (R8) ---------- */
function secret_() {
  var s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setPropSegera_({ SESSION_SECRET: s }); }
  return s;
}
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function buatSesi_(email, peran, nama, darurat) {
  var now = Date.now();
  return signToken_({ e: email, r: peran, n: nama || '', i: now, x: now + SESI_JAM * 3600e3, d: darurat ? 1 : 0 });
}
function bacaToken_(t) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    return p;
  } catch (e) { return null; }
}
/* Verifikasi token + status pengguna terkini (peran dibaca dari tab Pengguna, bukan dari token) */
function verifikasiSesi_(t, sesi) {
  var p = bacaToken_(t); if (!p) return null;
  var rev = Number(CacheService.getScriptCache().get('rev_' + p.e) || prop_('REV_' + p.e) || 0);
  if (p.i < rev) return null;
  var peran, nama = p.n || '';
  if (p.d) {
    if (p.e !== 'darurat') return null;
    peran = 'Admin'; nama = 'Akses Darurat';
  } else {
    var u = DB.get('Pengguna', p.e);
    if (!u || u.Status !== 'Aktif') return null;
    peran = u.Peran === 'Admin' ? 'Admin' : 'Pengguna';
    nama = u.Nama || nama;
  }
  if (Date.now() - p.i > SESI_JAM * 3600e3 / 2) sesi.tokenBaru = buatSesi_(p.e, peran, nama, p.d);   // sliding session
  return { email: p.e, peran: peran, nama: nama, darurat: !!p.d };
}
function revokeAll_(email) {
  var t = String(Date.now());
  setProp_('REV_' + email, t);
  CacheService.getScriptCache().put('rev_' + email, t, 21600);
}

/* ---------- Login Google: token diverifikasi ke Google (R7) ---------- */
function cekTokenGoogle_(tok, cid, jenis) {
  var url = 'https://oauth2.googleapis.com/tokeninfo?' + (jenis === 'id' ? 'id_token=' : 'access_token=') + encodeURIComponent(tok);
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw galat_('AUTH_REQUIRED', 'Verifikasi Google gagal. Silakan coba masuk lagi.');
  var info = JSON.parse(r.getContentText());
  if (info.aud !== cid && info.azp !== cid) throw galat_('AUTH_REQUIRED', 'Token Google bukan milik aplikasi ini (Client ID tidak cocok).');
  if (String(info.email_verified) !== 'true') throw galat_('AUTH_REQUIRED', 'Email Google belum terverifikasi.');
  var nama = info.name || '';
  if (jenis !== 'id' && !nama) {
    try {
      var ui = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
      if (ui.getResponseCode() === 200) nama = JSON.parse(ui.getContentText()).name || '';
    } catch (e) { }
  }
  return { email: String(info.email || '').toLowerCase(), nama: nama };
}

/* ---------- Setup rahasia (idempoten, R10) ---------- */
function setupRahasia_() {
  secret_();
  if (!prop_('WEBHOOK_SECRET')) setPropSegera_({ WEBHOOK_SECRET: acak_(32) });
  if (!prop_('EMERGENCY_PASS_HASH')) {
    var sandi = sandiAcak_(16), salt = Utilities.getUuid();
    setPropSegera_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali di log ini):');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
    return true;
  }
  return false;
}
/* Jalankan manual dari editor bila sandi darurat hilang */
function resetAksesDarurat() {
  var p = sandiAcak_(16), salt = Utilities.getUuid();
  setPropSegera_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  PROPS.deleteProperty('DARURAT_KUNCI_SAMPAI'); PROPS.deleteProperty('DARURAT_GAGAL');
  revokeAll_('darurat'); flushProp_();
  Logger.log('🔐 Akses darurat baru — nama pengguna: darurat · kata sandi: ' + p);
}
/* Jalankan manual: semua sesi aktif berakhir */
function rotasiSecretSesi() { setPropSegera_({ SESSION_SECRET: acak_(64) }); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir.'); }

/* ---------- Redaksi log & audit (R6) ---------- */
var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;
function redaksi_(o, depth) {
  depth = depth || 0;
  if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, depth + 1); });
  var out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1); });
  return out;
}

/* ---------- Data untuk shell aplikasi ---------- */
function kategoriKompak_() {
  return DB.all('Kategori').map(function (k) {
    return { nama: k.Nama, tipe: k.Tipe, warna: k.Warna || '#9A98B0', ikon: k.Ikon || 'category', batas: angka_(k['Batas Anggaran']), urut: angka_(k.Urutan), aktif: k.Aktif === '' ? true : bool_(k.Aktif) };
  }).sort(function (a, b) { return a.urut - b.urut || String(a.nama).localeCompare(b.nama); });
}
function jumlahNotaMenunggu_() {
  return DB.all('Nota').filter(function (n) { return n.Status === 'Perlu Verifikasi' || n.Status === 'Antre'; }).length;
}
function meKompak_(u) { return { email: u.email, nama: u.nama || (u.darurat ? 'Akses Darurat' : u.email.split('@')[0]), peran: u.peran, darurat: !!u.darurat }; }

/* ---------- Aksi auth.* ---------- */
function aksiAuth_() {
  return {
    'auth.config': {
      publik: true,
      fn: function () {
        return { clientId: prop_('GOOGLE_CLIENT_ID'), ruang: setelan_('NAMA_RUANG'), versi: APP_VERSION, siap: !!prop_('SPREADSHEET_ID') };
      }
    },

    'auth.google': {
      publik: true, tulis: true,
      fn: function (ctx, p) {
        var cid = prop_('GOOGLE_CLIENT_ID');
        wajib_(cid, 'Login Google belum diaktifkan. Masuk dengan akses darurat, lalu isi Client ID di Pengaturan → Integrasi.');
        var tok = teks_(p.accessToken || p.credential);
        wajib_(tok, 'Token Google kosong.');
        var info = cekTokenGoogle_(tok, cid, p.credential ? 'id' : 'akses');
        var u = DB.get('Pengguna', info.email);
        if (!u) throw galat_('FORBIDDEN', 'Akun ' + info.email + ' belum terdaftar di ruang kerja ini. Minta Admin menambahkan Anda di Pengaturan → Anggota.');
        if (u.Status !== 'Aktif') throw galat_('FORBIDDEN', 'Akun ' + info.email + ' dinonaktifkan oleh Admin.');
        kunci_(function () {
          var patch = { 'Terakhir Masuk': waktu_() };
          if (!u.Nama && info.nama) patch.Nama = info.nama;
          DB.update('Pengguna', info.email, patch);
        });
        var peran = u.Peran === 'Admin' ? 'Admin' : 'Pengguna', nama = u.Nama || info.nama;
        return { token: buatSesi_(info.email, peran, nama, false), me: { email: info.email, nama: nama, peran: peran, darurat: false } };
      }
    },

    'auth.darurat': {
      publik: true, tulis: true,
      fn: function (ctx, p) {
        var kunciSampai = Number(prop_('DARURAT_KUNCI_SAMPAI', 0));
        if (kunciSampai > Date.now()) throw galat_('FORBIDDEN', 'Akses darurat dikunci karena terlalu banyak percobaan. Coba lagi ' + Math.ceil((kunciSampai - Date.now()) / 60000) + ' menit lagi.');
        var user = teks_(p.username).toLowerCase(), pass = String(p.password || '');
        var hash = prop_('EMERGENCY_PASS_HASH'), salt = prop_('EMERGENCY_SALT');
        var benar = hash && salt && user === prop_('EMERGENCY_USER', 'darurat') && samaAman_(hashPass_(pass, salt), hash);
        if (!benar) {
          var gagal = Number(prop_('DARURAT_GAGAL', 0)) + 1, ubah = { DARURAT_GAGAL: String(gagal) };
          if (gagal >= 5) { ubah.DARURAT_KUNCI_SAMPAI = String(Date.now() + 15 * 60000); ubah.DARURAT_GAGAL = '0'; }
          setPropSegera_(ubah);
          throw galat_('AUTH_REQUIRED', gagal >= 5 ? 'Terlalu banyak percobaan. Akses darurat dikunci 15 menit.' : 'Nama pengguna atau kata sandi salah (' + gagal + '/5).');
        }
        if (prop_('DARURAT_GAGAL', '0') !== '0') setPropSegera_({ DARURAT_GAGAL: '0' });
        kunci_(function () { log_('darurat', 'auth.darurat', '', { hasil: 'masuk' }); });
        return { token: buatSesi_('darurat', 'Admin', 'Akses Darurat', true), me: { email: 'darurat', nama: 'Akses Darurat', peran: 'Admin', darurat: true } };
      }
    },

    'auth.boot': {
      roles: SEMUA,
      fn: function (ctx) {
        var anggota = DB.all('Pengguna').map(function (u) { return { email: u.Email, nama: u.Nama || String(u.Email).split('@')[0], peran: u.Peran, status: u.Status }; });
        return {
          me: meKompak_(ctx.user),
          ruang: setelanPublik_(),
          kategori: kategoriKompak_(),
          anggota: anggota,
          metode: METODE_BAYAR,
          badge: { nota: jumlahNotaMenunggu_() },
          vd: versi_('data'),
          googleAktif: !!prop_('GOOGLE_CLIENT_ID'),
          versi: APP_VERSION
        };
      }
    },

    /* Cek ringan untuk polling adaptif: jumlah nota menunggu + versi data */
    'badge.cek': {
      roles: SEMUA,
      fn: function () { return { nota: jumlahNotaMenunggu_(), vd: versi_('data') }; }
    },

    'auth.keluar': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) { if (p.semua) { revokeAll_(ctx.user.email); flushProp_(); } return { keluar: true }; }
    }
  };
}

/* ==== Transaksi.gs ==== */
/* ============================================================================
 * Transaksi.gs — Transaksi & Kategori: validasi PRD 5.3, RBAC (Pengguna hanya
 * mengubah miliknya), periode terkunci, transaksi berulang, peringatan anggaran.
 * ========================================================================== */

var TRX_KOLOM = ['id', 'tgl', 'tipe', 'nom', 'kat', 'mer', 'met', 'tag', 'cat', 'nota', 'ber', 'kunci', 'oleh', 'pada', 'induk', 'ubah'];

function trxKompak_(r) {
  return [r.ID, r.Tanggal, r.Tipe, angka_(r.Nominal), r.Kategori, r.Merchant || '', r['Metode Bayar'] || '', r.Tag || '', r.Catatan || '',
    r['ID Nota'] || '', r.Berulang || 'Tidak', bool_(r['Periode Terkunci']) ? 1 : 0, r['Dibuat Oleh'] || '', r['Dibuat Pada'] || '',
    r['ID Induk'] || '', r['Diubah Pada'] || ''];
}
function periodeDari_(tgl) { return String(tgl || '').slice(0, 7); }
function periodeTerkunci_(periode) { var r = DB.get('Periode', periode); return !!(r && r.Status === 'Terkunci'); }

/* Validasi & normalisasi input transaksi (PRD 5.3) → objek kolom Sheets */
function validasiTrx_(t, lama) {
  var f = {}, tgl = teks_(t.tgl), tipe = teks_(t.tipe), nom = Number(t.nom), kat = teks_(t.kat);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || isNaN(new Date(tgl + 'T00:00:00').getTime())) f.tgl = 'Tanggal tidak valid.';
  else if (tgl > tglGeser_(hariIni_(), 1)) f.tgl = 'Tanggal tidak boleh lebih dari 1 hari ke depan.';
  else if (tgl < '2000-01-01') f.tgl = 'Tanggal terlalu lama.';
  if (TIPE_TRX.indexOf(tipe) < 0) f.tipe = 'Pilih tipe Masuk atau Keluar.';
  if (!(nom > 0) || !isFinite(nom)) f.nom = 'Nominal wajib angka positif.';
  else if (Math.abs(nom * 100 - Math.round(nom * 100)) > 1e-6) f.nom = 'Nominal maksimal dua digit desimal.';
  else if (nom > 1e13) f.nom = 'Nominal terlalu besar.';
  var k = kat ? DB.get('Kategori', kat) : null;
  if (!k) f.kat = 'Kategori wajib dipilih.';
  else {
    var aktif = k.Aktif === '' || bool_(k.Aktif);
    if (!aktif && !(lama && lama.Kategori === kat)) f.kat = 'Kategori ' + kat + ' sudah dinonaktifkan.';
    if (!f.tipe && k.Tipe !== 'Keduanya' && k.Tipe !== tipe) f.kat = 'Kategori ' + kat + ' hanya untuk tipe ' + k.Tipe + '.';
  }
  var met = teks_(t.met) || 'Tunai';
  if (METODE_BAYAR.indexOf(met) < 0) f.met = 'Metode bayar tidak dikenal.';
  var ber = teks_(t.ber) || 'Tidak';
  if (['Tidak', 'Bulanan'].indexOf(ber) < 0) f.ber = 'Pilihan berulang tidak valid.';
  if (!f.tgl && periodeTerkunci_(periodeDari_(tgl))) f.tgl = 'Periode ' + namaBulan_(periodeDari_(tgl)) + ' sudah dikunci.';
  if (lama && periodeTerkunci_(periodeDari_(lama.Tanggal))) throw galat_('CONFLICT', 'Transaksi ini berada di periode terkunci dan tidak dapat diubah.');
  if (Object.keys(f).length) throw galat_('VALIDATION', f[Object.keys(f)[0]], f);
  var tag = teks_(t.tag).split(/[,\s]+/).map(function (x) { return x.replace(/^#/, '').trim().slice(0, 30); }).filter(Boolean).slice(0, 5).join(', ');
  return {
    Tanggal: tgl, Tipe: tipe, Nominal: Math.round(nom * 100) / 100, Kategori: kat,
    Merchant: teks_(t.mer, 80), 'Metode Bayar': met, Tag: tag, Catatan: teks_(t.cat, 500), Berulang: ber
  };
}

function trxBaru_(v, ctx, ekstra) {
  ekstra = ekstra || {};
  return Object.assign({ ID: idBaru_('T') }, v, {
    'ID Nota': ekstra.idNota || '', 'Periode Terkunci': false, 'Dibuat Oleh': ctx.user.email, 'Dibuat Pada': waktu_(),
    'Diubah Oleh': '', 'Diubah Pada': '', 'ID Induk': ekstra.induk || '', Dihapus: false
  });
}

/* Admin aktif (penerima peringatan) */
function adminPenerima_() {
  return DB.all('Pengguna').filter(function (u) { return u.Peran === 'Admin' && u.Status === 'Aktif' && !bool_(u['Opt Out']); })
    .map(function (u) { return { nama: u.Nama || u.Email, hp: u['No WA'], email: u.Email }; });
}

/* Peringatan anggaran 80% & 100% (PRD F5) — antrean, sekali per ambang per bulan */
function cekAnggaran_(row) {
  if (row.Tipe !== 'Keluar') return;
  var k = DB.get('Kategori', row.Kategori), batas = k ? angka_(k['Batas Anggaran']) : 0;
  if (!batas) return;
  var per = periodeDari_(row.Tanggal);
  var total = DB.all('Transaksi').filter(function (r) { return !bool_(r.Dihapus) && r.Tipe === 'Keluar' && r.Kategori === row.Kategori && periodeDari_(r.Tanggal) === per; })
    .reduce(function (s, r) { return s + angka_(r.Nominal); }, 0);
  var persen = Math.round(total / batas * 100);
  [100, 80].some(function (ambang) {
    if (persen < ambang) return false;
    var key = 'ANG_' + hashPendek_(row.Kategori) + '_' + per + '_' + ambang;
    if (prop_(key)) return true;
    setProp_(key, '1');
    kirimNotifBatch_('ANGGARAN', adminPenerima_().map(function (a) {
      return { penerima: a, vars: { kategori: row.Kategori, persen: persen, terpakai: rupiah_(total), batas: rupiah_(batas), bulan: namaBulan_(per) }, refId: row.ID };
    }));
    return true;
  });
}

function cekTagihanGanda_(induk, tgl, kecuali) {
  var tpl = DB.get('Transaksi', induk);
  if (!tpl || bool_(tpl.Dihapus) || tpl.Berulang !== 'Bulanan') throw galat_('VALIDATION', 'Tagihan berulang tidak ditemukan.');
  var per = periodeDari_(tgl);
  var ada = DB.all('Transaksi').some(function (r) { return r.ID !== kecuali && !bool_(r.Dihapus) && r['ID Induk'] === induk && periodeDari_(r.Tanggal) === per; });
  if (ada) throw galat_('CONFLICT', 'Tagihan ' + (tpl.Merchant || tpl.Kategori) + ' untuk ' + namaBulan_(per) + ' sudah dicatat.');
}

function aksiTransaksi_() {
  return {
    'trx.semua': {
      roles: SEMUA,
      fn: function () {
        var baris = DB.all('Transaksi').filter(function (r) { return !bool_(r.Dihapus); }).map(trxKompak_);
        var periode = DB.all('Periode').map(function (r) {
          return { p: r.Periode, status: r.Status, oleh: r['Dikunci Oleh'], pada: r['Dikunci Pada'], masuk: angka_(r.Pemasukan), keluar: angka_(r.Pengeluaran), n: angka_(r['Jumlah Transaksi']) };
        });
        return { kolom: TRX_KOLOM, baris: baris, periode: periode };
      }
    },

    'trx.simpan': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        var t = p.trx || {};
        var hasil = kunci_(function () {
          var lama = t.id ? DB.get('Transaksi', t.id) : null, row;
          if (t.id && (!lama || bool_(lama.Dihapus))) throw galat_('NOT_FOUND', 'Transaksi tidak ditemukan atau sudah dihapus.');
          if (lama && ctx.user.peran !== 'Admin' && lama['Dibuat Oleh'] !== ctx.user.email) throw galat_('FORBIDDEN', 'Anda hanya dapat mengubah transaksi yang Anda buat sendiri.');
          var v = validasiTrx_(t, lama);
          var induk = lama ? lama['ID Induk'] : teks_(t.induk);
          if (induk) cekTagihanGanda_(induk, v.Tanggal, lama ? lama.ID : '');
          if (lama) {
            DB.update('Transaksi', lama.ID, Object.assign(v, { 'Diubah Oleh': ctx.user.email, 'Diubah Pada': waktu_() }));
            row = DB.get('Transaksi', lama.ID);
          } else {
            row = trxBaru_(v, ctx, { induk: induk });
            DB.insert('Transaksi', [row]);
          }
          cekAnggaran_(row);
          log_(ctx.user.email, lama ? 'trx.ubah' : 'trx.tambah', row.ID, { nominal: row.Nominal, kategori: row.Kategori });
          return trxKompak_(row);
        });
        return { trx: hasil };
      }
    },

    'trx.hapus': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        return kunci_(function () {
          var r = DB.get('Transaksi', p.id);
          if (!r || bool_(r.Dihapus)) throw galat_('NOT_FOUND', 'Transaksi tidak ditemukan.');
          if (periodeTerkunci_(periodeDari_(r.Tanggal))) throw galat_('CONFLICT', 'Transaksi di periode terkunci tidak dapat dihapus.');
          DB.update('Transaksi', r.ID, { Dihapus: true, 'Diubah Oleh': ctx.user.email, 'Diubah Pada': waktu_() });
          log_(ctx.user.email, 'trx.hapus', r.ID, { nominal: r.Nominal, merchant: r.Merchant });
          return { id: r.ID };
        });
      }
    },

    'trx.pulihkan': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        return kunci_(function () {
          var r = DB.get('Transaksi', p.id);
          if (!r || !bool_(r.Dihapus)) throw galat_('NOT_FOUND', 'Transaksi terhapus tidak ditemukan.');
          if (periodeTerkunci_(periodeDari_(r.Tanggal))) throw galat_('CONFLICT', 'Buka kunci periode ' + namaBulan_(periodeDari_(r.Tanggal)) + ' dulu.');
          DB.update('Transaksi', r.ID, { Dihapus: false, 'Diubah Oleh': ctx.user.email, 'Diubah Pada': waktu_() });
          log_(ctx.user.email, 'trx.pulihkan', r.ID);
          return { trx: trxKompak_(DB.get('Transaksi', r.ID)) };
        });
      }
    },

    'trx.terhapus': {
      roles: ADMIN,
      fn: function () {
        return DB.all('Transaksi').filter(function (r) { return bool_(r.Dihapus); }).map(function (r) {
          return { id: r.ID, tgl: r.Tanggal, tipe: r.Tipe, nom: angka_(r.Nominal), kat: r.Kategori, mer: r.Merchant, oleh: r['Diubah Oleh'], pada: r['Diubah Pada'] };
        }).sort(function (a, b) { return String(b.pada).localeCompare(a.pada); });
      }
    }
  };
}

function aksiKategori_() {
  return {
    'kategori.simpan': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var k = p.kat || {}, nama = teks_(k.nama, 40);
        wajib_(nama.length >= 2, 'Nama kategori minimal 2 huruf.', 'nama');
        wajib_(['Masuk', 'Keluar', 'Keduanya'].indexOf(k.tipe) >= 0, 'Pilih tipe kategori.', 'tipe');
        wajib_(/^#[0-9a-f]{6}$/i.test(k.warna || ''), 'Warna harus kode HEX, mis. #B449F6.', 'warna');
        var batas = Number(k.batas || 0);
        wajib_(batas >= 0 && isFinite(batas), 'Batas anggaran harus angka 0 atau lebih.', 'batas');
        return kunci_(function () {
          var lama = DB.get('Kategori', nama);
          if (p.baru && lama) throw galat_('CONFLICT', 'Kategori ' + nama + ' sudah ada.', { nama: 'Nama sudah dipakai.' });
          var v = { Nama: nama, Tipe: k.tipe, Warna: k.warna.toUpperCase(), Ikon: teks_(k.ikon, 40) || 'category', 'Batas Anggaran': batas, Aktif: k.aktif !== false };
          if (lama) DB.update('Kategori', nama, v);
          else { v.Urutan = DB.all('Kategori').length + 1; DB.insert('Kategori', [v]); }
          log_(ctx.user.email, lama ? 'kategori.ubah' : 'kategori.tambah', nama, { batas: batas });
          return { kategori: kategoriKompak_() };
        });
      }
    },
    'kategori.hapus': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        return kunci_(function () {
          var k = DB.get('Kategori', p.nama);
          if (!k) throw galat_('NOT_FOUND', 'Kategori tidak ditemukan.');
          var dipakai = DB.all('Transaksi').some(function (r) { return r.Kategori === k.Nama && !bool_(r.Dihapus); });
          if (dipakai) DB.update('Kategori', k.Nama, { Aktif: false });
          else DB.remove('Kategori', k.Nama);
          log_(ctx.user.email, 'kategori.hapus', k.Nama, { dinonaktifkan: dipakai });
          return { kategori: kategoriKompak_(), dinonaktifkan: dipakai };
        });
      }
    }
  };
}

/* ==== Nota.gs ==== */
/* ============================================================================
 * Nota.gs — Kotak Masuk Nota, unggah foto, OCR (Drive OCR bawaan, opsional
 * Gemini), saran isian, deteksi duplikat, verifikasi (setujui/tolak/draf).
 * Kerja lambat (Drive, OCR) dilakukan DI LUAR lock; lock hanya untuk tulis Sheets.
 * ========================================================================== */

function json2_(s, def) { try { return s ? JSON.parse(s) : (def || {}); } catch (e) { return def || {}; } }
function fileIds_(n) { return String(n['ID File'] || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }

function notaKompak_(n) {
  var s = json2_(n.Saran), d = s.draf || {};
  return {
    id: n['ID Nota'], trx: n['ID Transaksi'] || '', src: n.Sumber, dari: n.Pengirim || '', st: n.Status, at: n['Diterima Pada'],
    nom: angka_(d.nom || s.nominal || 0), mer: d.mer || s.merchant || '', tgl: d.tgl || s.tanggal || '', kat: d.kat || s.kategori || '',
    hal: fileIds_(n).length, cat: n.Catatan || '', dup: s.dup && s.dup.length ? 1 : 0, oleh: n['Diproses Oleh'] || '',
    draf: Object.keys(d).length ? 1 : 0, ai: s.ai || ''
  };
}
function notaDetail_(n) {
  var o = notaKompak_(n), s = json2_(n.Saran);
  o.ocr = String(n['Hasil OCR Mentah'] || '');
  o.saran = s;
  o.files = fileIds_(n);
  o.pada = n['Diproses Pada'] || '';
  o.dupDetail = n.Status === 'Terverifikasi' ? [] : cariDuplikat_({ nominal: o.nom, tanggal: o.tgl, merchant: o.mer }, o.id);
  return o;
}

/* Duplikat: nominal + tanggal + merchant sama (PRD F2) — di transaksi & nota lain yang menunggu */
function normalMerchant_(m) { return String(m || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function cariDuplikat_(s, kecualiNota) {
  var nom = angka_(s.nominal), tgl = s.tanggal, mer = normalMerchant_(s.merchant);
  if (!nom || !tgl) return [];
  var cocokMer = function (m) { var x = normalMerchant_(m); return !mer || !x || x === mer || x.indexOf(mer) >= 0 || mer.indexOf(x) >= 0; };
  var hasil = [];
  DB.all('Transaksi').forEach(function (r) {
    if (!bool_(r.Dihapus) && angka_(r.Nominal) === nom && r.Tanggal === tgl && cocokMer(r.Merchant)) hasil.push({ jenis: 'trx', id: r.ID, mer: r.Merchant, nom: nom, tgl: tgl });
  });
  DB.all('Nota').forEach(function (n) {
    if (n['ID Nota'] === kecualiNota || (n.Status !== 'Perlu Verifikasi' && n.Status !== 'Antre')) return;
    var k = notaKompak_(n);
    if (k.nom === nom && k.tgl === tgl && cocokMer(k.mer)) hasil.push({ jenis: 'nota', id: k.id, mer: k.mer, nom: nom, tgl: tgl });
  });
  return hasil.slice(0, 5);
}

/* ---------- Penyimpanan Drive: folder induk/Nota/yyyy-MM ---------- */
function folderBulan_(periode) {
  var key = 'FOLDER_NOTA_' + periode, id = prop_(key);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var induk = DriveApp.getFolderById(prop_('FOLDER_NOTA')), it = induk.getFoldersByName(periode);
  var f = it.hasNext() ? it.next() : induk.createFolder(periode);
  setPropSegera_((function () { var o = {}; o[key] = f.getId(); return o; })());
  return f;
}
function ekstensi_(mime) { return ({ 'image/png': '.png', 'image/heic': '.heic', 'image/heif': '.heic', 'image/webp': '.webp', 'application/pdf': '.pdf' })[mime] || '.jpg'; }
function namaBerkas_(tgl, merchant, id, i, n) {
  var m = String(merchant || 'nota').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'nota';
  return tgl + '_' + m + '_' + id + (n > 1 ? '-' + (i + 1) : '');
}
function simpanFoto_(blob, tgl, nama) {
  var f = folderBulan_(periodeDari_(tgl)).createFile(blob);
  f.setName(nama + ekstensi_(blob.getContentType()));
  return f.getId();
}

/* ---------- OCR ---------- */
function ocrNota_(blobs) {
  var key = prop_('GEMINI_API_KEY');
  if (key) {
    try { var g = ocrGemini_(blobs, key); if (g && g.saran && g.saran.nominal) return g; }
    catch (e) { console.warn('Gemini gagal, beralih ke Drive OCR: ' + e.message); }
  }
  var teks = [];
  blobs.slice(0, 3).forEach(function (b) {
    var mime = b.getContentType();
    if (!/^image\/(jpeg|png|gif)$|^application\/pdf$/.test(mime)) return;      // HEIC/WebP tidak didukung Drive OCR
    try { teks.push(ocrDrive_(b)); } catch (e) { console.warn('Drive OCR gagal: ' + e.message); }
  });
  var semua = teks.join('\n');
  return { teks: semua, saran: Object.assign(parseNota_(semua), { ai: semua ? 'drive' : 'gagal' }) };
}

function ocrDrive_(blob) {
  var meta = { name: 'ocr-' + Date.now(), mimeType: 'application/vnd.google-apps.document' };
  var tmp = prop_('FOLDER_TMP'); if (tmp) meta.parents = [tmp];
  var f = Drive.Files.create(meta, blob, { ocrLanguage: 'id', fields: 'id' });
  try {
    var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + f.id + '/export?mimeType=text%2Fplain',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('ekspor teks ' + r.getResponseCode());
    return r.getContentText().replace(/^\uFEFF/, '');
  } finally {
    try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) { }
  }
}

function ocrGemini_(blobs, key) {
  var kat = DB.all('Kategori').map(function (k) { return k.Nama; }).join(', ');
  var prompt = 'Baca foto nota/struk/invoice berikut (bisa lebih dari satu halaman dari nota yang sama). ' +
    'Balas HANYA JSON: {"merchant": string, "tanggal": "YYYY-MM-DD", "total": number (total akhir yang dibayar; BUKAN subtotal, tunai, atau kembalian), ' +
    '"tipe": "Keluar" atau "Masuk", "metode": salah satu dari "Tunai","Transfer","Kartu","E-wallet","Lainnya", ' +
    '"kategori": salah satu dari [' + kat + '], "items": [{"nama": string, "qty": number, "harga": number}], "teks": transkripsi isi nota}. ' +
    'Gunakan angka tanpa titik ribuan. Jika tidak terbaca isi null.';
  var parts = [{ text: prompt }];
  blobs.slice(0, 4).forEach(function (b) { parts.push({ inline_data: { mime_type: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) } }); });
  var model = setelan_('GEMINI_MODEL', 'gemini-2.5-flash');
  var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true,
    payload: JSON.stringify({ contents: [{ parts: parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } })
  });
  if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
  var j = JSON.parse(r.getContentText());
  var txt = (((j.candidates || [])[0] || {}).content || {}).parts.map(function (x) { return x.text || ''; }).join('');
  var o = JSON.parse(txt.replace(/^```json|```$/g, ''));
  var dasar = parseNota_(String(o.teks || ''));
  var tgl = /^\d{4}-\d{2}-\d{2}$/.test(o.tanggal || '') && tanggalWajar_(o.tanggal) ? o.tanggal : dasar.tanggal;
  var katOk = o.kategori && DB.get('Kategori', o.kategori) ? o.kategori : dasar.kategori;
  return {
    teks: String(o.teks || ''),
    saran: {
      nominal: Number(o.total) > 0 ? Math.round(Number(o.total) * 100) / 100 : dasar.nominal,
      tanggal: tgl, merchant: teks_(o.merchant, 80) || dasar.merchant, kategori: katOk,
      tipe: o.tipe === 'Masuk' ? 'Masuk' : 'Keluar', metode: METODE_BAYAR.indexOf(o.metode) >= 0 ? o.metode : dasar.metode,
      items: (o.items || []).slice(0, 30).map(function (it) { return { n: teks_(it.nama, 60), q: Number(it.qty) || 1, h: Number(it.harga) || 0 }; }),
      ai: 'gemini'
    }
  };
}

/* ---------- Pembaca heuristik teks OCR → saran isian ---------- */
function parseAngka_(s) {
  s = String(s).replace(/[^\d.,]/g, '');
  if (!s) return 0;
  var ti = s.lastIndexOf('.'), ko = s.lastIndexOf(','), des = null;
  if (ti >= 0 && ko >= 0) des = ti > ko ? '.' : ',';
  else {
    var sep = ti >= 0 ? '.' : (ko >= 0 ? ',' : null);
    if (sep && s.split(sep).length === 2 && s.length - s.lastIndexOf(sep) - 1 === 2) des = sep;
  }
  var bulat = des ? s.slice(0, s.lastIndexOf(des)) : s, pecahan = des ? s.slice(s.lastIndexOf(des) + 1) : '';
  var n = Number(bulat.replace(/[.,]/g, '') + (pecahan ? '.' + pecahan : ''));
  return isNaN(n) ? 0 : n;
}
function angkaDiBaris_(baris) {
  var re = /(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d{3,}(?:[.,]\d{1,2})?)/gi, m, out = [];
  while ((m = re.exec(baris))) { var n = parseAngka_(m[1]); if (n >= 100 && n < 1e11) out.push(n); }
  return out;
}
function tanggalWajar_(tgl) { var hari = hariIni_(); return tgl <= tglGeser_(hari, 1) && tgl >= tglGeser_(hari, -800); }

function parseNota_(teks) {
  var hasil = { nominal: 0, tanggal: hariIni_(), merchant: '', kategori: '', tipe: 'Keluar', metode: 'Tunai', items: [] };
  teks = String(teks || '');
  if (!teks.trim()) { hasil.kategori = kategoriTebak_(''); return hasil; }
  var baris = teks.split(/\r?\n/).map(function (b) { return b.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  var KUAT = /(grand\s*total|total\s*(bayar|belanja|pembayaran|tagihan|harga|akhir|rp)|jumlah\s*(bayar|tagihan|total)|net\s*total|amount\s*due|^total\b|\btotal\s*:)/i;
  var BUKAN = /(sub\s*-?\s*total|total\s*(item|qty|diskon|disc|hemat|potongan|barang|pcs|berat)|kembali|change|tunai|cash|dibayar|ppn|pajak|tax|service|diskon|discount|hemat|poin|point|saldo|voucher)/i;

  // 1) Total: baris berlabel kuat (atau angka di baris sesudahnya), lalu cadangan frekuensi
  for (var i = 0; i < baris.length && !hasil.nominal; i++) {
    if (KUAT.test(baris[i]) && !BUKAN.test(baris[i])) {
      var a = angkaDiBaris_(baris[i]);
      if (!a.length && i + 1 < baris.length && !BUKAN.test(baris[i + 1])) a = angkaDiBaris_(baris[i + 1]);
      if (a.length) hasil.nominal = a[a.length - 1];
    }
  }
  if (!hasil.nominal) {
    var frek = {};
    baris.forEach(function (b) { if (!BUKAN.test(b)) angkaDiBaris_(b).forEach(function (n) { if (n % 1 === 0 || n < 1e6) frek[n] = (frek[n] || 0) + 1; }); });
    var calon = Object.keys(frek).map(Number).sort(function (a, b) { return b - a; }).slice(0, 5);
    calon.sort(function (a, b) { return frek[b] - frek[a] || b - a; });
    if (calon.length) hasil.nominal = calon[0];
  }

  // 2) Tanggal
  var BLN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  var pola = [
    [/(20\d{2})[-\/.](\d{1,2})[-\/.](\d{1,2})/g, function (m) { return [m[1], m[2], m[3]]; }],
    [/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})(?!\d)/g, function (m) { return [m[3], m[2], m[1]]; }],
    [/(\d{1,2})\s*[- ]?\s*(jan|feb|mar|apr|mei|may|jun|jul|agu|agt|aug|sep|okt|oct|nov|des|dec)[a-z]*\.?\s*[- ,]?\s*(\d{4}|\d{2})(?!\d)/gi, function (m) { return [m[3], BLN[m[2].toLowerCase().slice(0, 3)], m[1]]; }]
  ];
  var ketemu = '';
  pola.some(function (pl) {
    var re = pl[0], m;
    while ((m = re.exec(teks))) {
      var ymd = pl[1](m), y = String(ymd[0]), mo = +ymd[1], d = +ymd[2];
      if (y.length === 2) y = '20' + y;
      if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      var tgl = y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
      if (tanggalWajar_(tgl)) { ketemu = tgl; return true; }
    }
    return false;
  });
  if (ketemu) hasil.tanggal = ketemu;

  // 3) Merchant: merek dikenal, atau baris awal yang berupa nama
  var MEREK = ['Indomaret', 'Alfamart', 'Alfamidi', 'Superindo', 'Hypermart', 'Transmart', 'Lotte Mart', 'Giant', 'Hero', 'Pertamina', 'Shell', 'Vivo', 'BP',
    'PLN', 'PDAM', 'Telkom', 'IndiHome', 'Biznet', 'First Media', 'MyRepublic', 'Gojek', 'GoFood', 'Grab', 'GrabFood', 'Maxim', 'Tokopedia', 'Shopee', 'Lazada', 'Blibli', 'Bukalapak',
    'Kopi Kenangan', 'Janji Jiwa', 'Fore Coffee', 'Starbucks', 'Point Coffee', 'KFC', 'McDonald', 'Burger King', 'Pizza Hut', 'Hokben', 'Solaria', 'Richeese', 'Mixue', 'Chatime',
    'Guardian', 'Watsons', 'Kimia Farma', 'Century', 'Ace Hardware', 'Informa', 'IKEA', 'Gramedia', 'Matahari', 'Traveloka', 'Tiket.com', 'KAI', 'Garuda', 'Citilink', 'Lion Air'];
  var low = teks.toLowerCase();
  MEREK.some(function (m) { if (low.indexOf(m.toLowerCase()) >= 0) { hasil.merchant = m; return true; } return false; });
  if (!hasil.merchant) {
    var LEWAT = /(jl\.?\s|jalan|telp|tel\.|phone|hp\b|npwp|no\.|nomor|kasir|cashier|struk|receipt|invoice|faktur|tanggal|date|www|http|@|selamat|terima kasih|thank)/i;
    for (var j = 0; j < Math.min(baris.length, 6); j++) {
      var b = baris[j], huruf = (b.match(/[a-z]/gi) || []).length;
      if (huruf >= 3 && b.length <= 40 && !LEWAT.test(b) && !/\d{4,}/.test(b)) {
        hasil.merchant = b.toLowerCase().replace(/(^|\s)\S/g, function (x) { return x.toUpperCase(); }).replace(/[^\w&.\- ']/g, '').trim();
        break;
      }
    }
  }

  // 4) Metode bayar, kategori, item
  if (/(qris|ovo|gopay|go-pay|dana\b|shopeepay|linkaja|e-?wallet)/i.test(teks)) hasil.metode = 'E-wallet';
  else if (/(debit|kredit|credit|visa|master\s*card|edc)/i.test(teks)) hasil.metode = 'Kartu';
  else if (/(transfer|virtual account|\bva\b|m-?banking)/i.test(teks)) hasil.metode = 'Transfer';
  hasil.kategori = (hasil.merchant && kategoriTebak_(hasil.merchant.toLowerCase(), true)) || kategoriTebak_(low);
  baris.forEach(function (b) {
    if (hasil.items.length >= 15 || KUAT.test(b) || BUKAN.test(b) || /total|npwp|telp|jl\.|qris|gopay|ovo|dana\b|debit|kredit|edc|kartu|transfer|no\.|struk|kasir/i.test(b)) return;
    var a = angkaDiBaris_(b), nm = b.replace(/(?:rp\.?\s*)?[\d.,]+/gi, '').replace(/\s[x@]\s*$/i, '').trim();
    if (a.length && (nm.match(/[a-z]/gi) || []).length >= 3 && nm.length <= 40) hasil.items.push({ n: nm, q: 1, h: a[a.length - 1] });
  });
  return hasil;
}

function kategoriTebak_(s, ketat) {
  var peta = [
    [/(pertamina|spbu|shell|vivo|bbm|bensin|pertalite|pertamax|solar|gojek|goride|grab|maxim|parkir|tol\b|e-?toll|kai\b|kereta|tiket|traveloka|garuda|citilink|lion air|taksi|taxi)/, 'Transportasi'],
    [/(pln|listrik|token|pdam|air bersih|telkom|indihome|biznet|first media|myrepublic|internet|wifi|pulsa|paket data|bpjs|tagihan|iuran|langganan|netflix|spotify)/, 'Tagihan'],
    [/(kopi|coffee|cafe|kafe|resto|restoran|rumah makan|warung|makan|food|kfc|mcd|mcdonald|burger|pizza|hokben|solaria|bakso|mie|ayam|nasi|teh|mixue|chatime|janji jiwa|kenangan|starbucks)/, 'Makanan'],
    [/(indomaret|alfamart|alfamidi|superindo|hypermart|transmart|lotte|giant|supermarket|minimarket|tokopedia|shopee|lazada|blibli|bukalapak|matahari|guardian|watsons|ace hardware|informa|ikea|gramedia)/, 'Belanja'],
    [/(atk|alat tulis|kemasan|packaging|bahan baku|kulakan|grosir|sewa|ruko|operasional|servis|service)/, 'Operasional']
  ];
  var nama = '';
  peta.some(function (p) { if (p[0].test(s) && DB.get('Kategori', p[1])) { nama = p[1]; return true; } return false; });
  if (!nama && ketat) return '';
  if (!nama) nama = DB.get('Kategori', 'Lainnya') ? 'Lainnya' : ((DB.all('Kategori')[0] || {}).Nama || '');
  return nama;
}

/* Sumber Masuk → data penerima notifikasi */
function pengirimNota_(n) {
  if (n.Sumber !== 'WhatsApp' && n.Sumber !== 'Email') return null;
  var s = DB.get('Sumber Masuk', n.Pengirim);
  if (s && bool_(s['Opt Out'])) return null;
  return { nama: (s && s.Nama) || 'Bapak/Ibu', hp: n.Sumber === 'WhatsApp' ? n.Pengirim : '', email: n.Sumber === 'Email' ? n.Pengirim : '' };
}

/* OCR untuk nota berstatus Antre (dari WA/email) — dipanggil pemicu menit, di luar lock */
function prosesAntreanOCR_(maks) {
  if (prop_('OCR_ADA') !== '1') return 0;
  var t0 = Date.now(), n = 0;
  _DB = {};
  var antre = DB.all('Nota').filter(function (x) { return x.Status === 'Antre' && angka_(x['Percobaan OCR']) < 3; }).slice(0, maks || 3);
  if (!antre.length) { setPropSegera_({ OCR_ADA: '0' }); return 0; }
  antre.forEach(function (x) {
    if (Date.now() - t0 > 240000) return;
    var id = x['ID Nota'], hasil, ok = true;
    try {
      var blobs = fileIds_(x).map(function (fid) { return DriveApp.getFileById(fid).getBlob(); });
      hasil = ocrNota_(blobs);
    } catch (e) { ok = false; console.warn('OCR antre ' + id + ': ' + e.message); }
    kunci_(function () {
      var cur = DB.get('Nota', id); if (!cur || cur.Status !== 'Antre') return;
      var coba = angka_(cur['Percobaan OCR']) + 1;
      if (!ok && coba < 3) { DB.update('Nota', id, { 'Percobaan OCR': coba }); return; }
      var saran = ok ? hasil.saran : Object.assign(parseNota_(''), { ai: 'gagal' });
      saran.dup = cariDuplikat_(saran, id);
      DB.update('Nota', id, { 'Percobaan OCR': coba, Status: 'Perlu Verifikasi', 'Hasil OCR Mentah': ok ? String(hasil.teks).slice(0, 45000) : '', Saran: JSON.stringify(saran) });
    });
    n++;
  });
  return n;
}

function aksiNota_() {
  return {
    'nota.list': {
      roles: SEMUA,
      fn: function () {
        return DB.all('Nota').map(notaKompak_).sort(function (a, b) { return String(b.at).localeCompare(a.at); });
      }
    },

    'nota.get': {
      roles: SEMUA,
      fn: function (ctx, p) {
        var n = DB.get('Nota', p.id);
        if (!n) throw galat_('NOT_FOUND', 'Nota tidak ditemukan.');
        return notaDetail_(n);
      }
    },

    'nota.foto': {
      roles: SEMUA,
      fn: function (ctx, p) {
        var n = DB.get('Nota', p.id);
        if (!n) throw galat_('NOT_FOUND', 'Nota tidak ditemukan.');
        var fid = fileIds_(n)[Number(p.hal) || 0];
        if (!fid) throw galat_('NOT_FOUND', 'Halaman nota tidak ditemukan.');
        var key = 'foto_' + fid, hit = CacheX.get(key);
        if (hit) return hit;
        var blob = DriveApp.getFileById(fid).getBlob(), mime = blob.getContentType(), bytes = blob.getBytes();
        if (bytes.length > 2500000 && mime !== 'application/pdf') {           // terlalu besar: pakai thumbnail besar
          var th = DriveApp.getFileById(fid).getThumbnail(); if (th) { bytes = th.getBytes(); mime = th.getContentType() || 'image/png'; }
        }
        var out = { data: 'data:' + mime + ';base64,' + Utilities.base64Encode(bytes), mime: mime };
        CacheX.put(key, out, 21600);
        return out;
      }
    },

    'nota.thumbs': {
      roles: SEMUA,
      fn: function (ctx, p) {
        var out = {}, t0 = Date.now();
        (p.ids || []).slice(0, 24).forEach(function (id) {
          var hit = CacheX.get('th_' + id);
          if (hit !== null) { out[id] = hit; return; }
          if (Date.now() - t0 > 20000) return;
          var n = DB.get('Nota', id), fid = n ? fileIds_(n)[0] : '';
          var data = '';
          if (fid) {
            try {
              var f = DriveApp.getFileById(fid), th = f.getThumbnail();
              if (th) data = 'data:' + (th.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(th.getBytes());
              else if (f.getSize() < 120000 && /^image\//.test(f.getMimeType())) data = 'data:' + f.getMimeType() + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes());
            } catch (e) { }
          }
          out[id] = data;
          if (data && data.length < 90000) CacheX.put('th_' + id, data, 21600);
        });
        return out;
      }
    },

    'nota.unggah': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        var hal = p.halaman || [];
        wajib_(hal.length >= 1, 'Pilih minimal satu foto nota.');
        wajib_(hal.length <= MAKS_HALAMAN, 'Maksimal ' + MAKS_HALAMAN + ' foto untuk satu nota.');
        var sumber = ['Kamera', 'Galeri', 'Scan'].indexOf(p.sumber) >= 0 ? p.sumber : 'Galeri';
        var id = idBaru_('N'), tgl = hariIni_();
        var blobs = hal.map(function (h, i) {
          var mime = String(h.mime || '').toLowerCase().replace('image/jpg', 'image/jpeg');
          wajib_(/^image\/(jpeg|png|heic|heif|webp)$|^application\/pdf$/.test(mime), 'Format ' + (h.nama || 'berkas') + ' tidak didukung. Gunakan JPG, PNG, atau HEIC.');
          var bytes = Utilities.base64Decode(String(h.data || '').replace(/^data:[^,]+,/, ''));
          wajib_(bytes.length > 0, 'Berkas ' + (h.nama || '') + ' kosong.');
          wajib_(bytes.length <= MAKS_FOTO_BYTE, 'Ukuran ' + (h.nama || 'foto') + ' melebihi 5 MB.');
          return Utilities.newBlob(bytes, mime, id + '-' + (i + 1) + ekstensi_(mime));
        });
        var fileIds = blobs.map(function (b, i) { return simpanFoto_(b, tgl, namaBerkas_(tgl, 'nota', id, i, blobs.length)); });
        var hasil = ocrNota_(blobs);
        var row = kunci_(function () {
          var saran = hasil.saran; saran.dup = cariDuplikat_(saran, id);
          var r = {
            'ID Nota': id, 'ID Transaksi': '', Sumber: sumber, Pengirim: ctx.user.email, 'Link Foto': 'https://drive.google.com/file/d/' + fileIds[0] + '/view',
            'Hasil OCR Mentah': String(hasil.teks || '').slice(0, 45000), Status: 'Perlu Verifikasi', 'Diterima Pada': waktu_(), 'ID File': fileIds.join(','),
            Saran: JSON.stringify(saran), Catatan: teks_(p.catatan, 300), 'Diproses Oleh': '', 'Diproses Pada': '', 'Percobaan OCR': 1
          };
          DB.insert('Nota', [r]);
          log_(ctx.user.email, 'nota.unggah', id, { halaman: blobs.length, ai: saran.ai });
          return r;
        });
        if (p.thumb && String(p.thumb).length < 90000) CacheX.put('th_' + id, String(p.thumb), 21600);
        return { nota: notaDetail_(row) };
      }
    },

    'nota.ocrUlang': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        var n = DB.get('Nota', p.id);
        if (!n) throw galat_('NOT_FOUND', 'Nota tidak ditemukan.');
        if (n.Status === 'Terverifikasi') throw galat_('CONFLICT', 'Nota sudah diverifikasi.');
        var hasil = ocrNota_(fileIds_(n).map(function (fid) { return DriveApp.getFileById(fid).getBlob(); }));
        var row = kunci_(function () {
          var cur = DB.get('Nota', p.id), lama = json2_(cur.Saran), saran = hasil.saran;
          if (lama.draf) saran.draf = lama.draf;
          saran.dup = cariDuplikat_(saran, p.id);
          DB.update('Nota', p.id, { 'Hasil OCR Mentah': String(hasil.teks || '').slice(0, 45000), Saran: JSON.stringify(saran), Status: 'Perlu Verifikasi', 'Percobaan OCR': angka_(cur['Percobaan OCR']) + 1 });
          return DB.get('Nota', p.id);
        });
        return { nota: notaDetail_(row) };
      }
    },

    'nota.setujui': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        var info = kunci_(function () {
          var n = DB.get('Nota', p.id);
          if (!n) throw galat_('NOT_FOUND', 'Nota tidak ditemukan.');
          if (n.Status === 'Terverifikasi') throw galat_('CONFLICT', 'Nota ini sudah diverifikasi sebelumnya.');
          var v = validasiTrx_(p.trx || {}, null);
          var row = trxBaru_(v, ctx, { idNota: n['ID Nota'] });
          DB.insert('Transaksi', [row]);
          var s = json2_(n.Saran); delete s.draf; s.dup = [];
          DB.update('Nota', n['ID Nota'], { 'ID Transaksi': row.ID, Status: 'Terverifikasi', 'Diproses Oleh': ctx.user.email, 'Diproses Pada': waktu_(), Saran: JSON.stringify(s) });
          cekAnggaran_(row);
          var pg = pengirimNota_(n);
          if (pg) kirimNotif_('NOTA_DIVERIFIKASI', pg, { kode: n['ID Nota'], merchant: row.Merchant || row.Kategori, nominal: rupiah_(row.Nominal), tanggal: row.Tanggal }, n['ID Nota']);
          log_(ctx.user.email, 'nota.setujui', n['ID Nota'], { trx: row.ID, nominal: row.Nominal });
          return { trx: trxKompak_(row), nota: notaKompak_(DB.get('Nota', n['ID Nota'])), files: fileIds_(n), tgl: row.Tanggal, mer: row.Merchant };
        });
        try {                                               // ganti nama berkas: [tanggal]_[merchant]_[ID] (di luar lock)
          info.files.forEach(function (fid, i) {
            var f = DriveApp.getFileById(fid), lama = f.getName(), ext = (lama.match(/\.[a-z0-9]+$/i) || ['.jpg'])[0];
            f.setName(namaBerkas_(info.tgl, info.mer, p.id, i, info.files.length) + ext);
          });
        } catch (e) { console.warn('ganti nama berkas: ' + e.message); }
        return { trx: info.trx, nota: info.nota };
      }
    },

    'nota.tolak': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        var alasan = teks_(p.alasan, 300) || 'Tidak sesuai';
        return kunci_(function () {
          var n = DB.get('Nota', p.id);
          if (!n) throw galat_('NOT_FOUND', 'Nota tidak ditemukan.');
          if (n.Status === 'Terverifikasi') throw galat_('CONFLICT', 'Nota yang sudah diverifikasi tidak dapat ditolak.');
          DB.update('Nota', p.id, { Status: 'Ditolak', Catatan: alasan, 'Diproses Oleh': ctx.user.email, 'Diproses Pada': waktu_() });
          var pg = pengirimNota_(n);
          if (pg && p.kabari !== false) kirimNotif_('NOTA_DITOLAK', pg, { kode: p.id, alasan: alasan }, p.id);
          log_(ctx.user.email, 'nota.tolak', p.id, { alasan: alasan });
          return { nota: notaKompak_(DB.get('Nota', p.id)) };
        });
      }
    },

    'nota.buka': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        return kunci_(function () {
          var n = DB.get('Nota', p.id);
          if (!n || n.Status !== 'Ditolak') throw galat_('NOT_FOUND', 'Nota ditolak tidak ditemukan.');
          DB.update('Nota', p.id, { Status: 'Perlu Verifikasi', 'Diproses Oleh': '', 'Diproses Pada': '' });
          log_(ctx.user.email, 'nota.buka', p.id);
          return { nota: notaKompak_(DB.get('Nota', p.id)) };
        });
      }
    },

    'nota.draf': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        var d = p.draf || {}, draf = {};
        ['tgl', 'tipe', 'kat', 'mer', 'met', 'tag', 'cat'].forEach(function (k) { if (d[k] != null && d[k] !== '') draf[k] = teks_(d[k], 300); });
        if (Number(d.nom) > 0) draf.nom = Number(d.nom);
        return kunci_(function () {
          var n = DB.get('Nota', p.id);
          if (!n) throw galat_('NOT_FOUND', 'Nota tidak ditemukan.');
          if (n.Status === 'Terverifikasi') throw galat_('CONFLICT', 'Nota sudah diverifikasi.');
          var s = json2_(n.Saran); s.draf = draf;
          DB.update('Nota', p.id, { Saran: JSON.stringify(s), Status: n.Status === 'Antre' ? 'Perlu Verifikasi' : n.Status });
          return { nota: notaKompak_(DB.get('Nota', p.id)) };
        });
      }
    }
  };
}

/* ==== Arsip.gs ==== */
/* ============================================================================
 * Arsip.gs — Kunci/buka periode (rekap bulanan), laporan PDF ke Drive,
 * backup spreadsheet, dan ekspor seluruh data.
 * ========================================================================== */

function ringkasPeriode_(per) {
  var rows = DB.all('Transaksi').filter(function (r) { return !bool_(r.Dihapus) && periodeDari_(r.Tanggal) === per; });
  var masuk = 0, keluar = 0;
  rows.forEach(function (r) { if (r.Tipe === 'Masuk') masuk += angka_(r.Nominal); else keluar += angka_(r.Nominal); });
  return { rows: rows, masuk: Math.round(masuk * 100) / 100, keluar: Math.round(keluar * 100) / 100 };
}
function periodeKompak_(r) {
  return { p: r.Periode, status: r.Status, oleh: r['Dikunci Oleh'], pada: r['Dikunci Pada'], masuk: angka_(r.Pemasukan), keluar: angka_(r.Pengeluaran), n: angka_(r['Jumlah Transaksi']) };
}

function aksiArsip_() {
  return {
    'periode.kunci': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var per = teks_(p.periode);
        wajib_(/^\d{4}-(0[1-9]|1[0-2])$/.test(per), 'Format periode harus YYYY-MM.');
        wajib_(per <= periodeDari_(hariIni_()), 'Periode yang belum berjalan tidak dapat dikunci.');
        return kunci_(function () {
          var lama = DB.get('Periode', per);
          if (lama && lama.Status === 'Terkunci') throw galat_('CONFLICT', 'Periode ' + namaBulan_(per) + ' sudah terkunci.');
          var rk = ringkasPeriode_(per);
          rk.rows.forEach(function (r) { if (!bool_(r['Periode Terkunci'])) DB.update('Transaksi', r.ID, { 'Periode Terkunci': true }); });
          var v = { Periode: per, Status: 'Terkunci', Pemasukan: rk.masuk, Pengeluaran: rk.keluar, 'Jumlah Transaksi': rk.rows.length, 'Dikunci Oleh': ctx.user.email, 'Dikunci Pada': waktu_() };
          if (lama) DB.update('Periode', per, v); else DB.insert('Periode', [v]);
          var tertunda = DB.all('Nota').filter(function (n) { var k = notaKompak_(n); return (n.Status === 'Perlu Verifikasi' || n.Status === 'Antre') && periodeDari_(k.tgl) === per; }).length;
          log_(ctx.user.email, 'periode.kunci', per, { masuk: rk.masuk, keluar: rk.keluar, n: rk.rows.length });
          return { periode: periodeKompak_(DB.get('Periode', per)), notaTertunda: tertunda };
        });
      }
    },

    'periode.buka': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var per = teks_(p.periode);
        return kunci_(function () {
          var lama = DB.get('Periode', per);
          if (!lama || lama.Status !== 'Terkunci') throw galat_('NOT_FOUND', 'Periode ' + per + ' tidak sedang terkunci.');
          DB.all('Transaksi').forEach(function (r) { if (periodeDari_(r.Tanggal) === per && bool_(r['Periode Terkunci'])) DB.update('Transaksi', r.ID, { 'Periode Terkunci': false }); });
          DB.update('Periode', per, { Status: 'Terbuka', 'Dikunci Oleh': ctx.user.email, 'Dikunci Pada': waktu_() });
          log_(ctx.user.email, 'periode.buka', per);
          return { periode: periodeKompak_(DB.get('Periode', per)) };
        });
      }
    },

    /* PDF dari HTML laporan (dirakit di peramban) → disimpan di Drive/Laporan PDF */
    'laporan.pdf': {
      roles: SEMUA, tulis: true,
      fn: function (ctx, p) {
        var html = String(p.html || '');
        wajib_(html.length > 50 && html.length < 1500000, 'Isi laporan kosong atau terlalu besar.');
        wajib_(!/<script/i.test(html), 'Isi laporan tidak valid.');
        var nama = teks_(p.nama, 80).replace(/[^\w\- ]+/g, '') || ('Laporan-NotaFlow-' + hariIni_());
        var pdf = Utilities.newBlob(html, 'text/html', nama + '.html').getAs('application/pdf').setName(nama + '.pdf');
        var url = '';
        if (ctx.user.peran === 'Admin' || p.simpan) {
          try { var f = DriveApp.getFolderById(prop_('FOLDER_LAPORAN')).createFile(pdf); url = f.getUrl(); } catch (e) { console.warn('simpan PDF: ' + e.message); }
        }
        return { nama: nama + '.pdf', data: 'data:application/pdf;base64,' + Utilities.base64Encode(pdf.getBytes()), url: url };
      }
    },

    'backup.buat': {
      roles: ADMIN, tulis: true,
      fn: function (ctx) {
        var nama = 'Backup NotaFlow ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HHmm');
        var f = DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy(nama, DriveApp.getFolderById(prop_('FOLDER_BACKUP')));
        kunci_(function () { log_(ctx.user.email, 'backup.buat', f.getId()); });
        return { nama: nama, url: f.getUrl() };
      }
    },

    'ekspor.semua': {
      roles: ADMIN,
      fn: function () {
        var out = { app: APP_NAME, versi: APP_VERSION, diekspor: waktu_(), ruang: setelan_('NAMA_RUANG'), tabel: {} };
        ['Transaksi', 'Nota', 'Kategori', 'Pengguna', 'Sumber Masuk', 'Periode', 'Pengaturan'].forEach(function (t) {
          out.tabel[t] = DB.all(t).map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== '__kosong' && k !== 'Hasil OCR Mentah') o[k] = r[k]; }); return o; });
        });
        return out;
      }
    }
  };
}

/* ==== Pengaturan.gs ==== */
/* ============================================================================
 * Pengaturan.gs — Ruang kerja (mata uang, zona waktu), anggota & peran,
 * sumber masuk WA/email, rahasia (allowlist R5, tersamar), webhook, sistem.
 * ========================================================================== */

var ZONA_WAKTU_OPSI = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'Asia/Singapore', 'Asia/Kuala_Lumpur', 'UTC'];
var MATA_UANG_OPSI = ['IDR', 'USD', 'SGD', 'MYR', 'EUR'];

function simpanSetelan_(k, v) {
  if (DB.get('Pengaturan', k)) DB.update('Pengaturan', k, { Nilai: v });
  else DB.insert('Pengaturan', [{ Kunci: k, Nilai: v, Keterangan: SETELAN_BAWAAN[k] ? SETELAN_BAWAAN[k][1] : '' }]);
}
function penggunaKompak_(u) {
  return { email: u.Email, peran: u.Peran, status: u.Status, nama: u.Nama || '', wa: u['No WA'] || '', statusWA: u['Status WA'] || '', optOut: bool_(u['Opt Out']), dibuat: u['Dibuat Pada'], masuk: u['Terakhir Masuk'] || '' };
}
function sumberKompak_(s) {
  return { jenis: s.Jenis, id: s.Identitas, nama: s.Nama || '', email: s['Email Pengguna'] || '', aktif: s.Aktif === '' ? true : bool_(s.Aktif), statusWA: s['Status WA'] || '', optOut: bool_(s['Opt Out']), dibuat: s['Dibuat Pada'] };
}
function urlWebApp_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }

function aksiPengaturan_() {
  return {
    'setelan.get': {
      roles: ADMIN,
      fn: function () {
        var umum = {};
        Object.keys(SETELAN_BAWAAN).forEach(function (k) { if (k !== 'NOTIF_MATRIKS') umum[k] = setelan_(k); });
        var rahasia = {};
        Object.keys(RAHASIA_DASHBOARD).forEach(function (k) {
          var v = prop_(k);
          rahasia[k] = { label: RAHASIA_DASHBOARD[k], ada: !!v, samar: k === 'GOOGLE_CLIENT_ID' ? v : samarkan_(v) };   // Client ID bersifat publik
        });
        var pemicu = [];
        try { pemicu = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) { }
        var kuota = -1; try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) { }
        return {
          umum: umum, matriks: matriksNotifLengkap_(), rahasia: rahasia,
          opsi: { zona: ZONA_WAKTU_OPSI, mataUang: MATA_UANG_OPSI },
          info: {
            webApp: urlWebApp_(), pemilik: prop_('OWNER_EMAIL'), webhookAda: !!prop_('WEBHOOK_SECRET'),
            spreadsheet: prop_('SPREADSHEET_ID') ? 'https://docs.google.com/spreadsheets/d/' + prop_('SPREADSHEET_ID') + '/edit' : '',
            folder: prop_('ROOT_FOLDER_ID') ? 'https://drive.google.com/drive/folders/' + prop_('ROOT_FOLDER_ID') : '',
            pemicu: pemicu, kuotaEmail: kuota, versi: APP_VERSION
          }
        };
      }
    },

    'setelan.simpan': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var ubah = p.ubah || {}, err = {};
        Object.keys(ubah).forEach(function (k) {
          var v = teks_(ubah[k], 2000);
          if (!SETELAN_BAWAAN[k]) err[k] = 'Pengaturan tidak dikenal.';
          else if (k === 'ZONA_WAKTU' && ZONA_WAKTU_OPSI.indexOf(v) < 0) err[k] = 'Zona waktu tidak didukung.';
          else if (k === 'MATA_UANG' && MATA_UANG_OPSI.indexOf(v) < 0) err[k] = 'Mata uang tidak didukung.';
          else if (/^NOTIF_.*_AKTIF$|^KEEP_WARM$/.test(k) && ['on', 'off'].indexOf(v) < 0) err[k] = 'Nilai harus on/off.';
          else if (k === 'BLAST_BATCH' && ['10', '20', '50'].indexOf(v) < 0) err[k] = 'Pilih 10, 20, atau 50.';
          else if (k === 'BLAST_JEDA' && !(Number(v) >= 3 && Number(v) <= 8)) err[k] = 'Jeda 3–8 detik.';
          else if (k === 'NAMA_RUANG' && v.length < 2) err[k] = 'Nama ruang kerja minimal 2 huruf.';
          else if (k === 'APP_URL' && v && !/^https:\/\/\S+$/.test(v)) err[k] = 'Alamat harus diawali https://';
          else if (k === 'NOTIF_MATRIKS') { try { JSON.parse(v); } catch (e) { err[k] = 'Format matriks tidak valid.'; } }
        });
        if (Object.keys(err).length) throw galat_('VALIDATION', err[Object.keys(err)[0]], err);
        return kunci_(function () {
          Object.keys(ubah).forEach(function (k) { simpanSetelan_(k, teks_(ubah[k], 2000)); });
          log_(ctx.user.email, 'setelan.simpan', '', { kunci: Object.keys(ubah) });
          return { ruang: setelanPublik_() };
        });
      }
    },

    'rahasia.simpan': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var k = teks_(p.kunci), v = String(p.nilai == null ? '' : p.nilai).trim();
        if (!RAHASIA_DASHBOARD[k]) throw galat_('FORBIDDEN', 'Kunci ini tidak boleh diubah dari dashboard.');
        if (v === '') return { kunci: k, berubah: false };
        if (v === '__HAPUS__') delProp_(k);
        else {
          if (k === 'GOOGLE_CLIENT_ID') wajib_(/^[\w\-]+\.apps\.googleusercontent\.com$/.test(v), 'Client ID harus berakhiran .apps.googleusercontent.com', 'nilai');
          if (k === 'FONNTE_TOKEN') wajib_(v.length >= 10 && !/\s/.test(v), 'Token Fonnte tidak valid.', 'nilai');
          if (k === 'GEMINI_API_KEY') wajib_(v.length >= 20 && !/\s/.test(v), 'Kunci API tidak valid.', 'nilai');
          setProp_(k, v);
        }
        kunci_(function () { log_(ctx.user.email, 'rahasia.simpan', k, { dihapus: v === '__HAPUS__' }); });
        var now = prop_(k);
        return { kunci: k, berubah: true, ada: !!now, samar: k === 'GOOGLE_CLIENT_ID' ? now : samarkan_(now) };
      }
    },

    /* URL webhook berisi token rahasia: hanya Admin, hanya saat diminta, tercatat di Log */
    'webhook.url': {
      roles: ADMIN, tulis: true,
      fn: function (ctx) {
        var s = prop_('WEBHOOK_SECRET'); if (!s) { s = acak_(32); setProp_('WEBHOOK_SECRET', s); }
        var url = urlWebApp_();
        kunci_(function () { log_(ctx.user.email, 'webhook.url', '', { dilihat: true }); });
        return { url: url ? url + '?wh=' + s : '', webApp: url };
      }
    },
    'webhook.rotasi': {
      roles: ADMIN, tulis: true,
      fn: function (ctx) {
        setProp_('WEBHOOK_SECRET', acak_(32));
        kunci_(function () { log_(ctx.user.email, 'webhook.rotasi', ''); });
        return { url: urlWebApp_() + '?wh=' + prop_('WEBHOOK_SECRET') };
      }
    },

    'pengguna.list': {
      roles: ADMIN,
      fn: function () { return DB.all('Pengguna').map(penggunaKompak_); }
    },

    'pengguna.simpan': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var u = p.pengguna || {}, email = teks_(u.email).toLowerCase();
        wajib_(emailValid_(email), 'Email tidak valid.', 'email');
        wajib_(['Admin', 'Pengguna'].indexOf(u.peran) >= 0, 'Pilih peran Admin atau Pengguna.', 'peran');
        var status = u.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
        var wa = u.wa === undefined ? undefined : (teks_(u.wa) ? hp08_(u.wa) : '');
        wajib_(!wa || hpValid_(wa), 'Nomor WA tidak valid (contoh 0812xxxx).', 'wa');
        var baru = false;
        var hasil = kunci_(function () {
          var lama = DB.get('Pengguna', email);
          if (p.baru && lama) throw galat_('CONFLICT', email + ' sudah terdaftar.', { email: 'Sudah terdaftar.' });
          if (lama && lama.Peran === 'Admin' && (u.peran !== 'Admin' || status !== 'Aktif')) {
            var adminLain = DB.all('Pengguna').filter(function (x) { return x.Email !== email && x.Peran === 'Admin' && x.Status === 'Aktif'; }).length;
            if (!adminLain) throw galat_('CONFLICT', 'Harus ada minimal satu Admin aktif.');
          }
          var v = { Peran: u.peran, Status: status, 'Ruang Kerja': setelan_('NAMA_RUANG') };
          if (u.nama !== undefined || !lama) v.Nama = teks_(u.nama, 60);
          if (wa !== undefined || !lama) v['No WA'] = wa || '';
          if (lama && wa !== undefined && lama['No WA'] !== wa) v['Status WA'] = '';
          if (lama) DB.update('Pengguna', email, v);
          else {
            baru = true;
            DB.insert('Pengguna', [Object.assign({ Email: email, 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': waktu_(), 'Terakhir Masuk': '' }, v)]);
            if (p.undang !== false) kirimNotif_('ANGGOTA_DIUNDANG', { nama: v.Nama || email.split('@')[0], hp: v['No WA'], email: email }, { peran: u.peran, email: email }, email);
          }
          if (status !== 'Aktif') revokeAll_(email);
          log_(ctx.user.email, baru ? 'pengguna.tambah' : 'pengguna.ubah', email, { peran: u.peran, status: status });
          return penggunaKompak_(DB.get('Pengguna', email));
        });
        if (baru && status === 'Aktif') {                            // akses folder Drive untuk anggota (bukan tautan publik)
          try { DriveApp.getFolderById(prop_('ROOT_FOLDER_ID')).addViewer(email); } catch (e) { console.warn('bagikan folder: ' + e.message); }
        }
        return { pengguna: hasil };
      }
    },

    'sumber.list': {
      roles: ADMIN,
      fn: function () { return DB.all('Sumber Masuk').map(sumberKompak_); }
    },

    'sumber.simpan': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var s = p.sumber || {}, jenis = s.jenis === 'Email' ? 'Email' : 'WhatsApp';
        var id = jenis === 'Email' ? teks_(s.id).toLowerCase() : hp08_(s.id);
        if (jenis === 'Email') wajib_(emailValid_(id), 'Alamat email tidak valid.', 'id');
        else wajib_(hpValid_(id), 'Nomor WA tidak valid (contoh 0812xxxx).', 'id');
        var emailPg = teks_(s.email).toLowerCase();
        wajib_(!emailPg || emailValid_(emailPg), 'Email anggota tidak valid.', 'email');
        return kunci_(function () {
          var lama = DB.get('Sumber Masuk', id);
          if (p.baru && lama) throw galat_('CONFLICT', id + ' sudah terdaftar.', { id: 'Sudah terdaftar.' });
          if (p.idLama && p.idLama !== id) throw galat_('VALIDATION', 'Identitas tidak dapat diubah; hapus lalu tambah baru.');
          var v = { Jenis: jenis, Identitas: id, 'Ruang Kerja': setelan_('NAMA_RUANG'), Aktif: s.aktif !== false, Nama: teks_(s.nama, 60), 'Email Pengguna': emailPg };
          if (lama) DB.update('Sumber Masuk', id, v);
          else DB.insert('Sumber Masuk', [Object.assign({ 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': waktu_() }, v)]);
          log_(ctx.user.email, lama ? 'sumber.ubah' : 'sumber.tambah', id, { jenis: jenis, aktif: v.Aktif });
          return { sumber: sumberKompak_(DB.get('Sumber Masuk', id)) };
        });
      }
    },

    'sumber.hapus': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        return kunci_(function () {
          if (!DB.remove('Sumber Masuk', p.id)) throw galat_('NOT_FOUND', 'Sumber tidak ditemukan.');
          log_(ctx.user.email, 'sumber.hapus', p.id);
          return { id: p.id };
        });
      }
    },

    'darurat.ganti': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var baru = String(p.baru || '');
        wajib_(baru.length >= 10 && /\d/.test(baru) && /[A-Za-z]/.test(baru), 'Sandi minimal 10 karakter berisi huruf dan angka.', 'baru');
        var salt = Utilities.getUuid();
        setProp_('EMERGENCY_SALT', salt); setProp_('EMERGENCY_PASS_HASH', hashPass_(baru, salt));
        revokeAll_('darurat');
        kunci_(function () { log_(ctx.user.email, 'darurat.ganti', ''); });
        return { diganti: true };
      }
    },

    'cache.bersihkan': {
      roles: ADMIN, tulis: true,
      fn: function () { bersihkanCache(); return { bersih: true }; }
    },

    'log.list': {
      roles: ADMIN,
      fn: function (ctx, p) {
        var semua = DB.all('Log');
        return semua.slice(-Math.min(Number(p.n) || 150, 500)).reverse().map(function (r) { return { w: r.Waktu, e: r.Email, a: r.Aksi, r: r.Ref, d: r.Detail }; });
      }
    }
  };
}

/* ==== Notifikasi.gs ==== */
/* ============================================================================
 * Notifikasi.gs — Antrean notifikasi non-blocking (gas-notifikasi-wa-crm):
 * WhatsApp via Fonnte, email via MailApp, blast ber-batch dengan jeda,
 * validasi nomor WA, opt-out, kontak (anggota + pengirim nota), tugas harian.
 * Pengiriman TIDAK PERNAH di jalur respons atau di dalam lock.
 * ========================================================================== */

function matriksNotif_() {
  var custom = json2_(setelan_('NOTIF_MATRIKS', ''), {}), out = {};
  Object.keys(NOTIF_EVENTS).forEach(function (k) {
    var d = NOTIF_EVENTS[k], c = custom[k] || {};
    out[k] = { wa: c.wa === undefined ? d.wa : !!c.wa, email: c.email === undefined ? d.email : !!c.email, subjek: d.subjek, pesan: c.pesan || d.pesan };
  });
  return out;
}
function matriksNotifLengkap_() {
  var m = matriksNotif_();
  return Object.keys(NOTIF_EVENTS).map(function (k) { return { kode: k, label: NOTIF_EVENTS[k].label, wa: m[k].wa, email: m[k].email, pesan: m[k].pesan, bawaan: NOTIF_EVENTS[k].pesan }; });
}
function waAktif_() { return setelan_('NOTIF_WA_AKTIF') === 'on' && !!prop_('FONNTE_TOKEN'); }
function emailAktif_() { return setelan_('NOTIF_EMAIL_AKTIF') === 'on'; }
function isiTemplate_(t, v) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? String(v[k]) : ''; }); }
function barisAntrian_(kanal, tujuan, nama, subjek, pesan, event, ref, blast) {
  return { AntrianID: idBaru_('Q'), Kanal: kanal, Tujuan: tujuan, NamaPenerima: nama || '', Subjek: subjek || '', Pesan: pesan, Event: event,
    RefID: ref || '', BlastID: blast || '', Status: 'Antri', Percobaan: 0, Respon: '', DibuatPada: waktu_(), DikirimPada: '' };
}

/* Hook instan: hanya menulis baris antrean (dipanggil di dalam kunci_) */
function kirimNotif_(event, penerima, vars, refId) { return kirimNotifBatch_(event, [{ penerima: penerima, vars: vars, refId: refId }]); }
function kirimNotifBatch_(event, daftar) {
  try {
    var waOn = waAktif_(), emOn = emailAktif_();
    if (!waOn && !emOn) return 0;
    var m = matriksNotif_()[event];
    if (!m || (!m.wa && !m.email)) return 0;
    var dasar = { ruang: setelan_('NAMA_RUANG'), link: setelan_('APP_URL') };
    var rows = [];
    daftar.forEach(function (d) {
      var p = d.penerima || {}, v = Object.assign({}, dasar, { nama: p.nama || 'Bapak/Ibu' }, d.vars || {});
      if (waOn && m.wa && hpValid_(p.hp)) rows.push(barisAntrian_('WA', hp08_(p.hp), p.nama, '', isiTemplate_(m.pesan, v), event, d.refId, ''));
      if (emOn && m.email && emailValid_(p.email)) rows.push(barisAntrian_('EMAIL', String(p.email).trim().toLowerCase(), p.nama, isiTemplate_(m.subjek, v), isiTemplate_(m.pesan, v).replace(/\*/g, ''), event, d.refId, ''));
    });
    if (!rows.length) return 0;
    DB.insert('AntrianNotif', rows);
    _NQ += rows.length;
    setProp_('ANTRIAN_ADA', '1');
    return rows.length;
  } catch (e) { console.error('kirimNotif_: ' + e.message); return 0; }
}

/* ---------- Pemroses antrean: klaim (lock) → kirim (tanpa lock) → catat (lock) ---------- */
function prosesAntrianNotif_(opsi) {
  opsi = opsi || {};
  if (!opsi.paksa && prop_('ANTRIAN_ADA') !== '1') return 0;
  var maks = opsi.maks || 25, batchBlast = Number(setelan_('BLAST_BATCH', '10')) || 10;
  var klaim = kunci_(function () {
    var batasBasi = Utilities.formatDate(new Date(Date.now() - 10 * 60000), tz_(), 'yyyy-MM-dd HH:mm:ss');
    var calon = DB.all('AntrianNotif').filter(function (r) {
      return r.Status === 'Antri' || (r.Status === 'Gagal' && angka_(r.Percobaan) < 3 && !r.BlastID) || (r.Status === 'Kirim' && String(r.DikirimPada) < batasBasi && angka_(r.Percobaan) < 3);
    });
    if (!calon.length) { setProp_('ANTRIAN_ADA', '0'); return []; }
    var biasa = calon.filter(function (r) { return !r.BlastID; }).slice(0, maks);
    var blast = calon.filter(function (r) { return r.BlastID; }).slice(0, opsi.tanpaBlast ? 0 : batchBlast);
    var ambil = biasa.concat(blast);
    ambil.forEach(function (r) { DB.update('AntrianNotif', r.AntrianID, { Status: 'Kirim', Percobaan: angka_(r.Percobaan) + 1, DikirimPada: waktu_() }); });
    return ambil.map(function (r) { return { id: r.AntrianID, kanal: r.Kanal, tujuan: r.Tujuan, subjek: r.Subjek, pesan: r.Pesan, blast: r.BlastID }; });
  });
  if (!klaim.length) return 0;
  var hasil = {};
  var token = prop_('FONNTE_TOKEN');
  var wa = klaim.filter(function (k) { return k.kanal === 'WA'; });
  if (wa.length) {
    if (!token) wa.forEach(function (k) { hasil[k.id] = { ok: false, r: 'Token Fonnte belum diisi' }; });
    else {
      var biasa = wa.filter(function (k) { return !k.blast; }), blast = wa.filter(function (k) { return k.blast; });
      if (biasa.length) kirimFonnteBatch_(biasa, token, hasil);
      var jeda = Math.min(8, Math.max(3, Number(setelan_('BLAST_JEDA', '5')) || 5));
      blast.forEach(function (k, i) {
        if (i > 0) Utilities.sleep((jeda + Math.random() * 2) * 1000);               // jeda acak anti-blokir
        hasil[k.id] = kirimFonnteSatu_(k, token);
      });
    }
  }
  klaim.filter(function (k) { return k.kanal === 'EMAIL'; }).forEach(function (k) {
    try {
      MailApp.sendEmail({ to: k.tujuan, subject: k.subjek || APP_NAME, body: k.pesan, name: APP_NAME + ' · ' + setelan_('NAMA_RUANG') });
      hasil[k.id] = { ok: true, r: 'email terkirim' };
    } catch (e) { hasil[k.id] = { ok: false, r: e.message }; }
  });
  kunci_(function () {
    klaim.forEach(function (k) {
      var h = hasil[k.id] || { ok: false, r: 'tidak diproses' };
      DB.update('AntrianNotif', k.id, { Status: h.ok ? 'Terkirim' : 'Gagal', Respon: String(h.r).slice(0, 300), DikirimPada: waktu_() });
    });
    setProp_('ANTRIAN_ADA', '1');                                        // periksa lagi pada putaran berikutnya
  });
  return klaim.length;
}

function kirimFonnteSatu_(k, token) {
  try {
    var r = UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', headers: { Authorization: token }, muteHttpExceptions: true,
      payload: { target: hp62_(k.tujuan), message: k.pesan, countryCode: '62' } });
    var j = json2_(r.getContentText(), {});
    return { ok: !!j.status, r: j.detail || j.reason || ('HTTP ' + r.getResponseCode()) };
  } catch (e) { return { ok: false, r: e.message }; }
}
function kirimFonnteBatch_(list, token, hasil) {
  try {                                                              // 1 request untuk banyak pesan (parameter data)
    var data = list.map(function (k) { return { target: hp62_(k.tujuan), message: k.pesan, delay: '2' }; });
    var r = UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', headers: { Authorization: token }, muteHttpExceptions: true, payload: { data: JSON.stringify(data) } });
    var j = json2_(r.getContentText(), {});
    if (j.status) { list.forEach(function (k) { hasil[k.id] = { ok: true, r: j.detail || 'terkirim' }; }); return; }
  } catch (e) { }
  var req = list.map(function (k) {                                  // cadangan: paralel per pesan
    return { url: 'https://api.fonnte.com/send', method: 'post', headers: { Authorization: token }, muteHttpExceptions: true, payload: { target: hp62_(k.tujuan), message: k.pesan, countryCode: '62' } };
  });
  var res = [];
  try { res = UrlFetchApp.fetchAll(req); } catch (e) { }
  list.forEach(function (k, i) {
    var j = res[i] ? json2_(res[i].getContentText(), {}) : {};
    hasil[k.id] = { ok: !!j.status, r: j.detail || j.reason || 'gagal' };
  });
}

/* Validasi nomor WA via Fonnte /validate (maks 50 per panggilan) */
function validasiWA_(nomor) {
  var token = prop_('FONNTE_TOKEN');
  if (!token) throw galat_('VALIDATION', 'Isi token Fonnte dulu di Pengaturan → Integrasi.');
  var hasil = {};
  for (var i = 0; i < nomor.length; i += 50) {
    var grup = nomor.slice(i, i + 50);
    var r = UrlFetchApp.fetch('https://api.fonnte.com/validate', { method: 'post', headers: { Authorization: token }, muteHttpExceptions: true,
      payload: { target: grup.map(hp62_).join(','), countryCode: '62' } });
    var j = json2_(r.getContentText(), {});
    if (!j.status) throw galat_('SERVER', 'Fonnte menolak validasi: ' + (j.reason || j.detail || 'HTTP ' + r.getResponseCode()));
    (j.registered || []).forEach(function (n) { hasil[hp08_(n)] = 'Terdaftar'; });
    (j.not_registered || []).forEach(function (n) { hasil[hp08_(n)] = 'Tidak Terdaftar'; });
  }
  return hasil;
}

/* ---------- Tugas harian (sekali sehari setelah 07.00): rekap & pengingat tagihan ---------- */
function tugasHarian_() {
  var tz = tz_(), now = new Date(), hari = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  if (Number(Utilities.formatDate(now, tz, 'H')) < 7 || prop_('HARIAN_TERAKHIR') === hari) return false;
  setPropSegera_({ HARIAN_TERAKHIR: hari });
  _DB = {};
  var kemarin = tglGeser_(hari, -1), besok = tglGeser_(hari, 1), admin = adminPenerima_();
  var trx = DB.all('Transaksi').filter(function (r) { return !bool_(r.Dihapus); });
  kunci_(function () {
    var masuk = 0, keluar = 0;
    trx.forEach(function (r) { if (r.Tanggal === kemarin) { if (r.Tipe === 'Masuk') masuk += angka_(r.Nominal); else keluar += angka_(r.Nominal); } });
    var nNota = jumlahNotaMenunggu_();
    if (masuk || keluar || nNota) {
      kirimNotifBatch_('REKAP_HARIAN', admin.map(function (a) { return { penerima: a, vars: { tanggal: kemarin, masuk: rupiah_(masuk), keluar: rupiah_(keluar), nota: nNota }, refId: kemarin }; }));
    }
    var perBesok = periodeDari_(besok), hariBesok = +besok.slice(8, 10), akhirBulan = new Date(+besok.slice(0, 4), +besok.slice(5, 7), 0).getDate();
    trx.filter(function (r) { return r.Berulang === 'Bulanan'; }).forEach(function (tpl) {
      var jatuh = Math.min(+String(tpl.Tanggal).slice(8, 10), akhirBulan);
      if (jatuh !== hariBesok) return;
      var sudah = trx.some(function (r) { return (r.ID === tpl.ID || r['ID Induk'] === tpl.ID) && periodeDari_(r.Tanggal) === perBesok; });
      if (sudah) return;
      kirimNotifBatch_('TAGIHAN_BESOK', admin.map(function (a) { return { penerima: a, vars: { merchant: tpl.Merchant || tpl.Kategori, nominal: rupiah_(tpl.Nominal), tanggal: besok }, refId: tpl.ID }; }));
    });
  });
  return true;
}

function kontakSemua_() {
  var out = [];
  DB.all('Pengguna').forEach(function (u) { out.push({ sumber: 'Pengguna', kunci: u.Email, nama: u.Nama || u.Email, peran: u.Peran, wa: u['No WA'] || '', email: u.Email, statusWA: u['Status WA'] || '', optOut: bool_(u['Opt Out']), aktif: u.Status === 'Aktif' }); });
  DB.all('Sumber Masuk').forEach(function (s) {
    out.push({ sumber: 'Sumber Masuk', kunci: s.Identitas, nama: s.Nama || s.Identitas, peran: 'Pengirim ' + s.Jenis, wa: s.Jenis === 'WhatsApp' ? s.Identitas : '', email: s.Jenis === 'Email' ? s.Identitas : '', statusWA: s['Status WA'] || '', optOut: bool_(s['Opt Out']), aktif: s.Aktif === '' || bool_(s.Aktif) });
  });
  return out;
}

function aksiNotifikasi_() {
  return {
    /* Dipanggil diam-diam oleh klien saat respons membawa nq > 0 */
    'notif.kuras': {
      roles: SEMUA, tulis: true,
      fn: function () { return { diproses: prosesAntrianNotif_({ maks: 10, tanpaBlast: true }) }; }
    },

    'notif.riwayat': {
      roles: ADMIN,
      fn: function (ctx, p) {
        return DB.all('AntrianNotif').slice(-Math.min(Number(p.n) || 100, 300)).reverse().map(function (r) {
          return { id: r.AntrianID, kanal: r.Kanal, tujuan: r.Tujuan, nama: r.NamaPenerima, event: r.Event, status: r.Status, respon: r.Respon, dibuat: r.DibuatPada, kirim: r.DikirimPada, blast: r.BlastID, pesan: String(r.Pesan || '').slice(0, 160) };
        });
      }
    },

    'notif.tes': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var kanal = p.kanal === 'EMAIL' ? 'EMAIL' : 'WA', tujuan = kanal === 'WA' ? hp08_(p.tujuan) : teks_(p.tujuan).toLowerCase();
        if (kanal === 'WA') { wajib_(hpValid_(tujuan), 'Nomor WA tidak valid.', 'tujuan'); wajib_(prop_('FONNTE_TOKEN'), 'Token Fonnte belum diisi.'); }
        else wajib_(emailValid_(tujuan), 'Email tidak valid.', 'tujuan');
        var pesan = 'Tes notifikasi NotaFlow dari ' + setelan_('NAMA_RUANG') + ' (' + waktu_() + '). Jika pesan ini masuk, pengaturan sudah benar.';
        var id = kunci_(function () { var r = barisAntrian_(kanal, tujuan, '', 'Tes notifikasi NotaFlow', pesan, 'TES', '', ''); DB.insert('AntrianNotif', [r]); setProp_('ANTRIAN_ADA', '1'); return r.AntrianID; });
        prosesAntrianNotif_({ paksa: true, maks: 10, tanpaBlast: true });
        _DB = {};
        var r = DB.get('AntrianNotif', id) || {};
        return { status: r.Status, respon: r.Respon };
      }
    },

    'notif.blast': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var pesan = teks_(p.pesan, 2000);
        wajib_(pesan.length >= 5, 'Isi pesan minimal 5 karakter.', 'pesan');
        var kanal = p.kanal === 'EMAIL' ? 'EMAIL' : 'WA';
        if (kanal === 'WA') wajib_(prop_('FONNTE_TOKEN'), 'Token Fonnte belum diisi.');
        var kunciDipilih = (p.kontak || []).map(String);
        wajib_(kunciDipilih.length > 0, 'Pilih minimal satu kontak.');
        return kunci_(function () {
          var blastId = idBaru_('B'), rows = [], lewat = 0;
          kontakSemua_().forEach(function (k) {
            if (kunciDipilih.indexOf(k.kunci) < 0) return;
            if (k.optOut || !k.aktif) { lewat++; return; }                       // hormati opt-out
            var tujuan = kanal === 'WA' ? k.wa : k.email;
            if (kanal === 'WA' ? !hpValid_(tujuan) : !emailValid_(tujuan)) { lewat++; return; }
            if (kanal === 'WA' && k.statusWA === 'Tidak Terdaftar') { lewat++; return; }
            var isi = isiTemplate_(pesan, { nama: k.nama, ruang: setelan_('NAMA_RUANG') });
            rows.push(barisAntrian_(kanal, tujuan, k.nama, teks_(p.judul, 120) || ('Pesan dari ' + setelan_('NAMA_RUANG')), isi, 'BLAST', '', blastId));
          });
          wajib_(rows.length > 0, 'Tidak ada kontak yang bisa dikirimi (semua opt-out/tidak valid).');
          DB.insert('AntrianNotif', rows); setProp_('ANTRIAN_ADA', '1');
          log_(ctx.user.email, 'notif.blast', blastId, { kanal: kanal, jumlah: rows.length, dilewati: lewat });
          return { blastId: blastId, jumlah: rows.length, dilewati: lewat, perkiraanMenit: Math.ceil(rows.length / (Number(setelan_('BLAST_BATCH', '10')) || 10)) };
        });
      }
    },

    'kontak.list': {
      roles: ADMIN,
      fn: function () { return kontakSemua_(); }
    },

    'kontak.optout': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var tabel = p.sumber === 'Pengguna' ? 'Pengguna' : 'Sumber Masuk';
        return kunci_(function () {
          DB.update(tabel, p.kunci, { 'Opt Out': !!p.nilai });
          log_(ctx.user.email, 'kontak.optout', p.kunci, { nilai: !!p.nilai });
          return { kunci: p.kunci, optOut: !!p.nilai };
        });
      }
    },

    'kontak.cekWA': {
      roles: ADMIN, tulis: true,
      fn: function () {
        var nomor = [];
        kontakSemua_().forEach(function (k) { if (hpValid_(k.wa) && nomor.indexOf(hp08_(k.wa)) < 0) nomor.push(hp08_(k.wa)); });
        wajib_(nomor.length > 0, 'Belum ada nomor WA untuk diperiksa.');
        var hasil = validasiWA_(nomor);
        return kunci_(function () {
          DB.all('Pengguna').forEach(function (u) { var s = hasil[hp08_(u['No WA'])]; if (s) DB.update('Pengguna', u.Email, { 'Status WA': s }); });
          DB.all('Sumber Masuk').forEach(function (x) { var s = x.Jenis === 'WhatsApp' && hasil[hp08_(x.Identitas)]; if (s) DB.update('Sumber Masuk', x.Identitas, { 'Status WA': s }); });
          return { diperiksa: nomor.length, terdaftar: Object.keys(hasil).filter(function (k) { return hasil[k] === 'Terdaftar'; }).length };
        });
      }
    }
  };
}

/* ==== Masuk.gs ==== */
/* ============================================================================
 * Masuk.gs — Kotak masuk dari luar aplikasi:
 *  • Webhook WhatsApp (Fonnte) → hanya nomor terdaftar di Sumber Masuk
 *  • Gmail berlabel khusus (dibaca pemicu terjadwal) → hanya email terdaftar
 * Setiap foto/PDF menjadi Nota berstatus Antre → OCR oleh pemicu → Perlu Verifikasi.
 * ========================================================================== */

var MIME_MASUK = /^image\/(jpeg|png|webp|heic|heif)$|^application\/pdf$/;
function tebakMime_(mime, nama, ekst) {
  mime = String(mime || '').toLowerCase().replace('image/jpg', 'image/jpeg');
  if (MIME_MASUK.test(mime)) return mime;
  var e = String(ekst || (String(nama || '').match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
  return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf' })[e] || '';
}
function sumberAktif_(id, jenis) {
  var s = DB.get('Sumber Masuk', id);
  return s && s.Jenis === jenis && (s.Aktif === '' || bool_(s.Aktif)) ? s : null;
}
function barisNotaMasuk_(id, sumber, pengirim, fileIds, catatan) {
  return {
    'ID Nota': id, 'ID Transaksi': '', Sumber: sumber, Pengirim: pengirim, 'Link Foto': 'https://drive.google.com/file/d/' + fileIds[0] + '/view',
    'Hasil OCR Mentah': '', Status: 'Antre', 'Diterima Pada': waktu_(), 'ID File': fileIds.join(','), Saran: '{}', Catatan: teks_(catatan, 300),
    'Diproses Oleh': '', 'Diproses Pada': '', 'Percobaan OCR': 0
  };
}

/* ---------- Webhook WhatsApp (URL: <exec>?wh=<WEBHOOK_SECRET>) ---------- */
function terimaWebhookWA_(e) {
  var rahasia = prop_('WEBHOOK_SECRET');
  if (!rahasia || !samaAman_(String(e.parameter.wh || ''), rahasia)) return { ok: false, error: 'unauthorized' };
  var d = {};
  try { d = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (x) { d = {}; }
  Object.keys(e.parameter || {}).forEach(function (k) { if (k !== 'wh' && d[k] === undefined) d[k] = e.parameter[k]; });
  if (d.member || String(d.isgroup) === 'true') return { ok: true, diabaikan: 'grup' };
  var pengirim = hp08_(d.sender || d.pengirim || '');
  if (!pengirim) return { ok: true, diabaikan: 'tanpa pengirim' };
  var src = sumberAktif_(pengirim, 'WhatsApp');
  if (!src) return { ok: true, diabaikan: 'nomor tidak terdaftar' };
  var url = d.url || d.media || d.file || '';
  if (!url) return { ok: true, diabaikan: 'tanpa media' };
  var c = CacheService.getScriptCache(), mid = 'wh_' + hashPendek_(String(d.id || d.inboxid || '') + pengirim + url);
  if (c.get(mid)) return { ok: true, duplikat: true };
  c.put(mid, '1', 21600);
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) return { ok: false, error: 'unduh media gagal' };
  var blob = r.getBlob(), mime = tebakMime_(blob.getContentType(), d.filename, d.extension);
  if (!mime) return { ok: true, diabaikan: 'format tidak didukung' };
  if (blob.getBytes().length > MAKS_FOTO_BYTE) return { ok: true, diabaikan: 'lebih dari 5 MB' };
  var id = idBaru_('N'), tgl = hariIni_();
  blob.setContentType(mime);
  var fid = simpanFoto_(blob, tgl, namaBerkas_(tgl, 'whatsapp', id, 0, 1));
  kunci_(function () {
    DB.insert('Nota', [barisNotaMasuk_(id, 'WhatsApp', pengirim, [fid], d.message || d.text || '')]);
    if (!bool_(src['Opt Out'])) kirimNotif_('NOTA_DITERIMA', { nama: src.Nama || 'Bapak/Ibu', hp: pengirim }, { kode: id }, id);
    log_('webhook', 'wa.masuk', id, { pengirim: pengirim });
  });
  setPropSegera_({ OCR_ADA: '1' });
  return { ok: true, nota: id };
}

/* ---------- Gmail: label khusus, dibaca tiap 5 menit oleh pemicu ---------- */
function cekEmailMasuk_(paksa) {
  if (!paksa && Date.now() - Number(prop_('EMAIL_CEK_TERAKHIR', 0)) < 5 * 60000) return 0;
  setPropSegera_({ EMAIL_CEK_TERAKHIR: String(Date.now()) });
  _DB = {};
  var adaIzin = DB.all('Sumber Masuk').some(function (s) { return s.Jenis === 'Email' && (s.Aktif === '' || bool_(s.Aktif)); });
  if (!adaIzin) return 0;
  var label = setelan_('LABEL_GMAIL', 'NotaFlow').replace(/"/g, '');
  var threads = GmailApp.search('label:"' + label + '" is:unread', 0, 15), baru = [], t0 = Date.now();
  threads.forEach(function (th) {
    th.getMessages().forEach(function (m) {
      if (!m.isUnread() || Date.now() - t0 > 180000) return;
      var dari = ((m.getFrom().match(/<([^>]+)>/) || [])[1] || m.getFrom()).trim().toLowerCase();
      var src = sumberAktif_(dari, 'Email');
      if (src) {
        m.getAttachments({ includeInlineImages: true, includeAttachments: true }).forEach(function (a) {
          var mime = tebakMime_(a.getContentType(), a.getName());
          var ukuran = a.getSize();
          if (!mime || ukuran > MAKS_FOTO_BYTE || ukuran < 8000 || baru.length >= 30) return;     // lewati logo/ikon kecil
          var id = idBaru_('N') + baru.length, tgl = hariIni_();
          var blob = a.copyBlob(); blob.setContentType(mime);
          var fid = simpanFoto_(blob, tgl, namaBerkas_(tgl, 'email', id, 0, 1));
          baru.push({ row: barisNotaMasuk_(id, 'Email', dari, [fid], m.getSubject()), src: src });
        });
      }
      m.markRead();
    });
  });
  if (!baru.length) return 0;
  kunci_(function () {
    DB.insert('Nota', baru.map(function (b) { return b.row; }));
    var sudah = {};
    baru.forEach(function (b) {
      var em = b.row.Pengirim;
      if (sudah[em] || bool_(b.src['Opt Out'])) return; sudah[em] = 1;
      kirimNotif_('NOTA_DITERIMA', { nama: b.src.Nama || 'Bapak/Ibu', email: em }, { kode: b.row['ID Nota'] }, b.row['ID Nota']);
    });
    log_('gmail', 'email.masuk', '', { jumlah: baru.length });
  });
  setPropSegera_({ OCR_ADA: '1' });
  return baru.length;
}

/* ==== Migrasi.gs ==== */
/* ============================================================================
 * Migrasi.gs — (gas-migrasi-database)
 *  1) migrasiSkema_: buat tab & tambah kolom yang belum ada (idempoten, tidak
 *     pernah menghapus/menggeser kolom lama).
 *  2) Impor data dari spreadsheet LAMA (hanya dibaca): pencocokan nama header,
 *     upsert idempoten berkunci alami, mode Pindai (dry-run) sebelum Jalankan,
 *     aman diulang untuk delta-sync sebelum cutover.
 * ========================================================================== */

function migrasiSkema_(ss) {
  ss = ss || ss_();
  var laporan = [];
  Object.keys(TABEL).forEach(function (t) {
    var def = TABEL[t], sh = ss.getSheetByName(t), dibuat = false;
    if (!sh) { sh = ss.insertSheet(t); dibuat = true; }
    var lastCol = sh.getLastColumn();
    var head = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
    while (head.length && !head[head.length - 1]) head.pop();
    var tambah = def.kolom.filter(function (k) { return head.indexOf(k) < 0; });
    if (tambah.length) {
      if (sh.getMaxColumns() < head.length + tambah.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length + tambah.length - sh.getMaxColumns());
      sh.getRange(1, head.length + 1, 1, tambah.length).setValues([tambah]);
      head = head.concat(tambah);
    }
    if (dibuat || tambah.length) {
      var baris = Math.max(1, sh.getMaxRows() - 1);
      head.forEach(function (h, i) {
        if (!h || (!dibuat && tambah.indexOf(h) < 0)) return;
        var fmt = def.angka.indexOf(h) >= 0 ? '0.##' : (def.bool.indexOf(h) >= 0 ? '' : '@');
        if (fmt) sh.getRange(2, i + 1, baris, 1).setNumberFormat(fmt);
      });
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#262539').setFontColor('#FFFFFF');
    }
    laporan.push(t + (dibuat ? ' (dibuat)' : tambah.length ? ' (+ ' + tambah.join(', ') + ')' : ' (sesuai)'));
  });
  return laporan;
}

/* ---------- Impor dari spreadsheet lama ---------- */
var ALIAS_SUMBER = {
  'Kategori': {
    tab: ['Kategori', 'Category', 'Categories'],
    kolom: { 'Nama': ['Nama', 'Kategori', 'Nama Kategori', 'Name'], 'Tipe': ['Tipe', 'Jenis', 'Type'], 'Warna': ['Warna', 'Color', 'Colour'],
      'Ikon': ['Ikon', 'Icon'], 'Batas Anggaran': ['Batas Anggaran', 'Anggaran', 'Budget', 'Batas'] }
  },
  'Pengguna': {
    tab: ['Pengguna', 'Users', 'User', 'Akun', 'Anggota'],
    kolom: { 'Email': ['Email', 'E-mail', 'Akun Google'], 'Peran': ['Peran', 'Role', 'Level'], 'Nama': ['Nama', 'Name', 'Nama Lengkap'],
      'Status': ['Status'], 'No WA': ['No WA', 'WA', 'HP', 'No HP', 'Telepon'] }
  },
  'Sumber Masuk': {
    tab: ['Sumber Masuk'],
    kolom: { 'Jenis': ['Jenis'], 'Identitas': ['Identitas'], 'Aktif': ['Aktif'], 'Nama': ['Nama'], 'Email Pengguna': ['Email Pengguna'] }
  },
  'Transaksi': {
    tab: ['Transaksi', 'Invoice', 'Invoices', 'Pembukuan', 'Nota Belanja', 'Data'],
    kolom: {
      'ID': ['ID', 'ID Transaksi', 'ID Invoice', 'Kode', 'No Invoice'], 'Tanggal': ['Tanggal', 'Tgl', 'Date', 'Tanggal Transaksi', 'Tanggal Nota', 'Tanggal Invoice'],
      'Tipe': ['Tipe', 'Jenis', 'Type', 'Arus'], 'Nominal': ['Nominal', 'Total', 'Jumlah', 'Amount', 'Grand Total', 'Total Harga'],
      'Kategori': ['Kategori', 'Category', 'Kategori Pengeluaran'], 'Merchant': ['Merchant', 'Nama Toko', 'Toko', 'Vendor', 'Nama Vendor', 'Penjual'],
      'Metode Bayar': ['Metode Bayar', 'Metode', 'Pembayaran', 'Cara Bayar'], 'Tag': ['Tag', 'Tags', 'Label'],
      'Catatan': ['Catatan', 'Keterangan', 'Deskripsi', 'Daftar Barang', 'Barang', 'Item'], 'ID Nota': ['ID Nota'], 'Berulang': ['Berulang'],
      'Dibuat Oleh': ['Dibuat Oleh', 'Oleh', 'Email', 'User'], 'Dibuat Pada': ['Dibuat Pada', 'Timestamp', 'Created At', 'Waktu Input'],
      'Dihapus': ['Dihapus'], 'ID Induk': ['ID Induk']
    }
  },
  'Nota': {
    tab: ['Nota'],
    kolom: { 'ID Nota': ['ID Nota'], 'ID Transaksi': ['ID Transaksi'], 'Sumber': ['Sumber'], 'Pengirim': ['Pengirim'], 'Link Foto': ['Link Foto', 'Foto', 'Foto Nota'],
      'Hasil OCR Mentah': ['Hasil OCR Mentah'], 'Status': ['Status'], 'Diterima Pada': ['Diterima Pada'], 'ID File': ['ID File'], 'Saran': ['Saran'], 'Catatan': ['Catatan'] }
  }
};

function bukaSumber_(idAtauUrl) {
  var m = String(idAtauUrl || '').match(/\/d\/([A-Za-z0-9_-]{20,})/);
  var id = m ? m[1] : String(idAtauUrl || '').trim();
  wajib_(id.length >= 20, 'Masukkan ID atau URL spreadsheet lama.', 'sumber');
  if (id === prop_('SPREADSHEET_ID')) throw galat_('VALIDATION', 'Itu spreadsheet NotaFlow yang sedang dipakai. Masukkan spreadsheet LAMA.', { sumber: 'Bukan spreadsheet lama.' });
  try { return SpreadsheetApp.openById(id); }
  catch (e) { throw galat_('VALIDATION', 'Spreadsheet tidak dapat dibuka. Pastikan ID benar dan berada di akun Google yang sama.', { sumber: 'Tidak dapat dibuka.' }); }
}
function cariTab_(ss, nama) {
  var semua = ss.getSheets(), low = nama.map(function (n) { return n.toLowerCase(); });
  for (var i = 0; i < semua.length; i++) if (low.indexOf(semua[i].getName().toLowerCase().trim()) >= 0) return semua[i];
  return null;
}
function bacaSumber_(sh, alias) {
  var v = sh.getDataRange().getValues(); if (v.length <= 1) return [];
  var h = v[0].map(function (x) { return String(x).trim().toLowerCase(); }), peta = {};
  Object.keys(alias).forEach(function (target) {
    for (var i = 0; i < alias[target].length; i++) { var j = h.indexOf(alias[target][i].toLowerCase()); if (j >= 0) { peta[target] = j; break; } }
  });
  return v.slice(1).filter(function (r) { return r.join('') !== ''; }).map(function (r) {
    var o = {}; Object.keys(peta).forEach(function (k) { var x = r[peta[k]]; o[k] = x instanceof Date ? x : (x == null ? '' : x); }); return o;
  });
}
function tglMigrasi_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  var s = String(v || '').trim(), m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))) { var y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
  return '';
}
function waktuMigrasi_(v) { return v instanceof Date ? Utilities.formatDate(v, tz_(), 'yyyy-MM-dd HH:mm:ss') : teks_(v); }

var WARNA_MIGRASI = ['#B449F6', '#F25C9B', '#7C6CF0', '#5FD4C6', '#FFB0CA', '#E5B4FF', '#4ADE80', '#FBBF24'];

function rencanaMigrasi_(ssSumber, tulis, email) {
  var hasil = {}, peringatan = [], katBaru = {}, katRencana = {}, nKat = DB.all('Kategori').length;
  var pastikanKategori = function (nama, tipe) {
    if (!nama) nama = 'Lainnya';
    if (DB.get('Kategori', nama) || katBaru[nama] || katRencana[nama]) return nama;
    katBaru[nama] = 1;
    if (tulis) DB.insert('Kategori', [{ Nama: nama, Tipe: 'Keduanya', Warna: WARNA_MIGRASI[(nKat + Object.keys(katBaru).length) % WARNA_MIGRASI.length], Ikon: 'category', 'Batas Anggaran': 0, Urutan: nKat + Object.keys(katBaru).length, Aktif: true }]);
    return nama;
  };
  var norm = {
    'Kategori': function (s) {
      var nama = teks_(s.Nama, 40); if (!nama) return null;
      var tipe = /masuk|income|pemasukan/i.test(s.Tipe) ? 'Masuk' : /keluar|expense|pengeluaran/i.test(s.Tipe) ? 'Keluar' : 'Keduanya';
      return { Nama: nama, Tipe: tipe, Warna: /^#[0-9a-f]{6}$/i.test(s.Warna) ? s.Warna : WARNA_MIGRASI[nKat % WARNA_MIGRASI.length], Ikon: teks_(s.Ikon) || 'category', 'Batas Anggaran': angka_(s['Batas Anggaran']), Urutan: ++nKat, Aktif: true };
    },
    'Pengguna': function (s) {
      var e = teks_(s.Email).toLowerCase(); if (!emailValid_(e)) return null;
      return { Email: e, Peran: /admin|owner|pemilik/i.test(s.Peran) ? 'Admin' : 'Pengguna', Status: /non|tidak|off|false/i.test(s.Status) ? 'Nonaktif' : 'Aktif', Nama: teks_(s.Nama, 60), 'No WA': hpValid_(s['No WA']) ? hp08_(s['No WA']) : '', 'Ruang Kerja': setelan_('NAMA_RUANG'), 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': waktu_(), 'Terakhir Masuk': '' };
    },
    'Sumber Masuk': function (s) {
      var jenis = s.Jenis === 'Email' ? 'Email' : 'WhatsApp', id = jenis === 'Email' ? teks_(s.Identitas).toLowerCase() : hp08_(s.Identitas);
      if (jenis === 'Email' ? !emailValid_(id) : !hpValid_(id)) return null;
      return { Jenis: jenis, Identitas: id, 'Ruang Kerja': setelan_('NAMA_RUANG'), Aktif: s.Aktif === '' ? true : bool_(s.Aktif), Nama: teks_(s.Nama, 60), 'Email Pengguna': teks_(s['Email Pengguna']).toLowerCase(), 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': waktu_() };
    },
    'Transaksi': function (s, i, tab) {
      var tgl = tglMigrasi_(s.Tanggal), nom = typeof s.Nominal === 'number' ? s.Nominal : parseAngka_(s.Nominal);
      if (!tgl || !(nom > 0)) { if (peringatan.length < 20) peringatan.push(tab + ' baris ' + (i + 2) + ': tanggal/nominal tidak terbaca, dilewati.'); return null; }
      var tipe = /masuk|income|pemasukan|^in$|kredit/i.test(s.Tipe) ? 'Masuk' : 'Keluar';
      var id = teks_(s.ID) || ('M' + hashPendek_(tab + '|' + i + '|' + tgl + '|' + nom + '|' + teks_(s.Merchant)).replace(/[^A-Za-z0-9]/g, '').slice(0, 12));
      if (periodeTerkunci_(periodeDari_(tgl))) { if (peringatan.length < 20) peringatan.push('Transaksi ' + id + ' berada di periode terkunci ' + periodeDari_(tgl) + ', dilewati.'); return null; }
      var met = METODE_BAYAR.filter(function (m) { return String(s['Metode Bayar']).toLowerCase().indexOf(m.toLowerCase()) >= 0; })[0] || (s['Metode Bayar'] ? 'Lainnya' : 'Tunai');
      return {
        ID: id, Tanggal: tgl, Tipe: tipe, Nominal: Math.round(nom * 100) / 100, Kategori: pastikanKategori(teks_(s.Kategori, 40), tipe), Merchant: teks_(s.Merchant, 80),
        'Metode Bayar': met, Tag: teks_(s.Tag, 160), Catatan: teks_(s.Catatan, 500), 'ID Nota': teks_(s['ID Nota']), Berulang: s.Berulang === 'Bulanan' ? 'Bulanan' : 'Tidak',
        'Periode Terkunci': false, 'Dibuat Oleh': emailValid_(s['Dibuat Oleh']) ? String(s['Dibuat Oleh']).toLowerCase() : 'migrasi', 'Dibuat Pada': waktuMigrasi_(s['Dibuat Pada']) || waktu_(),
        'Diubah Oleh': '', 'Diubah Pada': '', 'ID Induk': teks_(s['ID Induk']), Dihapus: bool_(s.Dihapus)
      };
    },
    'Nota': function (s) {
      var id = teks_(s['ID Nota']); if (!id) return null;
      return { 'ID Nota': id, 'ID Transaksi': teks_(s['ID Transaksi']), Sumber: SUMBER_NOTA.indexOf(s.Sumber) >= 0 ? s.Sumber : 'Galeri', Pengirim: teks_(s.Pengirim), 'Link Foto': teks_(s['Link Foto']),
        'Hasil OCR Mentah': teks_(s['Hasil OCR Mentah'], 45000), Status: STATUS_NOTA.indexOf(s.Status) >= 0 ? s.Status : 'Perlu Verifikasi', 'Diterima Pada': waktuMigrasi_(s['Diterima Pada']) || waktu_(),
        'ID File': teks_(s['ID File']), Saran: teks_(s.Saran) || '{}', Catatan: teks_(s.Catatan, 300), 'Diproses Oleh': '', 'Diproses Pada': '', 'Percobaan OCR': 1 };
    }
  };
  ['Kategori', 'Pengguna', 'Sumber Masuk', 'Transaksi', 'Nota'].forEach(function (t) {
    var al = ALIAS_SUMBER[t], tab = cariTab_(ssSumber, al.tab);
    var st = { ditemukan: tab ? tab.getName() : '', baris: 0, tambah: 0, perbarui: 0, lewati: 0 };
    hasil[t] = st;
    if (!tab) return;
    var rows = bacaSumber_(tab, al.kolom), dilihat = {}, kunciT = kunciTabel_(t);
    st.baris = rows.length;
    rows.forEach(function (src, i) {
      var r = norm[t](src, i, tab.getName());
      if (!r || dilihat[r[kunciT]]) { st.lewati++; return; }
      dilihat[r[kunciT]] = 1;
      var ada = DB.get(t, r[kunciT]);
      if (ada) {                                                    // kebijakan: hanya isi kolom yang masih kosong di app baru
        var patch = {};
        Object.keys(r).forEach(function (k) { if ((ada[k] === '' || ada[k] == null) && r[k] !== '' && r[k] != null && r[k] !== false) patch[k] = r[k]; });
        if (Object.keys(patch).length) { st.perbarui++; if (tulis) DB.update(t, r[kunciT], patch); } else st.lewati++;
      } else { st.tambah++; if (t === 'Kategori') katRencana[r.Nama] = 1; if (tulis) DB.insert(t, [r]); }
    });
  });
  hasil.Kategori.tambah += Object.keys(katBaru).length;
  if (Object.keys(katBaru).length) peringatan.push('Kategori baru dari data lama: ' + Object.keys(katBaru).join(', ') + '.');
  if (tulis) log_(email || 'editor', 'migrasi.jalankan', ssSumber.getId(), { ringkas: hasil });
  return { sumber: ssSumber.getName(), tabel: hasil, peringatan: peringatan };
}

function aksiMigrasi_() {
  return {
    'migrasi.pindai': {
      roles: ADMIN, tulis: true,           // tidak di-cache & tidak masuk batch
      fn: function (ctx, p) { return rencanaMigrasi_(bukaSumber_(p.sumber), false, ctx.user.email); }
    },
    'migrasi.jalankan': {
      roles: ADMIN, tulis: true,
      fn: function (ctx, p) {
        var src = bukaSumber_(p.sumber);
        return kunci_(function () { return rencanaMigrasi_(src, true, ctx.user.email); });
      }
    }
  };
}

/* Jalankan dari editor: migrasiDariSpreadsheet('ID_LAMA', false) = pindai saja; true = tulis */
function migrasiDariSpreadsheet(idSumber, jalankan) {
  var src = bukaSumber_(idSumber);
  var hasil = jalankan ? kunci_(function () { return rencanaMigrasi_(src, true, 'editor'); }) : rencanaMigrasi_(src, false, 'editor');
  Logger.log((jalankan ? '✅ MIGRASI DIJALANKAN' : '🔎 PINDAI (belum menulis)') + ' dari "' + hasil.sumber + '"');
  Object.keys(hasil.tabel).forEach(function (t) { var s = hasil.tabel[t]; Logger.log('  ' + t + ': sumber "' + (s.ditemukan || '-') + '" ' + s.baris + ' baris → tambah ' + s.tambah + ', perbarui ' + s.perbarui + ', lewati ' + s.lewati); });
  hasil.peringatan.forEach(function (w) { Logger.log('  ⚠ ' + w); });
  return hasil;
}

/* ==== Sistem.gs ==== */
/* ============================================================================
 * Sistem.gs — setupAppEnvironment (jalankan sekali, aman diulang), pemicu
 * tiap menit (antrean notifikasi, OCR, Gmail, tugas harian, hangatkan cache),
 * dan alat bantu editor (cekKesehatan, pasang/hapus pemicu).
 * ========================================================================== */

function setupAppEnvironment() {
  var t0 = Date.now();
  Logger.log('🚀 Memulai setup ' + APP_NAME + ' ' + APP_VERSION + '…');
  var owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();

  var ss = null, root = null;
  if (prop_('SPREADSHEET_ID')) { try { ss = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); Logger.log('• Memakai spreadsheet yang sudah ada.'); } catch (e) { ss = null; } }
  if (prop_('ROOT_FOLDER_ID')) { try { root = DriveApp.getFolderById(prop_('ROOT_FOLDER_ID')); } catch (e) { root = null; } }
  if (!root) root = DriveApp.createFolder('📁 NotaFlow');
  var sub = function (key, nama) {
    var id = prop_(key);
    if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
    var it = root.getFoldersByName(nama);
    return it.hasNext() ? it.next() : root.createFolder(nama);
  };
  var fNota = sub('FOLDER_NOTA', 'Nota'), fLap = sub('FOLDER_LAPORAN', 'Laporan PDF'), fBak = sub('FOLDER_BACKUP', 'Backup'), fTmp = sub('FOLDER_TMP', 'Tmp OCR');
  var ssBaru = !ss;
  if (!ss) { ss = SpreadsheetApp.create('🗃️ Database NotaFlow'); DriveApp.getFileById(ss.getId()).moveTo(root); }
  setPropSegera_({ SPREADSHEET_ID: ss.getId(), ROOT_FOLDER_ID: root.getId(), FOLDER_NOTA: fNota.getId(), FOLDER_LAPORAN: fLap.getId(), FOLDER_BACKUP: fBak.getId(), FOLDER_TMP: fTmp.getId() });
  if (owner && !prop_('OWNER_EMAIL')) setPropSegera_({ OWNER_EMAIL: owner });
  _SS = ss;
  if (ssBaru) { try { ss.setSpreadsheetTimeZone('Asia/Jakarta'); } catch (e) { } }

  var lap = migrasiSkema_(ss);
  ['Sheet1', 'Lembar1', 'Lembar 1'].forEach(function (n) { var sh = ss.getSheetByName(n); if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh); });

  setupRahasia_();
  bersihkanCache();
  kunci_(function () {
    if (!DB.all('Kategori').length) {
      DB.insert('Kategori', KATEGORI_BAWAAN.map(function (k, i) { return { Nama: k[0], Tipe: k[1], Warna: k[2], Ikon: k[3], 'Batas Anggaran': k[4], Urutan: i + 1, Aktif: true }; }));
    }
    Object.keys(SETELAN_BAWAAN).forEach(function (k) {
      if (!DB.get('Pengaturan', k)) DB.insert('Pengaturan', [{ Kunci: k, Nilai: SETELAN_BAWAAN[k][0], Keterangan: SETELAN_BAWAAN[k][1] }]);
    });
    if (owner && !DB.get('Pengguna', owner)) {
      DB.insert('Pengguna', [{ Email: owner, Peran: 'Admin', 'Ruang Kerja': setelan_('NAMA_RUANG'), Status: 'Aktif', Nama: '', 'No WA': '', 'Status WA': '', 'Opt Out': false, 'Dibuat Pada': waktu_(), 'Terakhir Masuk': '' }]);
    }
    log_(owner || 'editor', 'setup', APP_VERSION, { skema: lap.length });
  });
  setPropSegera_({ SKEMA_VERSI: String(SKEMA_VERSI) });
  pasangPemicu();
  try {
    var label = setelan_('LABEL_GMAIL', 'NotaFlow');
    if (!GmailApp.getUserLabelByName(label)) GmailApp.createLabel(label);
  } catch (e) { Logger.log('• Label Gmail belum dibuat: ' + e.message); }

  Logger.log('• Skema: ' + lap.join(' · '));
  Logger.log('• Spreadsheet: ' + ss.getUrl());
  Logger.log('• Folder Drive: ' + root.getUrl());
  Logger.log('• Admin pertama: ' + (owner || '(email pemilik tidak terbaca — masuk lewat akses darurat)'));
  Logger.log('✅ Setup selesai (' + Math.round((Date.now() - t0) / 1000) + ' dtk). Lanjut: Deploy → Deployment baru → Aplikasi web.');
}

/* Pemicu tiap 1 menit: semua kerja lambat terjadi di sini, bukan di jalur respons */
function pemicuMenit() {
  if (!prop_('SPREADSHEET_ID')) return;
  [
    function () { prosesAntrianNotif_(); },
    function () { prosesAntreanOCR_(3); },
    function () { cekEmailMasuk_(); },
    function () { tugasHarian_(); },
    function () { if (setelan_('KEEP_WARM', 'on') !== 'off') hangatkan_('tick'); }
  ].forEach(function (f) { try { f(); } catch (e) { console.error('pemicuMenit: ' + (e.stack || e.message)); } });
}

function pasangPemicu() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'pemicuMenit') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('pemicuMenit').timeBased().everyMinutes(1).create();
  Logger.log('• Pemicu pemicuMenit aktif (tiap 1 menit). Akun gratis: total waktu pemicu ±90 menit/hari.');
}
function hapusPemicu() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  Logger.log('• Semua pemicu dihapus.');
}

/* Ringkasan kesehatan untuk diagnosis (rahasia hanya ditampilkan tersamar) */
function cekKesehatan() {
  Logger.log('NotaFlow ' + APP_VERSION + ' — skema ' + prop_('SKEMA_VERSI', '-') + '/' + SKEMA_VERSI);
  ['SPREADSHEET_ID', 'ROOT_FOLDER_ID', 'FOLDER_NOTA', 'FOLDER_LAPORAN', 'OWNER_EMAIL', 'GOOGLE_CLIENT_ID'].forEach(function (k) { Logger.log('  ' + k + ': ' + (prop_(k) ? '✓' : '✗ kosong')); });
  ['SESSION_SECRET', 'EMERGENCY_PASS_HASH', 'WEBHOOK_SECRET', 'FONNTE_TOKEN', 'GEMINI_API_KEY'].forEach(function (k) { Logger.log('  ' + k + ': ' + (prop_(k) ? samarkan_(prop_(k)) : '✗ kosong')); });
  Logger.log('  Pemicu: ' + ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).join(', '));
  try { Logger.log('  Tab: ' + ss_().getSheets().map(function (s) { return s.getName() + '(' + Math.max(0, s.getLastRow() - 1) + ')'; }).join(', ')); } catch (e) { Logger.log('  Spreadsheet: ' + e.message); }
  Logger.log('  Kuota email tersisa hari ini: ' + MailApp.getRemainingDailyQuota());
}

    return {
      doPost: doPost, doGet: doGet, setupAppEnvironment: setupAppEnvironment, pemicuMenit: pemicuMenit,
      migrasiDariSpreadsheet: migrasiDariSpreadsheet, bersihkanCache: bersihkanCache,
      reset: function () { _DB = {}; _PEND = {}; _NQ = 0; _PROP = null; _PROP_UBAH = {}; _PROP_HAPUS = {}; _VERS = null; _SS = null; _A = null; },
      _: { DB: DB, kunci_: kunci_, hashPass_: hashPass_, setPropSegera_: setPropSegera_, prop_: prop_, idBaru_: idBaru_, waktu_: waktu_, hariIni_: hariIni_, tglGeser_: tglGeser_, parseNota_: parseNota_, trxBaru_: trxBaru_, json2_: json2_, cekEmailMasuk_: cekEmailMasuk_, tugasHarian_: tugasHarian_, prosesAntrianNotif_: prosesAntrianNotif_, prosesAntreanOCR_: prosesAntreanOCR_ }
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = NotaFlowBackend;
  else root.NotaFlowBackend = NotaFlowBackend;
})(typeof self !== 'undefined' ? self : this);
