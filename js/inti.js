/* ============================================================================
 * inti.js — Fondasi klien NotaFlow (pola gas-scale-turbo2 §4):
 *  utilitas & format · API (POST text/plain, tanpa preflight, ulang otomatis
 *  untuk BACA) · Data (SWR 30 dtk, dedupe, epoch tulis, batcher per tik,
 *  prefetch, simpan sesi) · Sesi · Router instan · Modal/Toast/Tooltip.
 * ========================================================================== */
'use strict';
var CFG = window.CONFIG || {};

/* ---------- Utilitas ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function hashData(d) { var s = JSON.stringify(d) || '', h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
function inisial(nama) { var p = String(nama || '?').replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean); return ((p[0] || '?')[0] + (p[1] ? p[1][0] : (p[0] || '')[1] || '')).toUpperCase(); }
function angka(v) { if (typeof v === 'number') return v; var n = Number(String(v || '').replace(/\./g, '').replace(',', '.').replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; }

var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var BLN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
function zona() { return (Sesi.boot && Sesi.boot.ruang && Sesi.boot.ruang.ZONA_WAKTU) || 'Asia/Jakarta'; }
function bagianWaktu(d) {
  var o = {};
  try { new Intl.DateTimeFormat('en-GB', { timeZone: zona(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d || new Date()).forEach(function (p) { o[p.type] = p.value; }); }
  catch (e) { var x = d || new Date(); o = { year: String(x.getFullYear()), month: ('0' + (x.getMonth() + 1)).slice(-2), day: ('0' + x.getDate()).slice(-2), hour: ('0' + x.getHours()).slice(-2), minute: ('0' + x.getMinutes()).slice(-2) }; }
  return o;
}
function hariIni() { var o = bagianWaktu(); return o.year + '-' + o.month + '-' + o.day; }
function jamKini() { return +bagianWaktu().hour; }
function periodeIni() { return hariIni().slice(0, 7); }
function tglGeser(tgl, hari) { var d = new Date(tgl + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + hari); return d.toISOString().slice(0, 10); }
function periodeGeser(per, n) { var y = +per.slice(0, 4), m = +per.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + ('0' + (m + 1)).slice(-2); }
function hariDalamBulan(per) { return new Date(Date.UTC(+per.slice(0, 4), +per.slice(5, 7), 0)).getUTCDate(); }
function namaBulan(per) { return BLN[+per.slice(5, 7) - 1] + ' ' + per.slice(0, 4); }
function tglPendek(t) { if (!t) return '-'; var p = String(t).slice(0, 10).split('-'); return +p[2] + ' ' + BLN3[+p[1] - 1] + ' ' + p[0]; }
function tglPanjang(t) { if (!t) return '-'; var p = String(t).slice(0, 10).split('-'); return ('0' + p[2]).slice(-2) + ' ' + BLN3[+p[1] - 1] + ' ' + p[0]; }
function relatif(w) {
  if (!w) return '';
  var s = String(w).replace(' ', 'T'), t = new Date(s + (s.length <= 16 ? ':00' : '') + '+07:00').getTime();
  if (isNaN(t)) return tglPendek(w);
  var d = (Date.now() - t) / 1000;
  if (d < 60) return 'Baru saja';
  if (d < 3600) return Math.floor(d / 60) + ' menit lalu';
  if (d < 6 * 3600) return Math.floor(d / 3600) + ' jam lalu';
  var hari = String(w).slice(0, 10), jam = String(w).slice(11, 16);
  if (hari === hariIni()) return 'Hari ini, ' + jam;
  if (hari === tglGeser(hariIni(), -1)) return 'Kemarin, ' + jam;
  return tglPendek(hari) + (jam ? ', ' + jam : '');
}
function salam() { var j = jamKini(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; }

function mataUang() { return (Sesi.boot && Sesi.boot.ruang && Sesi.boot.ruang.MATA_UANG) || 'IDR'; }
function rp(n, tanda) {
  n = Number(n) || 0;
  var mu = mataUang(), neg = n < 0, a = Math.abs(n), s;
  if (mu === 'IDR') {
    var bulat = Math.floor(a), sen = Math.round((a - bulat) * 100);
    s = 'Rp ' + String(bulat).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (sen ? ',' + ('0' + sen).slice(-2) : '');
  } else {
    try { s = new Intl.NumberFormat('id-ID', { style: 'currency', currency: mu, maximumFractionDigits: 2 }).format(a); } catch (e) { s = mu + ' ' + a; }
  }
  return (tanda ? (neg ? '- ' : '+ ') : (neg ? '-' : '')) + s;
}
function rpRingkas(n) {
  n = Number(n) || 0; var a = Math.abs(n), neg = n < 0 ? '-' : '';
  if (mataUang() !== 'IDR') return rp(n);
  var f = function (x, d) { return String(Math.round(x * 10) / 10).replace('.', ','); };
  if (a >= 1e12) return neg + 'Rp ' + f(a / 1e12) + ' T';
  if (a >= 1e9) return neg + 'Rp ' + f(a / 1e9) + ' M';
  if (a >= 1e6) return neg + 'Rp ' + f(a / 1e6) + ' jt';
  if (a >= 1e3) return neg + 'Rp ' + f(a / 1e3) + ' rb';
  return neg + 'Rp ' + Math.round(a);
}
function persen(a, b) { if (!b) return a ? 100 : 0; return (a - b) / Math.abs(b) * 100; }
function fmtPersen(p, d) { var s = (Math.round(p * 10) / 10).toFixed(d == null ? 1 : d).replace('.', ','); return (p > 0 ? '+' : '') + s + '%'; }

function unduh(nama, isi, mime) {
  var blob = isi instanceof Blob ? isi : new Blob([isi], { type: mime || 'text/plain;charset=utf-8' });
  var url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = nama; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
}
function dataUrlKeBlob(d) { var p = d.split(','), m = p[0].match(/:(.*?);/)[1], b = atob(p[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type: m }); }
function csv(baris) { return '\uFEFF' + baris.map(function (r) { return r.map(function (v) { v = v == null ? '' : String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n'); }
function salinTeks(t) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { toast('Tersalin ke papan klip', 'ok'); }, function () { tanya('Salin manual', 'Tekan Ctrl+C / tahan lalu Salin', t); });
  tanya('Salin manual', 'Tekan Ctrl+C / tahan lalu Salin', t);
}

/* ---------- Bilah progres ---------- */
var Muat = {
  n: 0, t: null,
  mulai: function () { var el = $('#muat'); if (!el) return; this.n++; el.classList.add('on'); el.style.width = '30%'; clearTimeout(this.t); this.t = setTimeout(function () { el.style.width = '70%'; }, 400); },
  selesai: function () { var el = $('#muat'); if (!el) return; this.n = Math.max(0, this.n - 1); if (this.n) return; el.style.width = '100%'; clearTimeout(this.t); this.t = setTimeout(function () { el.classList.remove('on'); el.style.width = '0'; }, 250); }
};

