/* ============================================================================
 * toko.js — Model data di sisi klien: transaksi & nota dari cache SWR,
 * ringkasan, anggaran, tagihan berulang, serta penulisan optimistis.
 * Semua hitungan dashboard/analisa/laporan dilakukan di sini → pindah menu
 * tidak memanggil server lagi.
 * ========================================================================== */
var Toko = {
  _m: null, _h: null,
  trx: function () {
    var k = Data.kunci('trx.semua', {}), e = Data.c[k];
    if (!e || !e.d) return [];
    if (this._h === e.h && this._m) return this._m;
    var K = e.d.kolom;
    this._m = e.d.baris.map(function (r) { var o = {}; K.forEach(function (c, i) { o[c] = r[i]; }); return o; });
    this._h = e.h;
    return this._m;
  },
  periode: function () { var d = Data.lihat('trx.semua', {}); return (d && d.periode) || []; },
  nota: function () { return Data.lihat('nota.list', {}) || []; },
  kategori: function () { return (Sesi.boot && Sesi.boot.kategori) || []; },
  kat: function (nama) {
    var k = this.kategori().filter(function (x) { return x.nama === nama; })[0];
    return k || { nama: nama || '-', warna: '#9A98B0', ikon: 'category', batas: 0, tipe: 'Keduanya', aktif: true };
  },
  anggota: function (email) {
    if (email === 'darurat') return 'Akses Darurat';
    if (email === 'migrasi') return 'Migrasi';
    var a = ((Sesi.boot && Sesi.boot.anggota) || []).filter(function (x) { return x.email === email; })[0];
    return a ? a.nama : (email || '-').split('@')[0];
  },
  terkunci: function (per) { return this.periode().some(function (p) { return p.p === per && p.status === 'Terkunci'; }); },
  jumlah: function (list) {
    var o = { masuk: 0, keluar: 0, n: list.length };
    list.forEach(function (t) { if (t.tipe === 'Masuk') o.masuk += t.nom; else o.keluar += t.nom; });
    o.saldo = o.masuk - o.keluar; return o;
  },
  rentang: function (dari, sampai) { return this.trx().filter(function (t) { return t.tgl >= dari && t.tgl <= sampai; }); },
  bulan: function (per) { return this.trx().filter(function (t) { return t.tgl.slice(0, 7) === per; }); },
  perKategori: function (list, tipe) {
    var m = {};
    list.forEach(function (t) { if (!tipe || t.tipe === tipe) m[t.kat] = (m[t.kat] || 0) + t.nom; });
    return Object.keys(m).map(function (k) { return { kat: k, total: m[k] }; }).sort(function (a, b) { return b.total - a.total; });
  },
  anggaran: function (per) {
    var pakai = {};
    this.bulan(per).forEach(function (t) { if (t.tipe === 'Keluar') pakai[t.kat] = (pakai[t.kat] || 0) + t.nom; });
    return this.kategori().filter(function (k) { return k.batas > 0 && k.aktif !== false; }).map(function (k) {
      var p = pakai[k.nama] || 0; return { kat: k, pakai: p, batas: k.batas, persen: p / k.batas * 100 };
    }).sort(function (a, b) { return b.persen - a.persen; });
  },
  /* Tagihan berulang: templat ber=Bulanan → jatuh tempo per bulan & status lunas */
  tagihan: function (per) {
    var semua = this.trx(), akhir = hariDalamBulan(per);
    return semua.filter(function (t) { return t.ber === 'Bulanan'; }).map(function (tpl) {
      var hari = Math.min(+tpl.tgl.slice(8, 10), akhir), jatuh = per + '-' + ('0' + hari).slice(-2);
      var lunas = semua.some(function (t) { return (t.id === tpl.id || t.induk === tpl.id) && t.tgl.slice(0, 7) === per; });
      return { tpl: tpl, jatuh: jatuh, lunas: lunas, sebelumMulai: per < tpl.tgl.slice(0, 7) };
    }).filter(function (x) { return !x.sebelumMulai; }).sort(function (a, b) { return a.jatuh.localeCompare(b.jatuh); });
  },
  minggu: function (tgl) { var d = new Date(tgl + 'T12:00:00Z'), w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); },

  /* ---------- Tulis optimistis ---------- */
  _patch: function (fn) {
    var k = Data.kunci('trx.semua', {}), e = Data.c[k]; if (!e) return null;
    var lama = JSON.parse(JSON.stringify(e.d));
    fn(e.d); e.h = hashData(e.d); this._h = null;
    return function () { Data.c[k] = { d: lama, t: Date.now(), h: hashData(lama) }; Toko._h = null; };
  },
  keBaris: function (t) { var d = Data.lihat('trx.semua', {}), K = (d && d.kolom) || []; return K.map(function (c) { return t[c] === undefined ? '' : t[c]; }); },
  simpanTrx: function (t) {
    var self = this, id = t.id, sementara = Object.assign({ id: id || 'tmp' + Date.now(), kunci: 0, oleh: Sesi.uid(), pada: '', nota: '', induk: t.induk || '', ber: t.ber || 'Tidak' }, t);
    var batal = this._patch(function (d) {
      var i = d.baris.findIndex(function (b) { return b[0] === id; });
      if (i >= 0) d.baris[i] = self.keBaris(Object.assign(self.trx().filter(function (x) { return x.id === id; })[0] || {}, sementara)); else d.baris.push(self.keBaris(sementara));
    });
    Router.segarkanDiam();
    return T('trx.simpan', { trx: t }, { sesudah: [['trx.semua', {}]] }).then(function (r) { Toko._h = null; Router.segarkanDiam(); return r.trx; }, function (e) { if (batal) batal(); Router.segarkanDiam(); throw e; });
  },
  hapusTrx: function (id) {
    var batal = this._patch(function (d) { d.baris = d.baris.filter(function (b) { return b[0] !== id; }); });
    Router.segarkanDiam();
    return T('trx.hapus', { id: id }, { sesudah: [['trx.semua', {}]] }).then(function (r) { Toko._h = null; Router.segarkanDiam(); return r; }, function (e) { if (batal) batal(); Router.segarkanDiam(); throw e; });
  }
};

