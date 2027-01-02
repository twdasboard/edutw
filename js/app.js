(function () {
  'use strict';
  var $ = function (s, a) { return (a || document).querySelector(s); }, $$ = function (s, a) { return Array.prototype.slice.call((a || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var simpan = function (k, v) { try { if (v === null) sessionStorage.removeItem('edutw_' + k); else sessionStorage.setItem('edutw_' + k, JSON.stringify(v)); } catch (e) { } };
  var ambil = function (k) { try { return JSON.parse(sessionStorage.getItem('edutw_' + k)); } catch (e) { return null; } };
  /* Disimpan di perangkat, jadi tetap ada setelah EduTW ditutup atau HP dimatikan. Mengembalikan false bila penyimpanannya penuh atau dilarang. */
  var gudang = function () { return API.demo ? sessionStorage : localStorage; };
  var simpanHP = function (k, v) { try { if (v === null) gudang().removeItem('edutw_' + k); else gudang().setItem('edutw_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  var ambilHP = function (k) { try { return JSON.parse(gudang().getItem('edutw_' + k)); } catch (e) { return null; } };
  var IK = {
    stop: '<path d="M7 7h10v10H7z" fill="currentColor"/>', kunci: '<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z"/>', cek: '<path d="M4 12.5 9.5 18 20 6.5"/>', panah: '<path d="M9 5l7 7-7 7"/>', silang: '<path d="M6 6l12 12M18 6 6 18"/>',
    main: '<path d="M7 4.5v15l12-7.5z"/>', tambah: '<path d="M12 5v14M5 12h14"/>', besar: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/>', mik: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>', unggah: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', kembali: '<path d="M15 5l-7 7 7 7"/>'
  };
  var ikon = function (n) { return '<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true">' + IK[n] + '</svg>'; };
  var S = { b: null, cache: {}, seq: 0, ujian: null, edit: null };

  /* ---------- Umum ---------- */
  var pesanJeda;
  function pesan(t, jenis) { var p = $('#pesan'); p.textContent = t; p.className = 'tampil ' + (jenis || ''); clearTimeout(pesanJeda); pesanJeda = setTimeout(function () { p.className = ''; }, 5000); }
  function posterAman(u) { u = String(u || ''); return /^(https:\/\/|data:image\/|img\/)/.test(u) ? u : ''; }
  function dialog(judul, isi) { var d = $('#dialog'); d.className = ''; d.innerHTML = '<div class="d-kepala"><h2>' + esc(judul) + '</h2><button class="polos" data-aksi="tutup" aria-label="Tutup">' + ikon('silang') + '</button></div>' + isi; if (!d.open) d.showModal(); }
  function tutup() { hentiDikte(); var d = $('#dialog'); if (d.open) d.close(); d.innerHTML = ''; }
  /* ---------- Dikte: suara menjadi teks lewat pengenal suara milik browser. Rekaman tidak disimpan EduTW. ---------- */
  var DK = null;
  function dikte(label, nama) { return '<div class="suara">' + label + '<button type="button" class="mik" data-aksi="dikte" data-nama="' + esc(nama) + '" aria-label="Dikte ' + esc(nama) + '">' + ikon('mik') + '</button></div>'; }
  function hentiDikte() {
    var k = DK; if (!k) return; DK = null;
    if (k.r) { k.r.onresult = k.r.onerror = k.r.onend = null; try { k.r.abort(); } catch (e) { } }
    k.b.classList.remove('dengar'); k.b.innerHTML = ikon('mik'); k.b.setAttribute('aria-label', 'Dikte ' + k.b.dataset.nama);
  }
  function lewatPapanTik(el) { hentiDikte(); el.focus(); pesan('Dikte tidak tersedia saat ini. Tekan tombol mikrofon di papan ketik HP, atau ketik seperti biasa.', 'salah'); }
  function mulaiDikte(b) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, el = $('textarea,input', b.closest('.suara'));
    hentiDikte();
    if (!SR || navigator.standalone === true) return lewatPapanTik(el);      // aplikasi layar utama iPhone tidak mendapat pengenal suara
    var k = DK = { b: b, el: el, r: null, tulis: false }, dapat;
    b.classList.add('dengar'); b.innerHTML = ikon('stop'); b.setAttribute('aria-label', 'Berhenti mendikte ' + b.dataset.nama);
    var dengar = function () {
      var r = k.r = new SR(), awal = el.value.replace(/\s+$/, ''); dapat = false; r.lang = 'id-ID'; r.interimResults = true; r.continuous = false;
      r.onresult = function (e) {
        if (DK !== k) return; if (!el.isConnected) return hentiDikte();
        /* Sebagian HP mengirim ulang kalimat yang sama dengan sambungannya, jadi yang lama diganti, bukan ditambah. */
        var t = ''; for (var i = 0; i < e.results.length; i++) { var x = e.results[i][0].transcript.trim(); t = x.toLowerCase().indexOf(t.toLowerCase()) === 0 ? x : t + ' ' + x; }
        if (!t) return; dapat = true; if (!awal || /[.!?]$/.test(awal)) t = t.charAt(0).toUpperCase() + t.slice(1);
        var isi = awal + (awal ? ' ' : '') + t, maks = el.maxLength > 0 ? el.maxLength : 500;
        k.tulis = true; el.value = isi.slice(0, maks); el.dispatchEvent(new Event('input', { bubbles: true })); k.tulis = false; el.scrollTop = el.scrollHeight;
        if (isi.length > maks) { hentiDikte(); pesan('Kolom ini sudah penuh, maksimal ' + maks + ' huruf. Periksa bagian akhirnya.', 'salah'); }
      };
      r.onerror = function (e) {
        if (DK !== k) return;
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        if (e.error === 'not-allowed') { hentiDikte(); return pesan('Izin mikrofon belum diberikan. Izinkan mikrofon untuk EduTW di pengaturan browser.', 'salah'); }
        if (e.error === 'audio-capture') { hentiDikte(); return pesan('Mikrofon tidak ditemukan atau sedang dipakai aplikasi lain.', 'salah'); }
        lewatPapanTik(el);
      };
      /* Jeda bicara mengakhiri satu kalimat. Dengarkan lagi sampai ditekan Berhenti atau tidak ada suara. */
      r.onend = function () { if (DK !== k) return; if (dapat && el.isConnected) return dengar(); hentiDikte(); pesan('Dikte berhenti. Periksa teksnya dan perbaiki bila ada yang keliru.'); };
      try { r.start(); } catch (e) { lewatPapanTik(el); }
    };
    dengar();
  }
  function sibuk(btn, ya, teks) { if (!btn) return; if (ya) { btn.dataset.asal = btn.innerHTML; btn.disabled = true; btn.textContent = teks || 'Menyimpan…'; } else { btn.disabled = false; if (btn.dataset.asal) btn.innerHTML = btn.dataset.asal; } }
  function salin(t) {
    var cadangan = function () { dialog('Salin teks ini', '<p>Pilih semua teks, lalu salin.</p><textarea readonly rows="8">' + esc(t) + '</textarea>'); var a = $('#dialog textarea'); a.focus(); a.select(); };
    try { navigator.clipboard.writeText(t).then(function () { pesan('Sudah disalin. Tempel di Excel atau WhatsApp.'); }, cadangan); } catch (e) { cadangan(); }
  }
  /* Tampilkan data tersimpan dulu, lalu segarkan di latar bila sudah lebih dari 30 detik */
  /* Peran selain pengawas yang boleh mengobservasi Safety Talk. Daftarnya sama dengan ET.LUAS di backend. */
  var LUAS = { 'pjo': 'PJO', 'praktisi k3': 'Praktisi K3', 'superintendent': 'Superintendent', 'koordinator': 'Koordinator' }, PERAN = [['karyawan', 'Karyawan'], ['pengawas', 'Pengawas']].concat(Object.keys(LUAS).map(function (k) { return [k, LUAS[k]]; }), [['admin', 'Admin HSE']]);
  function namaPeran(p) { return (PERAN.filter(function (x) { return x[0] === p; })[0] || [p, p])[1]; }
  function luas() { return !!S.b && Object.prototype.hasOwnProperty.call(LUAS, S.b.saya.peran); }
  function pengamat() { return luas() || !!S.b && S.b.saya.peran === 'pengawas'; }
  /* Data dimuat satu minggu sekali, karena daftarnya berisi semua karyawan. */
  function pm(n) { return Number(n) ? { minggu: Number(n) } : undefined; }
  function baca(aksi, p) {
    var c = S.cache[aksi]; if (c && p && c.d.mingguIni !== p.minggu) c = null;
    if (c && Date.now() - c.t < 30000) return Promise.resolve(c.d);
    var id = S.b && S.b.saya.id;
    return API.panggil(aksi, p || {}, true).then(function (d) { S.cache[aksi] = { d: d, t: Date.now() }; aturLogo(d.logo); if (S.b && S.b.saya.id === id) simpanPaket(aksi, d); return d; });
  }
  /* ---------- Bekal tanpa sinyal ----------
     Yang dibutuhkan formulir observasi disimpan di HP pengawas: nama tim, daftar SOP, daftar penyetuju, dan pertanyaan Safety Talk. Nilai, PIN, dan token tidak ikut disimpan. */
  function simpanPaket(aksi, d) {
    if (aksi !== 'tim.daftar' && aksi !== 'sop.daftar' && aksi !== 'tim.talk' || !S.b || S.luring || !pengamat()) return;
    var p = ambilHP('paket'); if (!p || p.beranda.saya.id !== S.b.saya.id) p = { data: {} };
    p.beranda = { saya: S.b.saya, tahun: S.b.tahun, fitur: S.b.fitur, logo: S.b.logo, minggu: [] };
    if (aksi === 'sop.daftar') p.data[aksi] = d;
    /* Penanda "pernah salah di evaluasi" tidak ikut disimpan. */
    else if (aksi === 'tim.talk') p.data[aksi] = Object.assign({}, d, { orang: d.orang.map(function (o) { var h = {}; Object.keys(o.tanya).forEach(function (m) { h[m] = o.tanya[m].map(function (q) { return { id: q.id, golden: q.golden }; }); }); return { id: o.id, nama: o.nama, jabatan: o.jabatan, departemen: o.departemen, tanya: h }; }) });
    /* Nama semua karyawan hanya dibutuhkan formulir PTO. Peran lain cukup tahu daftarnya tidak kosong. */
    else p.data[aksi] = { luring: true, mingguIni: d.mingguIni, minggu: [], pemahaman: d.pemahaman, penerapan: d.penerapan, talk: d.talk,
      orang: d.pto ? d.orang.map(function (o) { return { id: o.id, nama: o.nama, jabatan: o.jabatan, departemen: o.departemen }; }) : d.orang.slice(0, 1).map(function () { return { id: '', nama: '' }; }),
      pto: d.pto && { maksBaris: d.pto.maksBaris, maksOrang: d.pto.maksOrang, penyetuju: d.pto.penyetuju, bulan: d.pto.bulan, bulanIni: 0, dikembalikan: 0, jumlah: 0, daftar: [] } };
    simpanHP('paket', p);
  }
  function paket(aksi) { var p = ambilHP('paket'); return p && S.b && p.beranda.saya.id === S.b.saya.id && p.data[aksi] || null; }
  /* Data terbaru bila sinyalnya baik. Bila tidak ada jawaban dalam 5 detik, pakai bekal yang tersimpan di HP. */
  function bacaLuring(aksi, p) {
    var pk = paket(aksi), pakai = function () { S.cache[aksi] = { d: pk, t: 0 }; return pk; }, c = S.cache[aksi];
    if (!pk) return baca(aksi, p); if (S.luring || !navigator.onLine) return Promise.resolve(c ? c.d : pakai());
    var habis = false; return Promise.race([baca(aksi, p).catch(function (e) { if (e.kode !== 'JARINGAN') throw e; return habis ? null : pakai(); }), new Promise(function (ok) { setTimeout(ok, 5000); }).then(function () { habis = true; var k = S.cache[aksi]; return k && (!p || k.d.mingguIni === p.minggu) ? k.d : pakai(); })]);
  }
  function siapkanBekal() { if (!S.b || S.luring || !pengamat() || !S.b.fitur.tim) return; var diam = function () { }; baca('tim.daftar').catch(diam); baca('tim.talk').catch(diam); if (S.b.fitur.sop && !luas()) baca('sop.daftar').catch(diam); }

  /* ---------- Antrean formulir PTO dan observasi Safety Talk ----------
     Setiap formulir masuk antrean di HP dulu, baru dikirim. Dihapus dari antrean hanya setelah server menjawab berhasil. Server mengenali
     kiriman yang sama dari kirimId dan revisi, jadi aman dikirim ulang. */
  function antrean() { return (ambilHP('antre') || []).filter(function (x) { return S.b && x.o.oleh === S.b.saya.id; }); }
  function ubahAntre(id, isi) { var l = ambilHP('antre') || [], i = l.findIndex(function (x) { return x.o.kirimId === id; }); if (i >= 0) l.splice(i, 1); if (isi) l.push(isi); return simpanHP('antre', l.length ? l : null); }
  function kirimPto(o) {
    var k = { kirimId: o.kirimId, revisi: o.revisi || '', nomor: o.sop ? o.sop.nomor : '', bagian: o.sop ? o.sop.bagian : '' };
    PTO_TEKS.concat(PTO_PILIH, ['karyawan', 'temuan']).forEach(function (n) { k[n] = o[n]; });
    return API.panggil('tim.pto', k, true).then(function (d) { ubahAntre(o.kirimId, null); if (S.b && S.b.saya.id === o.oleh) { S.cache['tim.daftar'] = { d: d, t: Date.now() }; simpanPaket('tim.daftar', d); } return d; });
  }
  function kirimTalk(o) {
    var k = { kirimId: o.kirimId, tahun: o.tahun, minggu: o.minggu, karyawan: o.karyawan, waktu: o.waktu, pemahaman: o.pemahaman, penerapan: o.penerapan, contoh: o.contoh, catatan: o.catatan, tanya: o.tanya.map(function (q) { return { id: q.id, hasil: q.hasil, catatan: q.catatan }; }) };
    return API.panggil('tim.observasi', k, true).then(function (d) {
      ubahAntre(o.kirimId, null); if (S.b && S.b.saya.id === o.oleh) { S.cache['tim.daftar'] = { d: d, t: Date.now() }; simpanPaket('tim.daftar', d); delete S.cache['tim.talk']; baca('tim.talk', pm(o.minggu)).catch(function () { }); } return d;
    });
  }
  var kirimAntre = function (o) { return o.jenis === 'talk' ? kirimTalk(o) : kirimPto(o); };
  var ditolak = function (e) { return e.kode === 'ISIAN' || e.kode === 'AKSES' || e.kode === 'BELUM'; };
  function alirkan() {
    if (S.alir || !S.b || S.luring || !navigator.onLine) return; var n = 0, gagal = 0; S.alir = true;
    var lanjut = function () {
      var x = antrean().filter(function (y) { return !y.galat; })[0]; if (!x) return;
      return kirimAntre(x.o).then(function () { n++; }, function (e) { if (!ditolak(e)) throw e; gagal++; delete S.cache['tim.daftar']; delete S.cache['tim.talk']; x.galat = e.message; ubahAntre(x.o.kirimId, x); }).then(lanjut);
    };
    Promise.resolve().then(lanjut).catch(function () { }).then(function () {
      S.alir = false; if (!n && !gagal) return;
      pesan(gagal ? gagal + ' observasi perlu diperbaiki. Buka Observasi.' : n + ' observasi yang tersimpan di HP sudah terkirim.', gagal ? 'salah' : ''); if (S.hal === 'tim') gambar();
    });
  }
  function aturSinyal() { var e = $('#sinyal'); if (e) e.textContent = S.luring || !navigator.onLine ? 'Tidak ada sinyal. Isian tetap tersimpan di HP ini, dan formulirnya bisa dikirim nanti.' : 'Isian tersimpan otomatis di HP ini sampai dikirim.'; }
  window.addEventListener('online', function () { aturSinyal(); if (S.luring && antrean().length) pesan('Sinyal sudah ada. Ketuk Masuk supaya observasinya terkirim.'); alirkan(); });
  window.addEventListener('offline', aturSinyal);
  document.addEventListener('visibilitychange', function () { if (document.hidden) hentiDikte(); else alirkan(); }); setInterval(alirkan, 60000);
  function isiCache(aksi, d) { S.cache = {}; S.cache[aksi] = { d: d, t: Date.now() }; }
  function masukkan(d) { API.token = d.token; simpan('token', d.token); terapkan(d.beranda); siapkanBekal(); setTimeout(alirkan, 0); }
  function terapkan(b) { S.b = b; simpan('beranda', b); aturLogo(b.logo); }
  function keluar(t) { API.token = ''; S.cache = {}; S.ujian = null; S.edit = null; S.pto = null; S.talk = null; S.target = null; var sisa = t ? 0 : antrean().length; S.b = null; if (!t && !S.luring) simpanHP('paket', null); S.luring = false; ['token', 'beranda', 'ujian'].forEach(function (k) { simpan(k, null); }); tutup(); if (t) pesan(t, 'salah'); else if (sisa) pesan(sisa + ' observasi belum terkirim dan masih tersimpan di HP ini. Masuk lagi untuk mengirimnya.'); ke(t ? 'masuk' : 'beranda'); }
  /* Tanpa PIN: materi yang sudah dirilis, SOP, dan status. Selain itu wajib masuk. */
  var TERBUKA = { beranda: 1, minggu: 1, sop: 1, baca: 1, status: 1, masuk: 1 };
  function umum() { return baca('publik.beranda').then(function (d) { S.pub = d; if (!S.b) gambarKepala(S.hal.split('-')[0]); return d; }); }
  /* Setelah masuk, kembali ke evaluasi yang tadi dipilih. */
  function lanjutkan() {
    if (!S.tuju && S.lalu) { var l = S.lalu; S.lalu = ''; ke(l); return; }
    var n = S.tuju, x = n && S.b.minggu.filter(function (m) { return m.minggu === n; })[0]; S.tuju = 0;
    if (!x) { ke('beranda'); if (n) pesan('Evaluasi minggu ' + n + ' tidak wajib untuk Anda.'); return; }
    ke('minggu-' + n); if (x.keadaan === 'buka') mulai(null, n);
  }
  API.saatKeluar = function (t) { keluar(t); };
  function ke(h) { if (location.hash === '#' + h) gambar(); else location.hash = h; }

  $('#kaki').textContent = '© 2026 Husni Syahuri · EduTW v' + API.versi;

  /* ---------- Kepala dan menu ---------- */
  function menu() {
    var m = [['beranda', 'Belajar'], ['status', 'Status'], ['sop', 'Buku saku SOP', S.pub && !S.pub.fitur.sop]], p = S.b && S.b.saya.peran;
    if (S.luring) return [['tim', 'Observasi']];
    if (S.b) m = [['beranda', 'Belajar']].concat(pengamat() ? [['tim', 'Observasi', !S.b.fitur.tim]] : [], p === 'admin' ? [['dashboard', 'Dashboard'], ['materi', 'Materi'], ['karyawan', 'Karyawan'], ['pengaturan', 'Pengaturan']] : [], [['status', 'Status']], S.b.penyetuju && S.b.fitur.tim ? [['persetujuan', 'Persetujuan PTO']] : [], [['sop', 'Buku saku SOP', !S.b.fitur.sop && p !== 'admin']]);
    return m;
  }
  /* Logo diingat di peramban supaya langsung tampil saat EduTW dibuka lagi. Bila gambarnya gagal dimuat, hanya tulisan EduTW yang tampil. */
  try { S.logo = API.demo ? '' : localStorage.getItem('edutw_logo') || ''; } catch (e) { S.logo = ''; }
  function urlLogo() { return posterAman(S.logoKirim && S.logoKirim.url === S.logo ? S.logoKirim.isi : S.logo); }   // gambar di Drive kadang baru siap beberapa detik setelah diunggah
  function isiMerek() { var u = urlLogo(); return (u && S.logoGagal !== u ? '<img class="logo" src="' + esc(u) + '" alt="">' : '') + '<span>Edu<b>TW</b> <small>v' + API.versi + '</small></span>'; }
  function aturLogo(u) {
    if (u === undefined || u === S.logo) return;      // backend lama belum mengirim logo
    S.logo = u; if (!API.demo) try { localStorage.setItem('edutw_logo', u); } catch (e) { }
    var m = $('.merek'); if (m) m.innerHTML = isiMerek();
  }
  document.addEventListener('error', function (e) { if (e.target.classList && e.target.classList.contains('logo')) { S.logoGagal = urlLogo(); $('.merek').innerHTML = isiMerek(); } }, true);
  function gambarKepala(hal) {
    $('#kepala').innerHTML = '<div class="k-isi"><a class="merek" href="#beranda">' + isiMerek() + '</a><div class="k-kanan">' +
      (S.b ? '<span class="nama">' + esc(S.b.saya.nama) + '</span>' + (S.luring ? '<button class="tepi" data-aksi="masukLagi">Masuk</button>' : '<button class="tepi" data-aksi="keluar">Keluar</button>') : '<a class="tombol putih" href="#masuk">Masuk</a>') + '</div></div>' +
      (hal !== 'evaluasi' && hal !== 'masuk' ? '<nav aria-label="Menu utama">' + menu().map(function (m) {
        return m[2] ? '<span class="mati" aria-disabled="true">' + m[1] + '<small>Menunggu data</small></span>' : '<a href="#' + m[0] + '"' + (hal === m[0] ? ' aria-current="page"' : '') + '>' + m[1] + '</a>';
      }).join('') + '</nav>' : '') +
      (API.demo ? '<p class="pita">Mode demo. Semua nama dan nilai hanya contoh, dan kembali seperti semula saat halaman dimuat ulang.</p>' : '');
  }

  /* ---------- Halaman ---------- */
  var H = {};
  H.status = function () {
    return baca('publik.status').then(function (d) {
      var f = S.fStatus = S.fStatus || { m: '', d: '', n: '', s: '' };
      if (!d.minggu.length) return '<div class="wadah"><h1>Status evaluasi Safety Talk</h1><p class="kosong">Belum ada minggu yang dirilis untuk tahun ' + d.tahun + '.</p></div>';
      var dep = Array.from(new Set(d.orang.map(function (o) { return o.departemen; }))).sort();
      return '<div class="wadah"><h1>Status evaluasi Safety Talk</h1><div class="saring">' +
        pilih('fM', 'Minggu', d.minggu.map(function (m, i) { return [String(i), 'Minggu ' + m.minggu + ', ' + m.judul]; }), f.m || String(d.minggu.length - 1)) +
        pilih('fD', 'Departemen', [['', 'Semua departemen']].concat(dep.map(function (x) { return [x, x]; })), f.d) +
        pilih('fS', 'Status', [['', 'Semua'], ['0', 'Belum'], ['1', 'Sudah']], f.s) +
        '<label for="fN">Nama<input id="fN" type="search" placeholder="Cari nama" value="' + esc(f.n) + '"></label></div><div id="hStatus"></div></div>';
    });
  };
  function pilih(id, label, opsi, nilai) { return '<label for="' + id + '">' + label + '<select id="' + id + '">' + opsi.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(nilai) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>'; }
  function isiStatus() {
    var c = S.cache['publik.status'], w = $('#hStatus'); if (!c || !w) return;
    var f = S.fStatus = { m: $('#fM').value, d: $('#fD').value, n: $('#fN').value, s: $('#fS').value }, i = Number(f.m), n = f.n;
    var wajib = c.d.orang.filter(function (o) { return o.status[i] !== '-' && (!f.d || o.departemen === f.d); }), sudah = wajib.filter(function (o) { return o.status[i] === '1'; }).length;
    var l = wajib.filter(function (o) { return ketemu(o.nama, n) && (!f.s || o.status[i] === f.s); });
    w.innerHTML = '<div class="ringkas"><p><strong>' + sudah + '</strong> dari ' + wajib.length + ' sudah lulus</p><div class="batang"><i style="width:' + (wajib.length ? sudah / wajib.length * 100 : 0) + '%"></i></div></div>' +
      (l.length ? '<ul class="daftar">' + l.map(function (o) { var y = o.status[i] === '1'; return '<li><span><b>' + esc(o.nama) + '</b><small>' + esc(o.departemen) + '</small></span><span class="cap ' + (y ? 'ya' : 'belum') + '">' + (y ? 'Sudah' : 'Belum') + '</span></li>'; }).join('') + '</ul>' : '<p class="kosong">Tidak ada nama yang cocok dengan pilihan ini.</p>');
  }

  function bekal() { var p = ambilHP('paket'); return p && p.data['tim.daftar'] ? p : null; }
  H.masuk = function (sub) {
    if (S.b) { ke('beranda'); return null; }
    if (sub !== 'baru') S.baru = null;
    var akt = sub === 'kode', baru = sub === 'baru', o = S.baru, isiPin = !baru || o, buat = akt || (baru && o);
    return '<div class="login"><section><a class="balik" href="#' + (S.tuju ? 'minggu-' + S.tuju : 'beranda') + '">' + ikon('kembali') + (S.tuju ? 'Materi minggu ' + S.tuju : 'Belajar') + '</a><h1>' + (akt ? 'Aktifkan akun admin' : baru ? 'Buat PIN Anda' : 'Masuk ke EduTW') + '</h1>' +
      (S.tuju ? '<p>Evaluasi minggu ' + S.tuju + ' terbuka setelah Anda masuk. Hasilnya dicatat atas nama Anda.</p>' : '') +
      (akt ? '<p>Khusus akun admin. Kode aktivasi hanya bisa dipakai satu kali.</p>' : baru && !o ? '<p>Untuk yang pertama kali masuk, atau yang PIN-nya baru direset admin.</p>' : '') +
      (baru && o ? '<div class="kotak"><span><b>' + esc(o.nama) + '</b><br>' + esc(o.id) + ', ' + esc(o.departemen) + '</span><button type="button" class="tepi" data-aksi="bukanSaya">Bukan saya</button></div>' : '') +
      '<form id="' + (akt ? 'fAktif' : baru ? 'fBaru' : 'fMasuk') + '" novalidate>' + (baru && o ? '<input id="noId" type="hidden" value="' + esc(o.id) + '">' : '<label for="noId">No ID<input id="noId" autocomplete="username" autocapitalize="characters" placeholder="Contoh: Z12345" required></label>') +
      (akt ? '<label for="kode">Kode aktivasi<input id="kode" autocomplete="off" autocapitalize="characters" placeholder="ABCD-2345" required></label>' : '') +
      (isiPin ? '<label for="pin">' + (buat ? 'PIN baru, 6 sampai 12 angka' : 'PIN') + '<input id="pin" type="password" inputmode="numeric" autocomplete="' + (buat ? 'new-password' : 'current-password') + '" required></label>' : '') +
      (buat ? '<label for="pin2">Ulangi PIN<input id="pin2" type="password" inputmode="numeric" autocomplete="new-password" required></label><p class="bantu">Jangan pakai PIN yang sama dengan PIN bank atau kata sandi lain.</p>' : '') +
      '<p class="galat" role="alert"></p><button class="tombol besar">' + (buat ? 'Simpan PIN dan masuk' : baru ? 'Lanjut' : 'Masuk') + '</button></form>' +
      '<p class="ganti">' + (akt || baru ? 'Sudah punya PIN? <a href="#masuk">Masuk</a>' + (baru ? '. Admin? <a href="#masuk-kode">Pakai kode aktivasi</a>' : '') : 'Pertama kali masuk? <a href="#masuk-baru">Buat PIN</a>. Lupa PIN? Minta admin HSE mereset PIN Anda, lalu pilih Buat PIN.') + '</p>' +
      (!akt && !baru && bekal() ? '<div class="demo"><p>Tidak ada sinyal?</p><button type="button" class="tepi" data-aksi="luring">Isi observasi sebagai ' + esc(bekal().beranda.saya.nama) + '</button><p class="bantu">Tanpa PIN, Anda hanya bisa mengisi. Formulirnya terkirim setelah Anda masuk.</p></div>' : '') +
      (API.demo && !akt && !baru ? '<div class="demo"><p>Coba demo sebagai:</p>' + [['Karyawan', 'Z10003'], ['Pengawas', 'Z10002'], ['PJO', 'Z10006'], ['Praktisi K3', 'Z10007'], ['Superintendent', 'Z10004'], ['Koordinator', 'Z10005'], ['Admin HSE', 'Z10001']].map(function (a) { return '<button class="tepi" data-aksi="demo" data-id="' + a[1] + '">' + a[0] + '</button>'; }).join('') + '</div>' : '') + '</section></div>';
  };

  /* Satu minggu bisa berisi sampai tiga materi, misalnya dari HSE dan dari pemberi kerja. Backend sebelum 1.19.0 hanya mengirim judul dan poster. */
  function materiDari(x) { return x.materi && x.materi.length ? x.materi : [{ judul: x.judul, poster: x.poster }]; }
  function kepalaMinggu(x) {
    var l = materiDari(x);
    return '<h1>Minggu ' + x.minggu + ': ' + (l.length > 1 ? l.length + ' materi' : esc(l[0].judul)) + '</h1>' + (l.length > 1 ? daftarMateri(l) : '');
  }
  function daftarMateri(l) { return '<ol class="l-materi">' + l.map(function (y) { return '<li>' + esc(y.judul) + '</li>'; }).join('') + '</ol>'; }
  function gambarMinggu(x) { var p = materiDari(x).map(function (y) { return posterAman(y.poster); }).filter(Boolean)[0]; return p ? '<img src="' + esc(p) + '" alt="">' : ''; }

  H.beranda = function () {
    if (!S.b) return umum().then(berandaUmum, function (e) { if (e.kode !== 'TIDAK_ADA') throw e; ke('status'); return null; });      // backend lama: halaman awal tetap Status
    var b = S.b, m = b.minggu, aktif = m.filter(function (x) { return x.keadaan === 'buka'; })[0], lulus = m.filter(function (x) { return x.keadaan === 'lulus'; }).length, sisa = m.length - lulus;
    return '<div class="wadah">' + (aktif ? '<section class="utama"><div><p class="tugas">Kerjakan sekarang</p>' + kepalaMinggu(aktif) +
      (aktif.hasil ? '<p>Hasil terakhir ' + aktif.hasil.benar + ' dari ' + aktif.hasil.jumlah + ' benar, belum lulus. Baca lagi materinya, lalu ulangi.</p>' : '') + (sisa > 1 ? '<p>Masih ada ' + sisa + ' minggu yang belum selesai. Minggu berikutnya terbuka setelah minggu ini lulus.</p>' : '') +
      '<a class="tombol besar oranye" href="#minggu-' + aktif.minggu + '">Baca materi</a></div>' + gambarMinggu(aktif) + '</section>'
      : '<section class="utama selesai"><div><h1>' + (m.length ? 'Semua evaluasi sudah lulus' : 'Belum ada materi yang dirilis') + '</h1><p>' + (m.length ? 'Materi minggu berikutnya muncul di sini setelah dirilis tim HSE.' : 'Materi pertama muncul di sini setelah dirilis tim HSE.') + '</p></div></section>') +
      (m.length ? '<h2>Safety Talk ' + b.tahun + '</h2><p class="hitung">' + lulus + ' dari ' + m.length + ' minggu lulus</p><ol class="jalur">' + m.slice().reverse().map(function (x) {
        var k = { lulus: ['cek', 'Lulus' + (x.hasil ? ', ' + x.hasil.benar + '/' + x.hasil.jumlah : '')], buka: ['panah', 'Kerjakan'], kunci: ['kunci', 'Evaluasi terkunci'] }[x.keadaan];
        return '<li class="' + x.keadaan + '"><a href="#minggu-' + x.minggu + '"><span class="tanda">' + ikon(k[0]) + '</span><span><small>Minggu ' + x.minggu + '</small><b>' + esc(x.judul) + '</b></span><em>' + k[1] + '</em></a></li>';
      }).join('') + '</ol>' : '') + '</div>';
  };

  function berandaUmum(d) {
    var m = d.minggu, x = m[m.length - 1];
    if (!x) return '<div class="wadah"><h1>Safety Talk ' + d.tahun + '</h1><p class="kosong">Materi pertama muncul di sini setelah dirilis tim HSE.</p></div>';
    return '<div class="wadah"><section class="utama"><div><p class="tugas">Materi terbaru</p>' + kepalaMinggu(x) + '<p>Materi bisa dibaca tanpa masuk. No ID dan PIN hanya diminta saat mengerjakan evaluasi.</p><a class="tombol besar oranye" href="#minggu-' + x.minggu + '">Baca materi</a></div>' + gambarMinggu(x) + '</section><h2>Safety Talk ' + d.tahun + '</h2><ol class="jalur">' +
      m.slice().reverse().map(function (y) { return '<li><a href="#minggu-' + y.minggu + '"><span class="tanda">' + ikon('panah') + '</span><span><small>Minggu ' + y.minggu + '</small><b>' + esc(y.judul) + '</b></span><em>Baca</em></a></li>'; }).join('') + '</ol></div>';
  }
  function cariMinggu(n) { return ((S.b || S.pub).minggu).filter(function (m) { return m.minggu === Number(n); })[0]; }

  H.minggu = function (n) {
    if (!S.b && !(S.cache['publik.beranda'] && S.pub)) return umum().then(function () { return H.minggu(n); }, function (e) { if (e.kode !== 'TIDAK_ADA') throw e; ke('masuk'); return null; });
    var x = cariMinggu(n); if (!x) { ke('beranda'); return null; }
    var l = materiDari(x), banyak = l.length > 1;
    return '<div class="wadah"><a class="balik" href="#beranda">' + ikon('kembali') + 'Semua minggu</a><div class="materi"><div class="m-judul"><p class="tugas">Minggu ' + x.minggu + '</p>' + (banyak ? '<h1>' + l.length + ' materi minggu ini</h1>' + daftarMateri(l) : '<h1>' + esc(l[0].judul) + '</h1>') + '</div><div class="m-poster">' + l.map(function (y, i) {
        var p = posterAman(y.poster);
        return (banyak ? '<section><h2>' + (i + 1) + '. ' + esc(y.judul) + '</h2>' : '') + (p ? '<button class="m-besar" data-aksi="perbesar" data-m="' + x.minggu + '" data-i="' + i + '"><img src="' + esc(p) + '" alt="Poster Safety Talk minggu ' + x.minggu + ': ' + esc(y.judul) + '"><span>' + ikon('besar') + 'Ketuk untuk memperbesar</span></button>' : '<p class="kosong">Poster belum diunggah.</p>') + (banyak ? '</section>' : '');
      }).join('') + '</div><aside>' +
      (x.keadaan === 'lulus' ? '<p class="kotak ya">Anda sudah lulus' + (x.hasil ? ' dengan ' + x.hasil.benar + ' dari ' + x.hasil.jumlah + ' jawaban benar' : '') + '.</p>'
        : x.keadaan === 'kunci' ? '<p class="kotak kunci">' + ikon('kunci') + '<span>Evaluasi masih terkunci. Selesaikan dulu evaluasi <a href="#minggu-' + x.tunggu + '">minggu ' + x.tunggu + '</a>. Materinya tetap boleh dibaca.</span></p>'
          : (x.hasil ? '<p class="kotak">Hasil terakhir ' + x.hasil.benar + ' dari ' + x.hasil.jumlah + ' benar. Belum lulus.</p>' : '') + '<p>Baca ' + (banyak ? 'semua ' : '') + 'poster sampai selesai, lalu kerjakan evaluasinya. Lulus bila minimal ' + (S.b || S.pub).batas + ' persen jawaban benar.</p><div class="m-mulai"><button class="tombol besar oranye" data-aksi="mulai" data-m="' + x.minggu + '">Mulai evaluasi</button></div>' + (S.b ? '' : '<p class="bantu">Evaluasi memerlukan No ID dan PIN.</p>')) +
      (x.video.length ? '<h2>Video tambahan</h2>' + x.video.map(function (v) {
        var y = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(v.url);
        return '<div class="video">' + (y && !API.demo ? '<iframe src="https://www.youtube-nocookie.com/embed/' + y[1] + '" title="' + esc(v.judul) + '" loading="lazy" allowfullscreen></iframe>' : '') + (/^https:\/\//.test(v.url) ? '<a href="' + esc(v.url) + '" target="_blank" rel="noopener">' + ikon('main') + esc(v.judul) + '</a>' : '') + '</div>';
      }).join('') : '') + '</aside></div></div>';
  };

  /* Poster selebar layar. Tombol mengubah ukurannya, dan poster digeser dengan jari atau roda tetikus. */
  function lihatPoster(n, i) {
    var x = cariMinggu(n), l = materiDari(x), y = l[i] || l[0]; S.zum = 1;
    dialog('Poster minggu ' + x.minggu + (l.length > 1 ? ', materi ' + (l.indexOf(y) + 1) : ''), '<div class="baris"><button class="tepi" data-aksi="zum" data-v="-1" aria-label="Perkecil">−</button><button class="tepi" data-aksi="zum" data-v="1" aria-label="Perbesar">+</button><span id="zInfo" role="status">100%</span></div><div class="p-gulir" tabindex="0" role="region" aria-label="Poster, bisa digeser"><img src="' + esc(posterAman(y.poster)) + '" alt="Poster Safety Talk minggu ' + x.minggu + ': ' + esc(y.judul) + '"></div>');
    $('#dialog').classList.add('penuh');
  }
  function zum(v) {
    var g = $('.p-gulir'), i = $('img', g), lama = S.zum, cx = (g.scrollLeft + g.clientWidth / 2) / g.scrollWidth, cy = (g.scrollTop + g.clientHeight / 2) / g.scrollHeight;
    S.zum = Math.max(1, Math.min(4, lama + v * 0.5)); i.style.width = S.zum * 100 + '%'; $('#zInfo').textContent = S.zum * 100 + '%';
    g.scrollLeft = cx * g.scrollWidth - g.clientWidth / 2; g.scrollTop = cy * g.scrollHeight - g.clientHeight / 2;      // titik tengah tetap di tempatnya
  }

  /* ---------- Evaluasi ---------- */
  function acak(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function idKirim() { var b = new Uint8Array(12); crypto.getRandomValues(b); return 'k-' + Array.from(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function siapkanSoal(l) { return acak(l).map(function (s) { return { id: s.id, tanya: s.tanya, bs: soalBS(s), opsi: (soalBS(s) ? function (x) { return x; } : acak)(s.opsi.map(function (o, i) { return [i, o]; })) }; }); }
  function mulai(btn, m) {
    if (!S.b) { S.tuju = m; ke('masuk'); return; }
    sibuk(btn, true, 'Menyiapkan soal…');
    API.panggil('evaluasi.mulai', { minggu: m }, true).then(function (d) {
      S.ujian = { minggu: d.minggu, judul: d.judul, minimal: d.minimal, ke: 0, jawaban: {}, kirimId: idKirim(), soal: siapkanSoal(d.soal) };
      simpan('ujian', S.ujian); ke('evaluasi');
    }).catch(function (e) { sibuk(btn, false); pesan(e.message, 'salah'); });
  }
  H.evaluasi = function () {
    var u = S.ujian = S.ujian || ambil('ujian'); if (!u) { ke('beranda'); return null; }
    if (u.hasil) return hasilUjian(u);
    var n = u.soal.length, isi = Object.keys(u.jawaban).length, akhir = u.ke === langkah(u) - 1, disaran = u.ke === n, s = u.soal[u.ke];
    return '<div class="ujian"><div class="u-atas"><p>' + (u.sop ? esc(u.judul) : 'Minggu ' + u.minggu) + '</p><p><b>' + (disaran ? 'Saran dan masukan' : 'Soal ' + (u.ke + 1) + ' dari ' + n) + '</b></p></div><div class="titik">' + u.soal.map(function (x, i) { return '<button data-aksi="lompat" data-i="' + i + '" aria-label="Soal ' + (i + 1) + (u.jawaban[x.id] !== undefined ? ', sudah dijawab' : ', belum dijawab') + '" class="' + (u.jawaban[x.id] !== undefined ? 'isi ' : '') + (i === u.ke ? 'kini' : '') + '"></button>'; }).join('') + (u.sop ? '' : '<button data-aksi="lompat" data-i="' + n + '" aria-label="Saran dan masukan" class="' + ((u.saran || '').trim() ? 'isi ' : '') + (disaran ? 'kini' : '') + '"></button>') + '</div>' +
      (disaran ? isianSaran(u) : '<fieldset><legend>' + esc(s.tanya) + '</legend>' + s.opsi.map(function (o, i) { return '<label class="opsi"><input type="radio" name="jwb" value="' + o[0] + '"' + (u.jawaban[s.id] === o[0] ? ' checked' : '') + '><span>' + (s.bs ? '✓✕'[i] : 'ABCDE'[i]) + '</span>' + esc(o[1]) + '</label>'; }).join('') + '</fieldset>') +
      '<div class="u-bawah"><button class="tepi" data-aksi="mundur"' + (u.ke ? '' : ' disabled') + '>Sebelumnya</button>' + (akhir ? '<button class="tombol oranye" data-aksi="kirim">Kirim jawaban</button>' : '<button class="tombol" data-aksi="maju">Berikutnya</button>') + '</div><p class="bantu" id="uInfo">' + isi + ' dari ' + n + ' soal terjawab. ' + syaratUjian(u) + '</p></div>';
  };
  /* Evaluasi Safety Talk punya satu halaman lagi setelah soal terakhir, yaitu saran pekerja. Kuis SOP tidak. */
  function langkah(u) { return u.soal.length + (u.sop ? 0 : 1); }
  function isianSaran(u) {
    return '<section class="u-saran"><h1>Saran dan Masukan Pekerja untuk Peningkatan Keselamatan Pertambangan</h1><p>Tulis bahaya yang Anda lihat, atau usul supaya pekerjaan lebih aman. Boleh dikosongkan, dan tidak memengaruhi nilai.</p>' +
      dikte('<label for="uSaran">Saran dan masukan (boleh kosong)<textarea id="uSaran" rows="5" maxlength="1000">' + esc(u.saran) + '</textarea></label>', 'Saran dan masukan') + '<p class="bantu">Admin HSE dapat melihat saran ini beserta nama dan departemen Anda.</p></section>';
  }
  function syaratUjian(u) { return u.sop ? 'Lulus bila semuanya benar.' : 'Lulus bila minimal ' + u.minimal + ' benar.'; }
  function hasilUjian(u) {
    if (u.sop) return '<div class="hasil ' + (u.hasil.lulus ? 'ya' : 'tidak') + '"><p class="angka">' + u.hasil.benar + '<small> dari ' + u.hasil.jumlah + ' benar</small></p><h1>' + (u.hasil.lulus ? 'Lulus kuis SOP' : 'Belum lulus kuis SOP') + '</h1><p>' + esc(u.judul) + '</p><p>' + (u.hasil.lulus ? 'Hasilnya sudah masuk ke progres Anda.' : 'Semua jawaban harus benar. Baca lagi SOP-nya, lalu ulangi kuis.') + '</p><div class="baris">' + (u.hasil.lulus ? '<a class="tombol besar oranye" href="#sop">Ke Buku saku SOP</a>' : '<a class="tombol besar oranye" href="#baca-' + esc(u.sop) + '">Baca lagi SOP</a>') + '</div></div>';
    var h = u.hasil, lanjut = S.b.minggu.filter(function (x) { return x.keadaan === 'buka'; })[0];
    return '<div class="hasil ' + (h.lulus ? 'ya' : 'tidak') + '"><p class="angka">' + h.benar + '<small> dari ' + h.jumlah + ' benar</small></p><h1>' + (h.lulus ? 'Lulus minggu ' + u.minggu : 'Belum lulus minggu ' + u.minggu) + '</h1><p>' +
      (h.lulus ? (lanjut ? 'Evaluasi minggu ' + lanjut.minggu + ' sekarang terbuka.' : 'Semua evaluasi yang dirilis sudah selesai.') : 'Perlu minimal ' + h.minimal + ' jawaban benar. Baca lagi posternya, lalu ulangi evaluasi.') + '</p>' + (h.saran === 'ya' ? '<p>Terima kasih, saran Anda sudah terkirim ke Admin HSE.</p>' : h.saran ? '<p class="kotak awas"><span>Saran Anda belum tersimpan karena server EduTW belum diperbarui. Sampaikan langsung ke Admin HSE.</span></p>' : '') + '<div class="baris">' +
      (h.lulus ? (lanjut ? '<a class="tombol besar oranye" href="#minggu-' + lanjut.minggu + '">Lanjut ke minggu ' + lanjut.minggu + '</a>' : '') + '<a class="tepi" href="#beranda">Ke halaman Belajar</a>' : '<a class="tombol besar oranye" href="#minggu-' + u.minggu + '">Baca lagi materinya</a>') + '</div></div>';
  }
  function kirim(btn) {
    var u = S.ujian, kosong = u.soal.findIndex(function (s) { return u.jawaban[s.id] === undefined; });
    if (kosong >= 0) { u.ke = kosong; gambar(); pesan('Soal nomor ' + (kosong + 1) + ' belum dijawab.', 'salah'); return; }
    sibuk(btn, true, 'Mengirim…');
    if (u.sop) { API.panggil('sop.kuis.kirim', { kode: u.sop, jawaban: u.jawaban, kirimId: u.kirimId }, true).then(function (d) { S.cache['sop.saya'] = { d: { isi: d.isi }, t: Date.now() }; delete S.cache['sop.progres']; u.hasil = d; simpan('ujian', null); gambar(); }).catch(function (e) { sibuk(btn, false); pesan(e.message + (e.kode === 'JARINGAN' ? ' Jawaban Anda masih tersimpan di layar ini.' : ''), 'salah'); }); return; }
    API.panggil('evaluasi.kirim', { minggu: u.minggu, jawaban: u.jawaban, saran: (u.saran || '').trim(), kirimId: u.kirimId }, true).then(function (d) {
      terapkan(d.beranda); S.cache = {}; u.hasil = { lulus: d.lulus, benar: d.benar, jumlah: d.jumlah, minimal: d.minimal, saran: d.saran ? 'ya' : /[a-z]/i.test(u.saran || '') ? 'gagal' : '' }; simpan('ujian', null); gambar();
    }).catch(function (e) { sibuk(btn, false); pesan(e.message + (e.kode === 'JARINGAN' ? ' Jawaban Anda masih tersimpan di layar ini.' : ''), 'salah'); });
  }

  /* ---------- Pengawas ---------- */
  H.tim = function () {
    if (!S.b.fitur.tim) return tunggu('Observasi', 'Menu ini aktif setelah admin menyalakannya di halaman Karyawan.');
    if (!luas() && S.b.fitur.sop && !paket('sop.daftar') && !S.luring) baca('sop.daftar').catch(function () { });      // disiapkan selagi ada sinyal
    return bacaLuring('tim.daftar', pm(S.fTim)).then(function (d) {
      var kepala = '<div class="wadah"><h1>Observasi</h1>' + (d.luring ? '<p class="kotak awas"><span><b>Sedang tanpa sinyal</b><br>Observasi tetap bisa diisi. Riwayat dan nilai tampil lagi saat sinyal kembali.</span></p>' : '') + (luas() ? '' : kotakPto(d)) + kotakTalk(d) + (!d.luring && S.b.fitur.sop ? '<h2>Belajar SOP</h2><div class="kotak"><span>Lihat siapa yang sudah membaca SOP dan lulus kuisnya, per departemen.</span><a class="tepi" href="#progres">Lihat progres</a></div>' : '');
      if (d.luring) return kepala + '</div>';
      if (!d.minggu.length || !d.orang.length) return kepala + '<p class="kosong">' + (d.orang.length ? 'Belum ada minggu yang dirilis.' : 'Belum ada karyawan lain yang terdaftar.') + '</p></div>';
      S.fTim = d.mingguIni; var f = S.fLuas = S.fLuas || { q: '', d: deptAwal(d.orang), s: 'isi' };
      return kepala + '<h2>Hasil evaluasi karyawan</h2><div class="saring">' + pilih('fLd', 'Departemen', [['', 'Semua departemen']].concat(deptDari(d.orang)), f.d) + pilih('fTim', 'Minggu', d.minggu.map(function (x) { return [x.minggu, 'Minggu ' + x.minggu + ', ' + x.judul]; }), d.mingguIni) +
        pilih('fLs', 'Tampilkan', [['isi', 'Sudah mengisi evaluasi'], ['belum', 'Belum Anda observasi'], ['semua', 'Semua karyawan']], f.s) + '<label for="fLq">Cari nama atau No ID<input id="fLq" type="search" value="' + esc(f.q) + '"></label></div><div id="hLuas"></div></div>';
    });
  };
  function barisTim(o, m) {
    var h = o.hasil[m], ob = o.observasi, isi = h && !h.kosong;
    return '<li><span><b>' + esc(o.nama) + '</b><small>' + esc(o.departemen + (o.jabatan ? ', ' + o.jabatan : '')) + '</small><small>' + (!h ? 'Belum wajib di minggu ini' : isi ? h.benar + ' dari ' + h.jumlah + ' benar, ' + (h.lulus ? 'lulus' : 'belum lulus') : 'Belum mengisi evaluasi') + '</small>' + ob.map(function (x) { return '<small class="obs">' + esc(x.waktu.slice(0, 10)) + ': ' + esc(x.pemahaman) + ', ' + esc(x.penerapan.toLowerCase()) + (x.catatan ? '. ' + esc(x.catatan) : '') + '</small>' + rinciTalk(x); }).join('') + '</span>' +
      (isi ? '<button class="tepi" data-aksi="observasi" data-id="' + esc(o.id) + '">' + (ob.length ? 'Observasi lagi' : 'Observasi') + '</button>' : '') + '</li>';
  }
  function deptDari(l) { return Array.from(new Set(l.map(function (o) { return o.departemen; }).filter(Boolean))).sort().map(function (x) { return [x, x]; }); }
  /* Pengawas mulai dari departemennya sendiri, bila ada karyawan lain di sana. Peran lain mulai dari semua departemen. */
  function deptAwal(l) { var t = function (x) { return String(x || '').trim().toUpperCase(); }, a = !luas() && l.filter(function (o) { return t(o.departemen) && t(o.departemen) === t(S.b.saya.departemen); })[0]; return a ? a.departemen : ''; }
  function isiLuas() {
    var w = $('#hLuas'), c = S.cache['tim.daftar']; if (!w || !c) return;
    var d = c.d, m = d.mingguIni, f = S.fLuas = { q: $('#fLq').value, d: $('#fLd').value, s: $('#fLs').value };
    var l = d.orang.filter(function (o) { var h = o.hasil[m], isi = h && !h.kosong; return (!f.d || o.departemen === f.d) && (f.s === 'semua' || isi && (f.s === 'isi' || !o.observasi.length)) && ketemu(o.nama + ' ' + o.id, f.q); });
    w.innerHTML = '<p class="hitung">' + l.length + ' karyawan</p>' + (l.length ? '<ul class="daftar">' + l.slice(0, 200).map(function (o) { return barisTim(o, m); }).join('') + '</ul>' + (l.length > 200 ? '<p class="bantu">Menampilkan 200 pertama. Pakai pencarian atau pilih departemen untuk yang lain.</p>' : '') : '<p class="kosong">Tidak ada yang cocok dengan pilihan ini.</p>');
  }

  /* ---------- Observasi Safety Talk: pertanyaan lisan ----------
     Server memilih soal untuk setiap orang dan minggu. Isian disimpan di HP per orang dan minggu, jadi berganti nama tidak menghapus isian. */
  function rinciTalk(x) {
    if (!x.tanya || !x.tanya.length && !x.contoh) return '';
    var bisa = x.tanya.filter(function (q) { return q.hasil === 'Bisa menjawab'; }).length;
    return '<details class="rinci"><summary>' + bisa + ' dari ' + x.tanya.length + ' pertanyaan bisa dijawab</summary>' + x.tanya.map(function (q) { return '<small class="obs"><b>' + (q.golden && !/golden/i.test(q.tanya) ? 'Golden rule: ' : '') + esc(q.tanya) + '</b>' + esc(q.hasil) + (q.catatan ? '. ' + esc(q.catatan) : '') + '</small>'; }).join('') + (x.contoh ? '<small class="obs"><b>Contoh penerapan</b>' + esc(x.contoh) + '</small>' : '') + '</details>';
  }
  function kotakTalk(d) {
    var t = d.talk, siap = !d.luring || paket('tim.talk'), kini = d.orang.length > 0, tunda = antrean().filter(function (x) { return x.o.jenis === 'talk'; });
    return '<h2>Observasi Safety Talk</h2>' + (tunda.length ? '<div class="kotak awas kel"><b>' + tunda.length + ' observasi belum terkirim</b><p>Tersimpan di HP ini. Terkirim sendiri saat ada sinyal dan EduTW terbuka.</p><ul class="daftar">' + tunda.map(function (x) { return '<li><span><b>' + esc(x.o.nama) + '</b><small>Minggu ' + x.o.minggu + ', ' + tgl(x.o.waktu.slice(0, 10)) + '</small>' + (x.galat ? '<small class="galat">' + esc(x.galat) + '</small>' : '') + '</span>' + (x.galat ? '<button class="tepi" data-aksi="benahiAntre" data-id="' + esc(x.o.kirimId) + '">Perbaiki</button>' : '') + '</li>'; }).join('') + '</ul></div>' : '') +
      (!t && !d.luring ? '<div class="kotak awas"><span><b>Pertanyaan observasi belum aktif</b><br>Backend di Apps Script belum diperbarui ke versi ' + API.backend + '.</span></div>'
        : '<div class="kotak' + (!d.luring && t.minimal && t.bulanIni >= t.minimal ? ' ya' : '') + '"><span>' + (d.luring ? (siap ? 'Observasi baru disimpan di HP dulu.' : 'Pertanyaannya belum tersimpan di HP ini. Buka Observasi sekali saat ada sinyal.') : 'Bulan ini: <b>' + t.bulanIni + '</b> ' + (t.minimal ? 'dari minimal ' + t.minimal + ' ' : '') + 'observasi') + '</span>' + (kini && siap ? '<a class="tombol" href="#talk">Mulai observasi</a>' : '') + '</div>');
  }
  function drafTalk() { if (!S.talk || S.talk.oleh !== S.b.saya.id) S.talk = ambilHP('talk_' + S.b.saya.id) || { oleh: S.b.saya.id, minggu: 0, karyawan: '', isi: {} }; return S.talk; }
  function simpanTalk() { var ok = simpanHP('talk_' + S.b.saya.id, S.talk); if (!ok && !S.penuh) { S.penuh = true; pesan('Penyimpanan HP penuh atau dilarang. Jangan tutup EduTW sebelum observasi terkirim.', 'salah'); } return ok; }
  function kunciTalk(tahun) { return tahun + '-' + S.talk.minggu + '|' + S.talk.karyawan; }
  H.talk = function () {
    if (!S.b.fitur.tim) return H.tim();
    var minta = pm(drafTalk().minggu || S.fTim);
    return bacaLuring('tim.talk', minta).then(function (d) {
      var t = drafTalk(), kepala = '<a class="balik" href="#tim">' + ikon('kembali') + 'Observasi</a>', lama = Object.keys(t.isi).map(function (k) { return t.isi[k]; }).filter(function (o) { return o.tahun === d.tahun; });
      /* Bila minggu yang diminta tidak bisa dimuat, hanya minggu yang tersimpan di HP yang bisa dipilih. */
      var ming = S.luring || !navigator.onLine || minta && minta.minggu !== d.mingguIni ? d.minggu : d.pilihan; t.minggu = d.mingguIni;
      if (!ming.length) return '<div class="wadah">' + kepala + '<h1>Observasi Safety Talk</h1><p class="kosong">Belum ada minggu yang dirilis.</p></div>';
      if (!ming.some(function (m) { return m.minggu === t.minggu; })) t.minggu = (ming.filter(function (m) { return m.minggu === Number(S.fTim); })[0] || ming[ming.length - 1]).minggu;
      var m = d.minggu.filter(function (x) { return x.minggu === t.minggu; })[0], orang = d.orang.filter(function (o) { return o.tanya[m.minggu]; });
      lama.forEach(function (o) { if (o.minggu === m.minggu && !orang.some(function (x) { return x.id === o.karyawan; })) orang.push({ id: o.karyawan, nama: o.nama, tanya: {} }); });
      var o = orang.filter(function (x) { return x.id === t.karyawan; })[0]; if (!o) t.karyawan = '';
      var dep = S.fTalkD === undefined ? deptAwal(orang) : S.fTalkD; if (o && dep && o.departemen !== dep) dep = o.departemen || ''; if (dep && !orang.some(function (x) { return x.departemen === dep; })) dep = ''; S.fTalkD = dep; var nama = dep ? orang.filter(function (x) { return x.departemen === dep; }) : orang;
      return '<div class="wadah">' + kepala + '<div class="judul-baris"><h1>Observasi Safety Talk</h1>' + (o ? '<button class="tepi" data-aksi="kosongkanTalk">Kosongkan</button>' : '') + '</div><p class="bantu" id="sinyal" role="status"></p><div class="dua rapat">' +
        pilih('tMinggu', 'Materi', ming.map(function (x) { return [x.minggu, 'Minggu ' + x.minggu + ', ' + x.judul]; }), m.minggu) + pilih('tDept', 'Departemen', [['', 'Semua departemen']].concat(deptDari(orang)), dep) + pilih('tOrang', 'Nama', [['', 'Pilih nama']].concat(nama.map(function (x) { return [x.id, x.nama]; })), t.karyawan) + '</div>' +
        (o ? formTalk(d, m, o) : '<p class="bantu">Hanya karyawan yang sudah mengisi evaluasi minggu ' + m.minggu + ' yang muncul di daftar nama.</p>') + '</div>';
    }).catch(function (e) { if (e.kode === 'TIDAK_ADA') throw new Error(galatSop(e)); throw e; });
  };
  function formTalk(d, m, o) {
    var k = kunciTalk(d.tahun), soal = {}, salah = {}, sama = function (l) { return l.map(function (x) { return [x, x]; }); };
    m.soal.forEach(function (s) { soal[s.id] = s; }); (o.tanya[m.minggu] || []).forEach(function (q) { salah[q.id] = q.salah; });
    var f = S.drafTalk = S.talk.isi[k] || { jenis: 'talk', oleh: S.b.saya.id, kirimId: idKirim(), tahun: d.tahun, minggu: m.minggu, karyawan: o.id, nama: o.nama, contoh: '', catatan: '', pemahaman: '', penerapan: '',
      tanya: o.tanya[m.minggu].map(function (q) { return { id: q.id, golden: q.golden, tanya: soal[q.id].tanya, opsi: soal[q.id].opsi, hasil: '', catatan: '' }; }) };
    return '<form id="fTalk" class="pto" novalidate><section><h2>Tanyakan langsung</h2>' + (m.buka ? '' : '<p class="kotak awas"><span>Kunci jawaban tampil setelah Anda sendiri lulus evaluasi minggu ' + m.minggu + '.</span></p>') +
      f.tanya.map(function (q, i) {
        var s = soal[q.id] || q, bs = soalBS(s);
        return '<fieldset class="soal"><legend>Pertanyaan ' + (i + 1) + (q.golden ? ' · Golden rule' : '') + '</legend><p class="t-tanya">' + (bs ? 'Benar atau salah: ' : '') + esc(s.tanya) + (bs ? ' Apa alasannya?' : '') + '</p>' + (salah[q.id] ? '<p class="bantu">Pernah salah di evaluasi.</p>' : '') + (s.jawab ? '<p class="t-kunci">Kunci: <b>' + esc(s.jawab) + '</b></p>' : '') +
          (bs ? '' : !s.opsi.length ? '<p class="bantu">Cocokkan jawabannya dengan golden rule yang berlaku di perusahaan.</p>' : '<details class="rinci"><summary>Pilihan jawaban di evaluasi</summary><ul>' + s.opsi.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>') +
          pil('h' + i, 'Hasil', sama(d.hasil), q.hasil) + dikte('<label for="t_c' + i + '">Jawaban karyawan (boleh kosong)<textarea id="t_c' + i + '" rows="2" maxlength="400">' + esc(q.catatan) + '</textarea></label>', 'Jawaban ' + (i + 1)) + '</fieldset>';
      }).join('') + pil('pemahaman', 'Pemahaman materi', sama(d.pemahaman), f.pemahaman) + '<p class="bantu">Terisi otomatis dari hasil di atas, dan bisa Anda ubah.</p></section>' +
      '<section><h2>Penerapan di pekerjaan</h2><p class="t-tanya">Bagaimana Anda menerapkan materi "' + esc(m.judul) + '" di pekerjaan Anda? Beri satu contoh.</p>' + dikte('<label for="t_contoh">Contoh dari karyawan (boleh kosong)<textarea id="t_contoh" rows="3" maxlength="500">' + esc(f.contoh) + '</textarea></label>', 'Contoh dari karyawan') +
      pil('penerapan', 'Penerapan yang Anda lihat di lapangan', sama(d.penerapan), f.penerapan) + dikte('<label for="t_catatan">Catatan ' + (luas() ? 'Anda' : 'pengawas') + ' (boleh kosong)<textarea id="t_catatan" rows="3" maxlength="500">' + esc(f.catatan) + '</textarea></label>', 'Catatan') + '</section><p class="galat" role="alert"></p><button class="tombol besar">Simpan observasi</button></form>';
  }
  function bacaTalk(el) {
    var f = S.drafTalk, r = function (n) { var x = $('#fTalk input[name=p_' + n + ']:checked'); return x ? x.value : ''; }, l = S.cache['tim.talk'].d;
    f.tanya.forEach(function (q, i) { q.hasil = r('h' + i); q.catatan = $('#t_c' + i).value; });
    if (el && el.name === 'p_pemahaman') f.manual = true;
    if (!f.manual && f.tanya.every(function (q) { return q.hasil; })) {
      var n = f.tanya.reduce(function (a, q) { return a + 2 - l.hasil.indexOf(q.hasil); }, 0) / (2 * f.tanya.length), usul = l.pemahaman[n === 1 ? 0 : n >= 0.5 ? 1 : 2];
      $$('#fTalk input[name=p_pemahaman]').forEach(function (x) { x.checked = x.value === usul; });
    }
    f.pemahaman = r('pemahaman'); f.penerapan = r('penerapan'); f.contoh = $('#t_contoh').value; f.catatan = $('#t_catatan').value;
    S.talk.isi[kunciTalk(f.tahun)] = f; simpanTalk();
  }

  /* ---------- Admin: target PTO per pengawas per bulan ---------- */
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function namaBulan(b) { return BULAN[Number(b.slice(5)) - 1] + ' ' + b.slice(0, 4); }
  function geserBulan(b, n) { var i = Number(b.slice(0, 4)) * 12 + Number(b.slice(5)) - 1 + n; return Math.floor(i / 12) + '-' + ('0' + (i % 12 + 1)).slice(-2); }
  function nilaiTarget(d, id) { return S.target && S.target[id] !== undefined ? S.target[id] : d.target[id] === undefined ? '' : String(d.target[id]); }
  H.target = function () {
    return baca('admin.target').then(function (d) {
      var b = S.fBulan = S.fBulan || d.bulan, l = [], i; for (i = 3; i >= -11; i--) l.push(geserBulan(d.bulan, i));
      return '<div class="wadah"><a class="balik" href="#pengaturan">' + ikon('kembali') + 'Pengaturan</a><h1>Target observasi pengawas</h1><p>Isi target PTO setiap pengawas untuk setiap bulan. Observasi Safety Talk selalu minimal ' + d.minimal + ' kali sebulan.</p><div class="saring">' + pilih('fBulan', 'Bulan', l.map(function (x) { return [x, namaBulan(x) + (x === d.bulan ? ' (bulan ini)' : '')]; }), b) + '</div>' +
        (d.pengawas.length ? '<div class="baris"><button class="tepi" data-aksi="salinTarget">Salin target ' + namaBulan(geserBulan(b, -1)) + '</button></div><ul class="daftar target">' + d.pengawas.map(function (p) {
          var k = b + '|' + p.id, t = nilaiTarget(d, k), n = d.pto[k] || 0, s = d.talk[k] || 0;
          return '<li><span><b>' + esc(p.nama) + '</b><small>' + esc(p.departemen + ', ' + p.id) + '</small><em class="cap" data-capaian="' + esc(k) + '"></em> <em class="cap ' + (s >= d.minimal ? 'ya' : 'belum') + '">Safety Talk ' + s + ' dari ' + d.minimal + '</em></span><label>Target PTO<input inputmode="numeric" maxlength="2" autocomplete="off" data-target="' + esc(k) + '" data-n="' + n + '" value="' + esc(t) + '" aria-label="Target PTO ' + esc(p.nama) + '"></label></li>';
        }).join('') + '</ul><p class="bantu">PTO yang dikembalikan penyetuju tidak dihitung sampai dikirim ulang.</p><button class="tombol besar" data-aksi="simpanTarget"></button>' : '<p class="kosong">Belum ada karyawan dengan peran pengawas.</p>') + '</div>';
    }).catch(function (e) { throw e.kode === 'TIDAK_ADA' ? new Error(galatSop(e)) : e; });
  };
  function ubahanTarget() { return Object.keys(S.target || {}).map(function (k) { return { bulan: k.slice(0, 7), pengawas: k.slice(8), pto: S.target[k] }; }); }
  function aturTarget() {
    $$('[data-target]').forEach(function (x) { var c = $('[data-capaian="' + x.dataset.target + '"]'), n = Number(x.dataset.n), v = x.value.trim(), ada = /^\d+$/.test(v); c.className = 'cap ' + (!ada ? 'draf' : n >= Number(v) ? 'ya' : 'belum'); c.textContent = 'PTO ' + n + (ada ? ' dari ' + Number(v) : ', target kosong'); });
    var b = $('[data-aksi=simpanTarget]'), n = ubahanTarget().length; if (b) { b.disabled = !n; b.textContent = n ? 'Simpan ' + n + ' target' : 'Simpan target'; }
  }
  function catatTarget(k, v) { var d = S.cache['admin.target'].d, asal = d.target[k] === undefined ? '' : String(d.target[k]); S.target = S.target || {}; if (v.trim() === asal) delete S.target[k]; else S.target[k] = v.trim(); }

  /* ---------- Observasi SOP: formulir PTO ---------- */
  function tgl(t) { return t.split('-').reverse().join('-'); }
  function capPto(o) { var s = { menunggu: ['Menunggu ' + o.penyetuju.nama, 'draf'], disetujui: ['Disetujui', 'ya'], dikembalikan: ['Dikembalikan', 'belum'] }[o.status] || ['', 'draf']; return '<em class="cap ' + s[1] + '">' + esc(s[0]) + '</em>'; }
  /* Komentar penyetuju. Tanpa waktu putusan berarti dikembalikan oleh sistem, jadi tidak perlu ditandai sudah dibaca. */
  function komentarPto(o) { return o.status === 'menunggu' || !o.penyetuju.catatan ? '' : (o.penyetuju.waktu ? 'Komentar ' + o.penyetuju.nama + ': ' : '') + o.penyetuju.catatan; }
  function jamPto(t) { return tgl(t.slice(0, 10)) + ' ' + t.slice(11, 16); }
  function dibacaPto(o, milik) { return !komentarPto(o) || !o.penyetuju.waktu ? '' : o.diterima ? (milik ? 'Anda baca ' : 'Dibaca pengawas ') + jamPto(o.diterima) : milik ? 'Komentar belum Anda baca' : 'Belum dibaca pengawas'; }
  function kotakKomentar(o, milik) {
    var k = komentarPto(o), b = dibacaPto(o, milik); if (!k) return '';
    return '<div class="kotak ' + (o.status === 'disetujui' ? 'ya' : 'awas') + ' layar"><span>' + (o.penyetuju.waktu ? '<b>Komentar ' + esc(o.penyetuju.nama) + '</b><br>' : '') + esc(o.penyetuju.catatan) + (b ? '<br><small>' + esc(b) + '</small>' : '') + '</span>' +
      (b && !o.diterima ? milik ? '<button class="tombol" data-aksi="terimaPto" data-id="' + esc(o.id) + '">Sudah saya baca</button>' : '<a class="tepi" target="_blank" rel="noopener" href="' + esc(waKomentar(o)) + '">Kabari pengawas lewat WhatsApp</a>' : '') + '</div>';
  }
  function barisPtoLama(o, siapa, milik) {
    var a = komentarPto(o), b = dibacaPto(o, milik);
    return '<li><span><b>' + esc((o.nomor ? o.nomor + ' ' : '') + o.judul) + '</b><small>' + tgl(o.tanggal) + ' ' + esc(o.waktu) + ', ' + esc(siapa) + '</small><small class="obs">' + (o.temuan.length ? o.temuan.length + ' tahapan dengan temuan' : 'Tidak ada penyimpangan') + '</small>' + (a ? '<small class="obs">' + esc(a) + '</small>' : '') + (b ? '<small>' + (o.diterima ? esc(b) : '<b>' + esc(b) + '</b>') + '</small>' : '') + capPto(o) + '</span><a class="tepi" href="#ptocetak-' + esc(o.id) + '">Lihat</a></li>';
  }
  function kotakPto(d) {
    var p = d.pto; if (!p) return '<div class="kotak awas"><span><b>Formulir observasi SOP belum aktif</b><br>Backend di Apps Script belum diperbarui ke versi ' + API.backend + '.</span></div>';
    var kini = d.orang.length > 0;
    var tunda = antrean().filter(function (x) { return x.o.jenis !== 'talk'; }), cukup = p.target !== '' && p.target !== undefined;
    return '<h2>Observasi SOP (PTO)</h2>' + (tunda.length ? '<div class="kotak awas kel"><b>' + tunda.length + ' formulir belum terkirim</b><p>Tersimpan di HP ini. Terkirim sendiri saat ada sinyal dan EduTW terbuka.</p><ul class="daftar">' + tunda.map(function (x) { return '<li><span><b>' + esc(x.o.judul) + '</b><small>' + tgl(x.o.tanggal) + ' ' + esc(x.o.waktu) + ', ' + esc(x.o.area) + '</small>' + (x.galat ? '<small class="galat">' + esc(x.galat) + '</small>' : '') + '</span>' + (x.galat ? '<button class="tepi" data-aksi="benahiAntre" data-id="' + esc(x.o.kirimId) + '">Perbaiki</button>' : '') + '</li>'; }).join('') + '</ul></div>' : '') + '<div class="kotak' + (cukup && p.bulanIni >= p.target ? ' ya' : '') + '"><span>' + (d.luring ? 'Formulir baru disimpan di HP dulu.' : 'Bulan ini: <b>' + p.bulanIni + '</b> ' + (cukup ? 'dari target ' + p.target + ' formulir' : 'formulir. Target bulan ini belum diisi admin.')) + (p.dikembalikan ? '<br><b>' + p.dikembalikan + ' formulir dikembalikan</b> dan perlu diperbaiki.' : '') + (p.komentarBaru ? '<br><b>' + p.komentarBaru + ' komentar atasan</b> belum Anda baca.' : '') + '</span>' + (kini ? '<a class="tombol" href="#pto">' + (drafPto() ? 'Lanjutkan formulir PTO' : 'Isi formulir PTO') + '</a>' : '') + '</div>' +
      (p.daftar.length ? '<details class="rinci" id="ptoLama"' + (p.dikembalikan || p.komentarBaru ? ' open' : '') + '><summary>Riwayat PTO Anda (' + p.jumlah + ')</summary><ul class="daftar">' + p.daftar.map(function (o) { return barisPtoLama(o, o.orang.map(function (x) { return x.nama; }).join(', '), true); }).join('') + '</ul>' + (p.jumlah > p.daftar.length ? '<p class="bantu">Hanya ' + p.daftar.length + ' terbaru yang tampil. Selebihnya ada di tab PTO di Google Sheets.</p>' : '') + '</details>' : '');
  }
  /* Isian yang belum dikirim disimpan di HP untuk setiap pengawas, supaya tidak hilang saat EduTW ditutup atau sesi berakhir. */
  function drafPto() { if (!S.pto || S.pto.oleh !== S.b.saya.id) S.pto = ambilHP('pto_' + S.b.saya.id); return S.pto; }
  function simpanDraf() { var ok = simpanHP('pto_' + S.b.saya.id, S.pto); if (!ok && !S.penuh) { S.penuh = true; pesan('Penyimpanan HP penuh atau dilarang. Jangan tutup EduTW sebelum formulir terkirim.', 'salah'); } return ok; }
  function ptoBaru() {
    var k = new Date(), dua = function (n) { return (n < 10 ? '0' : '') + n; };
    return { oleh: S.b.saya.id, kirimId: idKirim(), sop: null, judul: '', departemen: S.b.saya.departemen || '', area: '', tanggal: k.getFullYear() + '-' + dua(k.getMonth() + 1) + '-' + dua(k.getDate()), waktu: dua(k.getHours()) + ':' + dua(k.getMinutes()),
      diberitahu: '', pembanding: '', karyawan: [], adaTemuan: '', temuan: [{}], sesuai: '', usul: '', pemahaman: '', penerapan: '', komentar: '', penyetuju: '' };
  }
  var PTO_TEKS = ['judul', 'departemen', 'area', 'tanggal', 'waktu', 'usul', 'komentar', 'penyetuju'], PTO_PILIH = ['diberitahu', 'pembanding', 'adaTemuan', 'sesuai', 'pemahaman', 'penerapan'], PTO_KOLOM = [['uraian', 'Uraian tugas / tahapan'], ['temuan', 'Penyimpangan yang ditemukan'], ['sebab', 'Penyebab penyimpangan'], ['saran', 'Saran perbaikan / peningkatan']];
  function bacaPto() {
    var o = S.pto; PTO_TEKS.forEach(function (n) { o[n] = $('#p_' + n).value; });
    PTO_PILIH.forEach(function (n) { var x = $('#fPto input[name=p_' + n + ']:checked'); o[n] = x ? x.value : ''; });
    o.karyawan = $$('#fPto [data-pto-orang]:checked').map(function (x) { return x.value; });
    o.temuan = $$('#pBaris fieldset').map(function (f) { var b = {}; PTO_KOLOM.forEach(function (k) { b[k[0]] = $('[data-k=' + k[0] + ']', f).value; }); return b; });
    simpanDraf();
  }
  function barisPto() {
    var l = S.pto.temuan;
    return l.map(function (b, i) { return '<fieldset class="soal"><legend>Tahapan ' + (i + 1) + '</legend><div class="p-kolom">' + PTO_KOLOM.map(function (k, j) { return dikte('<label>' + k[1] + (j > 1 ? ' (boleh kosong)' : '') + '<textarea rows="3" maxlength="400" data-k="' + k[0] + '">' + esc(b[k[0]] || '') + '</textarea></label>', k[1] + ', tahapan ' + (i + 1)); }).join('') + '</div>' + (l.length > 1 ? '<button type="button" class="polos merah" data-aksi="hapusTahap" data-i="' + i + '">Hapus tahapan ' + (i + 1) + '</button>' : '') + '</fieldset>'; }).join('') +
      (l.length < S.cache['tim.daftar'].d.pto.maksBaris ? '<button type="button" class="tepi" data-aksi="tambahTahap">' + ikon('tambah') + 'Tambah tahapan</button>' : '');
  }
  function sopPto() { return S.b.fitur.sop && S.cache['sop.daftar'] ? S.cache['sop.daftar'].d.sop : []; }
  /* Daftar pilihan di bawah kolom judul. Judul yang tidak ada di Buku saku SOP tetap boleh ditulis sendiri, misalnya WI atau JSA. */
  function isiSopPto() {
    var w = $('#pSop'), o = S.pto, l = sopPto(), q = o.judul.trim(), pas = o.sop && l.filter(function (s) { return s.nomor === o.sop.nomor && s.bagian === o.sop.bagian; })[0];
    if (pas) { var m = masaSop(pas); w.innerHTML = '<p class="bantu">Dari Buku saku SOP, bagian ' + esc(pas.bagian) + (m.ket ? ', ' + m.ket : '') + '.' + (pas.tautan ? ' <a href="' + esc(pas.tautan) + '" target="_blank" rel="noopener">Buka SOP</a>' : '') + '</p>' + (m.st === 'habis' ? '<p class="kotak awas"><span>Masa berlaku SOP ini sudah habis. Pastikan prosedur yang dibawa ke lapangan masih berlaku.</span></p>' : ''); return; }
    var c = q.length > 1 ? l.map(function (s, i) { return [s, i]; }).filter(function (x) { return ketemu(x[0].nomor + ' ' + x[0].judul, q); }) : [];
    w.innerHTML = c.length ? '<ul class="p-sop">' + c.slice(0, 8).map(function (x) { return '<li><button type="button" data-aksi="pilihSopPto" data-i="' + x[1] + '"><b>' + esc(x[0].judul) + '</b><small>' + esc(x[0].nomor + ', ' + x[0].bagian) + '</small></button></li>'; }).join('') + '</ul>' + (c.length > 8 ? '<p class="bantu">' + (c.length - 8) + ' SOP lain juga cocok. Ketik lebih lengkap.</p>' : '') : l.length && q.length > 1 ? '<p class="bantu">Tidak ada di Buku saku SOP. Judul dicatat seperti yang Anda tulis.</p>' : '';
  }
  function pil(n, j, l, nilai) { return '<fieldset class="pil"><legend>' + j + '</legend>' + l.map(function (x) { return '<label><input type="radio" name="p_' + n + '" value="' + esc(x[0]) + '"' + (x[0] === nilai ? ' checked' : '') + '><span>' + esc(x[1]) + '</span></label>'; }).join('') + '</fieldset>'; }
  /* Yang sudah dipilih selalu tampil di atas, walaupun departemennya berbeda dengan yang sedang dibuka. */
  function orangPto() {
    var ada = function (t) { return S.pto.karyawan.indexOf(t.id) >= 0; }, l = S.ptoTim.filter(ada).concat(S.ptoTim.filter(function (t) { return !ada(t) && S.fPtoD && t.departemen === S.fPtoD; }));
    return l.length ? l.map(function (t) { return '<li><label class="cek"><input type="checkbox" data-pto-orang value="' + esc(t.id) + '"' + (ada(t) ? ' checked' : '') + '><span>' + esc(t.nama) + '<small>' + esc([t.id, t.departemen, t.jabatan].filter(Boolean).join(', ')) + '</small></span></label></li>'; }).join('') : '<li class="bantu">Pilih departemen untuk melihat nama karyawan.</li>';
  }
  function aturPto() {
    var ada = S.pto.adaTemuan === 'ada', maks = S.cache['tim.daftar'].d.pto.maksOrang, n = S.pto.karyawan.length;
    $('#pBaris').hidden = !ada; $('#pOrang').textContent = n + ' dipilih, maksimal ' + maks; $$('#fPto [data-pto-orang]').forEach(function (x) { x.disabled = !x.checked && n >= maks; });
  }
  H.pto = function () {
    if (!S.b.fitur.tim) return H.tim();
    return Promise.all([bacaLuring('tim.daftar'), S.b.fitur.sop ? bacaLuring('sop.daftar').catch(function (e) { if (e.kode === 'LOGIN') throw e; return null; }) : null]).then(function (r) {
      var d = r[0], tim = d.orang.slice(); ((drafPto() || {}).asal || []).forEach(function (x) { if (!tim.some(function (t) { return t.id === x.id; })) tim.push(x); }); S.ptoTim = tim; if (!d.pto || !tim.length) { ke('tim'); return null; }
      var o = drafPto() || (S.pto = ptoBaru()), input = function (n, j, x) { return '<label for="p_' + n + '">' + j + '<input id="p_' + n + '" value="' + esc(o[n]) + '" ' + (x || 'maxlength="150"') + '></label>'; }, area = function (n, j) { return dikte('<label for="p_' + n + '">' + j + '<textarea id="p_' + n + '" rows="3" maxlength="500">' + esc(o[n]) + '</textarea></label>', j.replace(' (boleh kosong)', '')); }, ya = [['ya', 'Ya'], ['tidak', 'Tidak']], setuju = function () { var l = [], h = TUJUAN.map(function (t) { var x = d.pto.penyetuju[t[0]].filter(function (k) { return k.id !== S.b.saya.id; }); l = l.concat(x); return x.length ? '<optgroup label="' + t[1] + '">' + x.map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === o.penyetuju ? ' selected' : '') + '>' + esc(k.nama + ' (' + k.departemen + ')') + '</option>'; }).join('') + '</optgroup>' : ''; }).join(''); return '<label for="p_penyetuju">Koordinator/Superintendent<select id="p_penyetuju"><option value="">' + (l.length ? 'Pilih satu nama' : 'Belum ditetapkan admin') + '</option>' + h + '</select></label>'; }, sama = function (l) { return l.map(function (x) { return [x, x]; }); };
      o.karyawan = o.karyawan.filter(function (id) { return tim.some(function (t) { return t.id === id; }); });
      return '<div class="wadah lebar"><a class="balik" href="#tim">' + ikon('kembali') + 'Observasi</a><div class="judul-baris"><h1>Observasi Tugas Terencana (PTO)</h1><button class="tepi" data-aksi="kosongkanPto">Kosongkan</button></div><p class="bantu" id="sinyal" role="status"></p><form id="fPto" class="pto" novalidate>' +
        '<section><h2>Prosedur dan lokasi</h2><div class="p-judul"><label for="p_judul">Judul prosedur<input id="p_judul" autocomplete="off" maxlength="300" placeholder="' + (S.b.fitur.sop ? 'Cari nomor atau judul SOP' : 'Tulis nomor dan judul SOP') + '" value="' + esc(o.judul) + '"></label><div id="pSop"></div></div>' +
        '<div class="dua rapat">' + input('departemen', 'Departemen') + dikte(input('area', 'Area observasi'), 'Area observasi') + input('tanggal', 'Tanggal', 'type="date"') + input('waktu', 'Waktu', 'type="time"') + '</div><div class="dua">' +
        pil('diberitahu', 'Apakah pekerja diberitahu sebelumnya?', ya, o.diberitahu) + pil('pembanding', 'PTO pembanding', [['', 'Bukan pembanding'], ['A', 'Crew A'], ['B', 'Crew B'], ['C', 'Crew C']], o.pembanding) + '</div></section>' +
        '<section><h2>Yang diobservasi</h2><p class="bantu" id="pOrang"></p><div class="centang">' + pilih('pDept', 'Departemen karyawan', [['', 'Pilih departemen']].concat(deptDari(tim)), S.fPtoD === undefined ? S.fPtoD = deptAwal(tim) : S.fPtoD) + '<ul class="p-orang" id="pTim">' + orangPto() + '</ul></div></section>' +
        '<section><h2>Hasil observasi</h2>' + pil('adaTemuan', 'Ada penyimpangan, tindakan tidak aman, atau peluang perbaikan?', [['ada', 'Ada'], ['tidak', 'Tidak ada']], o.adaTemuan) + '<div id="pBaris"><p class="bantu">Isi hanya tahapan yang ada temuannya.</p>' + barisPto() + '</div></section>' +
        '<section><h2>Wawancara setelah tugas selesai</h2>' + pil('sesuai', 'Apakah tahapan di prosedur masih sesuai dengan kondisi saat ini?', ya, o.sesuai) + area('usul', 'Usul pekerja untuk perbaikan prosedur (boleh kosong)') + '<div class="dua">' + pil('pemahaman', 'Pemahaman SOP', sama(d.pemahaman), o.pemahaman) + pil('penerapan', 'Penerapan di lapangan', sama(d.penerapan), o.penerapan) + '</div></section>' +
        '<section><h2>Komentar dan persetujuan</h2>' + area('komentar', 'Komentar (boleh kosong)') + setuju() + '<p class="bantu">Bila dikembalikan, Anda bisa memperbaikinya dan mengirim ulang.</p></section>' +
        '<p class="galat" role="alert"></p><button class="tombol besar">Kirim formulir PTO</button></form></div>';
    });
  };
  /* Lembar dengan susunan formulir FRMb_006. Pengawas dan penyetuju memakai catatan waktu EduTW, pekerja tanda tangan di kertas. */
  H.ptocetak = function () {
    if (!S.b.fitur.tim) return H.tim();
    return Promise.all([S.b.saya.peran === 'pengawas' ? baca('tim.daftar') : null, S.b.penyetuju ? baca('pto.masuk') : null]).then(function (r) {
      var id = location.hash.slice(10), sama = function (x) { return x.id === id; }, giliran = r[1] && r[1].menunggu.filter(sama)[0], milik = r[0] && r[0].pto && r[0].pto.daftar.filter(sama)[0], o = giliran || milik || r[1] && r[1].selesai.filter(sama)[0], asal = milik ? ['tim', 'Observasi'] : ['persetujuan', 'Persetujuan PTO']; if (!o) { ke(r[0] ? 'tim' : 'persetujuan'); return null; }
      var dw = function (a, b) { return a + ' / <i>' + b + '</i>'; }, br = o.temuan.length ? o.temuan.slice() : [{ uraian: 'Tidak ditemukan penyimpangan.' }], og = o.orang.slice(), coret = function (l, x) { return l.map(function (y) { return y === x ? '<b>' + y + '</b>' : '<s>' + y + '</s>'; }).join(' / '); };
      while (br.length < 7) br.push({}); while (og.length < 4) og.push(null);
      var kom = ['Pemahaman SOP: ' + o.pemahaman + '. Penerapan di lapangan: ' + o.penerapan + '.', 'Tahapan di prosedur ' + (o.sesuai === 'ya' ? 'masih sesuai' : 'tidak sesuai lagi') + ' dengan kondisi saat ini.', o.usul && 'Usul pekerja: ' + o.usul, o.komentar, o.penyetuju.catatan && 'Penyetuju: ' + o.penyetuju.catatan].filter(Boolean);
      var ttd = function (j, x, n, t) { return '<tr' + (x ? '' : ' class="l-kosong"') + '>' + (n ? '<th rowspan="' + n + '">' + j + '</th>' : '') + '<td>' + (x ? esc(x.nama + (x.id ? ' (' + x.id + ')' : '')) : '') + '</td><td>' + (t || '') + '</td>'; };
      return '<div class="wadah lebar"><div class="judul-baris layar"><a class="balik" href="#' + asal[0] + '">' + ikon('kembali') + asal[1] + '</a><div class="baris">' + capPto(o) + (milik && o.status === 'dikembalikan' ? '<button class="tombol" data-aksi="perbaikiPto" data-id="' + esc(o.id) + '">Perbaiki</button>' : '') + (milik && o.status === 'menunggu' ? '<a class="tombol" target="_blank" rel="noopener" href="' + esc(waPto(o)) + '">Beri tahu lewat WhatsApp</a>' : '') + '<button class="tepi" data-aksi="cetak">Cetak atau simpan PDF</button></div></div>' + kotakKomentar(o, !!milik) +
        (giliran ? '<form id="fPutus" class="layar" novalidate data-id="' + esc(o.id) + '" data-dikirim="' + esc(o.dikirim) + '">' + dikte('<label for="ptCat">Komentar untuk pengawas (wajib)<textarea id="ptCat" rows="3" maxlength="500" required></textarea></label>', 'Komentar untuk pengawas') + '<p class="bantu">Komentar wajib diisi, baik disetujui maupun dikembalikan. Pengawas membacanya di menu Observasi, dan komentar ini ikut tercetak di lembar PTO.</p><p class="galat" role="alert"></p><div class="baris"><button class="tombol" value="ya">Setujui</button><button class="tepi" value="tidak">Kembalikan ke pengawas</button></div></form>' : '') + '<div class="gulir"><article class="lembar"><header><b>PRIMA NIRBHAYA MSE 2.06</b><span>Form</span></header><h1>' + dw('Observasi Tugas Terencana', 'Planned Task Observation') + '</h1>' +
        '<table class="l-atas"><tr><th>' + dw('Judul prosedur', 'Procedure title') + '</th><td colspan="3">' + esc((o.nomor ? o.nomor + ' ' : '') + o.judul) + '</td></tr><tr><th>Departemen</th><td>' + esc(o.departemen) + '</td><th>' + dw('Area observasi', 'Observation area') + '</th><td>' + esc(o.area) + '</td></tr><tr><th>' + dw('Tanggal', 'Date') + '</th><td>' + tgl(o.tanggal) + '</td><th>' + dw('Waktu', 'Time') + '</th><td>' + esc(o.waktu) + '</td></tr><tr><th>' + dw('Apakah Pekerja Diberitahu Sebelumnya', 'Was Worker Notified in Advance') + '</th><td>' + coret(['Ya', 'Tidak'], o.diberitahu === 'ya' ? 'Ya' : 'Tidak') + '</td><th>' + dw('PTO pembanding', 'Peer review') + '</th><td>' + (o.pembanding ? 'Crew ' + coret(['A', 'B', 'C'], o.pembanding) : 'Tidak') + '</td></tr></table>' +
        '<table class="l-isi"><thead><tr><th>No.</th><th>' + dw('Uraian Tugas / tahapan*', 'Description of Task / Step*') + '</th><th>' + dw('Penyimpangan yang Ditemukan selama Observasi', 'Deviations Observed during Task Observation') + '</th><th>' + dw('Penyebab penyimpangan', 'Deviation Causes') + '</th><th>' + dw('Saran Perbaikan/Peningkatan', 'Corrective/Improvement Suggestion') + '</th></tr></thead><tbody>' + br.map(function (b, i) { return '<tr' + (b.uraian ? '' : ' class="l-kosong"') + '><td>' + (b.temuan ? i + 1 : '') + '</td>' + PTO_KOLOM.map(function (k) { return '<td' + (b[k[0]] ? ' data-l="' + k[1] + '"' : '') + '>' + esc(b[k[0]] || '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' +
        '<p class="l-ket">* ' + dw('Hanya isikan tugas/tahapan bila ditemukan penyimpangan/peluang perbaikan/tindakan tidak aman', 'Only task/step with deviation/improvement chance/unsafe act') + '</p>' +
        '<table class="l-ttd"><thead><tr><th></th><th>Name &amp; ID</th><th>' + dw('Tanda tangan', 'Signature') + '</th><th>' + dw('Komentar', 'Comments') + '</th></tr></thead><tbody>' + ttd(dw('Yang Mengobservasi', 'Observer'), o.pengawas, 1, 'Dikirim lewat EduTW<br>' + jamPto(o.dikirim)) + '<td rowspan="6" class="l-kom">' + kom.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</td></tr>' + og.map(function (x, i) { return ttd(dw('Yang Diobservasi', 'Person Observed'), x, i ? 0 : 4) + '</tr>'; }).join('') + ttd('Koordinator/<br>Superintendent', o.penyetuju, 1, o.status === 'disetujui' ? 'Disetujui di EduTW<br>' + jamPto(o.penyetuju.waktu) : '') + '</tr></tbody></table>' +
        '<footer>Diisi di EduTW dengan susunan formulir HSE_KPC_KPC_MSE2.06_DOC_FRMb_006 versi 2.0.</footer></article></div></div>';
    });
  };
  /* Tanpa nomor tujuan: WhatsApp menampilkan daftar kontak, dan pengawas memilih sendiri penerimanya. */
  function waPto(o) { return 'https://wa.me/?text=' + encodeURIComponent('Yth. ' + o.penyetuju.nama + ', ada formulir PTO yang menunggu persetujuan Anda.\n\nProsedur: ' + (o.nomor ? o.nomor + ' ' : '') + o.judul + '\nArea: ' + o.area + '\nTanggal: ' + tgl(o.tanggal) + ' ' + o.waktu + '\nPengawas: ' + o.pengawas.nama + '\n\nBuka EduTW: ' + location.href.split('#')[0] + '#persetujuan'); }
  function waKomentar(o) { return 'https://wa.me/?text=' + encodeURIComponent('Yth. ' + o.pengawas.nama + ', formulir PTO Anda ' + (o.status === 'disetujui' ? 'disetujui' : 'dikembalikan untuk diperbaiki') + '.\n\nProsedur: ' + (o.nomor ? o.nomor + ' ' : '') + o.judul + '\nTanggal: ' + tgl(o.tanggal) + ' ' + o.waktu + '\nKomentar ' + o.penyetuju.nama + ': ' + o.penyetuju.catatan + '\n\nBuka EduTW: ' + location.href.split('#')[0] + '#ptocetak-' + o.id); }
  H.persetujuan = function () {
    if (!S.b.fitur.tim || !S.b.penyetuju) { ke('beranda'); return null; }
    return baca('pto.masuk').then(function (d) {
      var l = function (x) { return '<ul class="daftar">' + x.map(function (o) { return barisPtoLama(o, 'oleh ' + o.pengawas.nama); }).join('') + '</ul>'; };
      return '<div class="wadah"><h1>Persetujuan PTO</h1><h2>Menunggu Anda (' + d.menunggu.length + ')</h2>' + (d.menunggu.length ? l(d.menunggu) : '<p class="kosong">Tidak ada formulir yang menunggu persetujuan Anda.</p>') + (d.selesai.length ? '<h2>Sudah Anda proses</h2>' + l(d.selesai) : '') + '</div>';
    });
  };
  /* Admin menetapkan siapa saja yang bisa dipilih pengawas sebagai penyetuju. */
  var TUJUAN = [['superintendent', 'Superintendent'], ['koordinator', 'Koordinator']];
  H.penyetuju = function () {
    return baca('admin.penyetuju').then(function (d) {
      if (!S.setuju) { S.setuju = { email: Object.assign({}, d.email) }; TUJUAN.forEach(function (t) { S.setuju[t[0]] = d.penyetuju[t[0]].map(function (x) { return x.id; }); }); }
      return '<div class="wadah"><a class="balik" href="#pengaturan">' + ikon('kembali') + 'Pengaturan</a><h1>Penyetuju formulir PTO</h1><p>Saat mengirim formulir, pengawas memilih satu nama dari daftar ini. Satu persetujuan sudah cukup, dari Superintendent atau koordinator.</p><div class="dua">' + TUJUAN.map(function (t) { return '<section><h2>' + t[1] + '</h2><div class="s-orang" id="sT' + t[0] + '"></div><label for="sQ' + t[0] + '">Tambah orang<input id="sQ' + t[0] + '" data-setuju="' + t[0] + '" type="search" autocomplete="off" placeholder="Cari nama atau No ID"></label><div id="sL' + t[0] + '"></div></section>'; }).join('') + '</div><p class="bantu">Penyetuju perlu punya PIN. Email dipakai untuk memberi tahu bila ada formulir baru, dan boleh kosong. Bila seseorang dilepas, formulir yang masih menunggu orang itu dikembalikan ke pengawasnya.</p><button class="tombol besar" data-aksi="simpanSetuju">Simpan penyetuju</button></div>';
    }).catch(function (e) { throw new Error(galatSop(e)); });
  };
  function isiSetuju(cari) {
    var d = S.cache['admin.penyetuju'].d, per = {}; d.orang.forEach(function (o) { per[o.id] = o; });
    TUJUAN.forEach(function (x) {
      var t = x[0], q = $('#sQ' + t).value, l = q.trim().length > 1 ? d.orang.filter(function (o) { return S.setuju.superintendent.concat(S.setuju.koordinator).indexOf(o.id) < 0 && ketemu(o.nama + ' ' + o.id, q); }) : [];
      if (!cari) $('#sT' + t).innerHTML = S.setuju[t].map(function (id) { var o = per[id] || { nama: id, pin: true }; return '<div><label>' + esc(o.nama) + (o.pin ? '' : ' (belum punya PIN)') + '<input type="email" maxlength="120" placeholder="Email (boleh kosong)" data-email="' + esc(id) + '" value="' + esc(S.setuju.email[id] || '') + '"></label><button type="button" class="polos merah" data-aksi="lepasSetuju" data-t="' + t + '" data-id="' + esc(id) + '" aria-label="Lepas ' + esc(o.nama) + '">' + ikon('silang') + '</button></div>'; }).join('') || '<span class="bantu">Belum ada.</span>';
      $('#sL' + t).innerHTML = l.length ? '<ul class="p-sop">' + l.slice(0, 8).map(function (o) { return '<li><button type="button" data-aksi="tambahSetuju" data-t="' + t + '" data-id="' + esc(o.id) + '"><b>' + esc(o.nama) + '</b><small>' + esc([o.id, o.departemen, o.jabatan].filter(Boolean).join(', ')) + '</small></button></li>'; }).join('') + '</ul>' : q.trim().length > 1 ? '<p class="bantu">Tidak ada yang cocok.</p>' : '';
    });
  }
  function tunggu(j, t) { return '<div class="wadah"><h1>' + j + '</h1><p class="kosong">' + t + '</p><div class="baris"><a class="tepi" href="#beranda">Kembali ke Belajar</a></div></div>'; }

  /* ---------- Buku saku SOP ---------- */
  H.sop = function () {
    if (!S.b && !(S.cache['publik.beranda'] && S.pub)) return umum().then(function () { return H.sop(); }, function (e) { throw e.kode === 'TIDAK_ADA' ? new Error(galatSop(e)) : e; });
    var buka = (S.b || S.pub).fitur.sop, admin = !!S.b && S.b.saya.peran === 'admin', unggah = '<button class="' + (buka ? 'tepi' : 'tombol') + '" data-aksi="unggahSop">' + ikon('unggah') + 'Unggah Register SOP</button>';
    if (!buka) return admin ? '<div class="wadah"><h1>Buku saku SOP</h1><p class="kosong">Belum ada daftar SOP. Unggah file Register SOP untuk membuka menu ini bagi semua karyawan.</p><div class="baris">' + unggah + '</div></div>' : tunggu('Buku saku SOP', 'Menu ini aktif setelah daftar SOP tersedia.');
    return baca('sop.daftar').then(function (d) { return S.b && d.sop.some(function (x) { return x.kuis; }) ? baca('sop.saya').then(function () { return d; }, function (e) { if (e.kode === 'LOGIN') throw e; return d; }) : d; }).then(function (d) {
      var f = S.fSop = S.fSop || { b: '', q: '', m: '' }, bag = bagianSop(d.sop); if (bag.indexOf(f.b) < 0) f.b = '';
      var ada = d.sop.some(function (s) { return s.berlaku; }); if (!ada) f.m = '';
      return '<div class="wadah"><div class="judul-baris"><h1>Buku saku SOP</h1>' + (admin ? '<div class="baris"><a class="tepi" href="#soalsop">Soal kuis</a><a class="tepi" href="#progres">Progres karyawan</a>' + unggah + '<button class="tepi" data-aksi="cariDrive">Cari di Drive</button><button class="tepi" data-aksi="unggahTautan">' + ikon('unggah') + 'Unggah tautan</button></div>' : '') + '</div><div class="saring"><label for="fSq">Cari nomor atau judul<input id="fSq" type="search" placeholder="Contoh: tanggap darurat" value="' + esc(f.q) + '"></label>' +
        pilih('fSb', 'Bagian', [['', 'Semua bagian']].concat(bag.map(function (x) { return [x, x]; })), f.b) + (ada ? pilih('fSm', 'Masa berlaku', [['', 'Semua SOP'], ['habis', 'Sudah habis'], ['segera', 'Akan habis dalam 30 hari'], ['ya', 'Berlaku'], ['tanpa', 'Tanpa tanggal']], f.m) : '') + '</div><div id="hSop"></div></div>';
    });
  };
  function bagianSop(l) { return Array.from(new Set(l.map(function (s) { return s.bagian; }))); }
  /* Keadaan masa berlaku menurut tanggal hari ini. Pada tanggal terakhirnya SOP masih berlaku. */
  function masaSop(s) {
    var c = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s.berlaku || ''); if (!c) return { st: 'tanpa' };
    var k = new Date(), sisa = Math.round((Date.UTC(+c[1], c[2] - 1, +c[3]) - Date.UTC(k.getFullYear(), k.getMonth(), k.getDate())) / 864e5), tgl = c[3] + '-' + c[2] + '-' + c[1];
    return sisa < 0 ? { st: 'habis', cap: 'Sudah habis', ket: 'berlaku sampai ' + tgl } : sisa <= 30 ? { st: 'segera', cap: sisa ? 'Sisa ' + sisa + ' hari' : 'Hari terakhir', ket: 'sampai ' + tgl } : { st: 'ya', cap: 'Berlaku', ket: 'sampai ' + tgl };
  }
  function hitungMasa(l) { var n = { habis: 0, segera: 0, ya: 0, tanpa: 0 }; l.forEach(function (s) { n[masaSop(s).st]++; }); return n; }
  function teksMasa(n) { return [n.habis ? n.habis + ' sudah habis' : '', n.segera ? n.segera + ' akan habis' : ''].filter(String).join(', '); }
  /* Bagian milik karyawan sendiri tampil paling atas dan langsung terbuka. Saat mencari, semua bagian yang cocok terbuka. */
  function isiSop() {
    var c = S.cache['sop.daftar'], w = $('#hSop'); if (!c || !w) return;
    var f = S.fSop = { b: $('#fSb').value, q: $('#fSq').value, m: $('#fSm') ? $('#fSm').value : '' }, kata = f.q.trim(), dep = (S.b ? S.b.saya.departemen : '').trim().toUpperCase();
    var l = c.d.sop.filter(function (s) { return (!f.b || s.bagian === f.b) && (!f.m || masaSop(s).st === f.m) && ketemu(s.nomor + ' ' + s.judul, kata); });
    var isi = l.filter(function (s) { return s.tautan; }).length;
    var milik = function (b) { return b.toUpperCase() === dep; }, bag = bagianSop(l); bag = bag.filter(milik).concat(bag.filter(function (b) { return !milik(b); }));
    var n = hitungMasa(l), masa = teksMasa(n);
    w.innerHTML = '<p class="hitung">' + l.length + ' SOP' + (l.length < c.d.sop.length ? ' dari ' + c.d.sop.length : '') + (isi ? '. ' + isi + ' bisa dibuka, ketuk judulnya.' : '') + '</p>' + ringkasKuis(c.d.sop) + (masa ? '<div class="kotak awas"><span><b>Masa berlaku SOP</b><br>' + masa + (n.segera ? ' dalam 30 hari' : '') + '.</span></div>' : '') + (l.length ? bag.map(function (b) {
      var x = l.filter(function (s) { return s.bagian === b; }), mb = teksMasa(hitungMasa(x));
      return '<details class="sop"' + (kata.length || f.b || f.m || milik(b) || bag.length === 1 ? ' open' : '') + '><summary><b>' + esc(b) + '</b><small>' + x.length + ' SOP' + (milik(b) ? ', departemen Anda' : '') + (mb ? ', ' + mb : '') + '</small></summary><ul class="daftar">' + x.map(function (s) { var g = masaSop(s), t = '<span><b>' + esc(s.judul) + '</b><small>' + esc(s.nomor) + '</small>' + capKuis(s) + (g.cap ? '<span class="masa"><i class="cap ' + { habis: 'habis', segera: 'belum', ya: 'ya' }[g.st] + '">' + g.cap + '</i>' + g.ket + '</span>' : '') + '</span>'; return s.kuis ? '<li><a class="buka" href="#baca-' + esc(s.kode) + '">' + t + ikon('panah') + '</a></li>' : /^https:\/\//.test(s.tautan || '') ? '<li><a class="buka" href="' + esc(s.tautan) + '" target="_blank" rel="noopener">' + t + ikon('panah') + '</a></li>' : '<li>' + t + '</li>'; }).join('') + '</ul></details>';
    }).join('') : '<p class="kosong">Tidak ada SOP yang cocok. Coba kata lain atau pilih semua bagian.</p>');
  }
  function formSop() {
    dialog('Unggah Register SOP', '<p>Pilih file Register SOP (.xlsm atau .xlsx). EduTW membaca semua tab yang terlihat. Nama tab menjadi bagiannya, dan tab tersembunyi dilewati.</p><p class="bantu">Setiap SOP ditulis dalam satu sel, nomor lalu judul. Contoh: TW/HSE/SOP/001 Tanggap darurat.</p><p class="bantu">Untuk menandai SOP yang kedaluwarsa, tambahkan kolom berjudul <b>Masa berlaku</b> di setiap tab, lalu isi tanggal terakhirnya, misalnya 31-12-2027. Kolom ini boleh tidak ada.</p><label class="tepi berkas">' + ikon('unggah') + 'Pilih file<input id="sFile" type="file" accept=".xlsm,.xlsx"></label><div id="uHasil"></div>');
  }
  function periksaSop(p) {
    var w = $('#uHasil'), info; S.unggahSop = null; w.innerHTML = '<p class="tunggu">Memeriksa Register SOP…</p>';
    p.then(function (l) { info = BacaTabel.sop(l); if (!info.data.length) throw new Error('Tidak ada SOP yang terbaca. Pastikan isinya seperti "TW/HSE/SOP/001 Tanggap darurat".'); return API.panggil('admin.sop.periksa', { baris: info.data }, true); }).then(function (h) {
      if (info.kolom && h.tanggalHapus === undefined) { var lama = new Error(); lama.kode = 'TIDAK_ADA'; throw lama; }      // backend lama tidak mengenal masa berlaku
      var buang = {}; h.salah.forEach(function (x) { buang[x.data.urut] = 1; });
      var baik = info.data.filter(function (x, i) { return !buang[i + 1]; }), per = {}, nomor = {}; S.unggahSop = baik;
      baik.forEach(function (s) { per[s.bagian] = (per[s.bagian] || 0) + 1; var n = nomor[s.nomor.toUpperCase()] = nomor[s.nomor.toUpperCase()] || []; n.push(s); });
      var kembar = Object.keys(nomor).filter(function (n) { return nomor[n].length > 1; }), daftar = function (j, t, l) { return l.length ? '<details class="rinci"><summary>' + j + '</summary><p class="bantu">' + t + '</p><ul class="salah">' + l.slice(0, 100).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>' : ''; };
      var n = hitungMasa(baik), adaTgl = n.habis + n.segera + n.ya, berubah = h.baru + h.berubah + h.hilang.length, satu = function (s) { return s.bagian + ': ' + s.nomor + ' ' + s.judul; };
      w.innerHTML = '<div class="kotak ya"><span><b>' + baik.length + ' SOP terbaca</b><br>' + Object.keys(per).map(function (b) { return esc(b) + ' ' + per[b]; }).join(', ') + '.<br>' + h.baru + ' baru, ' + h.berubah + ' berubah, ' + h.tetap + ' tetap.' + (info.kolom ? '<br>' + adaTgl + ' punya masa berlaku' + (teksMasa(n) ? ': ' + teksMasa(n) + (n.segera ? ' dalam 30 hari' : '') : '') + '.' : '') + '</span></div>' +
        (h.tanggalHapus ? '<div class="kotak awas"><span><b>' + h.tanggalHapus + ' masa berlaku akan dikosongkan</b><br>SOP ini punya tanggal di EduTW, tetapi sel tanggalnya kosong di file.</span></div>' : '') +
        daftar(info.salahTgl.length + ' tanggal tidak terbaca', 'SOP tetap disimpan, tetapi tanggal ini tidak. Tulis seperti 31-12-2027, lalu unggah lagi.', info.salahTgl.map(function (x) { return satu(x.sop) + ': ' + x.teks; })) +
        daftar(n.habis + ' SOP sudah habis masa berlakunya', 'SOP ini tetap tampil dengan tanda Sudah habis.', baik.filter(function (s) { return masaSop(s).st === 'habis'; }).map(function (s) { return satu(s) + ', ' + masaSop(s).ket; })) +
        (h.hilang.length ? '<div class="kotak awas"><span><b>' + h.hilang.length + ' SOP lama akan disembunyikan</b><br>SOP ini tidak ada di file yang baru. Batalkan bila file yang dipilih belum lengkap.</span></div>' + daftar('Lihat yang disembunyikan', 'Datanya tetap tersimpan di Google Sheets.', h.hilang.map(satu)) : '') +
        daftar(kembar.length + ' nomor dipakai di lebih dari satu bagian', 'Semuanya tetap ditampilkan di bagiannya masing-masing.', kembar.map(function (n) { return nomor[n][0].nomor + ': ' + nomor[n].map(function (s) { return s.judul + ' (' + s.bagian + ')'; }).join(' / '); })) +
        daftar(info.lewat.length + ' baris dilewati karena bukan SOP', 'Nomornya tidak memuat /SOP/.', info.lewat.map(function (x) { return x.bagian + ': ' + x.teks; })) +
        daftar(h.salah.length + ' baris perlu diperbaiki', 'Baris ini tidak ikut disimpan.', h.salah.map(function (x) { return satu(x.data) + '. ' + x.pesan + '.'; })) +
        '<button class="tombol besar" data-aksi="simpanSop">' + (berubah || !S.b.fitur.sop ? 'Simpan ' + baik.length + ' SOP' : 'Simpan ulang') + '</button>';
    }).catch(function (e) { w.innerHTML = '<p class="galat">' + esc(galatSop(e)) + '</p>'; });
  }
  function formCari() {
    dialog('Cari file SOP di Drive', '<p>EduTW mencocokkan nama file di Google Drive dengan nomor dan judul SOP. File hanya dibaca, tidak diubah atau dipindahkan.</p><form id="fCari"><label for="cFolder">Tautan folder SOP (boleh kosong)<input id="cFolder" type="url" placeholder="https://drive.google.com/drive/folders/…"></label><p class="bantu">Isi bila semua SOP ada di satu folder, supaya lebih cepat dan tepat. Bila kosong, semua file PDF dan Word di Drive milik akun EduTW diperiksa.</p><p class="galat" role="alert"></p><button class="tombol besar">Mulai cari</button></form><div id="uHasil"></div>');
  }
  function cariDrive(folder) {
    var w = $('#uHasil'), berkas = [], n = 0, tanda = S.cariKe = (S.cariKe || 0) + 1;
    var maju = function (lanjut) {
      if (tanda !== S.cariKe || !w.isConnected) return Promise.reject(new Error('Pencarian dihentikan.'));
      w.innerHTML = '<p class="tunggu">Mencari di Drive… ' + n + ' file diperiksa. Jangan tutup jendela ini.</p>';
      return API.panggil('admin.sop.cari', { folder: folder, lanjut: lanjut }, true).then(function (r) { berkas = berkas.concat(r.berkas); n += r.diperiksa; return r.lanjut ? maju(r.lanjut) : null; });
    };
    return maju(null).then(function () { hasilCari(berkas, n); });
  }
  /* Satu SOP cocok bila tepat satu file yang pasti, dan tidak ada calon lain. Selain itu admin yang memilih. */
  function hasilCari(berkas, n) {
    var per = {}, dilihat = {}, sop = S.cache['sop.daftar'].d.sop, k = S.cari = { cocok: [], pilih: [], tidak: [] };
    berkas.forEach(function (f) { f.sop.forEach(function (c) { if (dilihat[c.id + f.url]) return; dilihat[c.id + f.url] = 1; (per[c.id] = per[c.id] || []).push({ nama: f.nama, url: f.url, pasti: c.pasti, alasan: c.alasan }); }); });
    var pakai = {}; sop.forEach(function (s) { (per[(s.bagian + '|' + s.nomor).toUpperCase()] || []).forEach(function (c) { if (c.pasti) pakai[c.url] = (pakai[c.url] || 0) + 1; }); });
    sop.forEach(function (s) {
      var c = per[(s.bagian + '|' + s.nomor).toUpperCase()] || [], o = { s: s, c: c };
      if (!c.length) k.tidak.push(o); else if (c.length === 1 && c[0].pasti && pakai[c[0].url] === 1) k.cocok.push(o); else k.pilih.push(o);
    });
    var nama = function (o) { return '<b>' + esc(o.s.judul) + '</b><small>' + esc(o.s.bagian + ': ' + o.s.nomor) + '</small>'; };
    $('#uHasil').innerHTML = '<div class="kotak ya"><span><b>' + k.cocok.length + ' SOP cocok</b><br>' + k.pilih.length + ' perlu Anda pilih, ' + k.tidak.length + ' tidak ketemu. ' + n + ' file diperiksa.</span></div>' +
      (k.cocok.length ? '<details class="rinci"><summary>Lihat yang cocok</summary><ul class="cari">' + k.cocok.map(function (o) { return '<li>' + nama(o) + tautFile(o.c[0]) + '</li>'; }).join('') + '</ul></details>' : '') +
      (k.pilih.length ? '<details class="rinci"><summary>' + k.pilih.length + ' SOP perlu dipilih</summary><p class="bantu">Yang tidak dipilih tidak disimpan.</p><ul class="cari">' + k.pilih.map(function (o, i) {
        return '<li>' + nama(o) + o.c.map(function (c, j) { return '<div class="calon"><label><input type="radio" name="c' + i + '" value="' + j + '"><span>Pakai</span></label><span>' + tautFile(c) + '<small>' + esc(c.alasan || 'Lebih dari satu file cocok') + '</small></span></div>'; }).join('') + '</li>'; }).join('') + '</ul></details>' : '') +
      (k.tidak.length ? '<details class="rinci"><summary>' + k.tidak.length + ' SOP tidak ketemu</summary><ul class="cari">' + k.tidak.map(function (o) { return '<li>' + nama(o) + '</li>'; }).join('') + '</ul></details>' : '') +
      '<div class="baris">' + (k.cocok.length + k.pilih.length ? '<button class="tombol" data-aksi="simpanCari">Simpan tautan</button>' : '') + '<button class="tepi" data-aksi="csvCari">Unduh daftar CSV</button></div>';
  }
  function tautFile(c) { return '<a href="' + esc(/^https:\/\//.test(c.url) ? c.url : '#') + '" target="_blank" rel="noopener">' + esc(c.nama) + '</a>'; }
  function pilihanCari() {
    var l = S.cari.cocok.map(function (o) { return { o: o, url: o.c[0].url, st: 'Cocok' }; });
    S.cari.pilih.forEach(function (o, i) { var r = $('input[name=c' + i + ']:checked'); l.push({ o: o, url: r ? o.c[Number(r.value)].url : '', st: r ? 'Dipilih admin' : 'Perlu dipilih' }); });
    return l.concat(S.cari.tidak.map(function (o) { return { o: o, url: '', st: 'Tidak ketemu' }; }));
  }
  function csvCari() {
    var q = function (v) { v = String(v); return '"' + (/^[=+\-@]/.test(v) ? "'" + v : v).replace(/"/g, '""') + '"'; };
    var t = '\uFEFF' + [['Bagian', 'Nomor', 'Judul', 'Status', 'Tautan', 'Calon file']].concat(pilihanCari().map(function (x) { return [x.o.s.bagian, x.o.s.nomor, x.o.s.judul, x.st, x.url, x.url ? '' : x.o.c.map(function (c) { return c.nama + ' ' + c.url; }).join(' | ')]; })).map(function (r) { return r.map(q).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = 'Tautan SOP.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function kirimTautan(b, baris) {
    sibuk(b, true); API.panggil('admin.sop.tautan.simpan', { baris: baris }, true).then(function (d) { isiCache('sop.daftar', d); tutup(); gambar(); pesan(d.sop.filter(function (s) { return s.tautan; }).length + ' SOP bisa dibuka.'); }).catch(function (e) { sibuk(b, false); pesan(galatSop(e), 'salah'); });
  }
  function formTautan() {
    dialog('Unggah tautan SOP', '<p>Pilih file daftar tautan (.csv atau .xlsx) yang punya kolom Bagian, Nomor, dan Tautan. SOP dicocokkan dari bagian dan nomornya.</p><p class="bantu">Baris tanpa tautan dilewati. Pastikan karyawan punya izin melihat file di Drive.</p><label class="tepi berkas">' + ikon('unggah') + 'Pilih file<input id="tFile" type="file" accept=".csv,.xlsx"></label><div id="uHasil"></div>');
  }
  function periksaTautan(p) {
    var w = $('#uHasil'), data; S.unggahTautan = null; w.innerHTML = '<p class="tunggu">Memeriksa tautan…</p>';
    p.then(function (l) { data = BacaTabel.tautan(l); if (!data.length) throw new Error('Tidak ada tautan yang terbaca. Pastikan baris judulnya memuat Bagian, Nomor, dan Tautan.'); return API.panggil('admin.sop.tautan.periksa', { baris: data }, true); }).then(function (h) {
      var kunci = function (x) { return (x.bagian + '|' + x.nomor).toUpperCase(); }, buang = {}; h.salah.forEach(function (x) { buang[kunci(x)] = 1; });
      S.unggahTautan = data.filter(function (x) { return x.tautan && !buang[kunci(x)]; });      // nomor ganda dibuang semuanya, supaya tidak menebak
      w.innerHTML = '<div class="kotak ya"><span><b>' + S.unggahTautan.length + ' tautan siap dipakai</b><br>' + h.tetap + ' sudah tersimpan. ' + h.kosong + ' SOP belum punya tautan.</span></div>' +
        (h.salah.length ? '<details class="rinci" open><summary>' + h.salah.length + ' baris tidak disimpan</summary><ul class="salah">' + h.salah.slice(0, 100).map(function (x) { return '<li>' + esc(x.bagian + ': ' + x.nomor + '. ' + x.pesan + '.') + '</li>'; }).join('') + '</ul></details>' : '') +
        (S.unggahTautan.length ? '<button class="tombol besar" data-aksi="simpanTautan">Simpan ' + S.unggahTautan.length + ' tautan</button>' : '');
    }).catch(function (e) { w.innerHTML = '<p class="galat">' + esc(galatSop(e)) + '</p>'; });
  }
  function galatSop(e) { return e.kode === 'TIDAK_ADA' ? 'Backend di Apps Script belum diperbarui ke versi ' + API.backend + '.' : e.message; }

  /* ---------- Kuis SOP: karyawan ---------- */
  function progresSaya(s) { var c = S.b && S.cache['sop.saya'], x = c && c.d.isi[s.kode]; return !x ? '' : x[2] === s.versi ? 'lulus' : x[2] ? 'ulang' : x[1] ? 'baca' : ''; }
  function capKuis(s) { if (!s.kuis) return ''; var k = { lulus: ['ya', 'Lulus kuis'], ulang: ['belum', 'Isi SOP berubah, ulangi kuis'], baca: ['belum', 'Kuis belum lulus'], '': ['draf', 'Ada kuis'] }[progresSaya(s)]; return '<em class="cap ' + k[0] + '">' + k[1] + '</em>'; }
  function ringkasKuis(l) {
    var k = l.filter(function (s) { return s.kuis; }); if (!k.length) return '';
    if (!S.b) return '<p class="bantu">' + k.length + ' SOP punya kuis. Masuk untuk mengerjakannya.</p>';
    var n = k.filter(function (s) { return progresSaya(s) === 'lulus'; }).length; return '<div class="kotak' + (n === k.length ? ' ya' : '') + '"><span>Anda lulus kuis <b>' + n + '</b> dari ' + k.length + ' SOP yang punya kuis.</span></div>';
  }
  H.baca = function (kode) {
    if (!S.b && !(S.cache['publik.beranda'] && S.pub)) return umum().then(function () { return H.baca(kode); });
    return Promise.all([baca('sop.daftar'), S.b ? baca('sop.saya') : null]).then(function (r) {
      var s = r[0].sop.filter(function (x) { return kode && x.kode === kode && x.kuis; })[0]; if (!s) { ke('sop'); return null; }
      var g = masaSop(s), st = progresSaya(s), x = S.b && r[1].isi[s.kode], file = /^https:\/\//.test(s.tautan || '');
      return '<div class="wadah"><a class="balik" href="#sop">' + ikon('kembali') + 'Buku saku SOP</a><div><p class="tugas">' + esc(s.nomor) + '</p><h1>' + esc(s.judul) + '</h1></div>' +
        (g.st === 'habis' ? '<p class="kotak awas"><span>Masa berlaku SOP ini sudah habis. Tanyakan versi terbarunya ke atasan Anda.</span></p>' : '') +
        (st === 'lulus' ? '<p class="kotak ya"><span>Anda lulus kuis SOP ini pada ' + tgl(x[3]) + '.</span></p>' : st === 'ulang' ? '<p class="kotak awas"><span>SOP ini diperbarui setelah Anda lulus. Baca lagi, lalu ulangi kuisnya.</span></p>' : '') +
        '<h2>1. Baca SOP</h2>' + (file ? '<p>SOP terbuka di Google Drive. Setelah selesai membaca, kembali ke halaman ini.</p><div class="baris"><a class="tombol besar" href="' + esc(s.tautan) + '" target="_blank" rel="noopener">Buka SOP</a></div>' : '<p>File SOP belum ditautkan. Minta SOP-nya ke atasan Anda.</p>') +
        '<h2>2. Kerjakan kuis</h2><p>' + s.kuis + ' soal. Lulus bila semuanya benar. Bila ada yang salah, baca lagi SOP-nya lalu ulangi.</p>' +
        (S.b ? '<label class="cek"><input type="checkbox" id="sBaca"> Saya sudah membaca SOP ini sampai selesai</label><div class="baris"><button class="tombol besar oranye" id="sMulai" data-aksi="mulaiKuis" data-k="' + esc(s.kode) + '" disabled>' + (st === 'lulus' ? 'Ulangi kuis' : 'Mulai kuis') + '</button></div>' : '<p class="bantu">Kuis memerlukan No ID dan PIN.</p><div class="baris"><button class="tombol besar oranye" data-aksi="masukKuis" data-k="' + esc(s.kode) + '">Masuk untuk mulai kuis</button></div>') + '</div>';
    });
  };
  function mulaiKuis(b) {
    sibuk(b, true, 'Menyiapkan soal…');
    API.panggil('sop.baca', { kode: b.dataset.k, dibaca: $('#sBaca').checked }, true).then(function (d) {
      delete S.cache['sop.saya']; S.ujian = { sop: d.kode, judul: d.judul, ke: 0, jawaban: {}, kirimId: idKirim(), soal: siapkanSoal(d.soal) }; simpan('ujian', S.ujian); ke('evaluasi');
    }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); });
  }

  /* ---------- Progres SOP per departemen: pengawas dan admin ---------- */
  H.progres = function () {
    return baca('sop.progres').catch(function (e) { throw e.kode === 'TIDAK_ADA' ? new Error(galatSop(e)) : e; }).then(function (d) {
      var kepala = '<div class="wadah lebar"><a class="balik" href="#' + (pengamat() ? 'tim' : 'sop') + '">' + ikon('kembali') + (pengamat() ? 'Observasi' : 'Buku saku SOP') + '</a><h1>Progres SOP</h1>';
      if (!d.sop.length) return kepala + '<p class="kosong">Belum ada SOP yang punya kuis. Progres muncul setelah admin menerbitkan soalnya.</p></div>';
      var f = S.fProg = S.fProg || { d: deptAwal(d.orang), b: '', q: '', s: '' };
      return kepala + '<p>Yang dihitung hanya SOP yang sudah punya kuis. Lulus berarti semua jawabannya benar.</p><div class="saring">' + pilih('fGd', 'Departemen', [['', 'Semua departemen']].concat(deptDari(d.orang)), f.d) + pilih('fGb', 'SOP bagian', [['', 'Semua bagian']].concat(bagianSop(d.sop).map(function (x) { return [x, x]; })), f.b) +
        pilih('fGs', 'Tampilkan', [['', 'Semua karyawan'], ['belum', 'Belum lulus semua'], ['nol', 'Belum mulai']], f.s) + '<label for="fGq">Cari nama atau No ID<input id="fGq" type="search" value="' + esc(f.q) + '"></label></div><div id="hProg"></div></div>';
    });
  };
  function isiProgres() {
    var w = $('#hProg'), c = S.cache['sop.progres']; if (!w || !c) return;
    var d = c.d, f = S.fProg = { d: $('#fGd').value, b: $('#fGb').value, s: $('#fGs').value, q: $('#fGq').value }, pakai = {}, n = 0; d.sop.forEach(function (s, i) { if (!f.b || s.bagian === f.b) { pakai[i] = 1; n++; } });
    var l = d.orang.filter(function (o) { return (!f.d || o.departemen === f.d) && ketemu(o.nama + ' ' + o.id, f.q); }).map(function (o) { var ada = function (i) { return pakai[i]; }; return { o: o, l: o.lulus.filter(ada), b: o.baca.filter(ada) }; });
    var total = l.reduce(function (a, x) { return a + x.l.length; }, 0), persen = l.length && n ? Math.floor(total / (l.length * n) * 100) : 0;
    var t = l.filter(function (x) { return !f.s || (f.s === 'nol' ? !x.l.length && !x.b.length : x.l.length < n); });
    var judul = function (i) { return '<li>' + esc(d.sop[i].judul) + ' <small>' + esc(d.sop[i].nomor) + '</small></li>'; };
    w.innerHTML = '<div class="ringkas"><p><strong>' + persen + '%</strong> kuis SOP sudah lulus</p><div class="batang"><i style="width:' + persen + '%"></i></div></div><p class="hitung">' + t.length + ' karyawan, ' + n + ' SOP</p>' + (t.length ? '<ul class="daftar">' + t.slice(0, 200).map(function (x) {
      var sisa = Object.keys(pakai).map(Number).filter(function (i) { return x.l.indexOf(i) < 0 && x.b.indexOf(i) < 0; });
      return '<li><span><b>' + esc(x.o.nama) + '</b><small>' + esc(x.o.id + ', ' + x.o.departemen) + '</small><details class="rinci"><summary>Lihat SOP</summary>' + [['Lulus kuis', x.l], ['Sudah dibaca, kuis belum lulus', x.b], ['Belum dibaca', sisa]].map(function (y) { return y[1].length ? '<p><b>' + y[0] + ' (' + y[1].length + ')</b></p><ul class="titik-sop">' + y[1].slice(0, 100).map(judul).join('') + '</ul>' : ''; }).join('') + '</details></span><em class="cap ' + (x.l.length === n ? 'ya' : x.l.length || x.b.length ? 'belum' : 'draf') + '">' + x.l.length + ' dari ' + n + '</em></li>';
    }).join('') + '</ul>' + (t.length > 200 ? '<p class="bantu">Menampilkan 200 pertama. Pilih departemen atau pakai pencarian untuk yang lain.</p>' : '') : '<p class="kosong">Tidak ada yang cocok dengan pilihan ini.</p>');
  }

  /* ---------- Admin: menyusun soal kuis SOP ---------- */
  H.soalsop = function () {
    return baca('admin.soalsop').catch(function (e) { throw e.kode === 'TIDAK_ADA' ? new Error(galatSop(e)) : e; }).then(function (d) {
      var f = S.fSoal = S.fSoal || { b: bagianSop(d.sop)[0] || '', s: '' };
      return '<div class="wadah"><a class="balik" href="#sop">' + ikon('kembali') + 'Buku saku SOP</a><h1>Soal kuis SOP</h1><p>Soal dibuat sekali untuk setiap SOP, lalu disimpan. Karyawan baru bisa mengerjakannya setelah Anda memeriksa dan menerbitkannya.</p>' +
        (d.ai.kunci ? '' : '<div class="kotak awas"><span><b>Gemini belum tersambung</b><br>Isi kuncinya supaya soal bisa dibuat otomatis. Soal tetap bisa ditulis sendiri.</span><a class="tepi" href="#ai">Pengaturan AI</a></div>') +
        '<div class="saring">' + pilih('fQb', 'Bagian', bagianSop(d.sop).map(function (x) { return [x, x]; }), f.b) + pilih('fQs', 'Tampilkan', [['', 'Semua SOP'], ['draf', 'Perlu diperiksa'], ['terbit', 'Sudah terbit'], ['kosong', 'Belum ada soal'], ['file', 'Belum ada file']], f.s) + '</div><div id="hSoal"></div></div>';
    });
  };
  function kosongSoal(s) { return !s.terbit && !s.draf; }
  function isiSoalSop() {
    var w = $('#hSoal'), c = S.cache['admin.soalsop']; if (!w || !c) return;
    var d = c.d, f = S.fSoal = { b: $('#fQb').value, s: $('#fQs').value }, bag = d.sop.filter(function (s) { return s.bagian === f.b; }), antri = bag.filter(function (s) { return kosongSoal(s) && s.tautan; }), B = S.buat, hit = function (uji) { return bag.filter(uji).length; };
    var l = bag.filter(function (s) { return !f.s || (f.s === 'draf' ? s.draf : f.s === 'terbit' ? s.terbit : f.s === 'file' ? !s.tautan : kosongSoal(s)); });
    w.innerHTML = '<p class="hitung">' + hit(function (s) { return s.terbit; }) + ' terbit, ' + hit(function (s) { return s.draf; }) + ' perlu diperiksa, ' + hit(kosongSoal) + ' belum ada soal</p>' +
      (B ? '<div class="kotak kel" role="status"><b>' + (B.jalan ? 'Membuat soal ' + Math.min(B.ke + 1, B.antri.length) + ' dari ' + B.antri.length : 'Selesai: ' + B.jadi + ' SOP mendapat soal') + '</b>' + (B.jalan ? '<div class="batang"><i style="width:' + Math.round(B.ke / B.antri.length * 100) + '%"></i></div><p>Jangan tutup EduTW. Yang sudah jadi tetap tersimpan.</p>' : B.jadi ? '<p>Buka setiap SOP di bawah untuk memeriksa soalnya.</p>' : '') +
        (B.gagal.length ? '<ul class="salah">' + B.gagal.map(function (x) { return '<li><b>' + esc(x.judul) + '</b>: ' + esc(x.pesan) + '</li>'; }).join('') + '</ul>' : '') + '<div class="baris"><button class="tepi" data-aksi="' + (B.jalan ? 'hentiBuat' : 'tutupBuat') + '">' + (B.jalan ? 'Berhenti setelah ini' : 'Tutup') + '</button></div></div>'
        : d.ai.kunci && antri.length ? '<div class="kotak"><span><b>' + antri.length + ' SOP ' + esc(f.b) + ' siap dibuatkan soal</b><br>Yang sudah punya soal dilewati, jadi kredit tidak terpotong dua kali.</span><button class="tombol" data-aksi="buatSemua">Buat soal</button></div>' : '') +
      (l.length ? '<ul class="daftar">' + l.map(function (s) {
        return '<li><span><b>' + esc(s.judul) + '</b><small>' + esc(s.nomor) + '</small>' + (s.draf ? '<em class="cap belum">Draf ' + s.draf + ' soal, perlu diperiksa</em> ' : '') + (s.terbit ? '<em class="cap ya">Terbit, ' + s.terbit + ' soal</em>' : '') + (kosongSoal(s) && !s.tautan ? '<small>Belum ada file di Drive</small>' : '') + '</span><button class="tepi kecil" data-aksi="susunSoal" data-id="' + esc(s.id) + '">' + (s.draf ? 'Periksa' : s.terbit ? 'Ubah' : 'Tulis sendiri') + '</button></li>';
      }).join('') + '</ul>' : '<p class="kosong">Tidak ada SOP yang cocok dengan pilihan ini.</p>');
  }
  /* Satu SOP satu permintaan, supaya yang sudah jadi tidak hilang bila sinyal putus. Berhenti bila kunci, kredit, atau modelnya bermasalah. */
  function buatSoal(l, ulang) {
    if (S.buat && S.buat.jalan) return; var B = S.buat = { antri: l, ke: 0, jadi: 0, gagal: [], jalan: true }, oleh = S.b.saya.id;
    var maju = function () {
      if (!S.b || S.b.saya.id !== oleh) { S.buat = null; return Promise.resolve(); }
      if (B.ke >= l.length || B.henti) { B.jalan = false; isiSoalSop(); return Promise.resolve(); }
      isiSoalSop(); var s = l[B.ke];
      return API.panggil('admin.soalsop.buat', { id: s.id, ulang: !!ulang }).then(function (h) { B.jadi++; var c = S.cache['admin.soalsop']; if (c) c.d.sop.forEach(function (x) { if (x.id === s.id) x.draf = h.draf; }); }, function (e) {
        if (e.kode === 'LOGIN') throw e; B.gagal.push({ judul: s.judul, pesan: e.kode === 'JARINGAN' ? 'Sinyal putus atau Gemini terlalu lama menjawab. Soalnya mungkin sudah jadi, muat ulang halaman ini untuk memeriksa.' : galatSop(e) });
        if (/^(AI_KUNCI|AI_KREDIT|AI_MODEL|AI_BATAS|JARINGAN|TIDAK_ADA)$/.test(e.kode)) B.henti = true;
      }).then(function () { B.ke++; return maju(); });
    };
    return maju().catch(function () { S.buat = null; });
  }
  H.susunsop = function () {
    var e = S.susun; if (!e) { ke('soalsop'); return null; }
    return '<div class="wadah"><a class="balik" href="#soalsop">' + ikon('kembali') + 'Soal kuis SOP</a><div><p class="tugas">' + esc(e.nomor) + '</p><h1>' + esc(e.judul) + '</h1></div>' +
      (e.draf ? '<div class="kotak awas"><span><b>Draf, belum terlihat karyawan</b><br>Cocokkan setiap soal dan jawabannya dengan SOP. AI bisa salah membaca.' + (e.terbit ? ' Soal lama tetap dipakai sampai draf ini diterbitkan.' : '') + '</span></div>' : '') +
      '<div class="baris">' + (e.tautan ? '<a class="tepi" href="' + esc(e.tautan) + '" target="_blank" rel="noopener">Buka SOP</a><button class="tepi" data-aksi="buatUlang">' + (e.soal.length ? 'Buat ulang dengan AI' : 'Buat dengan AI') + '</button>' : '') + '</div><div id="qSoal">' +
      e.soal.map(function (s, i) {
        return '<fieldset class="soal"><legend>Soal ' + (i + 1) + '</legend><label class="sr" for="qt' + i + '">Pertanyaan</label><textarea id="qt' + i + '" data-q="' + i + '" rows="2" maxlength="500" placeholder="' + (soalBS(s) ? 'Tulis pernyataan' : 'Tulis pertanyaan') + '">' + esc(s.tanya) + '</textarea>' + (soalBS(s) ? BS.map(function (o, j) { return '<label class="e-opsi"><input type="radio" name="qk' + i + '" data-q="' + i + '" data-j="' + j + '"' + (s.kunci === j ? ' checked' : '') + '>' + o + '</label>'; }) : s.opsi.map(function (o, j) {
          return '<div class="e-opsi"><input type="radio" name="qk' + i + '" data-q="' + i + '" data-j="' + j + '" aria-label="Pilihan ' + 'ABCDE'[j] + ' benar"' + (s.kunci === j ? ' checked' : '') + '><input data-q="' + i + '" data-j="' + j + '" maxlength="300" aria-label="Pilihan ' + 'ABCDE'[j] + '" placeholder="Pilihan ' + 'ABCDE'[j] + '" value="' + esc(o) + '"></div>'; })).join('') +
          (s.kutipan ? '<p class="bantu">Bukti di SOP' + (s.halaman ? ', halaman ' + esc(s.halaman) : '') + ': “' + esc(s.kutipan) + '”</p>' : '') + '<button type="button" class="polos merah" data-aksi="hapusQ" data-i="' + i + '">Hapus soal</button></fieldset>'; }).join('') + '</div>' +
      (e.soal.length < 10 ? '<div class="baris"><button class="tepi" data-aksi="tambahQ">' + ikon('tambah') + 'Pilihan ganda</button><button class="tepi" data-aksi="tambahQ" data-bs="1">' + ikon('tambah') + 'Benar atau salah</button></div>' : '') +
      '<label class="cek"><input type="checkbox" id="qCek"' + (e.cek ? ' checked' : '') + '> Soal dan kuncinya sudah saya cocokkan dengan SOP</label>' + (e.terbit ? '<label class="cek"><input type="checkbox" id="qUlang"' + (e.ulangi ? ' checked' : '') + '> Isi SOP berubah, jadi yang sudah lulus harus mengulang kuis</label>' : '') +
      '<div class="simpan"><button class="tepi" data-aksi="simpanQ">Simpan draf</button><button class="tombol" data-aksi="terbitQ">Terbitkan ' + e.soal.length + ' soal</button></div></div>';
  };
  function bacaSusun() {
    var e = S.susun; $$('#qSoal textarea').forEach(function (t) { e.soal[t.dataset.q].tanya = t.value; }); e.cek = $('#qCek').checked; if ($('#qUlang')) e.ulangi = $('#qUlang').checked;
    $$('#qSoal .e-opsi input').forEach(function (o) { var s = e.soal[o.dataset.q]; if (o.type === 'radio') { if (o.checked) s.kunci = Number(o.dataset.j); } else s.opsi[o.dataset.j] = o.value; });
  }
  function bukaSusun(b, id) {
    sibuk(b, true, 'Memuat…'); return API.panggil('admin.soalsop.isi', { id: id }, true).then(function (d) { S.susun = d; if (!d.soal.length) d.soal.push({ tanya: '', opsi: ['', '', '', ''], kunci: null }); ke('susunsop'); }).catch(function (e) { sibuk(b, false); pesan(galatSop(e), 'salah'); });
  }
  function kirimSusun(b, terbit) {
    bacaSusun(); var e = S.susun; sibuk(b, true, terbit ? 'Menerbitkan…' : '');
    API.panggil('admin.soalsop.simpan', { id: e.id, soal: e.soal, terbit: terbit, sudahDiperiksa: e.cek, ulangi: !!e.ulangi }).then(function (d) { isiCache('admin.soalsop', d); S.susun = null; ke('soalsop'); pesan(terbit ? 'Kuis sudah terbit dan bisa dikerjakan karyawan.' : 'Draf soal tersimpan.'); }).catch(function (x) { sibuk(b, false); pesan(galatSop(x), 'salah'); });
  }

  /* ---------- Admin: Gemini ---------- */
  H.ai = function () {
    return API.panggil('admin.ai', { muat: true }, true).catch(function (e) { if (e.kode === 'TIDAK_ADA') throw new Error(galatSop(e)); if (e.kode === 'LOGIN' || e.kode === 'JARINGAN') throw e; return API.panggil('admin.ai', {}, true).then(function (d) { d.galat = e.message; return d; }); }).then(function (d) {
      var l = (d.daftar || []).slice(); if (!l.some(function (m) { return m.id === d.model; })) l.unshift({ id: d.model, nama: d.model });
      return '<div class="wadah"><a class="balik" href="#pengaturan">' + ikon('kembali') + 'Pengaturan</a><h1>Pengaturan AI</h1><p>Gemini hanya dipakai admin untuk membuat draf soal dari file SOP. Mengerjakan kuis tidak memakai kredit.</p>' +
        (d.galat ? '<p class="kotak awas"><span>' + esc(d.galat) + '</span></p>' : '') + '<h2>Kunci Gemini</h2>' + (d.kunci ? '<div class="kotak ya"><span>Kunci tersimpan: <b>' + esc(d.kunci) + '</b></span><button class="polos merah" data-aksi="hapusKunciAi">Hapus kunci</button></div>' : '') +
        '<form id="fAi"><label for="aiK">' + (d.kunci ? 'Ganti kunci' : 'Tempel kunci dari Google AI Studio') + '<input id="aiK" type="password" autocomplete="off" spellcheck="false"></label><p class="bantu">Pakai kunci dari proyek yang sudah berbayar, supaya isi SOP tidak dipakai Google untuk mengembangkan produknya. Buat kuncinya di <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>. Kunci tidak ditampilkan lagi setelah disimpan.</p><p class="galat" role="alert"></p><div class="baris"><button class="tombol">Simpan kunci</button></div></form>' +
        (d.kunci ? '<h2>Model</h2>' + pilih('aiM', 'Model yang membaca SOP', l.map(function (m) { return [m.id, m.nama === m.id ? m.id : m.nama + ' (' + m.id + ')']; }), d.model) + '<p class="bantu">Model Flash lebih teliti. Flash-Lite lebih murah dan cepat.</p><div class="baris"><button class="tepi" data-aksi="ujiAi">Uji sambungan</button></div>' : '') + '</div>';
    });
  };

  /* ---------- Admin: dashboard ---------- */
  /* Target dan aktual setiap pengawas. Sumbernya sama dengan halaman Atur target, jadi angkanya tidak bisa berbeda. */
  function capaian(d) {
    if (d.galat) return '<section class="capai"><h2>Target dan aktual pengawas</h2><p class="kosong">' + esc(d.galat) + '</p></section>';
    var l = [], i, b; for (i = 0; i >= -11; i--) l.push(geserBulan(d.bulan, i)); b = S.fCapai = l.indexOf(S.fCapai) < 0 ? d.bulan : S.fCapai;
    var baris = d.pengawas.map(function (p) { var k = b + '|' + p.id, t = d.target[k], n = d.pto[k] || 0, s = d.talk[k] || 0; return { p: p, t: t, n: n, s: s, kp: t === undefined ? 0 : Math.max(0, t - n), ks: Math.max(0, d.minimal - s) }; }).sort(function (x, y) { return y.kp + y.ks - x.kp - x.ks || (x.t === undefined) - (y.t === undefined) || x.p.nama.localeCompare(y.p.nama); });
    var isi = baris.filter(function (x) { return x.t !== undefined; }), penuh = function (n, m, nm) { var v = m ? Math.round(n / m * 100) : 0; return '<div class="grafik"><span>' + nm + '</span><div class="batang"><i style="width:' + v + '%"></i></div><b>' + (m ? v + '%' : '-') + '</b><small>' + n + '/' + m + '</small></div>'; };
    var sel = function (n, t, kurang) { return t === undefined ? '<td><b>' + n + '</b><small>Target belum diisi</small></td>' : '<td class="' + (kurang ? 'belum' : 'ya') + '"><b>' + n + '</b> dari ' + t + '<div class="batang"><i style="width:' + (t ? Math.min(100, Math.round(n / t * 100)) : 100) + '%"></i></div><small>' + (kurang ? 'Kurang ' + kurang : 'Tercapai') + '</small></td>'; };
    return '<section class="capai"><div class="judul-baris"><h2>Target dan aktual pengawas</h2><a class="tepi" href="#target" data-aksi="aturCapai">Atur target</a></div><div class="saring">' + pilih('fCapai', 'Bulan', l.map(function (x) { return [x, namaBulan(x) + (x === d.bulan ? ' (bulan ini)' : '')]; }), b) + '</div>' +
      (baris.length ? '<div class="capai-ringkas"><p class="bantu">Pengawas yang sudah mencapai target</p>' + penuh(isi.filter(function (x) { return !x.kp; }).length, isi.length, 'PTO') + penuh(baris.filter(function (x) { return !x.ks; }).length, baris.length, 'Safety Talk') + '</div>' +
        '<table><thead><tr><th>Pengawas</th><th>PTO<small>aktual dari target</small></th><th>Safety Talk<small>aktual dari target</small></th></tr></thead><tbody>' + baris.map(function (x) { return '<tr><td><b>' + esc(x.p.nama) + '</b><small>' + esc(x.p.departemen + ', ' + x.p.id) + '</small></td>' + sel(x.n, x.t, x.kp) + sel(x.s, d.minimal, x.ks) + '</tr>'; }).join('') + '</tbody></table>' +
        '<p class="bantu">Yang paling jauh dari target tampil paling atas. ' + (isi.length < baris.length ? (baris.length - isi.length) + ' pengawas belum punya target PTO untuk ' + namaBulan(b) + ', jadi tidak masuk persentase PTO. ' : '') + 'PTO yang dikembalikan penyetuju tidak dihitung sampai dikirim ulang.</p>' : '<p class="kosong">Belum ada karyawan dengan peran pengawas.</p>') + '</section>';
  }
  H.dashboard = function () {
    /* Bila data target gagal dimuat, bagian lain dashboard tetap tampil. */
    return Promise.all([baca('admin.dashboard'), baca('admin.target').catch(function (e) { if (e.kode === 'LOGIN') throw e; return { galat: 'Data target belum bisa dimuat. ' + galatSop(e) }; })]).then(function (r) {
      var d = r[0], target = capaian(r[1]), kepala = '<div class="judul-baris"><h1>Dashboard ' + d.tahun + '</h1><a class="tepi" href="#saran">Saran pekerja</a></div>';
      if (!d.minggu.length) return '<div class="wadah lebar">' + kepala + '<p class="kosong">Belum ada minggu yang dirilis. Mulai dari menu Materi.</p>' + target + '</div>';
      var ok = function (v) { return /^Lulus/.test(v); }, i = S.fDash === undefined || S.fDash >= d.minggu.length ? d.minggu.length - 1 : S.fDash;
      var hit = function (l, n) { var w = l.filter(function (o) { return o.hasil[n] !== '-'; }), s = w.filter(function (o) { return ok(o.hasil[n]); }).length; return [s, w.length, w.length ? Math.round(s / w.length * 100) : 0]; };
      var dep = Array.from(new Set(d.orang.map(function (o) { return o.departemen; }))).sort(), batang = function (nm, h) { return '<div class="grafik"><span>' + esc(nm) + '</span><div class="batang"><i style="width:' + h[2] + '%"></i></div><b>' + h[2] + '%</b><small>' + h[0] + '/' + h[1] + '</small></div>'; };
      var telat = d.orang.map(function (o) { var t = d.minggu.filter(function (m, n) { var v = o.hasil[n]; return v !== '-' && !ok(v); }).map(function (m) { return m.minggu; }); return { o: o, n: t.length, t: t, h: o.hasil[i] }; }).filter(function (x) { return x.n && !x.o.keluar; }).sort(function (a, b) { return b.n - a.n || a.o.nama.localeCompare(b.o.nama); });
      return '<div class="wadah lebar">' + kepala + '<div class="dua"><section><h2>Lulus per minggu</h2>' + d.minggu.map(function (m, n) { return batang('Minggu ' + m.minggu, hit(d.orang, n)); }).join('') + '</section><section><h2>Per departemen</h2><div class="saring">' + pilih('fDash', 'Minggu', d.minggu.map(function (m, n) { return [n, 'Minggu ' + m.minggu + ', ' + m.judul]; }), i) + '</div>' + dep.map(function (x) { return [x, hit(d.orang.filter(function (o) { return o.departemen === x; }), i)]; }).filter(function (x) { return x[1][1]; }).map(function (x) { return batang(x[0], x[1]); }).join('') + '</section></div><p class="bantu">Persentase dihitung dari karyawan yang bekerja di minggu itu. Karyawan baru dihitung sejak minggu mulainya, dan yang keluar tidak dihitung lagi setelah minggu keluarnya.</p>' + target +
        '<div class="judul-baris"><h2>' + telat.length + ' karyawan masih tertinggal</h2><div class="baris"><button class="tepi" data-aksi="salinRekap">Salin rekap untuk Excel</button>' + (API.demo ? '' : '<button class="tepi" data-aksi="unduhRekap">Unduh CSV</button>') + '</div></div>' +
        (telat.length ? '<div class="gulir"><table><thead><tr><th>Nama</th><th>Departemen</th><th>Minggu tertunda</th><th>Nilai minggu ' + d.minggu[i].minggu + '</th></tr></thead><tbody>' + telat.map(function (x) { return '<tr><td><b>' + esc(x.o.nama) + '</b><small>' + esc(x.o.id) + '</small></td><td>' + esc(x.o.departemen) + '</td><td>' + rentang(x.t) + '</td><td>' + esc(x.h === '-' ? 'Tidak wajib' : x.h || 'Belum mengisi') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') + '</div>';
    });
  };
  /* 1, 2, 3, 5 ditulis "1 sampai 3, 5", supaya tetap pendek di akhir tahun */
  function rentang(l) {
    var h = [], a = 0;
    l.forEach(function (n, i) { if (l[i + 1] === n + 1) return; h.push(i - a > 1 ? l[a] + ' sampai ' + n : l.slice(a, i + 1).join(', ')); a = i + 1; });
    return h.join(', ');
  }
  function rekap(p) {
    var d = S.cache['admin.dashboard'].d;
    return tabelTeks([['No ID', 'Nama', 'Departemen', 'Keterangan'].concat(d.minggu.map(function (m) { return 'Minggu ' + m.minggu; }))].concat(d.orang.map(function (o) { return [o.id, o.nama, o.departemen, o.keluar ? 'Sudah keluar' : 'Bekerja'].concat(o.hasil.map(function (h) { return h === '-' ? 'Tidak dihitung' : h || 'Belum mengisi'; })); })), p);
  }
  /* Baris menjadi teks untuk ditempel (tab) atau CSV (titik koma). Isi yang mirip rumus diberi petik. */
  function tabelTeks(baris, p) {
    var sel = function (v) { v = String(v); if (/^[=+\-@]/.test(v) && v !== '-') v = "'" + v; return p === '\t' ? v.replace(/[\t\n]/g, ' ') : '"' + v.replace(/"/g, '""') + '"'; };
    return baris.map(function (r) { return r.map(sel).join(p); }).join('\n');
  }
  function unduhCsv(nama, teks) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + teks], { type: 'text/csv' })); a.download = nama; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- Admin: saran pekerja ---------- */
  H.saran = function () {
    return baca('admin.saran', pm(S.fSaran)).then(function (d) {
      var kepala = '<div class="wadah"><a class="balik" href="#dashboard">' + ikon('kembali') + 'Dashboard</a><h1>Saran dan masukan pekerja</h1>';
      if (!d.minggu.length) return kepala + '<p class="kosong">Belum ada minggu yang dirilis. Saran diisi karyawan setelah soal terakhir evaluasi.</p></div>';
      var dep = Array.from(new Set(d.saran.map(function (x) { return x.departemen; }))).sort(); if (dep.indexOf(S.fSaranD) < 0) S.fSaranD = '';
      var l = saranTampil(d);
      return kepala + '<div class="saring">' + pilih('fSaran', 'Minggu', d.minggu.slice().reverse().map(function (m) { return [m.minggu, 'Minggu ' + m.minggu + ' (' + m.jumlah + ' saran), ' + m.judul]; }), d.mingguIni) + pilih('fSaranD', 'Departemen', [['', 'Semua departemen']].concat(dep.map(function (x) { return [x, x]; })), S.fSaranD) + '</div>' +
        (l.length ? '<div class="judul-baris"><p class="hitung">' + l.length + ' saran</p><div class="baris"><button class="tepi" data-aksi="salinSaran">Salin untuk Excel</button>' + (API.demo ? '' : '<button class="tepi" data-aksi="unduhSaran">Unduh CSV</button>') + '</div></div><ul class="daftar l-saran">' +
          l.map(function (x) { return '<li><span><b>' + esc(x.nama) + '</b><small>' + esc(x.id + ', ' + x.departemen + ', ' + tgl(x.waktu.slice(0, 10))) + '</small><p>' + esc(x.saran) + '</p></span></li>'; }).join('') + '</ul>' : '<p class="kosong">Belum ada saran untuk minggu ini.</p>') + '</div>';
    });
  };
  function saranTampil(d) { return d.saran.filter(function (x) { return !S.fSaranD || x.departemen === S.fSaranD; }); }
  function teksSaran(p) { var d = S.cache['admin.saran'].d; return tabelTeks([['Waktu', 'Minggu', 'No ID', 'Nama', 'Departemen', 'Saran dan masukan']].concat(saranTampil(d).map(function (x) { return [x.waktu, d.mingguIni, x.id, x.nama, x.departemen, x.saran]; })), p); }

  /* ---------- Admin: materi ---------- */
  H.materi = function (n) {
    return baca('admin.materi').then(function (d) {
      if (n) return editor(d, Number(n));
      var baru = d.minggu.length ? d.minggu[d.minggu.length - 1].minggu + 1 : 1;
      return '<div class="wadah"><div class="judul-baris"><h1>Materi Safety Talk ' + d.tahun + '</h1>' + (baru <= 52 ? '<a class="tombol" href="#materi-' + baru + '">' + ikon('tambah') + 'Minggu ' + baru + '</a>' : '') + '</div>' + (d.minggu.length ? '<ul class="daftar">' + d.minggu.slice().reverse().map(function (m) {
        return '<li><a class="blok" href="#materi-' + m.minggu + '"><span><b>Minggu ' + m.minggu + ': ' + esc(materiDari(m).map(function (y) { return y.judul; }).join(' + ')) + '</b><small>' + (materiDari(m).length > 1 ? materiDari(m).length + ' materi, ' : '') + m.soal.length + ' soal' + (m.status === 'rilis' && m.disetujuiOleh ? ', disetujui ' + esc(m.disetujuiOleh) : '') + '</small></span><span class="cap ' + (m.status === 'rilis' ? 'ya' : 'draf') + '">' + (m.status === 'rilis' ? 'Rilis' : 'Draf') + '</span></a></li>';
      }).join('') + '</ul>' : '<p class="kosong">Belum ada materi. Mulai dengan membuat minggu 1.</p>') + '</div>';
    });
  };
  /* Soal benar/salah disimpan sebagai soal dengan dua pilihan tetap, jadi penilaian di server tidak berbeda. */
  var BS = ['Benar', 'Salah'];
  function soalBS(s) { return s.opsi.length === 2 && s.opsi[0] === BS[0] && s.opsi[1] === BS[1]; }
  function soalKosong() { return { id: '', tanya: '', opsi: ['', '', '', ''], kunci: null }; }
  function isianMateri(y, i, jml, n, rilis, video) {
    var u = i ? i + 1 : '', ke = jml > 1 ? ' ' + (i + 1) : '', p = posterAman(y.posterBerkas || y.poster);
    return (jml > 1 ? '<section class="e-materi"><div class="judul-baris"><h2>Materi' + ke + '</h2>' + (rilis ? '' : '<button class="polos merah" data-aksi="hapusMateri" data-i="' + i + '">Hapus materi ini</button>') + '</div>' : '') +
      '<div class="dua"><div><label for="eJudul' + u + '">Judul materi' + ke + '<input id="eJudul' + u + '" data-materi="' + i + '" maxlength="150" value="' + esc(y.judul) + '"' + (rilis ? ' disabled' : '') + '></label>' + video + '</div>' +
      '<div class="e-poster">' + (p ? '<img src="' + esc(p) + '" alt="Poster minggu ' + n + (jml > 1 ? ', materi' + ke : '') + '">' : '<p>Belum ada poster</p>') + (rilis ? '' : '<label class="tepi berkas">' + ikon('unggah') + 'Pilih poster' + (jml > 1 ? ' materi' + ke : '') + '<input id="ePoster' + u + '" data-poster="' + i + '" type="file" accept="image/*"></label>') + '</div></div>' + (jml > 1 ? '</section>' : '');
  }
  function editor(d, n) {
    var m = d.minggu.filter(function (x) { return x.minggu === n; })[0], rilis = m && m.status === 'rilis';
    if (!S.edit || S.edit.minggu !== n || (rilis && !S.edit.rilis)) S.edit = m ? JSON.parse(JSON.stringify(m)) : { minggu: n, judul: '', poster: '', video: [], soal: [soalKosong()], status: 'draf' };
    if (!S.edit.materi) S.edit.materi = [{ judul: S.edit.judul, poster: S.edit.poster }];
    var e = S.edit; e.rilis = rilis; var k = rilis ? ' disabled' : '', video = '<label for="eVideo">Tautan video tambahan (boleh kosong)<input id="eVideo" type="url" placeholder="https://" value="' + esc(e.video[0] ? e.video[0].url : '') + '"' + k + '></label><label for="eVideoJ">Judul video<input id="eVideoJ" maxlength="120" value="' + esc(e.video[0] ? e.video[0].judul : '') + '"' + k + '></label>';
    return '<div class="wadah editor"><a class="balik" href="#materi">' + ikon('kembali') + 'Semua materi</a><h1>Minggu ' + n + '</h1>' +
      (rilis ? '<div class="kotak ya"><span>Sudah dirilis. Untuk memperbaiki isinya, tarik dulu. Selama ditarik, karyawan yang belum lulus minggu ini harus menunggu, dan yang sudah lulus tetap lulus.</span><button class="tepi" data-aksi="tarik" data-m="' + n + '">Tarik untuk diperbaiki</button></div>' : '') +
      e.materi.map(function (y, i) { return isianMateri(y, i, e.materi.length, n, rilis, e.materi.length > 1 ? '' : video); }).join('') +
      (rilis || e.materi.length >= d.maksMateri ? '' : d.maksMateri ? '<div class="baris"><button class="tepi" data-aksi="tambahMateri">' + ikon('tambah') + 'Tambah materi</button></div><p class="bantu">Maksimal ' + d.maksMateri + ' materi per minggu, misalnya dari HSE dan dari pemberi kerja. Soal evaluasinya tetap satu untuk semua materi.</p>'
        : '<p class="kotak awas"><span>Menambah materi belum aktif. Backend di Apps Script belum diperbarui ke versi ' + API.backend + '.</span></p>') +
      (e.materi.length > 1 ? '<div class="dua"><div>' + video + '</div></div>' : '') +
      '<div class="judul-baris"><h2>Soal (' + e.soal.length + ')</h2>' + (rilis ? '' : '<button class="tepi" data-aksi="tempelSoal">Tempel banyak soal</button>') + '</div><p class="bantu">Isi ' + d.min + ' sampai ' + d.maks + ' soal. Pilih lingkaran di samping jawaban yang benar. Sertakan satu soal yang menyebut "Golden Rule", supaya ikut ditanyakan saat observasi.</p>' +
      e.soal.map(function (s, i) {
        return '<fieldset class="soal"' + k + '><legend>Soal ' + (i + 1) + '</legend><label class="sr" for="t' + i + '">Pertanyaan</label><textarea id="t' + i + '" data-i="' + i + '" rows="2" placeholder="' + (soalBS(s) ? 'Tulis pernyataan' : 'Tulis pertanyaan') + '">' + esc(s.tanya) + '</textarea>' + (soalBS(s) ? BS.map(function (o, j) { return '<label class="e-opsi"><input type="radio" name="k' + i + '" data-i="' + i + '" data-j="' + j + '"' + (s.kunci === j ? ' checked' : '') + '>' + o + '</label>'; }).join('') : s.opsi.map(function (o, j) { return '<div class="e-opsi"><input type="radio" name="k' + i + '" data-i="' + i + '" data-j="' + j + '" aria-label="Pilihan ' + 'ABCDE'[j] + ' benar"' + (s.kunci === j ? ' checked' : '') + '><input id="o' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" aria-label="Pilihan ' + 'ABCDE'[j] + '" placeholder="Pilihan ' + 'ABCDE'[j] + '" value="' + esc(o) + '"></div>'; }).join('')) + (rilis ? '' : '<button class="polos merah" data-aksi="hapusSoal" data-i="' + i + '">Hapus soal ini</button>') + '</fieldset>';
      }).join('') + (rilis ? '' : (e.soal.length < d.maks ? '<div class="baris"><button class="tepi" data-aksi="tambahSoal">' + ikon('tambah') + 'Pilihan ganda</button><button class="tepi" data-aksi="tambahSoal" data-bs="1">' + ikon('tambah') + 'Benar atau salah</button></div>' : '') +
        '<div class="simpan"><label class="cek"><input id="eCek" type="checkbox"> Semua soal dan kunci jawaban sudah saya periksa</label><div class="baris"><button class="tepi" data-aksi="simpanMateri">Simpan draf</button><button class="tombol oranye" data-aksi="rilis">Simpan dan rilis</button></div></div>') + '</div>';
  }
  function bacaEditor() {
    var e = S.edit; if (!e || e.rilis || !$('#eJudul')) return;
    $$('[data-materi]').forEach(function (x) { e.materi[x.dataset.materi].judul = x.value; }); var v = $('#eVideo').value.trim(); e.video = v ? [{ url: v, judul: $('#eVideoJ').value }].concat(e.video.slice(1)) : e.video.slice(1);
    $$('.soal textarea').forEach(function (t) { e.soal[t.dataset.i].tanya = t.value; });
    $$('.e-opsi input').forEach(function (o) { var s = e.soal[o.dataset.i]; if (o.type === 'radio') { if (o.checked) s.kunci = Number(o.dataset.j); } else s.opsi[o.dataset.j] = o.value; });
  }
  /* Pilihan yang dibiarkan kosong dibuang, dan kunci digeser mengikuti */
  function siapKirim(e) {
    /* Kotak materi tambahan yang dibiarkan kosong tidak ikut dikirim. judul dan posterBerkas tetap dikirim untuk backend sebelum 1.19.0. */
    var l = e.materi.filter(function (x, i) { return !i || x.judul.trim() || x.poster || x.posterBerkas; }).map(function (x) { return { judul: x.judul, poster: x.poster || '', posterBerkas: x.posterBerkas || '' }; });
    return { minggu: e.minggu, judul: l[0].judul, video: e.video, posterBerkas: l[0].posterBerkas, materi: l, soal: e.soal.map(function (s) {
      var o = [], k = null; s.opsi.forEach(function (x, j) { if (x.trim()) { if (s.kunci === j) k = o.length; o.push(x); } }); return { id: s.id, tanya: s.tanya, opsi: o, kunci: k };
    }) };
  }
  function simpanMateri(btn, rilis) {
    bacaEditor(); var n = S.edit.minggu;
    if (rilis && !$('#eCek').checked) { pesan('Centang dulu bahwa semua soal dan kunci sudah diperiksa.', 'salah'); return; }
    sibuk(btn, true);
    API.panggil('admin.materi.simpan', siapKirim(S.edit)).then(function (d) { isiCache('admin.materi', d); S.edit = null; return rilis ? API.panggil('admin.materi.rilis', { minggu: n, sudahDiperiksa: true }) : null; }).then(function (d) {
      if (d) isiCache('admin.materi', d); S.edit = null; return rilis ? segarkanBeranda() : null;
    }).then(function () { pesan(rilis ? 'Minggu ' + n + ' sudah dirilis.' : 'Draf minggu ' + n + ' tersimpan.'); gambar(); })
      .catch(function (e) { sibuk(btn, false); if (!S.edit) gambar(); pesan(e.message, 'salah'); });
  }
  function segarkanBeranda() { return API.panggil('saya.beranda', {}, true).then(terapkan).catch(function () { }); }
  function uraiSoal(t) {
    var hasil = [], s = null;
    t.split(/\r?\n/).forEach(function (b) {
      b = b.replace(/\*\*/g, '').trim(); if (!b) return;
      var k = /^(?:kunci(?: jawaban)?|jawaban(?: benar)?)\s*[:=]?\s*([A-E])\b/i.exec(b), o = /^([A-E])\s*[.)]\s*(.+)$/i.exec(b), q = /^(?:soal\s*)?\d{1,2}\s*[.):]\s*(.+)$/i.exec(b);
      var bs = /^(?:kunci(?: jawaban)?|jawaban(?: benar)?)\s*[:=]\s*(benar|salah|b|s)\s*\.?$/i.exec(b);
      if (bs && s && !s.opsi.length) { s.opsi = BS.slice(); s.kunci = /^b/i.test(bs[1]) ? 0 : 1; }
      else if (k && s) s.kunci = 'ABCDE'.indexOf(k[1].toUpperCase());
      else if (o && s) s.opsi['ABCDE'.indexOf(o[1].toUpperCase())] = o[2];
      else if (q) { s = { id: '', tanya: q[1], opsi: [], kunci: null }; hasil.push(s); }
      else if (s && !s.opsi.length) s.tanya += ' ' + b;
    });
    return hasil.map(function (x) { x.opsi = Array.from(x.opsi, function (o) { return o || ''; }); var u = x.opsi.join('|').toLowerCase(); if (u === 'benar|salah' || u === 'salah|benar') { if (u === 'salah|benar' && x.kunci !== null) x.kunci = 1 - x.kunci; x.opsi = BS.slice(); return x; } while (x.opsi.length < 4) x.opsi.push(''); return x; });
  }
  function kecilkan(f, lebar, tinggi, jenis) {   // gambar diperkecil di HP atau laptop sebelum dikirim
    return new Promise(function (ok, gagal) {
      var u = URL.createObjectURL(f), g = new Image();
      g.onload = function () { var s = Math.min(1, lebar / g.width, tinggi / g.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(g.width * s)); c.height = Math.max(1, Math.round(g.height * s)); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL(jenis, 0.85)); };
      g.onerror = function () { URL.revokeObjectURL(u); gagal(new Error('Gambar tidak bisa dibaca. Pakai JPG atau PNG.')); }; g.src = u;
    });
  }

  /* ---------- Admin: karyawan ---------- */
  H.karyawan = function () {
    return baca('admin.karyawan').then(function (d) {
      var belum = d.orang.filter(function (o) { return o.aktif && o.akun !== 'aktif' && o.peran !== 'admin'; }).length;
      return '<div class="wadah lebar"><div class="judul-baris"><h1>Karyawan</h1><div class="baris"><button class="tepi" data-aksi="unggahData">' + ikon('unggah') + 'Unggah data</button><button class="tombol" data-aksi="formKaryawan">' + ikon('tambah') + 'Tambah data</button></div></div>' +
        '<div class="kotak"><span><b>Menu observasi: ' + (d.fitur.tim ? 'aktif' : 'nonaktif') + '</b><br>' + (!d.punyaPengamat ? 'Ubah dulu peran karyawan yang bertugas mengobservasi, misalnya menjadi Pengawas.' : d.fitur.tim ? 'Pengawas mengisi PTO dan observasi Safety Talk. PJO, Praktisi K3, Superintendent, dan Koordinator mengisi observasi Safety Talk. Semuanya memilih departemen, lalu nama karyawan.' : 'Aktifkan supaya pengawas bisa memilih departemen dan karyawan yang diobservasi.') + '</span><button class="tepi" data-aksi="fitur" data-v="' + (d.fitur.tim ? '' : '1') + '"' + (d.fitur.tim || d.punyaPengamat ? '' : ' disabled') + '>' + (d.fitur.tim ? 'Nonaktifkan' : 'Aktifkan') + '</button></div>' +
        (belum ? '<div class="kotak"><span>' + belum + ' karyawan belum membuat PIN. Mereka cukup membuka <b>Masuk &gt; Buat PIN</b> dan mengisi No ID.</span></div>' : '') +
        '<div class="saring"><label for="fK">Cari nama, No ID, atau departemen<input id="fK" type="search" value="' + esc(S.fK || '') + '"></label></div><div id="hKar"></div></div>';
    });
  };
  function isiKaryawan() {
    var w = $('#hKar'), c = S.cache['admin.karyawan']; if (!w || !c) return; var q = S.fK = $('#fK').value;
    var l = c.d.orang.filter(function (o) { return ketemu(o.nama + ' ' + o.id + ' ' + o.departemen, q); });
    w.innerHTML = '<p class="hitung">' + l.length + ' karyawan</p><div class="gulir"><table><thead><tr><th>Nama</th><th>Departemen</th><th>Peran</th><th>Akun</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (o) {
      return '<tr' + (o.aktif ? '' : ' class="pudar"') + '><td><b>' + esc(o.nama) + '</b><small>' + esc(o.id) + '</small></td><td>' + esc(o.departemen) + '</td><td>' + esc(namaPeran(o.peran)) + '</td><td>' + (!o.aktif ? 'Sudah keluar' + (o.keluar ? ', minggu ' + Number(o.keluar.slice(5)) : '') : o.akun === 'aktif' ? 'PIN aktif' : o.peran !== 'admin' ? 'Belum membuat PIN' : o.akun === 'menunggu' ? 'Menunggu aktivasi' : 'Belum ada kode') + '</td><td><button class="tepi kecil" data-aksi="formKaryawan" data-id="' + esc(o.id) + '">Ubah</button></td></tr>';
    }).join('') + '</tbody></table></div>' + (l.length > 300 ? '<p class="bantu">Menampilkan 300 pertama. Pakai pencarian untuk menemukan yang lain.</p>' : '');
  }
  function formKaryawan(id) {
    var o = id ? S.cache['admin.karyawan'].d.orang.filter(function (x) { return x.id === id; })[0] : { peran: 'karyawan', aktif: true, mulai: S.cache['admin.karyawan'].d.mingguKini || '' }, t = function (k, l, x) { return '<label for="k_' + k + '">' + l + '<input id="k_' + k + '" value="' + esc(o[k]) + '" ' + (x || '') + '></label>'; };
    dialog(id ? 'Ubah data karyawan' : 'Tambah karyawan', '<form id="fKar" data-id="' + esc(id || '') + '"><div class="dua rapat">' + t('id', 'No ID', id ? 'readonly' : 'placeholder="Z12345 atau TW12345"') + t('nama', 'Nama') + t('departemen', 'Departemen') + t('jabatan', 'Jabatan') + t('kimper', 'KIMPER') + pilih('k_peran', 'Peran', PERAN, o.peran) + t('mulai', 'Minggu mulai', 'placeholder="Kosong = minggu 1"') + t('keluar', 'Minggu keluar', 'placeholder="Kosong = masih bekerja"') + '</div><p class="bantu">Karyawan dihitung dari minggu mulai sampai minggu keluar. Riwayat sebelum keluar tetap tersimpan.' + '</p>' +
      (id ? '<label class="cek"><input id="k_aktif" type="checkbox"' + (o.aktif ? ' checked' : '') + '> Masih bekerja</label>' : '') + '<p class="galat" role="alert"></p><div class="baris"><button class="tombol">Simpan</button>' + (id && o.aktif && (o.peran === 'admin' || o.akun === 'aktif') ? '<button type="button" class="tepi" data-aksi="' + (o.peran === 'admin' ? 'kodeSatu' : 'resetPin') + '" data-id="' + esc(id) + '">' + (o.akun === 'aktif' ? 'Reset PIN' : 'Buat kode aktivasi') + '</button>' : '') + '</div></form>');
  }
  function formUnggah() {
    dialog('Unggah data karyawan', '<p>Pilih file Excel (.xlsx) atau CSV yang punya kolom <b>No ID</b>, <b>Nama</b>, dan <b>Departemen</b>. Kolom Jabatan, KIMPER, Peran, Minggu mulai, dan Minggu keluar boleh ditambahkan.</p><p class="bantu">Isi Peran: ' + PERAN.slice(0, -1).map(function (x) { return x[1]; }).join(', ') + ', atau Admin.</p><p class="bantu">File Databased Evaluasi Safety Talk 2026 juga bisa langsung dipakai. EduTW hanya membaca tab DataDashboard.</p><label class="tepi berkas">' + ikon('unggah') + 'Pilih file<input id="uFile" type="file" accept=".xlsx,.csv,.txt"></label><label for="uTempel">Atau salin tabel dari Excel, lalu tempel di sini<textarea id="uTempel" rows="4"></textarea></label><button class="tepi" data-aksi="bacaTempel">Periksa data</button><div id="uHasil"></div>');
  }
  function periksaUnggah(p) {
    var w = $('#uHasil'); w.innerHTML = '<p class="tunggu">Memeriksa data…</p>'; var info;
    p.then(function (l) { info = BacaTabel.karyawan(l); if (!info) throw new Error('Kolom No ID dan Nama tidak ditemukan. Pastikan baris judul ikut disertakan.'); return API.panggil('admin.karyawan.periksa', { baris: info.data }, true); }).then(function (h) {
      var baik = h.filter(function (x) { return !x.salah.length; }), buruk = h.filter(function (x) { return x.salah.length; }), baru = baik.filter(function (x) { return x.baru; }).length; S.unggah = baik.map(function (x) { return x.data; });
      w.innerHTML = '<div class="kotak ' + (baik.length ? 'ya' : '') + '"><span><b>' + baik.length + ' baris siap disimpan</b><br>' + baru + ' karyawan baru, ' + (baik.length - baru) + ' diperbarui.' + (baru && S.cache['admin.karyawan'].d.mingguKini ? ' Karyawan baru tanpa minggu mulai dihitung mulai minggu ' + S.cache['admin.karyawan'].d.mingguKini + '.' : '') + (info.keluar ? ' ' + info.keluar + ' orang dilewati karena sudah keluar menurut file.' : '') + '</span></div>' + (buruk.length ? '<h3>' + buruk.length + ' baris perlu diperbaiki</h3><p class="bantu">Baris ini tidak ikut disimpan.</p><ul class="salah">' + buruk.slice(0, 50).map(function (x) { return '<li>Baris ' + esc(x.baris) + ': ' + esc(x.data.id || 'tanpa No ID') + ' ' + esc(x.data.nama) + '. ' + esc(x.salah.join(', ')) + '.</li>'; }).join('') + '</ul>' : '') + (baik.length ? '<button class="tombol besar" data-aksi="simpanUnggah">Simpan ' + baik.length + ' karyawan</button>' : '');
    }).catch(function (e) { w.innerHTML = '<p class="galat">' + esc(e.message) + '</p>'; });
  }
  function resetPin(btn) {
    var id = btn.dataset.id, o = S.cache['admin.karyawan'].d.orang.filter(function (x) { return x.id === id; })[0]; sibuk(btn, true, 'Mereset…');
    API.panggil('admin.karyawan.reset', { id: id }).then(function (d) {
      isiCache('admin.karyawan', d); gambar();
      dialog('PIN sudah direset', '<p>PIN lama <b>' + esc(o.nama) + '</b> tidak berlaku lagi. Minta segera membuka <b>Masuk &gt; Buat PIN</b>, mengisi No ID <b>' + esc(id) + '</b>, lalu membuat PIN baru.</p><button class="tombol besar" data-aksi="tutup">Selesai</button>');
    }).catch(function (e) { sibuk(btn, false); pesan(e.kode === 'TIDAK_ADA' ? galatSop(e) : e.message, 'salah'); });
  }
  function buatKode(btn, p) {
    sibuk(btn, true, 'Membuat kode…');
    API.panggil('admin.karyawan.kode', p).then(function (d) {
      isiCache('admin.karyawan', d.daftar); gambar(); S.kode = d.kode;
      dialog(d.kode.length === 1 ? 'Kode aktivasi' : d.kode.length + ' kode aktivasi', '<p>Kode hanya tampil sekali. Salin sekarang, lalu berikan langsung ke masing-masing orang.</p><div class="gulir pendek"><table><tbody>' + d.kode.map(function (k) { return '<tr><td><b>' + esc(k.nama) + '</b><small>' + esc(k.id) + ', ' + esc(k.departemen) + '</small></td><td class="kode">' + esc(k.kode) + '</td></tr>'; }).join('') + '</tbody></table></div><button class="tombol besar" data-aksi="salinKode">Salin semua</button>');
    }).catch(function (e) { sibuk(btn, false); pesan(e.message, 'salah'); });
  }

  /* Mencari tanpa peduli titik, spasi, dan tanda baca: "a fitri" dan "afitri" sama-sama menemukan "A. Fitri R.". Satu huruf harus menjadi awal kata. */
  function ketemu(teks, cari) {
    var t = String(teks).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), q = String(cari).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!q) return !String(cari).trim();
    return t.replace(/ /g, '').indexOf(q.replace(/ /g, '')) >= 0 || q.split(' ').every(function (k) { return (' ' + t).indexOf(k.length < 2 ? ' ' + k : k) >= 0; });
  }
  /* ---------- Admin: pengaturan ---------- */
  H.pengaturan = function () {
    var baru = S.logoBaru, u = baru ? posterAman(baru) : urlLogo();
    return '<div class="wadah"><h1>Pengaturan</h1><h2>Logo</h2><p>Logo tampil di kiri atas semua halaman, di samping tulisan EduTW.</p>' +
      '<div class="p-logo"><span class="merek">' + (u ? '<img class="logo" src="' + esc(u) + '" alt="' + (baru ? 'Logo baru' : 'Logo saat ini') + '">' : '') + '<span>Edu<b>TW</b></span></span></div>' +
      '<p class="bantu">' + (baru ? 'Ini contoh tampilannya. Logo baru dipakai setelah disimpan.' : 'Pakai JPG atau PNG, maksimal 2 MB. Logo mendatar paling mudah dibaca. Bagian yang transparan menjadi putih.') + '</p>' +
      '<div class="baris">' + (baru ? '<button class="tombol" data-aksi="simpanLogo">Simpan logo</button><button class="tepi" data-aksi="batalLogo">Batal</button>'
        : '<label class="tepi berkas">' + ikon('unggah') + (S.logo ? 'Ganti logo' : 'Pilih logo') + '<input id="pLogo" type="file" accept="image/jpeg,image/png"></label>' + (S.logo ? '<button class="polos merah" data-aksi="hapusLogo">Hapus logo</button>' : '')) + '</div><h2>Observasi</h2><p>Tetapkan siapa yang boleh menyetujui formulir PTO, dan isi target PTO setiap pengawas per bulan.</p><div class="baris"><a class="tepi" href="#penyetuju">Atur penyetuju PTO</a><a class="tepi" href="#target">Atur target observasi</a></div><h2>Soal kuis SOP</h2><p>Gemini membaca file SOP dan membuat draf soalnya. Atur kunci dan modelnya di sini.</p><div class="baris"><a class="tepi" href="#ai">Pengaturan AI</a></div></div>';
  };
  function pilihLogo(f) {
    if (!/^image\/(jpeg|png)$/.test(f.type)) { pesan('Logo harus gambar JPG atau PNG.', 'salah'); return; }
    if (f.size > 2 * 1024 * 1024) { pesan('Ukuran logo maksimal 2 MB.', 'salah'); return; }
    kecilkan(f, 480, 144, 'image/png').then(function (d) { S.logoBaru = d; if (S.hal === 'pengaturan') gambar(); }).catch(function (x) { pesan(x.message, 'salah'); });
  }
  function kirimLogo(btn, berkas) {
    sibuk(btn, true, berkas ? 'Menyimpan…' : 'Menghapus…');
    API.panggil('admin.logo', { berkas: berkas }).then(function (d) {
      S.cache = {}; S.logoBaru = null; S.logoGagal = null; S.logoKirim = { url: d.logo, isi: berkas }; aturLogo(d.logo); S.b.logo = d.logo; simpan('beranda', S.b);
      if (S.hal === 'pengaturan') gambar(); pesan(berkas ? 'Logo tersimpan.' : 'Logo dihapus.');
    }).catch(function (e) { sibuk(btn, false); pesan(e.kode === 'TIDAK_ADA' ? 'Backend di Apps Script belum diperbarui ke versi ' + API.backend + '.' : e.message, 'salah'); });
  }

  /* ---------- Router ---------- */
  function gambar() {
    var h = location.hash.slice(1) || 'beranda', b = h.split('-'), hal = H[b[0]] ? b[0] : 'status', seq = ++S.seq, el = $('#isi');
    if (S.luring && !{ tim: 1, pto: 1, talk: 1 }[hal]) { ke('tim'); return; }
    if (!TERBUKA[hal] && !S.b) { S.lalu = hal === 'persetujuan' || hal === 'ptocetak' ? h : ''; ke('masuk'); return; }      // tautan dari email kembali ke halamannya setelah masuk
    if ({ saran: 1, dashboard: 1, materi: 1, karyawan: 1, pengaturan: 1, penyetuju: 1, target: 1, ai: 1, soalsop: 1, susunsop: 1 }[hal] && S.b.saya.peran !== 'admin' || { tim: 1, talk: 1 }[hal] && !pengamat() || hal === 'progres' && !pengamat() && S.b.saya.peran !== 'admin' || (hal === 'pto' || hal === 'ptocetak' && !S.b.penyetuju) && S.b.saya.peran !== 'pengawas') { ke('beranda'); return; }
    var pindah = S.hal !== h; S.hal = h; gambarKepala(hal === 'penyetuju' || hal === 'target' || hal === 'ai' ? 'pengaturan' : hal === 'saran' ? 'dashboard' : { baca: 1, soalsop: 1, susunsop: 1 }[hal] ? 'sop' : hal === 'progres' ? (pengamat() ? 'tim' : 'sop') : hal === 'pto' || hal === 'talk' ? 'tim' : hal === 'ptocetak' ? (S.b.saya.peran === 'pengawas' ? 'tim' : 'persetujuan') : hal); var kini = $('nav [aria-current]'); if (kini) kini.parentNode.scrollLeft = kini.offsetLeft - 60;
    if (hal !== 'evaluasi' && S.ujian && S.ujian.hasil) S.ujian = null;
    var t = setTimeout(function () { if (seq === S.seq && pindah) el.innerHTML = '<p class="tunggu">Memuat…</p>'; }, 90);
    Promise.resolve().then(function () { return H[hal](b[1]); }).then(function (html) {
      clearTimeout(t); if (seq !== S.seq || html === null) return;
      el.innerHTML = html; if (pindah) { window.scrollTo(0, 0); el.focus({ preventScroll: true }); }
      if (hal === 'status') isiStatus(); if (hal === 'sop') isiSop(); if (hal === 'karyawan') isiKaryawan(); if (hal === 'pto') { isiSopPto(); aturPto(); aturSinyal(); } if (hal === 'penyetuju') isiSetuju(); if (hal === 'talk') aturSinyal(); if (hal === 'tim') isiLuas(); if (hal === 'target') aturTarget(); if (hal === 'soalsop') isiSoalSop(); if (hal === 'progres') isiProgres();
    }).catch(function (e) { clearTimeout(t); if (seq === S.seq && e.kode !== 'LOGIN') el.innerHTML = '<div class="wadah"><p class="kosong">' + esc(e.message) + '</p><button class="tombol" data-aksi="ulang">Coba lagi</button></div>'; });
  }

  /* ---------- Kejadian ---------- */
  var A = {
    tutup: tutup, ulang: gambar, perbesar: function (b) { lihatPoster(b.dataset.m, Number(b.dataset.i)); }, zum: function (b) { zum(Number(b.dataset.v)); }, keluar: function () { keluar(); }, demo: function (b) { sibuk(b, true, 'Masuk…'); API.panggil('auth.masuk', { noId: b.dataset.id, pin: '246810' }).then(function (d) { masukkan(d); lanjutkan(); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    mulai: function (b) { mulai(b, Number(b.dataset.m)); }, lompat: function (b) { S.ujian.ke = Number(b.dataset.i); gambar(); }, maju: function () { S.ujian.ke++; gambar(); }, mundur: function () { S.ujian.ke--; gambar(); }, kirim: kirim,
    observasi: function (b) { drafTalk(); S.talk.minggu = S.cache['tim.daftar'].d.mingguIni; S.talk.karyawan = b.dataset.id; ke('talk'); },
    kosongkanTalk: function (b) { if (!b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Klik sekali lagi untuk mengosongkan'; return; } delete S.talk.isi[kunciTalk(S.drafTalk.tahun)]; simpanTalk(); gambar(); },
    aturCapai: function () { S.fBulan = S.fCapai; ke('target'); },
    salinTarget: function () {
      var d = S.cache['admin.target'].d, dulu = geserBulan(S.fBulan, -1), n = 0;
      d.pengawas.forEach(function (p) { var v = nilaiTarget(d, dulu + '|' + p.id), k = S.fBulan + '|' + p.id; if (v !== '' && nilaiTarget(d, k) === '') { catatTarget(k, v); n++; } });
      gambar(); pesan(n ? n + ' target disalin. Periksa, lalu simpan.' : 'Tidak ada yang disalin. Hanya kolom kosong yang diisi.');
    },
    simpanTarget: function (b) {
      var l = ubahanTarget(); if (l.some(function (x) { return !/^\d{0,2}$/.test(x.pto); })) { pesan('Target harus angka 0 sampai 99.', 'salah'); return; }
      sibuk(b, true); API.panggil('admin.target.simpan', { baris: l }, true).then(function (d) { isiCache('admin.target', d); S.target = null; gambar(); pesan(l.length + ' target tersimpan.'); }).catch(function (e) { sibuk(b, false); pesan(galatSop(e), 'salah'); });
    }, cetak: function () { window.print(); },
    terimaPto: function (b) { sibuk(b, true); API.panggil('pto.terima', { id: b.dataset.id }, true).then(function (d) { isiCache('tim.daftar', d); gambar(); pesan('Tercatat. Penyetuju bisa melihat bahwa komentarnya sudah Anda baca.'); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    perbaikiPto: function (b) {
      var o = S.cache['tim.daftar'].d.pto.daftar.filter(function (x) { return x.id === b.dataset.id; })[0], n = ptoBaru();
      if (drafPto() && S.pto.kirimId !== o.id && !b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Ganti isian yang belum dikirim?'; return; }
      ['area', 'departemen', 'tanggal', 'waktu', 'diberitahu', 'pembanding', 'sesuai', 'usul', 'pemahaman', 'penerapan', 'komentar'].forEach(function (k) { n[k] = o[k]; });
      Object.assign(n, { kirimId: o.id, sop: o.nomor ? { nomor: o.nomor, bagian: o.bagian } : null, judul: (o.nomor ? o.nomor + ' ' : '') + o.judul, karyawan: o.orang.map(function (x) { return x.id; }), asal: o.orang, revisi: o.dikirim, adaTemuan: o.temuan.length ? 'ada' : 'tidak', temuan: o.temuan.length ? o.temuan : [{}], penyetuju: o.penyetuju.id });
      S.pto = n; simpanDraf(); ke('pto');
    },
    benahiAntre: function (b) {
      var x = antrean().filter(function (y) { return y.o.kirimId === b.dataset.id; })[0]; if (!x) { gambar(); return; }
      if (x.o.jenis === 'talk') {
        drafTalk(); S.talk.minggu = x.o.minggu; S.talk.karyawan = x.o.karyawan; var kt = kunciTalk(x.o.tahun);
        if (S.talk.isi[kt] && S.talk.isi[kt].kirimId !== x.o.kirimId) { pesan('Selesaikan atau kosongkan dulu observasi yang sedang diisi untuk orang ini.', 'salah'); return; }
        S.talk.isi[kt] = x.o; if (simpanTalk()) ubahAntre(x.o.kirimId, null); ke('talk'); return;
      }
      if (drafPto()) { pesan('Selesaikan atau kosongkan dulu formulir yang sedang diisi.', 'salah'); return; }
      S.pto = x.o; if (simpanDraf()) ubahAntre(x.o.kirimId, null); ke('pto');
    },
    luring: function () { var p = bekal(); S.luring = true; S.b = p.beranda; S.cache = {}; ke('tim'); },
    masukLagi: function () { S.luring = false; S.b = null; S.pto = null; S.talk = null; S.cache = {}; S.lalu = 'tim'; ke('masuk'); },
    tambahSetuju: function (b) { S.setuju[b.dataset.t].push(b.dataset.id); $('#sQ' + b.dataset.t).value = ''; isiSetuju(); $('#sQ' + b.dataset.t).focus(); }, lepasSetuju: function (b) { var l = S.setuju[b.dataset.t]; l.splice(l.indexOf(b.dataset.id), 1); isiSetuju(); },
    simpanSetuju: function (b) { sibuk(b, true); API.panggil('admin.penyetuju.simpan', { superintendent: S.setuju.superintendent, koordinator: S.setuju.koordinator, email: S.setuju.email, alamat: location.href.split('#')[0] }).then(function (d) { isiCache('admin.penyetuju', d); S.setuju = null; return segarkanBeranda().then(function () { gambar(); pesan('Penyetuju tersimpan.' + (d.dikembalikan ? ' ' + d.dikembalikan + ' formulir dikembalikan ke pengawasnya.' : '')); }); }).catch(function (e) { sibuk(b, false); pesan(galatSop(e), 'salah'); }); },
    pilihSopPto: function (b) { var s = sopPto()[Number(b.dataset.i)]; $('#p_judul').value = s.nomor + ' ' + s.judul; S.pto.sop = { nomor: s.nomor, bagian: s.bagian }; bacaPto(); isiSopPto(); $('#p_judul').focus(); },
    tambahTahap: function () { bacaPto(); S.pto.temuan.push({}); tulisTahap(S.pto.temuan.length - 1); }, hapusTahap: function (b) { bacaPto(); S.pto.temuan.splice(Number(b.dataset.i), 1); tulisTahap(0); },
    kosongkanPto: function (b) { if (!b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Klik sekali lagi untuk mengosongkan'; return; } S.pto = null; simpanDraf(); gambar(); }, salinRekap: function () { salin(rekap('\t')); },
    unduhRekap: function () { unduhCsv('rekap-edutw.csv', rekap(';')); }, salinSaran: function () { salin(teksSaran('\t')); }, unduhSaran: function () { unduhCsv('saran-pekerja-minggu-' + S.cache['admin.saran'].d.mingguIni + '.csv', teksSaran(';')); },
    tambahMateri: function () { bacaEditor(); var l = S.edit.materi; l.push({ judul: '', poster: '' }); gambar(); setTimeout(function () { var x = $('#eJudul' + l.length); if (x) x.focus(); }); }, hapusMateri: function (b) { bacaEditor(); S.edit.materi.splice(Number(b.dataset.i), 1); gambar(); },
    tambahSoal: function (b) { bacaEditor(); var l = S.edit.soal; if (l.length === 1 && !l[0].tanya.trim() && !l[0].opsi.join('').trim()) l.pop(); l.push(b.dataset.bs ? { id: '', tanya: '', opsi: BS.slice(), kunci: null } : soalKosong()); gambar(); }, hapusSoal: function (b) { bacaEditor(); S.edit.soal.splice(Number(b.dataset.i), 1); gambar(); },
    dikte: function (b) { if (DK && DK.b === b) hentiDikte(); else mulaiDikte(b); },
    tempelSoal: function () { bacaEditor(); dialog('Tempel banyak soal', '<p>Ikuti pola ini. Setiap soal diawali nomor. Soal benar/salah ditulis tanpa pilihan jawaban.</p><pre>1. Kapan APD diperiksa?\nA. Setelah bekerja\nB. Sebelum dipakai\nC. Sebulan sekali\nD. Saat audit\nKunci: B\n\n2. APD rusak boleh tetap dipakai.\nKunci: Salah</pre><label for="tSoal">Daftar soal<textarea id="tSoal" rows="9"></textarea></label><p class="galat" role="alert"></p><button class="tombol besar" data-aksi="pakaiSoal">Masukkan ke daftar</button>'); },
    pakaiSoal: function () {
      var l = uraiSoal($('#tSoal').value), e = S.edit, ada = e.soal.filter(function (s) { return s.tanya.trim() || (!soalBS(s) && s.opsi.join('').trim()); });
      if (!l.length) { $('#dialog .galat').textContent = 'Belum ada soal yang terbaca. Pastikan setiap soal diawali nomor, misalnya "1."'; return; }
      if (ada.length + l.length > 15) { $('#dialog .galat').textContent = 'Jumlahnya menjadi ' + (ada.length + l.length) + ' soal. Maksimal 15.'; return; }
      e.soal = ada.concat(l); tutup(); gambar(); pesan(l.length + ' soal masuk. Periksa lagi isi dan kuncinya.');
    },
    simpanMateri: function (b) { simpanMateri(b, false); }, rilis: function (b) { simpanMateri(b, true); },
    tarik: function (b) { sibuk(b, true, 'Menarik…'); API.panggil('admin.materi.tarik', { minggu: Number(b.dataset.m) }).then(function (d) { isiCache('admin.materi', d); S.edit = null; return segarkanBeranda(); }).then(gambar).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    simpanLogo: function (b) { kirimLogo(b, S.logoBaru); }, hapusLogo: function (b) { kirimLogo(b, ''); }, batalLogo: function () { S.logoBaru = null; gambar(); },
    formKaryawan: function (b) { formKaryawan(b.dataset.id); }, unggahData: formUnggah, bacaTempel: function () { periksaUnggah(Promise.resolve(BacaTabel.dariTeks($('#uTempel').value))); },
    simpanUnggah: function (b) { sibuk(b, true); API.panggil('admin.karyawan.simpan', { baris: S.unggah }).then(function (d) { isiCache('admin.karyawan', d); tutup(); gambar(); pesan('Data karyawan tersimpan.'); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    unggahTautan: formTautan, simpanTautan: function (b) { kirimTautan(b, S.unggahTautan); }, cariDrive: formCari, csvCari: csvCari,
    simpanCari: function (b) { var l = pilihanCari().filter(function (x) { return x.url; }).map(function (x) { return { bagian: x.o.s.bagian, nomor: x.o.s.nomor, tautan: x.url }; }); if (l.length) kirimTautan(b, l); else pesan('Belum ada tautan yang dipilih.', 'salah'); },
    unggahSop: formSop, simpanSop: function (b) { sibuk(b, true); API.panggil('admin.sop.simpan', { baris: S.unggahSop }, true).then(function (d) { isiCache('sop.daftar', d); S.b.fitur = d.fitur; simpan('beranda', S.b); tutup(); gambar(); pesan(d.sop.length + ' SOP tersimpan.'); }).catch(function (e) { sibuk(b, false); pesan(galatSop(e), 'salah'); }); },
    mulaiKuis: mulaiKuis, masukKuis: function (b) { S.lalu = 'baca-' + b.dataset.k; location.hash = 'masuk'; },
    buatSemua: function () { var f = S.fSoal; buatSoal(S.cache['admin.soalsop'].d.sop.filter(function (s) { return s.bagian === f.b && kosongSoal(s) && s.tautan; })); }, hentiBuat: function (b) { S.buat.henti = true; sibuk(b, true, 'Berhenti setelah SOP ini…'); }, tutupBuat: function () { S.buat = null; isiSoalSop(); },
    susunSoal: function (b) { bukaSusun(b, b.dataset.id); }, simpanQ: function (b) { kirimSusun(b, false); }, terbitQ: function (b) { kirimSusun(b, true); },
    tambahQ: function (b) { bacaSusun(); S.susun.soal.push({ tanya: '', opsi: b.dataset.bs ? BS.slice() : ['', '', '', ''], kunci: null }); gambar(); }, hapusQ: function (b) { bacaSusun(); S.susun.soal.splice(Number(b.dataset.i), 1); gambar(); },
    buatUlang: function (b) {
      var id = S.susun.id, isi = S.susun.soal.some(function (s) { return s.tanya.trim(); }); if (S.buat && S.buat.jalan) { pesan('Tunggu sampai pembuatan soal yang sedang berjalan selesai.', 'salah'); return; }
      if (isi && !b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Ganti semua soal di halaman ini?'; return; }
      sibuk(b, true, 'Membaca SOP, bisa sampai 2 menit…'); API.panggil('admin.soalsop.buat', { id: id, ulang: true }).then(function () { S.cache = {}; return API.panggil('admin.soalsop.isi', { id: id }, true); }).then(function (d) { if (!S.susun || S.susun.id !== id) return; S.susun = d; gambar(); pesan('Draf baru siap diperiksa.'); }).catch(function (e) { sibuk(b, false); pesan(galatSop(e), 'salah'); });
    },
    ujiAi: function (b) { sibuk(b, true, 'Menguji…'); API.panggil('admin.ai.uji', {}, true).then(function () { sibuk(b, false); pesan('Gemini tersambung.'); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    hapusKunciAi: function (b) { if (!b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Klik sekali lagi untuk menghapus'; return; } sibuk(b, true, 'Menghapus…'); API.panggil('admin.ai.kunci', { nilai: '' }).then(function () { S.cache = {}; gambar(); pesan('Kunci dihapus.'); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    resetPin: resetPin, bukanSaya: function () { S.baru = null; gambar(); }, kodeSatu: function (b) { buatKode(b, { ids: [b.dataset.id] }); }, salinKode: function () { salin(S.kode.map(function (k) { return [k.id, k.nama, k.departemen, k.kode].join('\t'); }).join('\n')); },
    fitur: function (b) { sibuk(b, true); API.panggil('admin.fitur', { aktif: !!b.dataset.v }).then(function (d) { isiCache('admin.karyawan', d); S.b.fitur = d.fitur; gambar(); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); }
  };
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-aksi]'); if (b && !b.disabled) { e.preventDefault(); if (b.dataset.aksi !== 'dikte') hentiDikte(); A[b.dataset.aksi](b); } });
  /* Aturannya sama dengan server, supaya kesalahan ketahuan di lapangan walaupun tidak ada sinyal. */
  function periksaPto(o) {
    var d = S.cache['tim.daftar'].d, k = new Date(), kini = new Date(k.getTime() - k.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), isi = o.temuan.filter(function (b) { return PTO_KOLOM.some(function (x) { return (b[x[0]] || '').trim(); }); });
    if (o.judul.trim().length < 3) return 'Isi judul prosedurnya.'; if (!o.departemen.trim()) return 'Isi departemennya.'; if (!o.area.trim()) return 'Isi area observasinya.';
    if (!o.tanggal) return 'Isi tanggal observasinya.'; if (o.tanggal > kini) return 'Tanggal observasi tidak boleh sesudah hari ini.'; if (!o.waktu) return 'Isi waktu observasinya.';
    if (!o.diberitahu) return 'Pilih apakah pekerja diberitahu sebelumnya.'; if (!o.karyawan.length) return 'Pilih karyawan yang diobservasi.';
    if (!o.adaTemuan) return 'Pilih apakah ada penyimpangan atau peluang perbaikan.'; if (o.adaTemuan === 'ada' && !isi.length) return 'Isi minimal satu tahapan.';
    if (o.adaTemuan === 'ada') for (var i = 0; i < isi.length; i++) if (!(isi[i].uraian || '').trim() || !(isi[i].temuan || '').trim()) return 'Tahapan ' + (o.temuan.indexOf(isi[i]) + 1) + ': isi uraian dan penyimpangannya.';
    if (!o.sesuai) return 'Pilih apakah tahapan di prosedur masih sesuai.'; if (!o.pemahaman || !o.penerapan) return 'Pilih pemahaman dan penerapannya.';
    if (o.penerapan !== d.penerapan[0] && o.adaTemuan !== 'ada') return 'Penerapan belum penuh, jadi isi minimal satu tahapan yang menyimpang.';
    if (!o.penyetuju) return $('#p_penyetuju').options.length > 1 ? 'Pilih Koordinator/Superintendent yang menyetujui.' : 'Admin belum menetapkan Koordinator/Superintendent untuk formulir PTO.';
    if (o.karyawan.indexOf(o.penyetuju) >= 0) return 'Penyetuju tidak boleh sama dengan karyawan yang diobservasi.';
    return '';
  }
  function tulisTahap(i) { $('#pBaris').innerHTML = '<p class="bantu">Isi hanya tahapan yang ada temuannya.</p>' + barisPto(); simpanDraf(); $$('#pBaris [data-k=uraian]')[i].focus(); }
  document.addEventListener('input', function (e) { if (e.target.id === 'uSaran') { S.ujian.saran = e.target.value; simpan('ujian', S.ujian); } if (DK && !DK.tulis && e.target === DK.el) hentiDikte(); if (e.target.form && e.target.form.id === 'fTalk') { bacaTalk(e.target); $('#fTalk > .galat').textContent = ''; } if (e.target.dataset.target) { catatTarget(e.target.dataset.target, e.target.value); aturTarget(); } if (e.target.dataset.setuju) isiSetuju(true); if (e.target.dataset.email) S.setuju.email[e.target.dataset.email] = e.target.value; if (S.pto && e.target.form && e.target.form.id === 'fPto') { if (e.target.id === 'p_judul') S.pto.sop = null; bacaPto(); $('#fPto > .galat').textContent = ''; if (e.target.id === 'p_judul') isiSopPto(); aturPto(); } if (e.target.id === 'fN') isiStatus(); if (e.target.id === 'fK') isiKaryawan(); if (e.target.id === 'fLq') isiLuas(); if (e.target.id === 'fGq') isiProgres(); if (e.target.id === 'fSq') isiSop(); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'k_aktif') { var kl = $('#k_keluar'); if (t.checked) kl.value = ''; else if (!kl.value) kl.value = S.cache['admin.karyawan'].d.mingguKini || ''; }
    if (t.id === 'sBaca') $('#sMulai').disabled = !t.checked; if (t.id === 'fQb' || t.id === 'fQs') isiSoalSop(); if (t.id === 'fGd' || t.id === 'fGb' || t.id === 'fGs') isiProgres();
    if (t.id === 'aiM') API.panggil('admin.ai.model', { model: t.value }).then(function () { pesan('Model diganti. Tekan Uji sambungan untuk memastikan.'); }).catch(function (x) { pesan(x.message, 'salah'); });
    if (t.id === 'fLd' || t.id === 'fLs') isiLuas(); if (t.id === 'pDept') { S.fPtoD = t.value; $('#pTim').innerHTML = orangPto(); aturPto(); } if (t.id === 'tDept') { S.fTalkD = t.value; S.talk.karyawan = ''; gambar(); }
    if (t.id === 'fSb' || t.id === 'fSm') isiSop();
    if (t.id === 'fM' || t.id === 'fD' || t.id === 'fS') isiStatus();
    if (t.id === 'tMinggu') { S.talk.minggu = Number(t.value); gambar(); } if (t.id === 'tOrang') { S.talk.karyawan = t.value; gambar(); } if (t.id === 'fBulan') { S.fBulan = t.value; gambar(); }
    if (t.id === 'fSaran') { S.fSaran = Number(t.value); gambar(); } if (t.id === 'fSaranD') { S.fSaranD = t.value; gambar(); }
    if (t.id === 'fTim') { S.fTim = Number(t.value); gambar(); } if (t.id === 'fDash') { S.fDash = Number(t.value); gambar(); } if (t.id === 'fCapai') { S.fCapai = t.value; gambar(); }
    if (t.name === 'jwb') { var u = S.ujian; u.jawaban[u.soal[u.ke].id] = Number(t.value); simpan('ujian', u); $('#uInfo').textContent = Object.keys(u.jawaban).length + ' dari ' + u.soal.length + ' soal terjawab. ' + syaratUjian(u); $$('.titik button')[u.ke].classList.add('isi'); }
    if (t.dataset.poster && t.files[0]) { bacaEditor(); var mt = S.edit.materi[t.dataset.poster]; kecilkan(t.files[0], 1600, 1600, 'image/jpeg').then(function (d) { bacaEditor(); mt.posterBerkas = d; gambar(); }).catch(function (x) { pesan(x.message, 'salah'); }); }
    if (t.id === 'pLogo' && t.files[0]) pilihLogo(t.files[0]);
    if (t.id === 'sFile' && t.files[0]) periksaSop(BacaTabel.dariBerkas(t.files[0], true));
    if (t.id === 'tFile' && t.files[0]) periksaTautan(BacaTabel.dariBerkas(t.files[0], true));
    if (t.id === 'uFile' && t.files[0]) periksaUnggah(BacaTabel.dariBerkas(t.files[0]));
  });
  document.addEventListener('submit', function (e) { hentiDikte();
    e.preventDefault(); var f = e.target, b = $('button:not([type=button])', f), g = $('.galat', f), v = function (id) { return $('#' + id).value; }, p; g.textContent = '';
    if (f.id === 'fCari') p = cariDrive(v('cFolder').trim()).catch(function (x) { $('#uHasil').innerHTML = ''; throw new Error(galatSop(x)); }).then(function () { sibuk(b, false); });
    if (f.id === 'fMasuk') p = API.panggil('auth.masuk', { noId: v('noId'), pin: v('pin') }).then(function (d) { masukkan(d); lanjutkan(); });
    if (f.id === 'fBaru') {
      if (S.baru && v('pin') !== v('pin2')) { g.textContent = 'Kedua PIN belum sama.'; return; }
      p = API.panggil('auth.baru', S.baru ? { noId: S.baru.id, pin: v('pin') } : { noId: v('noId') }).then(function (d) { if (S.baru) { S.baru = null; masukkan(d); lanjutkan(); } else { S.baru = d; return gambar(); } }).catch(function (x) { throw x.kode === 'TIDAK_ADA' ? new Error(galatSop(x)) : x; });
    }
    if (f.id === 'fAktif') { if (v('pin') !== v('pin2')) { g.textContent = 'Kedua PIN belum sama.'; return; } p = API.panggil('auth.aktivasi', { noId: v('noId'), kode: v('kode'), pin: v('pin') }).then(function (d) { masukkan(d); lanjutkan(); }); }
    if (f.id === 'fTalk') {
      bacaTalk(); var q = S.drafTalk, kq = kunciTalk(q.tahun), kosong = q.tanya.findIndex(function (x) { return !x.hasil; }), saat = new Date();
      if (kosong >= 0) { g.textContent = 'Pertanyaan ' + (kosong + 1) + ': pilih hasil jawabannya.'; return; } if (!q.pemahaman || !q.penerapan) { g.textContent = 'Pilih pemahaman dan penerapannya.'; return; }
      q.waktu = new Date(saat.getTime() - saat.getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace('T', ' ');
      var antri = ubahAntre(q.kirimId, { o: q }), buang = function () { delete S.talk.isi[kq]; S.talk.karyawan = ''; simpanTalk(); }, nanti = function () { ke('tim'); pesan('Observasi tersimpan di HP ini. Terkirim sendiri saat sinyal kembali dan EduTW terbuka.'); };
      if (antri) { buang(); if (S.luring || !navigator.onLine) { nanti(); return; } }
      f.inert = true;
      p = Promise.race([kirimTalk(q), antri ? new Promise(function (ok) { setTimeout(ok, 15000, 'tunda'); }) : new Promise(function () { })]).then(function (d) {
        if (d === 'tunda') { nanti(); return; }
        if (!antri) buang(); S.fTim = q.minggu; ke('tim'); pesan('Observasi ' + q.nama + ' tersimpan.');
      }).catch(function (x) {
        if (x.kode === 'LOGIN') throw x;
        if (antri && !ditolak(x)) { nanti(); return; }
        f.inert = false; S.talk.karyawan = q.karyawan; S.talk.isi[kq] = q; simpanTalk(); ubahAntre(q.kirimId, null); throw x;
      });
    }
    if (f.id === 'fPutus') {
      var ok = !e.submitter || e.submitter.value === 'ya'; if (v('ptCat').trim().length < 3) { g.textContent = ok ? 'Tulis komentar untuk pengawas sebelum menyetujui.' : 'Tulis apa yang perlu diperbaiki.'; $('#ptCat').focus(); return; }
      b = e.submitter || b; p = API.panggil('pto.putuskan', { id: f.dataset.id, dikirim: f.dataset.dikirim, setuju: ok, catatan: v('ptCat') }).then(function (d) { isiCache('pto.masuk', d); ke('persetujuan'); pesan((ok ? 'Formulir disetujui.' : 'Formulir dikembalikan.') + ' Komentar Anda tampil di menu Observasi pengawas.'); });
    }
    if (f.id === 'fPto') {
      bacaPto(); var o = S.pto, salah = periksaPto(o); if (salah) { g.textContent = salah; return; }
      var masuk = ubahAntre(o.kirimId, { o: o }), tunda = function () { ke('tim'); pesan('Formulir tersimpan di HP ini. Terkirim sendiri saat sinyal kembali dan EduTW terbuka.'); };
      if (masuk) { S.pto = null; simpanDraf(); if (S.luring || !navigator.onLine) { tunda(); return; } }
      f.inert = true;
      p = Promise.race([kirimPto(o), masuk ? new Promise(function (ok) { setTimeout(ok, 15000, 'tunda'); }) : new Promise(function () { })]).then(function (d) {
        if (d === 'tunda') { tunda(); return; }
        if (!masuk) { S.pto = null; simpanDraf(); }
        pesan('Formulir PTO terkirim.' + ({ terkirim: ' Email sudah dikirim ke penyetuju.', gagal: ' Email gagal dikirim, jadi beri tahu lewat WhatsApp.' }[d.email] || ' Beri tahu penyetuju lewat WhatsApp.')); ke('ptocetak-' + o.kirimId);
      }).catch(function (x) {
        if (x.kode === 'LOGIN') throw x;                       // sudah pindah ke halaman masuk, formulirnya tetap di antrean
        if (masuk && !ditolak(x) && x.kode !== 'TIDAK_ADA') { tunda(); return; }
        f.inert = false; S.pto = o; simpanDraf(); ubahAntre(o.kirimId, null); throw new Error(galatSop(x));
      });
    }
    if (f.id === 'fAi') p = API.panggil('admin.ai.kunci', { nilai: v('aiK').trim() }).then(function () { S.cache = {}; gambar(); pesan('Kunci tersimpan dan diterima Google.'); });
    if (f.id === 'fKar') { var o = {}; ['id', 'nama', 'departemen', 'jabatan', 'kimper', 'peran', 'mulai', 'keluar'].forEach(function (k) { var x = $('#k_' + k); o[k] = x ? x.value : ''; }); var ada = !!f.dataset.id;
      if (!ada && S.cache['admin.karyawan'] && S.cache['admin.karyawan'].d.orang.some(function (x) { return x.id === o.id.toUpperCase().replace(/[^A-Z0-9]/g, ''); })) { g.textContent = 'No ID ini sudah terdaftar.'; return; }
      p = API.panggil('admin.karyawan.simpan', { baris: [o], lengkap: ada, aktif: ada ? $('#k_aktif').checked : true }).then(function (d) { isiCache('admin.karyawan', d); tutup(); gambar(); pesan('Data karyawan tersimpan.'); }); }
    sibuk(b, true, f.id === 'fMasuk' || (f.id === 'fBaru' && !S.baru) ? 'Memeriksa…' : f.id === 'fPto' || f.id === 'fTalk' ? 'Mengirim…' : ''); p.catch(function (x) { sibuk(b, false); g.textContent = x.message; });
  });
  window.addEventListener('hashchange', function () { tutup(); if (location.hash.indexOf('#materi-') !== 0) S.edit = null; if (location.hash !== '#susunsop') S.susun = null; if (location.hash.indexOf('#masuk') !== 0) { S.tuju = 0; if (!S.b) S.lalu = ''; } S.logoBaru = null; S.setuju = null; gambar(); });

  /* ---------- Mulai ---------- */
  if (!API.demo) { API.token = ambil('token') || ''; S.b = API.token ? ambil('beranda') : null; if (S.b) segarkanBeranda().then(function () { if (S.b && S.hal !== 'evaluasi' && S.hal !== 'pto' && S.hal !== 'talk' && S.hal.indexOf('materi-')) gambar(); }); }
  else if (location.hash && !TERBUKA[location.hash.slice(1).split('-')[0]]) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
  gambar(); siapkanBekal(); setTimeout(alirkan, 1500);
})();