/* ---------- API (POST text/plain → tanpa preflight CORS) ---------- */
var BACA = {};
function aksiBaca(d) { d.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.boot badge.cek trx.semua trx.terhapus nota.list nota.get nota.foto nota.thumbs pengguna.list sumber.list setelan.get notif.riwayat kontak.list log.list ekspor.semua auth.config');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  demo: function () { return !!window.DemoServer; },
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v) self.versiServer = res.v;
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && !/^auth\.(darurat|google)$/.test(action)) Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch' && !o.tanpaEpoch) Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _transport: function (req, batasMs) {
    if (this.demo()) return window.DemoServer.kirim(req);
    if (!CFG.GAS_API_URL) return Promise.reject(new Error('Alamat server belum diisi di js/config.js.'));
    var ctrl = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, batasMs || 45000);
    return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons server bukan JSON. Periksa URL /exec dan akses "Siapa saja".'); } },
        function (e) { clearTimeout(batas); throw e; });
  },
  _kirim: function (req, o, coba) {
    var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
    return this._transport(req, o.batasMs).then(function (res) {
      self.putus = false;
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      return res;
    }, function (err) {
      if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      self.putus = true;
      throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : (err && /server|config/i.test(err.message) ? err.message : 'Tidak dapat terhubung ke server. Periksa koneksi internet.'));
    });
  },
  hangatkan: function (lingkup) {
    if (this.demo() || !CFG.GAS_API_URL) return;
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true, tanpaEpoch: true }).catch(function () { }); }, 600);