/* Warna & label sumber nota */
var SUMBER = {
  WhatsApp: { kelas: 'hijau', ikon: 'whatsapp', label: 'WhatsApp' },
  Email: { kelas: '', ikon: 'mail', label: 'Email' },
  Galeri: { kelas: 'pink', ikon: 'image', label: 'Galeri' },
  Kamera: { kelas: 'teal', ikon: 'camera', label: 'Kamera' },
  Scan: { kelas: 'indigo', ikon: 'description', label: 'Scan' }
};
function pillSumber(s) { var x = SUMBER[s] || { kelas: 'abu', label: s || '-' }; return '<span class="pill ' + x.kelas + '">' + esc(x.label) + '</span>'; }
function pillStatusNota(n) {
  if (n.st === 'Terverifikasi') return '<span class="pill hijau">Terverifikasi</span>';
  if (n.st === 'Ditolak') return '<span class="pill abu">Ditolak</span>';
  if (n.st === 'Antre') return '<span class="pill abu">Membaca OCR…</span>';
  if (n.dup) return '<span class="pill kuning">Duplikat</span>';
  return '<span class="pill pink">Perlu Verifikasi</span>';
}
function fmtPengirim(n) {
  if (n.src === 'WhatsApp') { var h = String(n.dari || ''); return h.replace(/^0/, '+62 ').replace(/(\+62 )(\d{3})(\d{4})(\d+)/, '$1$2-$3-$4'); }
  if (n.src === 'Email') return n.dari;
  return 'Foto ' + (SUMBER[n.src] ? SUMBER[n.src].label : n.src);
}
function ikonKat(nama, kecil) {
  var k = Toko.kat(nama);
  return '<span class="ikon-bulat' + (kecil ? ' kecil' : '') + '" style="background:' + k.warna + '22;color:' + k.warna + '">' + ik(k.ikon, kecil ? 's18' : '') + '</span>';
}
