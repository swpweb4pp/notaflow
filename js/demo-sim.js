/* ============================================================================
 * sim-gas.js — Simulator layanan Google Apps Script (SpreadsheetApp, CacheService,
 * PropertiesService, LockService, Utilities, DriveApp, Drive, UrlFetchApp, dll.)
 * Dipakai untuk: (1) uji otomatis di Node (menghitung getValues/setValues),
 * (2) MODE DEMO di peramban (backend asli berjalan di browser, data di localStorage).
 * Tidak dipakai di produksi.
 * ========================================================================== */
(function (root) {
  'use strict';

  /* ---------- SHA-256 / HMAC murni (sinkron) ---------- */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) { s = String(s); var out = []; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00); } if (c < 128) out.push(c); else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63); else if (c < 65536) out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63); else out.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63); } return out; }
  function fromUtf8(b) { var s = '', i = 0; b = b.map(function (x) { return x & 255; }); while (i < b.length) { var c = b[i++]; if (c < 128) s += String.fromCharCode(c); else if (c < 224) s += String.fromCharCode((c & 31) << 6 | b[i++] & 63); else if (c < 240) s += String.fromCharCode((c & 15) << 12 | (b[i++] & 63) << 6 | b[i++] & 63); else { var cp = (c & 7) << 18 | (b[i++] & 63) << 12 | (b[i++] & 63) << 6 | b[i++] & 63; cp -= 0x10000; s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023)); } } return s; }
  function bytes(x) { return typeof x === 'string' ? utf8(x) : Array.prototype.slice.call(x).map(function (v) { return v & 255; }); }
  function sha256(msg) {
    var m = bytes(msg), l = m.length * 8, H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Array(64);
    m.push(0x80); while (m.length % 64 !== 56) m.push(0);
    for (var s = 7; s >= 0; s--) m.push(s >= 4 ? 0 : (l >>> (s * 8)) & 255);
    for (var o = 0; o < m.length; o += 64) {
      for (var i = 0; i < 16; i++) w[i] = m[o + i * 4] << 24 | m[o + i * 4 + 1] << 16 | m[o + i * 4 + 2] << 8 | m[o + i * 4 + 3];
      for (i = 16; i < 64; i++) { var a0 = w[i - 15], a1 = w[i - 2]; var s0 = (a0 >>> 7 | a0 << 25) ^ (a0 >>> 18 | a0 << 14) ^ a0 >>> 3, s1 = (a1 >>> 17 | a1 << 15) ^ (a1 >>> 19 | a1 << 13) ^ a1 >>> 10; w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) { var S1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7), ch = e & f ^ ~e & g, t1 = (h + S1 + ch + K[i] + w[i]) | 0, S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10), mj = a & b ^ a & c ^ b & c, t2 = (S0 + mj) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
      H[0] = H[0] + a | 0; H[1] = H[1] + b | 0; H[2] = H[2] + c | 0; H[3] = H[3] + d | 0; H[4] = H[4] + e | 0; H[5] = H[5] + f | 0; H[6] = H[6] + g | 0; H[7] = H[7] + h | 0;
    }
    var out = []; H.forEach(function (v) { out.push(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255); }); return out;
  }
  function hmac(val, key) {
    var k = bytes(key); if (k.length > 64) k = sha256(k); while (k.length < 64) k.push(0);
    var ip = k.map(function (x) { return x ^ 0x36; }), op = k.map(function (x) { return x ^ 0x5c; });
    return sha256(op.concat(sha256(ip.concat(bytes(val)))));
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64enc(arr) { var b = bytes(arr), s = ''; for (var i = 0; i < b.length; i += 3) { var n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '='); } return s; }
  function b64dec(s) { s = String(s).replace(/[^A-Za-z0-9+/]/g, ''); var out = []; for (var i = 0; i < s.length; i += 4) { var n = B64.indexOf(s[i]) << 18 | B64.indexOf(s[i + 1]) << 12 | (s[i + 2] ? B64.indexOf(s[i + 2]) : 0) << 6 | (s[i + 3] ? B64.indexOf(s[i + 3]) : 0); out.push(n >> 16 & 255); if (s[i + 2]) out.push(n >> 8 & 255); if (s[i + 3]) out.push(n & 255); } return out.map(function (x) { return x > 127 ? x - 256 : x; }); }
  function signed(arr) { return arr.map(function (x) { return x > 127 ? x - 256 : x; }); }
  function uuid() { var h = '0123456789abcdef', s = ''; for (var i = 0; i < 32; i++) s += h[Math.floor(Math.random() * 16)]; return s.slice(0, 8) + '-' + s.slice(8, 12) + '-4' + s.slice(13, 16) + '-a' + s.slice(17, 20) + '-' + s.slice(20); }

  function formatDate(d, tz, fmt) {
    d = d instanceof Date ? d : new Date(d);
    var parts = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
    return String(fmt).replace(/yyyy|yy|MM|dd|HH|H|mm|ss/g, function (t) {
      return { yyyy: parts.year, yy: parts.year.slice(2), MM: parts.month, dd: parts.day, HH: parts.hour, H: String(+parts.hour), mm: parts.minute, ss: parts.second }[t];
    });
  }

  /* ---------- Blob ---------- */
  function Blob(data, mime, name) { this._b = typeof data === 'string' ? utf8(data) : bytes(data || []); this._m = mime || 'application/octet-stream'; this._n = name || ''; }
  Blob.prototype = {
    getBytes: function () { return signed(this._b.slice()); }, getContentType: function () { return this._m; }, setContentType: function (m) { this._m = m; return this; },
    getName: function () { return this._n; }, setName: function (n) { this._n = n; return this; }, getDataAsString: function () { return fromUtf8(this._b); },
    copyBlob: function () { var b = new Blob(this._b, this._m, this._n); b._ocr = this._ocr; return b; }, getAs: function (m) { var b = new Blob(this._b, m, this._n); return b; }
  };

  function buatSim(opsi) {
    opsi = opsi || {};
    var store = opsi.store || null;              // { load(key), save(key, val) } untuk persistensi demo
    var hitung = { baca: 0, tulis: 0, eksekusi: 0, cachePutGagal: 0 };
    var muat = function (k, def) { try { var v = store && store.load(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
    var DATA = { sheets: muat('sheets', {}), props: muat('props', {}), files: {} };
    var tSimpan = null;
    function simpan() {
      if (!store) return;
      clearTimeout(tSimpan);
      tSimpan = setTimeout(function () {
        try { store.save('sheets', JSON.stringify(DATA.sheets)); store.save('props', JSON.stringify(DATA.props)); } catch (e) { }
        try { var kecil = {}; Object.keys(DATA.files).forEach(function (id) { var f = DATA.files[id]; if (!f.folder || (f.b64 || '').length < 120000) kecil[id] = f; }); store.save('files', JSON.stringify(kecil)); } catch (e) { }
      }, 300);
    }
    var fs = muat('files', null); if (fs) DATA.files = fs;

    /* --- Spreadsheet --- */
    function Sheet(ssId, name) { this.ssId = ssId; this.name = name; }
    function sd(sh) { return DATA.sheets[sh.ssId].tabs[sh.name]; }
    Sheet.prototype = {
      getName: function () { return this.name; },
      getLastRow: function () { var g = sd(this).grid; for (var r = g.length - 1; r >= 0; r--) if (g[r] && g[r].some(function (v) { return v !== '' && v !== null && v !== undefined; })) return r + 1; return 0; },
      getLastColumn: function () { var g = sd(this).grid, m = 0; g.forEach(function (row) { if (row) for (var c = row.length - 1; c >= 0; c--) if (row[c] !== '' && row[c] != null) { m = Math.max(m, c + 1); break; } }); return m; },
      getMaxRows: function () { return sd(this).maxRows; }, getMaxColumns: function () { return sd(this).maxCols; },
      insertRowsAfter: function (r, n) { sd(this).maxRows += n; simpan(); return this; },
      insertColumnsAfter: function (c, n) { sd(this).maxCols += n; simpan(); return this; },
      getRange: function (r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); },
      getDataRange: function () { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
      setFrozenRows: function () { return this; }, getSheetId: function () { return 1; }
    };
    function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
    Range.prototype = {
      getValues: function () {
        hitung.baca++;
        var g = sd(this.sh).grid, out = [];
        for (var i = 0; i < this.nr; i++) { var row = g[this.r - 1 + i] || [], o = []; for (var j = 0; j < this.nc; j++) { var v = row[this.c - 1 + j]; o.push(v === undefined || v === null ? '' : v); } out.push(o); }
        return out;
      },
      setValues: function (vals) {
        hitung.tulis++;
        var d = sd(this.sh);
        if (vals.length !== this.nr || vals.some(function (r) { return r.length !== this.nc; }, this)) throw new Error('Jumlah baris/kolom data tidak cocok dengan rentang.');
        if (this.r - 1 + this.nr > d.maxRows || this.c - 1 + this.nc > d.maxCols) throw new Error('Rentang di luar batas sheet.');
        for (var i = 0; i < this.nr; i++) {
          var ri = this.r - 1 + i; d.grid[ri] = d.grid[ri] || [];
          for (var j = 0; j < this.nc; j++) { var v = vals[i][j]; if (typeof v === 'string' && v.charAt(0) === "'") v = v.slice(1); d.grid[ri][this.c - 1 + j] = v === undefined ? '' : v; }
        }
        simpan(); return this;
      },
      setNumberFormat: function () { return this; }, setFontWeight: function () { return this; }, setBackground: function () { return this; }, setFontColor: function () { return this; }
    };
    function Spreadsheet(id) { this.id = id; }
    Spreadsheet.prototype = {
      getId: function () { return this.id; }, getName: function () { return DATA.sheets[this.id].name; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; },
      getSheetByName: function (n) { return DATA.sheets[this.id].tabs[n] ? new Sheet(this.id, n) : null; },
      insertSheet: function (n) { DATA.sheets[this.id].tabs[n] = { grid: [], maxRows: 1000, maxCols: 26 }; DATA.sheets[this.id].urut.push(n); simpan(); return new Sheet(this.id, n); },
      getSheets: function () { var id = this.id; return DATA.sheets[id].urut.filter(function (n) { return DATA.sheets[id].tabs[n]; }).map(function (n) { return new Sheet(id, n); }); },
      deleteSheet: function (sh) { delete DATA.sheets[this.id].tabs[sh.name]; simpan(); },
      setSpreadsheetTimeZone: function () { }
    };
    var SpreadsheetApp = {
      openById: function (id) { if (!DATA.sheets[id]) throw new Error('Spreadsheet tidak ditemukan: ' + id); return new Spreadsheet(id); },
      create: function (name) { var id = 'SS' + uuid().replace(/-/g, ''); DATA.sheets[id] = { name: name, tabs: { Sheet1: { grid: [], maxRows: 1000, maxCols: 26 } }, urut: ['Sheet1'] }; simpan(); return new Spreadsheet(id); },
      _tambahSumber: function (id, name, tabs) { DATA.sheets[id] = { name: name, tabs: {}, urut: [] }; Object.keys(tabs).forEach(function (t) { DATA.sheets[id].tabs[t] = { grid: tabs[t], maxRows: 1000, maxCols: 26 }; DATA.sheets[id].urut.push(t); }); }
    };

    /* --- Cache (batas 100 KB per nilai, seperti GAS) --- */
    var CACHE = {};
    var cache = {
      get: function (k) { var e = CACHE[k]; if (!e || e.x < Date.now()) return null; return e.v; },
      put: function (k, v, ttl) { v = String(v); if (v.length > 100000) { hitung.cachePutGagal++; throw new Error('Argument too large: value'); } CACHE[k] = { v: v, x: Date.now() + (ttl || 600) * 1000 }; },
      getAll: function (keys) { var o = {}; keys.forEach(function (k) { var v = cache.get(k); if (v !== null) o[k] = v; }); return o; },
      putAll: function (m, ttl) { Object.keys(m).forEach(function (k) { cache.put(k, m[k], ttl); }); },
      remove: function (k) { delete CACHE[k]; }, removeAll: function (ks) { ks.forEach(function (k) { delete CACHE[k]; }); }
    };
    var CacheService = { getScriptCache: function () { return cache; }, _kosongkan: function () { CACHE = {}; } };

    var propsObj = {
      getProperties: function () { return Object.assign({}, DATA.props); }, getProperty: function (k) { return DATA.props[k] == null ? null : DATA.props[k]; },
      setProperty: function (k, v) { DATA.props[k] = String(v); simpan(); return propsObj; }, setProperties: function (o) { Object.keys(o).forEach(function (k) { DATA.props[k] = String(o[k]); }); simpan(); return propsObj; },
      deleteProperty: function (k) { delete DATA.props[k]; simpan(); return propsObj; }
    };
    var PropertiesService = { getScriptProperties: function () { return propsObj; } };

    var terkunci = false;
    var LockService = { getScriptLock: function () { return { tryLock: function () { if (terkunci) throw new Error('Lock tidak reentrant (bug: kunci_ bersarang)'); terkunci = true; return true; }, releaseLock: function () { terkunci = false; } }; } };

    var Utilities = {
      DigestAlgorithm: { SHA_256: 'SHA_256', MD5: 'MD5' },
      getUuid: uuid,
      computeDigest: function (alg, s) { var h = sha256(s); return signed(alg === 'MD5' ? h.slice(0, 16) : h); },
      computeHmacSha256Signature: function (v, k) { return signed(hmac(v, k)); },
      base64Encode: function (b) { return b64enc(b); },
      base64EncodeWebSafe: function (b) { return b64enc(b).replace(/\+/g, '-').replace(/\//g, '_'); },
      base64Decode: function (s) { return b64dec(s); },
      base64DecodeWebSafe: function (s) { return b64dec(String(s).replace(/-/g, '+').replace(/_/g, '/')); },
      newBlob: function (d, m, n) { return new Blob(d, m, n); },
      formatDate: formatDate,
      sleep: function () { }
    };
    var Session = { getScriptTimeZone: function () { return 'Asia/Jakarta'; }, getEffectiveUser: function () { return { getEmail: function () { return opsi.pemilik || 'pemilik@contoh.id'; } }; } };
    var ContentService = { MimeType: { JSON: 'json' }, createTextOutput: function (s) { var o = { _s: s, setMimeType: function () { return o; }, getContent: function () { return o._s; } }; return o; } };

    /* --- Drive --- */
    function fileObj(id) {
      if (DATA.sheets[id]) {
        return { getId: function () { return id; }, moveTo: function () { return this; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + id + '/edit'; },
          makeCopy: function (n) { var nid = 'SS' + uuid().replace(/-/g, ''); DATA.sheets[nid] = JSON.parse(JSON.stringify(DATA.sheets[id])); DATA.sheets[nid].name = n; return { getId: function () { return nid; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + nid + '/edit'; } }; } };
      }
      var f = DATA.files[id]; if (!f) throw new Error('Berkas tidak ditemukan: ' + id);
      return {
        getId: function () { return id; }, getName: function () { return f.name; }, setName: function (n) { f.name = n; simpan(); return this; },
        getUrl: function () { return 'https://drive.google.com/file/d/' + id + '/view'; }, getSize: function () { return Math.floor((f.b64 || '').length * 0.75); },
        getMimeType: function () { return f.mime; }, getBlob: function () { var b = new Blob(b64dec(f.b64 || ''), f.mime, f.name); b._ocr = f.ocr; return b; },
        getThumbnail: function () { return /^image\//.test(f.mime) ? new Blob(b64dec(f.b64 || ''), f.mime, f.name) : null; },
        setTrashed: function () { delete DATA.files[id]; simpan(); return this; }, moveTo: function () { return this; },
        makeCopy: function (n) { var nid = 'F' + uuid().replace(/-/g, ''); DATA.files[nid] = { name: n, mime: f.mime, b64: '' }; return fileObj(nid); }
      };
    }
    var FOLDERS = muat('folders', {});
    function folderObj(id) {
      return {
        getId: function () { return id; }, getUrl: function () { return 'https://drive.google.com/drive/folders/' + id; }, getName: function () { return FOLDERS[id] ? FOLDERS[id].name : ''; },
        createFolder: function (n) { var nid = 'D' + uuid().replace(/-/g, ''); FOLDERS[nid] = { name: n, parent: id }; if (store) store.save('folders', JSON.stringify(FOLDERS)); return folderObj(nid); },
        getFoldersByName: function (n) { var ids = Object.keys(FOLDERS).filter(function (k) { return FOLDERS[k].parent === id && FOLDERS[k].name === n; }), i = 0; return { hasNext: function () { return i < ids.length; }, next: function () { return folderObj(ids[i++]); } }; },
        createFile: function (blob) { var nid = 'F' + uuid().replace(/-/g, ''); DATA.files[nid] = { name: blob.getName(), mime: blob.getContentType(), b64: b64enc(blob._b), ocr: blob._ocr, folder: id }; simpan(); return fileObj(nid); },
        addViewer: function () { return this; }
      };
    }
    var DriveApp = {
      createFolder: function (n) { var nid = 'D' + uuid().replace(/-/g, ''); FOLDERS[nid] = { name: n, parent: '' }; if (store) store.save('folders', JSON.stringify(FOLDERS)); return folderObj(nid); },
      getFolderById: function (id) { if (!FOLDERS[id]) throw new Error('Folder tidak ditemukan'); return folderObj(id); },
      getFileById: function (id) { return fileObj(id); }
    };
    var OCR_DOCS = {};
    var Drive = { Files: { create: function (meta, blob) { var id = 'G' + uuid().replace(/-/g, ''); OCR_DOCS[id] = blob._ocr != null ? blob._ocr : (opsi.ocrPalsu ? opsi.ocrPalsu() : ''); DATA.files[id] = { name: meta.name, mime: meta.mimeType, b64: '' }; return { id: id }; } } };

    var terkirim = [];
    var UrlFetchApp = {
      fetch: function (url, o) {
        o = o || {};
        var resp = function (code, text) { return { getResponseCode: function () { return code; }, getContentText: function () { return text; }, getBlob: function () { return new Blob(text, 'image/jpeg', 'media.jpg'); } }; };
        var m = String(url).match(/drive\/v3\/files\/([^/]+)\/export/);
        if (m) return OCR_DOCS[m[1]] != null ? resp(200, OCR_DOCS[m[1]]) : resp(404, '');
        if (/api\.fonnte\.com\/send/.test(url)) { terkirim.push({ kanal: 'WA', payload: o.payload }); return resp(200, JSON.stringify({ status: true, detail: 'simulasi: terkirim' })); }
        if (/api\.fonnte\.com\/validate/.test(url)) { var t = String(o.payload.target).split(','); return resp(200, JSON.stringify({ status: true, registered: t.filter(function (x, i) { return i % 4 !== 3; }), not_registered: t.filter(function (x, i) { return i % 4 === 3; }) })); }
        if (/tokeninfo/.test(url) && opsi.tokenInfo) return resp(200, JSON.stringify(opsi.tokenInfo(url)));
        if (opsi.media && opsi.media[url]) return opsi.media[url];
        return resp(404, '{}');
      },
      fetchAll: function (reqs) { return reqs.map(function (r) { return UrlFetchApp.fetch(r.url, r); }); }
    };
    var ScriptApp = {
      getOAuthToken: function () { return 'token-simulasi'; }, getService: function () { return { getUrl: function () { return 'https://script.google.com/macros/s/DEMO-NOTAFLOW/exec'; } }; },
      getProjectTriggers: function () { return [{ getHandlerFunction: function () { return 'pemicuMenit'; } }]; }, deleteTrigger: function () { },
      newTrigger: function () { var c = { timeBased: function () { return c; }, everyMinutes: function () { return c; }, create: function () { return c; } }; return c; }
    };
    var MailApp = { sendEmail: function (o) { terkirim.push({ kanal: 'EMAIL', payload: o }); }, getRemainingDailyQuota: function () { return 100; } };
    var GmailApp = { search: function () { return opsi.gmail ? opsi.gmail() : []; }, getUserLabelByName: function () { return {}; }, createLabel: function () { } };
    var Logger = { _log: [], log: function (s) { Logger._log.push(String(s)); if (opsi.cetakLog) console.log('[Logger] ' + s); } };

    return {
      SpreadsheetApp: SpreadsheetApp, CacheService: CacheService, PropertiesService: PropertiesService, LockService: LockService, Utilities: Utilities,
      Session: Session, ContentService: ContentService, DriveApp: DriveApp, Drive: Drive, UrlFetchApp: UrlFetchApp, ScriptApp: ScriptApp,
      MailApp: MailApp, GmailApp: GmailApp, Logger: Logger, MimeType: { GOOGLE_DOCS: 'application/vnd.google-apps.document', PDF: 'application/pdf', HTML: 'text/html' },
      _hitung: hitung, _terkirim: terkirim, _data: DATA, _simpanSekarang: function () { clearTimeout(tSimpan); if (store) { store.save('sheets', JSON.stringify(DATA.sheets)); store.save('props', JSON.stringify(DATA.props)); } },
      _Blob: Blob
    };
  }

  var api = { buatSim: buatSim, sha256: sha256, b64enc: b64enc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SimGAS = api;
})(typeof self !== 'undefined' ? self : this);