/* ---------- Data: SWR + dedupe + epoch + batcher + prefetch ---------- */
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  lihat: function (a, p) { var e = this.c[this.kunci(a, p)]; return e ? e.d : undefined; },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) {
      if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true);
      return Promise.resolve(e.d);
    }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  _jaringan: function (a, p, k, latar, fresh) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pp = fresh ? Object.assign({ _fresh: true }, p || {}) : p;
    var pr = this._antre(a, pp, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return lama0(); throw er; });
    function lama0() { var e = self.c[k]; return e ? e.d : null; }
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { if (!/^nota\.(foto|thumbs)\|/.test(k)) { c[k].basi = true; c[k].tulis = true; } });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    this.simpanSesi();
  },
  isi: function (a, p, d) { this.c[this.kunci(a, p)] = { d: d, t: Date.now(), h: hashData(d) }; this.simpanSesi(); },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid()); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); var e = self.c[k]; if ((!e || e.tulis) && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () {
    try {
      var o = {}; Object.keys(Data.c).filter(function (k) { return !/^nota\.(foto|thumbs|get)\|/.test(k); })
        .sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; });
      sessionStorage.setItem('swr_' + Sesi.uid(), JSON.stringify(o));
    } catch (e) { }
  }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid()) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

/* ---------- Sesi (token di localStorage; data keuangan hanya di sessionStorage) ---------- */
var Sesi = {
  me: null, boot: null,
  uid: function () { return (this.me && this.me.email) || 'anon'; },
  admin: function () { return !!(this.me && this.me.peran === 'Admin'); },
  muat: function () { try { var o = JSON.parse(localStorage.getItem('nf_sesi') || 'null'); if (o && o.token && o.me) { API.token = o.token; this.me = o.me; return true; } } catch (e) { } return false; },
  simpan: function (token, me) { API.token = token; this.me = me; try { localStorage.setItem('nf_sesi', JSON.stringify({ token: token, me: me })); } catch (e) { } },
  simpanToken: function (t) { if (this.me) this.simpan(t, this.me); },
  terapkanBoot: function (b) {
    this.boot = b; if (b && b.me) this.me = Object.assign({}, this.me, b.me);
    try { sessionStorage.setItem('boot_' + this.uid(), JSON.stringify(b)); } catch (e) { }
  },
  bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid()) || 'null'); } catch (e) { return null; } },
  hapus: function () {
    try { sessionStorage.removeItem('boot_' + this.uid()); localStorage.removeItem('nf_sesi'); } catch (e) { }
    Data.hapusSemua(); API.token = ''; this.me = null; this.boot = null;
    Object.keys(HST).forEach(function (k) { delete HST[k]; });
  },
  berakhir: function (pesan) {
    if (!this.me) return;
    this.hapus();
    if (window.App) App.layarMasuk(pesan || 'Sesi berakhir. Silakan masuk kembali.');
  }
};
var HST = {};             // status filter/tab per halaman (bertahan saat pindah menu)

