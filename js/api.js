/* Penghubung ke Apps Script. Bila alamat API kosong, permintaan dijawab oleh mode demo di peramban. */
var API = {
  versi: '1.16.0',
  backend: '1.16.0',      // versi backend terendah yang dibutuhkan tampilan ini
  token: '',
  demo: !(window.EDUTW && window.EDUTW.API),
  siap: null,
  muatDemo: function () {
    if (window.DEMO) return Promise.resolve();
    if (!this.siap) this.siap = ['js/logika.js', 'js/demo.js'].reduce(function (p, src) {
      return p.then(function () { return new Promise(function (ok, gagal) {
        var s = document.createElement('script'); s.src = src + '?v=' + API.versi; s.onload = ok; s.onerror = function () { gagal(new Error('Mode demo gagal dimuat.')); }; document.head.appendChild(s);
      }); });
    }, Promise.resolve());
    return this.siap;
  },
  /* ulang: true hanya untuk permintaan yang aman diulang (membaca, atau kiriman yang punya kirimId) */
  panggil: function (action, payload, ulang) {
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    var kirim = this.demo ? this.muatDemo().then(function () { return window.DEMO.jawab(req); }) : this.jaringan(req, ulang, 0);
    return kirim.then(function (r) {
      if (r.ok) return r.data;
      var e = new Error(r.error.pesan); e.kode = r.error.kode; e.rincian = r.error.rincian;
      if (e.kode === 'LOGIN') self.saatKeluar(e.message);
      throw e;
    });
  },
  jaringan: function (req, ulang, coba) {
    var self = this, c = new AbortController(), batas = setTimeout(function () { c.abort(); }, /^admin\.soalsop\.buat$/.test(req.action) ? 180000 : 45000);
    var lagi = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }).then(function () { return self.jaringan(req, ulang, coba + 1); }); };
    /* text/plain supaya peramban tidak mengirim permintaan pendahuluan (CORS) yang tidak didukung Apps Script */
    return fetch(window.EDUTW.API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), signal: c.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { clearTimeout(batas); return !d.ok && d.error.kode === 'SIBUK' && coba < 2 ? lagi(900 * (coba + 1)) : d; }, function () {
        clearTimeout(batas);
        if (ulang && coba < 2) return lagi(700 * (coba + 1));
        var e = new Error('Tidak dapat terhubung ke server. Periksa sinyal, lalu coba lagi.'); e.kode = 'JARINGAN'; throw e;
      });
  },
  saatKeluar: function () { }
};