/* ---------- Router instan ---------- */
var Halaman = {};
var Router = {
  seq: 0, saatIni: '', _off: [],
  daftar: function (id, def) { Halaman[id] = def; },
  parse: function () {
    var h = location.hash.replace(/^#\/?/, ''), bag = h.split('?'), jalur = bag[0].split('/').filter(Boolean), q = {};
    if (bag[1]) bag[1].split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
    return { id: jalur[0] || 'dashboard', param: jalur.slice(1).map(decodeURIComponent), q: q };
  },
  ke: function (hash) { if (location.hash === hash) this.tampilkan(); else location.hash = hash; },
  tampilkan: function (opsi) {
    opsi = opsi || {};
    var r = this.parse(), def = Halaman[r.id], self = this;
    if (!def) { location.replace('#/dashboard'); return; }
    var seq = ++this.seq;
    this._off.forEach(function (f) { try { f(); } catch (e) { } }); this._off = [];
    var isi = $('#isi'), el = document.createElement('div');
    el.className = 'isi-hal';
    var ctx = {
      el: el, q: r.q, param: r.param, id: r.id, diam: !!opsi.diam, _nanti: [],
      basi: function () { return seq !== self.seq; },
      on: function (ev, sel, fn) { el.addEventListener(ev, function (e) { var t = e.target.closest && e.target.closest(sel); if (t && el.contains(t)) fn(e, t); }); },
      pada: function (target, ev, fn, o) { target.addEventListener(ev, fn, o); self._off.push(function () { target.removeEventListener(ev, fn, o); }); },
      nanti: function (fn) { ctx._nanti.push(fn); }
    };
    this.saatIni = r.id;
    if (window.Shell) Shell.aktifkan(r.id, def);
    if (def.admin && !Sesi.admin()) { el.innerHTML = kosongHTML('lock', 'Khusus Admin', 'Halaman ini hanya dapat dibuka oleh Admin ruang kerja.'); tukar(); return; }
    var tunda = opsi.diam ? null : setTimeout(function () { if (!ctx.basi() && isi.firstChild !== el) isi.innerHTML = kerangkaHTML(def.kerangka); }, 90);
    function tukar() {
      isi.innerHTML = ''; isi.appendChild(el);
      if (opsi.diam) el.style.animation = 'none';
      ctx._nanti.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    }
    var y = window.scrollY;
    Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(tunda); if (ctx.basi()) return;
      tukar();
      if (opsi.diam) window.scrollTo(0, y); else window.scrollTo(0, 0);
    }, function (err) {
      clearTimeout(tunda); if (ctx.basi()) return;
      console.error(err);
      el.innerHTML = kosongHTML('warning', 'Gagal memuat halaman', esc(err && err.message || err) + '<div style="margin-top:14px"><button class="tombol kecil" onclick="Router.tampilkan()">' + ik('sync', 's18') + ' Coba lagi</button></div>');
      tukar();
    });
  },
  segarkanDiam: debounce(function () { var d = Halaman[Router.saatIni]; if (d && d.tanpaSegarDiam) return; if (document.querySelector('.lapisan')) return; Router.tampilkan({ diam: true }); }, 120)
};
function kerangkaHTML(jenis) { return '<div class="kerangka-hal"><div class="k1"></div><div class="k2"></div><div class="k2"></div></div>'; }
function kosongHTML(ikon, judul, pesan) { return '<div class="kartu kosong"><div class="ikon-bulat">' + ik(ikon, 's28') + '</div><b>' + esc(judul) + '</b><div>' + (pesan || '') + '</div></div>'; }

/* ---------- Toast ---------- */
function toast(pesan, jenis, aksi) {
  var w = $('#toast'); if (!w) return;
  var t = document.createElement('div');
  t.className = 'toast ' + (jenis === 'galat' ? 'galat' : jenis === 'ok' ? 'ok' : jenis === 'warn' ? 'peringatan-t' : '');
  t.setAttribute('role', 'status');
  t.innerHTML = ik(jenis === 'galat' ? 'warning' : jenis === 'ok' ? 'check' : 'info', 's18') + '<span>' + esc(pesan) + '</span>' + (aksi ? '<button type="button">' + esc(aksi.label) + '</button>' : '');
  if (aksi) $('button', t).onclick = function () { aksi.fn(); t.remove(); };
  w.appendChild(t);
  setTimeout(function () { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 300); }, aksi ? 6000 : 3200);
}
function toastGalat(e) { toast(e && e.message ? e.message : String(e), 'galat'); }

/* ---------- Modal ---------- */
var Modal = {
  tumpuk: [],
  buka: function (o) {
    var lap = document.createElement('div'); lap.className = 'lapisan';
    lap.innerHTML = '<div class="modal ' + (o.ukuran || '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.judul) + '"><div class="modal-kepala"><h3>' + esc(o.judul) + '</h3><button class="ikon-btn" data-tutup aria-label="Tutup">' + ik('close') + '</button></div><div class="modal-isi">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="modal-kaki">' + o.kaki + '</div>' : '') + '</div>';
    document.body.appendChild(lap);
    var m = { el: lap, tutup: function (nilai) { if (!lap.parentNode) return; lap.remove(); Modal.tumpuk.splice(Modal.tumpuk.indexOf(m), 1); document.removeEventListener('keydown', esc_); if (o.saatTutup) o.saatTutup(nilai); } };
    var esc_ = function (e) { if (e.key === 'Escape' && Modal.tumpuk[Modal.tumpuk.length - 1] === m) m.tutup(); };
    document.addEventListener('keydown', esc_);
    lap.addEventListener('mousedown', function (e) { if (e.target === lap) m.tutup(); });
    lap.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) m.tutup(); });
    this.tumpuk.push(m);
    if (o.saatBuka) o.saatBuka(lap, m);
    var f = $('[autofocus]', lap) || $('input,select,textarea,button.utama', lap);
    if (f && window.innerWidth > 767) setTimeout(function () { f.focus(); }, 30);
    return m;
  },
  tutupSemua: function () { this.tumpuk.slice().forEach(function (m) { m.tutup(); }); }
};
function konfirmasi(judul, pesan, o) {
  o = o || {};
  return new Promise(function (ok) {
    Modal.buka({ judul: judul, ukuran: 'sempit', isi: '<p class="teks-2" style="font-size:15px;line-height:1.6">' + pesan + '</p>',
      kaki: '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol ' + (o.bahaya ? 'bahaya' : 'utama') + '" data-ya>' + esc(o.ya || 'Ya') + '</button>',
      saatBuka: function (el, m) { $('[data-ya]', el).onclick = function () { m.tutup(true); }; }, saatTutup: function (v) { ok(!!v); } });
  });
}
function tanya(judul, label, nilai, o) {
  o = o || {};
  return new Promise(function (ok) {
    Modal.buka({ judul: judul, ukuran: 'sempit', isi: '<div class="isian"><label>' + esc(label) + '</label>' + (o.panjang ? '<textarea class="masukan" id="tanyaIn">' + esc(nilai || '') + '</textarea>' : '<input class="masukan" id="tanyaIn" value="' + esc(nilai || '') + '" placeholder="' + esc(o.placeholder || '') + '">') + '</div>',
      kaki: '<button class="tombol hantu" data-tutup>Batal</button><button class="tombol utama" data-ya>' + esc(o.ya || 'OK') + '</button>',
      saatBuka: function (el, m) { var i = $('#tanyaIn', el); setTimeout(function () { i.focus(); i.select(); }, 30); $('[data-ya]', el).onclick = function () { m.tutup(i.value); }; i.onkeydown = function (e) { if (e.key === 'Enter' && !o.panjang) m.tutup(i.value); }; },
      saatTutup: function (v) { ok(v == null ? null : v); } });
  });
}

/* ---------- Formulir ---------- */
function tandaiGalat(form, fields) {
  $$('.isian.galat', form).forEach(function (x) { x.classList.remove('galat'); var p = $('.pesan-galat', x); if (p) p.remove(); });
  if (!fields) return;
  var pertama = null;
  Object.keys(fields).forEach(function (k) {
    var i = $('[name="' + k + '"]', form); if (!i) return;
    var w = i.closest('.isian'); if (!w) return;
    w.classList.add('galat'); var p = document.createElement('div'); p.className = 'pesan-galat'; p.textContent = fields[k]; w.appendChild(p);
    if (!pertama) pertama = i;
  });
  if (pertama) pertama.focus();
}
function sibuk(btn, on) { if (!btn) return; btn.classList.toggle('sibuk', !!on); btn.disabled = !!on; }
function formatRibuan(input) {
  input.addEventListener('input', function () {
    var pos = input.value.length - input.selectionStart;
    var raw = input.value.replace(/[^\d,]/g, ''), bag = raw.split(',');
    var b = (bag[0] || '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    input.value = b + (bag.length > 1 ? ',' + bag[1].slice(0, 2) : '');
    try { var p = Math.max(0, input.value.length - pos); input.setSelectionRange(p, p); } catch (e) { }
  });
}
function nilaiRp(v) { return Number(String(v || '').replace(/\./g, '').replace(',', '.')) || 0; }
function tampilRp(n) { n = Number(n) || 0; var b = Math.floor(n), s = Math.round((n - b) * 100); return String(b).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (s ? ',' + ('0' + s).slice(-2) : ''); }

/* ---------- Tooltip grafik ---------- */
var Tip = {
  el: null,
  tampil: function (x, y, html) { if (!this.el) { this.el = document.createElement('div'); this.el.className = 'tip'; document.body.appendChild(this.el); } this.el.innerHTML = html; this.el.style.left = x + 'px'; this.el.style.top = y + 'px'; this.el.hidden = false; },
  sembunyi: function () { if (this.el) this.el.hidden = true; }
};
document.addEventListener('scroll', function () { Tip.sembunyi(); }, { passive: true });
