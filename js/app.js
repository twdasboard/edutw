(function () {
  'use strict';
  var $ = function (s, a) { return (a || document).querySelector(s); }, $$ = function (s, a) { return Array.prototype.slice.call((a || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var simpan = function (k, v) { try { if (v === null) sessionStorage.removeItem('edutw_' + k); else sessionStorage.setItem('edutw_' + k, JSON.stringify(v)); } catch (e) { } };
  var ambil = function (k) { try { return JSON.parse(sessionStorage.getItem('edutw_' + k)); } catch (e) { return null; } };
  var IK = {
    kunci: '<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z"/>', cek: '<path d="M4 12.5 9.5 18 20 6.5"/>', panah: '<path d="M9 5l7 7-7 7"/>', silang: '<path d="M6 6l12 12M18 6 6 18"/>',
    main: '<path d="M7 4.5v15l12-7.5z"/>', tambah: '<path d="M12 5v14M5 12h14"/>', besar: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/>', unggah: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', kembali: '<path d="M15 5l-7 7 7 7"/>'
  };
  var ikon = function (n) { return '<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true">' + IK[n] + '</svg>'; };
  var S = { b: null, cache: {}, seq: 0, ujian: null, edit: null };

  /* ---------- Umum ---------- */
  var pesanJeda;
  function pesan(t, jenis) { var p = $('#pesan'); p.textContent = t; p.className = 'tampil ' + (jenis || ''); clearTimeout(pesanJeda); pesanJeda = setTimeout(function () { p.className = ''; }, 5000); }
  function posterAman(u) { u = String(u || ''); return /^(https:\/\/|data:image\/|img\/)/.test(u) ? u : ''; }
  function dialog(judul, isi) { var d = $('#dialog'); d.className = ''; d.innerHTML = '<div class="d-kepala"><h2>' + esc(judul) + '</h2><button class="polos" data-aksi="tutup" aria-label="Tutup">' + ikon('silang') + '</button></div>' + isi; if (!d.open) d.showModal(); }
  function tutup() { var d = $('#dialog'); if (d.open) d.close(); d.innerHTML = ''; }
  function sibuk(btn, ya, teks) { if (!btn) return; if (ya) { btn.dataset.asal = btn.innerHTML; btn.disabled = true; btn.textContent = teks || 'Menyimpan…'; } else { btn.disabled = false; if (btn.dataset.asal) btn.innerHTML = btn.dataset.asal; } }
  function salin(t) {
    var cadangan = function () { dialog('Salin teks ini', '<p>Pilih semua teks, lalu salin.</p><textarea readonly rows="8">' + esc(t) + '</textarea>'); var a = $('#dialog textarea'); a.focus(); a.select(); };
    try { navigator.clipboard.writeText(t).then(function () { pesan('Sudah disalin. Tempel di Excel atau WhatsApp.'); }, cadangan); } catch (e) { cadangan(); }
  }
  /* Tampilkan data tersimpan dulu, lalu segarkan di latar bila sudah lebih dari 30 detik */
  function baca(aksi) {
    var c = S.cache[aksi];
    if (c && Date.now() - c.t < 30000) return Promise.resolve(c.d);
    return API.panggil(aksi, {}, true).then(function (d) { S.cache[aksi] = { d: d, t: Date.now() }; aturLogo(d.logo); return d; });
  }
  function isiCache(aksi, d) { S.cache = {}; S.cache[aksi] = { d: d, t: Date.now() }; }
  function masukkan(d) { API.token = d.token; simpan('token', d.token); terapkan(d.beranda); }
  function terapkan(b) { S.b = b; simpan('beranda', b); aturLogo(b.logo); }
  function keluar(t) { API.token = ''; S.b = null; S.cache = {}; S.ujian = null; S.edit = null; ['token', 'beranda', 'ujian'].forEach(function (k) { simpan(k, null); }); tutup(); if (t) pesan(t, 'salah'); ke(t ? 'masuk' : 'beranda'); }
  /* Tanpa PIN: materi yang sudah dirilis, SOP, dan status. Selain itu wajib masuk. */
  var TERBUKA = { beranda: 1, minggu: 1, sop: 1, status: 1, masuk: 1 };
  function umum() { return baca('publik.beranda').then(function (d) { S.pub = d; if (!S.b) gambarKepala(S.hal.split('-')[0]); return d; }); }
  /* Setelah masuk, kembali ke evaluasi yang tadi dipilih. */
  function lanjutkan() {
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
    if (S.b) m = [['beranda', 'Belajar']].concat(p === 'pengawas' ? [['tim', 'Tim saya', !S.b.fitur.tim]] : [], p === 'admin' ? [['dashboard', 'Dashboard'], ['materi', 'Materi'], ['karyawan', 'Karyawan'], ['pengaturan', 'Pengaturan']] : [], [['status', 'Status']], [['sop', 'Buku saku SOP', !S.b.fitur.sop && p !== 'admin']]);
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
      (S.b ? '<span class="nama">' + esc(S.b.saya.nama) + '</span><button class="tepi" data-aksi="keluar">Keluar</button>' : '<a class="tombol putih" href="#masuk">Masuk</a>') + '</div></div>' +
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
    var f = S.fStatus = { m: $('#fM').value, d: $('#fD').value, n: $('#fN').value, s: $('#fS').value }, i = Number(f.m), n = f.n.trim().toLowerCase();
    var wajib = c.d.orang.filter(function (o) { return o.status[i] !== '-' && (!f.d || o.departemen === f.d); }), sudah = wajib.filter(function (o) { return o.status[i] === '1'; }).length;
    var l = wajib.filter(function (o) { return (!n || o.nama.toLowerCase().indexOf(n) >= 0) && (!f.s || o.status[i] === f.s); });
    w.innerHTML = '<div class="ringkas"><p><strong>' + sudah + '</strong> dari ' + wajib.length + ' sudah lulus</p><div class="batang"><i style="width:' + (wajib.length ? sudah / wajib.length * 100 : 0) + '%"></i></div></div>' +
      (l.length ? '<ul class="daftar">' + l.map(function (o) { var y = o.status[i] === '1'; return '<li><span><b>' + esc(o.nama) + '</b><small>' + esc(o.departemen) + '</small></span><span class="cap ' + (y ? 'ya' : 'belum') + '">' + (y ? 'Sudah' : 'Belum') + '</span></li>'; }).join('') + '</ul>' : '<p class="kosong">Tidak ada nama yang cocok dengan pilihan ini.</p>');
  }

  H.masuk = function (sub) {
    if (S.b) { ke('beranda'); return null; }
    var akt = sub === 'baru';
    return '<div class="login"><section><a class="balik" href="#' + (S.tuju ? 'minggu-' + S.tuju : 'beranda') + '">' + ikon('kembali') + (S.tuju ? 'Materi minggu ' + S.tuju : 'Belajar') + '</a><h1>' + (akt ? 'Buat PIN pertama Anda' : 'Masuk ke EduTW') + '</h1>' +
      (S.tuju ? '<p>Evaluasi minggu ' + S.tuju + ' terbuka setelah Anda masuk. Hasilnya dicatat atas nama Anda.</p>' : '') +
      (akt ? '<p>Minta kode aktivasi ke admin HSE. Kode hanya bisa dipakai satu kali.</p>' : '') +
      '<form id="' + (akt ? 'fAktif' : 'fMasuk') + '" novalidate><label for="noId">No ID<input id="noId" autocomplete="username" autocapitalize="characters" placeholder="Contoh: Z12345" required></label>' +
      (akt ? '<label for="kode">Kode aktivasi<input id="kode" autocomplete="off" autocapitalize="characters" placeholder="ABCD-2345" required></label>' : '') +
      '<label for="pin">' + (akt ? 'PIN baru, 6 sampai 12 angka' : 'PIN') + '<input id="pin" type="password" inputmode="numeric" autocomplete="' + (akt ? 'new-password' : 'current-password') + '" required></label>' +
      (akt ? '<label for="pin2">Ulangi PIN<input id="pin2" type="password" inputmode="numeric" autocomplete="new-password" required></label><p class="bantu">Jangan pakai PIN yang sama dengan PIN bank atau kata sandi lain.</p>' : '') +
      '<p class="galat" role="alert"></p><button class="tombol besar">' + (akt ? 'Simpan PIN dan masuk' : 'Masuk') + '</button></form>' +
      '<p class="ganti">' + (akt ? 'Sudah punya PIN? <a href="#masuk">Masuk</a>' : 'Pertama kali masuk? <a href="#masuk-baru">Buat PIN</a>. Lupa PIN? Minta kode baru ke admin HSE.') + '</p>' +
      (API.demo && !akt ? '<div class="demo"><p>Coba demo sebagai:</p>' + [['Karyawan', 'Z10003'], ['Pengawas', 'Z10002'], ['Admin HSE', 'Z10001']].map(function (a) { return '<button class="tepi" data-aksi="demo" data-id="' + a[1] + '">' + a[0] + '</button>'; }).join('') + '</div>' : '') + '</section></div>';
  };

  H.beranda = function () {
    if (!S.b) return umum().then(berandaUmum, function (e) { if (e.kode !== 'TIDAK_ADA') throw e; ke('status'); return null; });      // backend lama: halaman awal tetap Status
    var b = S.b, m = b.minggu, aktif = m.filter(function (x) { return x.keadaan === 'buka'; })[0], lulus = m.filter(function (x) { return x.keadaan === 'lulus'; }).length, sisa = m.length - lulus;
    return '<div class="wadah">' + (aktif ? '<section class="utama"><div><p class="tugas">Kerjakan sekarang</p><h1>Minggu ' + aktif.minggu + ': ' + esc(aktif.judul) + '</h1>' +
      (aktif.hasil ? '<p>Hasil terakhir ' + aktif.hasil.benar + ' dari ' + aktif.hasil.jumlah + ' benar, belum lulus. Baca lagi materinya, lalu ulangi.</p>' : '') + (sisa > 1 ? '<p>Masih ada ' + sisa + ' minggu yang belum selesai. Minggu berikutnya terbuka setelah minggu ini lulus.</p>' : '') +
      '<a class="tombol besar oranye" href="#minggu-' + aktif.minggu + '">Baca materi</a></div>' + (posterAman(aktif.poster) ? '<img src="' + esc(posterAman(aktif.poster)) + '" alt="">' : '') + '</section>'
      : '<section class="utama selesai"><div><h1>' + (m.length ? 'Semua evaluasi sudah lulus' : 'Belum ada materi yang dirilis') + '</h1><p>' + (m.length ? 'Materi minggu berikutnya muncul di sini setelah dirilis tim HSE.' : 'Materi pertama muncul di sini setelah dirilis tim HSE.') + '</p></div></section>') +
      (m.length ? '<h2>Safety Talk ' + b.tahun + '</h2><p class="hitung">' + lulus + ' dari ' + m.length + ' minggu lulus</p><ol class="jalur">' + m.slice().reverse().map(function (x) {
        var k = { lulus: ['cek', 'Lulus' + (x.hasil ? ', ' + x.hasil.benar + '/' + x.hasil.jumlah : '')], buka: ['panah', 'Kerjakan'], kunci: ['kunci', 'Evaluasi terkunci'] }[x.keadaan];
        return '<li class="' + x.keadaan + '"><a href="#minggu-' + x.minggu + '"><span class="tanda">' + ikon(k[0]) + '</span><span><small>Minggu ' + x.minggu + '</small><b>' + esc(x.judul) + '</b></span><em>' + k[1] + '</em></a></li>';
      }).join('') + '</ol>' : '') + '</div>';
  };

  function berandaUmum(d) {
    var m = d.minggu, x = m[m.length - 1];
    if (!x) return '<div class="wadah"><h1>Safety Talk ' + d.tahun + '</h1><p class="kosong">Materi pertama muncul di sini setelah dirilis tim HSE.</p></div>';
    return '<div class="wadah"><section class="utama"><div><p class="tugas">Materi terbaru</p><h1>Minggu ' + x.minggu + ': ' + esc(x.judul) + '</h1><p>Materi bisa dibaca tanpa masuk. No ID dan PIN hanya diminta saat mengerjakan evaluasi.</p><a class="tombol besar oranye" href="#minggu-' + x.minggu + '">Baca materi</a></div>' + (posterAman(x.poster) ? '<img src="' + esc(posterAman(x.poster)) + '" alt="">' : '') + '</section><h2>Safety Talk ' + d.tahun + '</h2><ol class="jalur">' +
      m.slice().reverse().map(function (y) { return '<li><a href="#minggu-' + y.minggu + '"><span class="tanda">' + ikon('panah') + '</span><span><small>Minggu ' + y.minggu + '</small><b>' + esc(y.judul) + '</b></span><em>Baca</em></a></li>'; }).join('') + '</ol></div>';
  }
  function cariMinggu(n) { return ((S.b || S.pub).minggu).filter(function (m) { return m.minggu === Number(n); })[0]; }

  H.minggu = function (n) {
    if (!S.b && !(S.cache['publik.beranda'] && S.pub)) return umum().then(function () { return H.minggu(n); }, function (e) { if (e.kode !== 'TIDAK_ADA') throw e; ke('masuk'); return null; });
    var x = cariMinggu(n); if (!x) { ke('beranda'); return null; }
    var p = posterAman(x.poster);
    return '<div class="wadah"><a class="balik" href="#beranda">' + ikon('kembali') + 'Semua minggu</a><div class="materi"><div class="m-judul"><p class="tugas">Minggu ' + x.minggu + '</p><h1>' + esc(x.judul) + '</h1></div><div class="m-poster">' + (p ? '<button class="m-besar" data-aksi="perbesar" data-m="' + x.minggu + '"><img src="' + esc(p) + '" alt="Poster Safety Talk minggu ' + x.minggu + ': ' + esc(x.judul) + '"><span>' + ikon('besar') + 'Ketuk untuk memperbesar</span></button>' : '<p class="kosong">Poster belum diunggah.</p>') + '</div><aside>' +
      (x.keadaan === 'lulus' ? '<p class="kotak ya">Anda sudah lulus' + (x.hasil ? ' dengan ' + x.hasil.benar + ' dari ' + x.hasil.jumlah + ' jawaban benar' : '') + '.</p>'
        : x.keadaan === 'kunci' ? '<p class="kotak kunci">' + ikon('kunci') + '<span>Evaluasi masih terkunci. Selesaikan dulu evaluasi <a href="#minggu-' + x.tunggu + '">minggu ' + x.tunggu + '</a>. Materinya tetap boleh dibaca.</span></p>'
          : (x.hasil ? '<p class="kotak">Hasil terakhir ' + x.hasil.benar + ' dari ' + x.hasil.jumlah + ' benar. Belum lulus.</p>' : '') + '<p>Baca poster sampai selesai, lalu kerjakan evaluasinya. Lulus bila minimal ' + (S.b || S.pub).batas + ' persen jawaban benar.</p><div class="m-mulai"><button class="tombol besar oranye" data-aksi="mulai" data-m="' + x.minggu + '">Mulai evaluasi</button></div>' + (S.b ? '' : '<p class="bantu">Evaluasi memerlukan No ID dan PIN.</p>')) +
      (x.video.length ? '<h2>Video tambahan</h2>' + x.video.map(function (v) {
        var y = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(v.url);
        return '<div class="video">' + (y && !API.demo ? '<iframe src="https://www.youtube-nocookie.com/embed/' + y[1] + '" title="' + esc(v.judul) + '" loading="lazy" allowfullscreen></iframe>' : '') + (/^https:\/\//.test(v.url) ? '<a href="' + esc(v.url) + '" target="_blank" rel="noopener">' + ikon('main') + esc(v.judul) + '</a>' : '') + '</div>';
      }).join('') : '') + '</aside></div></div>';
  };

  /* Poster selebar layar. Tombol mengubah ukurannya, dan poster digeser dengan jari atau roda tetikus. */
  function lihatPoster(n) {
    var x = cariMinggu(n); S.zum = 1;
    dialog('Poster minggu ' + x.minggu, '<div class="baris"><button class="tepi" data-aksi="zum" data-v="-1" aria-label="Perkecil">−</button><button class="tepi" data-aksi="zum" data-v="1" aria-label="Perbesar">+</button><span id="zInfo" role="status">100%</span></div><div class="p-gulir" tabindex="0" role="region" aria-label="Poster, bisa digeser"><img src="' + esc(posterAman(x.poster)) + '" alt="Poster Safety Talk minggu ' + x.minggu + ': ' + esc(x.judul) + '"></div>');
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
  function mulai(btn, m) {
    if (!S.b) { S.tuju = m; ke('masuk'); return; }
    sibuk(btn, true, 'Menyiapkan soal…');
    API.panggil('evaluasi.mulai', { minggu: m }, true).then(function (d) {
      S.ujian = { minggu: d.minggu, judul: d.judul, minimal: d.minimal, ke: 0, jawaban: {}, kirimId: idKirim(), soal: acak(d.soal).map(function (s) { return { id: s.id, tanya: s.tanya, bs: soalBS(s), opsi: (soalBS(s) ? function (x) { return x; } : acak)(s.opsi.map(function (o, i) { return [i, o]; })) }; }) };
      simpan('ujian', S.ujian); ke('evaluasi');
    }).catch(function (e) { sibuk(btn, false); pesan(e.message, 'salah'); });
  }
  H.evaluasi = function () {
    var u = S.ujian = S.ujian || ambil('ujian'); if (!u) { ke('beranda'); return null; }
    if (u.hasil) return hasilUjian(u);
    var s = u.soal[u.ke], n = u.soal.length, isi = Object.keys(u.jawaban).length, akhir = u.ke === n - 1;
    return '<div class="ujian"><div class="u-atas"><p>Minggu ' + u.minggu + '</p><p><b>Soal ' + (u.ke + 1) + ' dari ' + n + '</b></p></div><div class="titik">' + u.soal.map(function (x, i) { return '<button data-aksi="lompat" data-i="' + i + '" aria-label="Soal ' + (i + 1) + (u.jawaban[x.id] !== undefined ? ', sudah dijawab' : ', belum dijawab') + '" class="' + (u.jawaban[x.id] !== undefined ? 'isi ' : '') + (i === u.ke ? 'kini' : '') + '"></button>'; }).join('') + '</div>' +
      '<fieldset><legend>' + esc(s.tanya) + '</legend>' + s.opsi.map(function (o, i) { return '<label class="opsi"><input type="radio" name="jwb" value="' + o[0] + '"' + (u.jawaban[s.id] === o[0] ? ' checked' : '') + '><span>' + (s.bs ? '✓✕'[i] : 'ABCDE'[i]) + '</span>' + esc(o[1]) + '</label>'; }).join('') + '</fieldset>' +
      '<div class="u-bawah"><button class="tepi" data-aksi="mundur"' + (u.ke ? '' : ' disabled') + '>Sebelumnya</button>' + (akhir ? '<button class="tombol oranye" data-aksi="kirim">Kirim jawaban</button>' : '<button class="tombol" data-aksi="maju">Berikutnya</button>') + '</div><p class="bantu" id="uInfo">' + isi + ' dari ' + n + ' soal terjawab. Lulus bila minimal ' + u.minimal + ' benar.</p></div>';
  };
  function hasilUjian(u) {
    var h = u.hasil, lanjut = S.b.minggu.filter(function (x) { return x.keadaan === 'buka'; })[0];
    return '<div class="hasil ' + (h.lulus ? 'ya' : 'tidak') + '"><p class="angka">' + h.benar + '<small> dari ' + h.jumlah + ' benar</small></p><h1>' + (h.lulus ? 'Lulus minggu ' + u.minggu : 'Belum lulus minggu ' + u.minggu) + '</h1><p>' +
      (h.lulus ? (lanjut ? 'Evaluasi minggu ' + lanjut.minggu + ' sekarang terbuka.' : 'Semua evaluasi yang dirilis sudah selesai.') : 'Perlu minimal ' + h.minimal + ' jawaban benar. Baca lagi posternya, lalu ulangi evaluasi.') + '</p><div class="baris">' +
      (h.lulus ? (lanjut ? '<a class="tombol besar oranye" href="#minggu-' + lanjut.minggu + '">Lanjut ke minggu ' + lanjut.minggu + '</a>' : '') + '<a class="tepi" href="#beranda">Ke halaman Belajar</a>' : '<a class="tombol besar oranye" href="#minggu-' + u.minggu + '">Baca lagi materinya</a>') + '</div></div>';
  }
  function kirim(btn) {
    var u = S.ujian, kosong = u.soal.findIndex(function (s) { return u.jawaban[s.id] === undefined; });
    if (kosong >= 0) { u.ke = kosong; gambar(); pesan('Soal nomor ' + (kosong + 1) + ' belum dijawab.', 'salah'); return; }
    sibuk(btn, true, 'Mengirim…');
    API.panggil('evaluasi.kirim', { minggu: u.minggu, jawaban: u.jawaban, kirimId: u.kirimId }, true).then(function (d) {
      terapkan(d.beranda); S.cache = {}; u.hasil = { lulus: d.lulus, benar: d.benar, jumlah: d.jumlah, minimal: d.minimal }; simpan('ujian', null); gambar();
    }).catch(function (e) { sibuk(btn, false); pesan(e.message + (e.kode === 'JARINGAN' ? ' Jawaban Anda masih tersimpan di layar ini.' : ''), 'salah'); });
  }

  /* ---------- Pengawas ---------- */
  H.tim = function () {
    if (!S.b.fitur.tim) return tunggu('Tim saya', 'Menu ini aktif setelah admin mengisi daftar pengawas dan bawahannya.');
    return baca('tim.daftar').then(function (d) {
      if (!d.minggu.length || !d.orang.length) return '<div class="wadah"><h1>Tim saya</h1><p class="kosong">' + (d.orang.length ? 'Belum ada minggu yang dirilis.' : 'Belum ada karyawan yang terhubung dengan Anda. Hubungi admin HSE.') + '</p></div>';
      var m = S.fTim = S.fTim || d.minggu[d.minggu.length - 1].minggu;
      var lama = d.orang.filter(function (o) { return o.lama; }), kini = d.orang.filter(function (o) { return !o.lama; });
      var sudah = d.orang.filter(function (o) { return o.observasi.some(function (x) { return x.minggu === Number(m); }); }).length;
      return '<div class="wadah"><h1>Tim saya</h1><div class="saring">' + pilih('fTim', 'Minggu', d.minggu.map(function (x) { return [x.minggu, 'Minggu ' + x.minggu + ', ' + x.judul]; }), m) + '</div><p class="kotak' + (sudah ? ' ya' : '') + '"><span>Observasi minggu ini: <b>' + sudah + '</b> dari minimal 1 orang</span></p>' + (kini.length ? '<ul class="daftar">' + kini.map(baris).join('') + '</ul>' : '<p class="kosong">Saat ini tidak ada karyawan di tim Anda.</p>') + (lama.length ? '<h2>Pernah di tim Anda</h2><p class="bantu">Riwayat sampai minggu terakhir mereka di tim Anda.</p><ul class="daftar">' + lama.map(baris).join('') + '</ul>' : '') + '</div>';
      function baris(o) {
        var h = o.hasil[m], ob = o.observasi.filter(function (x) { return x.minggu === Number(m); }), isi = h && !h.kosong;
        return '<li><span><b>' + esc(o.nama) + '</b><small>' + (!h ? (o.lama && Number(m) > Number(o.sampai.slice(5)) ? 'Di tim Anda sampai minggu ' + Number(o.sampai.slice(5)) : 'Belum wajib di minggu ini') : isi ? h.benar + ' dari ' + h.jumlah + ' benar, ' + (h.lulus ? 'lulus' : 'belum lulus') : 'Belum mengisi evaluasi') + '</small>' + ob.map(function (x) { return '<small class="obs">' + esc(x.waktu.slice(0, 10)) + ': ' + esc(x.pemahaman) + ', ' + esc(x.penerapan.toLowerCase()) + (x.catatan ? '. ' + esc(x.catatan) : '') + '</small>'; }).join('') + '</span>' +
          (isi && !o.lama && (!o.boleh || o.boleh.indexOf(Number(m)) >= 0) ? '<button class="tepi" data-aksi="observasi" data-id="' + esc(o.id) + '">' + (ob.length ? 'Observasi lagi' : 'Observasi') + '</button>' : '') + '</li>';
      }
    });
  };
  function tunggu(j, t) { return '<div class="wadah"><h1>' + j + '</h1><p class="kosong">' + t + '</p><div class="baris"><a class="tepi" href="#beranda">Kembali ke Belajar</a></div></div>'; }

  /* ---------- Buku saku SOP ---------- */
  H.sop = function () {
    if (!S.b && !(S.cache['publik.beranda'] && S.pub)) return umum().then(function () { return H.sop(); }, function (e) { throw e.kode === 'TIDAK_ADA' ? new Error(galatSop(e)) : e; });
    var buka = (S.b || S.pub).fitur.sop, admin = !!S.b && S.b.saya.peran === 'admin', unggah = '<button class="' + (buka ? 'tepi' : 'tombol') + '" data-aksi="unggahSop">' + ikon('unggah') + 'Unggah Register SOP</button>';
    if (!buka) return admin ? '<div class="wadah"><h1>Buku saku SOP</h1><p class="kosong">Belum ada daftar SOP. Unggah file Register SOP untuk membuka menu ini bagi semua karyawan.</p><div class="baris">' + unggah + '</div></div>' : tunggu('Buku saku SOP', 'Menu ini aktif setelah daftar SOP tersedia.');
    return baca('sop.daftar').then(function (d) {
      var f = S.fSop = S.fSop || { b: '', q: '', m: '' }, bag = bagianSop(d.sop); if (bag.indexOf(f.b) < 0) f.b = '';
      var ada = d.sop.some(function (s) { return s.berlaku; }); if (!ada) f.m = '';
      return '<div class="wadah"><div class="judul-baris"><h1>Buku saku SOP</h1>' + (admin ? '<div class="baris">' + unggah + '<button class="tepi" data-aksi="cariDrive">Cari di Drive</button><button class="tepi" data-aksi="unggahTautan">' + ikon('unggah') + 'Unggah tautan</button></div>' : '') + '</div><div class="saring"><label for="fSq">Cari nomor atau judul<input id="fSq" type="search" placeholder="Contoh: tanggap darurat" value="' + esc(f.q) + '"></label>' +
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
    var f = S.fSop = { b: $('#fSb').value, q: $('#fSq').value, m: $('#fSm') ? $('#fSm').value : '' }, kata = f.q.toLowerCase().split(/\s+/).filter(String), dep = (S.b ? S.b.saya.departemen : '').trim().toUpperCase();
    var l = c.d.sop.filter(function (s) { var t = (s.nomor + ' ' + s.judul).toLowerCase(); return (!f.b || s.bagian === f.b) && (!f.m || masaSop(s).st === f.m) && kata.every(function (k) { return t.indexOf(k) >= 0; }); });
    var isi = l.filter(function (s) { return s.tautan; }).length;
    var milik = function (b) { return b.toUpperCase() === dep; }, bag = bagianSop(l); bag = bag.filter(milik).concat(bag.filter(function (b) { return !milik(b); }));
    var n = hitungMasa(l), masa = teksMasa(n);
    w.innerHTML = '<p class="hitung">' + l.length + ' SOP' + (l.length < c.d.sop.length ? ' dari ' + c.d.sop.length : '') + (isi ? '. ' + isi + ' bisa dibuka, ketuk judulnya.' : '') + '</p>' + (masa ? '<div class="kotak awas"><span><b>Masa berlaku SOP</b><br>' + masa + (n.segera ? ' dalam 30 hari' : '') + '.</span></div>' : '') + (l.length ? bag.map(function (b) {
      var x = l.filter(function (s) { return s.bagian === b; }), mb = teksMasa(hitungMasa(x));
      return '<details class="sop"' + (kata.length || f.b || f.m || milik(b) || bag.length === 1 ? ' open' : '') + '><summary><b>' + esc(b) + '</b><small>' + x.length + ' SOP' + (milik(b) ? ', departemen Anda' : '') + (mb ? ', ' + mb : '') + '</small></summary><ul class="daftar">' + x.map(function (s) { var g = masaSop(s), t = '<span><b>' + esc(s.judul) + '</b><small>' + esc(s.nomor) + '</small>' + (g.cap ? '<span class="masa"><i class="cap ' + { habis: 'habis', segera: 'belum', ya: 'ya' }[g.st] + '">' + g.cap + '</i>' + g.ket + '</span>' : '') + '</span>'; return /^https:\/\//.test(s.tautan || '') ? '<li><a class="buka" href="' + esc(s.tautan) + '" target="_blank" rel="noopener">' + t + ikon('panah') + '</a></li>' : '<li>' + t + '</li>'; }).join('') + '</ul></details>';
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
  function formObservasi(id) {
    var d = S.cache['tim.daftar'].d, o = d.orang.filter(function (x) { return x.id === id; })[0], grup = function (nm, j, l) { return '<fieldset class="pil"><legend>' + j + '</legend>' + l.map(function (x) { return '<label><input type="radio" name="' + nm + '" value="' + esc(x) + '"><span>' + esc(x) + '</span></label>'; }).join('') + '</fieldset>'; };
    dialog('Observasi ' + o.nama, '<form id="fObs" data-id="' + esc(id) + '"><p>Minggu ' + S.fTim + '</p>' + grup('pemahaman', 'Pemahaman materi', d.pemahaman) + grup('penerapan', 'Penerapan di lapangan', d.penerapan) + '<label for="obsCat">Catatan (boleh kosong)<textarea id="obsCat" rows="3" maxlength="500"></textarea></label><p class="galat" role="alert"></p><button class="tombol besar">Simpan observasi</button></form>');
  }

  /* ---------- Admin: dashboard ---------- */
  H.dashboard = function () {
    return baca('admin.dashboard').then(function (d) {
      if (!d.minggu.length) return tunggu('Dashboard ' + d.tahun, 'Belum ada minggu yang dirilis. Mulai dari menu Materi.');
      var ok = function (v) { return /^Lulus/.test(v); }, i = S.fDash === undefined || S.fDash >= d.minggu.length ? d.minggu.length - 1 : S.fDash;
      var hit = function (l, n) { var w = l.filter(function (o) { return o.hasil[n] !== '-'; }), s = w.filter(function (o) { return ok(o.hasil[n]); }).length; return [s, w.length, w.length ? Math.round(s / w.length * 100) : 0]; };
      var dep = Array.from(new Set(d.orang.map(function (o) { return o.departemen; }))).sort(), batang = function (nm, h) { return '<div class="grafik"><span>' + esc(nm) + '</span><div class="batang"><i style="width:' + h[2] + '%"></i></div><b>' + h[2] + '%</b><small>' + h[0] + '/' + h[1] + '</small></div>'; };
      var telat = d.orang.map(function (o) { var t = d.minggu.filter(function (m, n) { var v = o.hasil[n]; return v !== '-' && !ok(v); }).map(function (m) { return m.minggu; }); return { o: o, n: t.length, t: t, h: o.hasil[i] }; }).filter(function (x) { return x.n && !x.o.keluar; }).sort(function (a, b) { return b.n - a.n || a.o.nama.localeCompare(b.o.nama); });
      return '<div class="wadah lebar"><h1>Dashboard ' + d.tahun + '</h1><div class="dua"><section><h2>Lulus per minggu</h2>' + d.minggu.map(function (m, n) { return batang('Minggu ' + m.minggu, hit(d.orang, n)); }).join('') + '</section><section><h2>Per departemen</h2><div class="saring">' + pilih('fDash', 'Minggu', d.minggu.map(function (m, n) { return [n, 'Minggu ' + m.minggu + ', ' + m.judul]; }), i) + '</div>' + dep.map(function (x) { return [x, hit(d.orang.filter(function (o) { return o.departemen === x; }), i)]; }).filter(function (x) { return x[1][1]; }).map(function (x) { return batang(x[0], x[1]); }).join('') + '</section></div><p class="bantu">Persentase dihitung dari karyawan yang bekerja di minggu itu. Karyawan baru dihitung sejak minggu mulainya, dan yang keluar tidak dihitung lagi setelah minggu keluarnya.</p>' +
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
    var d = S.cache['admin.dashboard'].d, sel = function (v) { v = String(v); if (/^[=+\-@]/.test(v) && v !== '-') v = "'" + v; return p === '\t' ? v.replace(/[\t\n]/g, ' ') : '"' + v.replace(/"/g, '""') + '"'; };
    return [['No ID', 'Nama', 'Departemen', 'Keterangan'].concat(d.minggu.map(function (m) { return 'Minggu ' + m.minggu; }))].concat(d.orang.map(function (o) { return [o.id, o.nama, o.departemen, o.keluar ? 'Sudah keluar' : 'Bekerja'].concat(o.hasil.map(function (h) { return h === '-' ? 'Tidak dihitung' : h || 'Belum mengisi'; })); })).map(function (r) { return r.map(sel).join(p); }).join('\n');
  }

  /* ---------- Admin: materi ---------- */
  H.materi = function (n) {
    return baca('admin.materi').then(function (d) {
      if (n) return editor(d, Number(n));
      var baru = d.minggu.length ? d.minggu[d.minggu.length - 1].minggu + 1 : 1;
      return '<div class="wadah"><div class="judul-baris"><h1>Materi Safety Talk ' + d.tahun + '</h1>' + (baru <= 52 ? '<a class="tombol" href="#materi-' + baru + '">' + ikon('tambah') + 'Minggu ' + baru + '</a>' : '') + '</div>' + (d.minggu.length ? '<ul class="daftar">' + d.minggu.slice().reverse().map(function (m) {
        return '<li><a class="blok" href="#materi-' + m.minggu + '"><span><b>Minggu ' + m.minggu + ': ' + esc(m.judul) + '</b><small>' + m.soal.length + ' soal' + (m.status === 'rilis' && m.disetujuiOleh ? ', disetujui ' + esc(m.disetujuiOleh) : '') + '</small></span><span class="cap ' + (m.status === 'rilis' ? 'ya' : 'draf') + '">' + (m.status === 'rilis' ? 'Rilis' : 'Draf') + '</span></a></li>';
      }).join('') + '</ul>' : '<p class="kosong">Belum ada materi. Mulai dengan membuat minggu 1.</p>') + '</div>';
    });
  };
  /* Soal benar/salah disimpan sebagai soal dengan dua pilihan tetap, jadi penilaian di server tidak berbeda. */
  var BS = ['Benar', 'Salah'];
  function soalBS(s) { return s.opsi.length === 2 && s.opsi[0] === BS[0] && s.opsi[1] === BS[1]; }
  function soalKosong() { return { id: '', tanya: '', opsi: ['', '', '', ''], kunci: null }; }
  function editor(d, n) {
    var m = d.minggu.filter(function (x) { return x.minggu === n; })[0], rilis = m && m.status === 'rilis';
    if (!S.edit || S.edit.minggu !== n || (rilis && !S.edit.rilis)) S.edit = m ? JSON.parse(JSON.stringify(m)) : { minggu: n, judul: '', poster: '', video: [], soal: [soalKosong()], status: 'draf' };
    var e = S.edit; e.rilis = rilis; var k = rilis ? ' disabled' : '';
    return '<div class="wadah editor"><a class="balik" href="#materi">' + ikon('kembali') + 'Semua materi</a><h1>Minggu ' + n + '</h1>' +
      (rilis ? '<div class="kotak ya"><span>Sudah dirilis. Untuk memperbaiki isinya, tarik dulu. Selama ditarik, karyawan yang belum lulus minggu ini harus menunggu, dan yang sudah lulus tetap lulus.</span><button class="tepi" data-aksi="tarik" data-m="' + n + '">Tarik untuk diperbaiki</button></div>' : '') +
      '<div class="dua"><div><label for="eJudul">Judul materi<input id="eJudul" maxlength="150" value="' + esc(e.judul) + '"' + k + '></label><label for="eVideo">Tautan video tambahan (boleh kosong)<input id="eVideo" type="url" placeholder="https://" value="' + esc(e.video[0] ? e.video[0].url : '') + '"' + k + '></label><label for="eVideoJ">Judul video<input id="eVideoJ" maxlength="120" value="' + esc(e.video[0] ? e.video[0].judul : '') + '"' + k + '></label></div>' +
      '<div class="e-poster">' + (posterAman(e.posterBerkas || e.poster) ? '<img src="' + esc(posterAman(e.posterBerkas || e.poster)) + '" alt="Poster minggu ' + n + '">' : '<p>Belum ada poster</p>') + (rilis ? '' : '<label class="tepi berkas">' + ikon('unggah') + 'Pilih poster<input id="ePoster" type="file" accept="image/*"></label>') + '</div></div>' +
      '<div class="judul-baris"><h2>Soal (' + e.soal.length + ')</h2>' + (rilis ? '' : '<button class="tepi" data-aksi="tempelSoal">Tempel banyak soal</button>') + '</div><p class="bantu">Isi ' + d.min + ' sampai ' + d.maks + ' soal. Pilih lingkaran di samping jawaban yang benar.</p>' +
      e.soal.map(function (s, i) {
        return '<fieldset class="soal"' + k + '><legend>Soal ' + (i + 1) + '</legend><label class="sr" for="t' + i + '">Pertanyaan</label><textarea id="t' + i + '" data-i="' + i + '" rows="2" placeholder="' + (soalBS(s) ? 'Tulis pernyataan' : 'Tulis pertanyaan') + '">' + esc(s.tanya) + '</textarea>' + (soalBS(s) ? BS.map(function (o, j) { return '<label class="e-opsi"><input type="radio" name="k' + i + '" data-i="' + i + '" data-j="' + j + '"' + (s.kunci === j ? ' checked' : '') + '>' + o + '</label>'; }).join('') : s.opsi.map(function (o, j) { return '<div class="e-opsi"><input type="radio" name="k' + i + '" data-i="' + i + '" data-j="' + j + '" aria-label="Pilihan ' + 'ABCDE'[j] + ' benar"' + (s.kunci === j ? ' checked' : '') + '><input id="o' + i + '-' + j + '" data-i="' + i + '" data-j="' + j + '" aria-label="Pilihan ' + 'ABCDE'[j] + '" placeholder="Pilihan ' + 'ABCDE'[j] + '" value="' + esc(o) + '"></div>'; }).join('')) + (rilis ? '' : '<button class="polos merah" data-aksi="hapusSoal" data-i="' + i + '">Hapus soal ini</button>') + '</fieldset>';
      }).join('') + (rilis ? '' : (e.soal.length < d.maks ? '<div class="baris"><button class="tepi" data-aksi="tambahSoal">' + ikon('tambah') + 'Pilihan ganda</button><button class="tepi" data-aksi="tambahSoal" data-bs="1">' + ikon('tambah') + 'Benar atau salah</button></div>' : '') +
        '<div class="simpan"><label class="cek"><input id="eCek" type="checkbox"> Semua soal dan kunci jawaban sudah saya periksa</label><div class="baris"><button class="tepi" data-aksi="simpanMateri">Simpan draf</button><button class="tombol oranye" data-aksi="rilis">Simpan dan rilis</button></div></div>') + '</div>';
  }
  function bacaEditor() {
    var e = S.edit; if (!e || e.rilis || !$('#eJudul')) return;
    e.judul = $('#eJudul').value; var v = $('#eVideo').value.trim(); e.video = v ? [{ url: v, judul: $('#eVideoJ').value }].concat(e.video.slice(1)) : e.video.slice(1);
    $$('.soal textarea').forEach(function (t) { e.soal[t.dataset.i].tanya = t.value; });
    $$('.e-opsi input').forEach(function (o) { var s = e.soal[o.dataset.i]; if (o.type === 'radio') { if (o.checked) s.kunci = Number(o.dataset.j); } else s.opsi[o.dataset.j] = o.value; });
  }
  /* Pilihan yang dibiarkan kosong dibuang, dan kunci digeser mengikuti */
  function siapKirim(e) {
    return { minggu: e.minggu, judul: e.judul, video: e.video, posterBerkas: e.posterBerkas || '', soal: e.soal.map(function (s) {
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
      var belum = d.orang.filter(function (o) { return o.aktif && o.akun === 'belum'; }).length;
      return '<div class="wadah lebar"><div class="judul-baris"><h1>Karyawan</h1><div class="baris"><a class="tepi" href="#relasi">Atur pengawas</a><button class="tepi" data-aksi="unggahData">' + ikon('unggah') + 'Unggah data</button><button class="tombol" data-aksi="formKaryawan">' + ikon('tambah') + 'Tambah data</button></div></div>' +
        '<div class="kotak"><span><b>Menu Tim saya untuk pengawas: ' + (d.fitur.tim ? 'aktif' : 'nonaktif') + '</b><br>' + (d.fitur.tim ? 'Pengawas bisa melihat nilai bawahannya dan mengisi observasi.' : d.punyaRelasi ? 'Pengawas sudah dihubungkan. Aktifkan bila daftarnya sudah benar.' : 'Hubungkan dulu pengawas dengan karyawannya di Atur pengawas.') + '</span><button class="tepi" data-aksi="fitur" data-v="' + (d.fitur.tim ? '' : '1') + '"' + (d.fitur.tim || d.punyaRelasi ? '' : ' disabled') + '>' + (d.fitur.tim ? 'Nonaktifkan' : 'Aktifkan') + '</button></div>' +
        (belum ? '<div class="kotak"><span>' + belum + ' karyawan belum punya kode aktivasi.</span><button class="tepi" data-aksi="kodeSemua">Buat kode untuk semuanya</button></div>' : '') +
        '<div class="saring"><label for="fK">Cari nama, No ID, atau departemen<input id="fK" type="search" value="' + esc(S.fK || '') + '"></label></div><div id="hKar"></div></div>';
    });
  };
  function isiKaryawan() {
    var w = $('#hKar'), c = S.cache['admin.karyawan']; if (!w || !c) return; var q = (S.fK = $('#fK').value).trim().toLowerCase();
    var l = c.d.orang.filter(function (o) { return !q || (o.nama + ' ' + o.id + ' ' + o.departemen).toLowerCase().indexOf(q) >= 0; });
    w.innerHTML = '<p class="hitung">' + l.length + ' karyawan</p><div class="gulir"><table><thead><tr><th>Nama</th><th>Departemen</th><th>Peran</th><th>Akun</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (o) {
      return '<tr' + (o.aktif ? '' : ' class="pudar"') + '><td><b>' + esc(o.nama) + '</b><small>' + esc(o.id) + '</small></td><td>' + esc(o.departemen) + '</td><td>' + esc(o.peran) + '</td><td>' + (!o.aktif ? 'Sudah keluar' + (o.keluar ? ', minggu ' + Number(o.keluar.slice(5)) : '') : { aktif: 'PIN aktif', menunggu: 'Menunggu aktivasi', belum: 'Belum ada kode' }[o.akun]) + '</td><td><button class="tepi kecil" data-aksi="formKaryawan" data-id="' + esc(o.id) + '">Ubah</button></td></tr>';
    }).join('') + '</tbody></table></div>' + (l.length > 300 ? '<p class="bantu">Menampilkan 300 pertama. Pakai pencarian untuk menemukan yang lain.</p>' : '');
  }
  function formKaryawan(id) {
    var o = id ? S.cache['admin.karyawan'].d.orang.filter(function (x) { return x.id === id; })[0] : { peran: 'karyawan', aktif: true, mulai: S.cache['admin.karyawan'].d.mingguKini || '' }, t = function (k, l, x) { return '<label for="k_' + k + '">' + l + '<input id="k_' + k + '" value="' + esc(o[k]) + '" ' + (x || '') + '></label>'; };
    dialog(id ? 'Ubah data karyawan' : 'Tambah karyawan', '<form id="fKar" data-id="' + esc(id || '') + '"><div class="dua rapat">' + t('id', 'No ID', id ? 'readonly' : 'placeholder="Z12345 atau TW12345"') + t('nama', 'Nama') + t('departemen', 'Departemen') + t('jabatan', 'Jabatan') + t('kimper', 'KIMPER') + pilih('k_peran', 'Peran', [['karyawan', 'Karyawan'], ['pengawas', 'Pengawas'], ['admin', 'Admin HSE']], o.peran) + (id ? '' : t('pengawas', 'No ID pengawas', 'placeholder="Pisahkan dengan koma bila beberapa"')) + t('mulai', 'Minggu mulai', 'placeholder="Kosong = minggu 1"') + t('keluar', 'Minggu keluar', 'placeholder="Kosong = masih bekerja"') + '</div><p class="bantu">Karyawan dihitung dari minggu mulai sampai minggu keluar. Riwayat sebelum keluar tetap tersimpan.' + (id ? ' Pengawas diatur di halaman <a href="#relasi">Atur pengawas</a>' + (o.pengawas ? ', sekarang: ' + esc(o.pengawas.split(', ').map(function (a) { var x = S.cache['admin.karyawan'].d.orang.filter(function (y) { return y.id === a; })[0]; return x ? x.nama : a; }).join(', ')) : '') + '.' : '') + '</p>' +
      (id ? '<label class="cek"><input id="k_aktif" type="checkbox"' + (o.aktif ? ' checked' : '') + '> Masih bekerja</label>' : '') + '<p class="galat" role="alert"></p><div class="baris"><button class="tombol">Simpan</button>' + (id && o.aktif ? '<button type="button" class="tepi" data-aksi="kodeSatu" data-id="' + esc(id) + '">' + (o.akun === 'aktif' ? 'Reset PIN' : 'Buat kode aktivasi') + '</button>' : '') + '</div></form>');
  }
  function formUnggah() {
    dialog('Unggah data karyawan', '<p>Pilih file Excel (.xlsx) atau CSV yang punya kolom <b>No ID</b>, <b>Nama</b>, dan <b>Departemen</b>. Kolom Jabatan, KIMPER, Peran, No ID Pengawas, Minggu mulai, dan Minggu keluar boleh ditambahkan. Beberapa pengawas dipisahkan dengan koma.</p><p class="bantu">File Databased Evaluasi Safety Talk 2026 juga bisa langsung dipakai. EduTW hanya membaca tab DataDashboard.</p><label class="tepi berkas">' + ikon('unggah') + 'Pilih file<input id="uFile" type="file" accept=".xlsx,.csv,.txt"></label><label for="uTempel">Atau salin tabel dari Excel, lalu tempel di sini<textarea id="uTempel" rows="4"></textarea></label><button class="tepi" data-aksi="bacaTempel">Periksa data</button><div id="uHasil"></div>');
  }
  function periksaUnggah(p) {
    var w = $('#uHasil'); w.innerHTML = '<p class="tunggu">Memeriksa data…</p>'; var info;
    p.then(function (l) { info = BacaTabel.karyawan(l); if (!info) throw new Error('Kolom No ID dan Nama tidak ditemukan. Pastikan baris judul ikut disertakan.'); return API.panggil('admin.karyawan.periksa', { baris: info.data }, true); }).then(function (h) {
      var baik = h.filter(function (x) { return !x.salah.length; }), buruk = h.filter(function (x) { return x.salah.length; }), baru = baik.filter(function (x) { return x.baru; }).length; S.unggah = baik.map(function (x) { return x.data; });
      w.innerHTML = '<div class="kotak ' + (baik.length ? 'ya' : '') + '"><span><b>' + baik.length + ' baris siap disimpan</b><br>' + baru + ' karyawan baru, ' + (baik.length - baru) + ' diperbarui.' + (baru && S.cache['admin.karyawan'].d.mingguKini ? ' Karyawan baru tanpa minggu mulai dihitung mulai minggu ' + S.cache['admin.karyawan'].d.mingguKini + '.' : '') + (info.keluar ? ' ' + info.keluar + ' orang dilewati karena sudah keluar menurut file.' : '') + '</span></div>' + (buruk.length ? '<h3>' + buruk.length + ' baris perlu diperbaiki</h3><p class="bantu">Baris ini tidak ikut disimpan.</p><ul class="salah">' + buruk.slice(0, 50).map(function (x) { return '<li>Baris ' + esc(x.baris) + ': ' + esc(x.data.id || 'tanpa No ID') + ' ' + esc(x.data.nama) + '. ' + esc(x.salah.join(', ')) + '.</li>'; }).join('') + '</ul>' : '') + (baik.length ? '<button class="tombol besar" data-aksi="simpanUnggah">Simpan ' + baik.length + ' karyawan</button>' : '');
    }).catch(function (e) { w.innerHTML = '<p class="galat">' + esc(e.message) + '</p>'; });
  }
  function buatKode(btn, p) {
    sibuk(btn, true, 'Membuat kode…');
    API.panggil('admin.karyawan.kode', p).then(function (d) {
      isiCache('admin.karyawan', d.daftar); gambar(); S.kode = d.kode;
      dialog(d.kode.length === 1 ? 'Kode aktivasi' : d.kode.length + ' kode aktivasi', '<p>Kode hanya tampil sekali. Salin sekarang, lalu berikan langsung ke masing-masing orang.</p><div class="gulir pendek"><table><tbody>' + d.kode.map(function (k) { return '<tr><td><b>' + esc(k.nama) + '</b><small>' + esc(k.id) + ', ' + esc(k.departemen) + '</small></td><td class="kode">' + esc(k.kode) + '</td></tr>'; }).join('') + '</tbody></table></div><button class="tombol besar" data-aksi="salinKode">Salin semua</button>');
    }).catch(function (e) { sibuk(btn, false); pesan(e.message, 'salah'); });
  }

  /* ---------- Admin: relasi pengawas dan karyawan ---------- */
  var mg = function (id) { return id ? (S.b.tahun && Number(id.slice(0, 4)) !== Number(S.b.tahun) ? id.slice(0, 4) + ' ' : '') + 'minggu ' + Number(id.slice(5)) : ''; };
  var masaRelasi = function (r) { return (r.mulai ? 'Dari ' + mg(r.mulai) : 'Sejak awal') + (r.sampai ? ' sampai ' + mg(r.sampai) : ''); };
  function dRel() { var d = S.cache['admin.relasi'].d; if (!d.per) { d.per = {}; d.orang.forEach(function (o) { d.per['_' + o.id] = o; }); } return d; }
  function namaRel(d, id) { var o = d.per['_' + id]; return o ? o.nama : id; }
  function daftarDept(d) { return d.orang.filter(function (o) { return o.kerja; }).map(function (o) { return o.departemen; }).filter(function (x, i, l) { return x && l.indexOf(x) === i; }).sort(); }
  function bedaDept(d, r) { var a = d.per['_' + r.pengawas], k = d.per['_' + r.karyawan]; return !!a && !!k && a.departemen.trim().toUpperCase() !== k.departemen.trim().toUpperCase(); }
  function pilihDept(id, d, nilai, label) { return pilih(id, label || 'Departemen', [['', 'Semua departemen']].concat(daftarDept(d).map(function (x) { return [x, x]; })), nilai || ''); }
  H.relasi = function () {
    return baca('admin.relasi').catch(function (e) { throw e.kode === 'TIDAK_ADA' ? new Error(galatSop(e)) : e; }).then(function (d) {
      var f = S.fRel = S.fRel || { q: '', d: '', s: 'aktif' };
      return '<div class="wadah lebar"><a class="balik" href="#karyawan">' + ikon('kembali') + 'Karyawan</a><div class="judul-baris"><h1>Atur pengawas</h1><div class="baris"><button class="tepi" data-aksi="salinRelasi">Salin untuk Excel</button><button class="tepi" data-aksi="unggahRelasi">' + ikon('unggah') + 'Unggah daftar</button><button class="tombol" data-aksi="hubungkan">' + ikon('tambah') + 'Hubungkan</button></div></div>' +
        '<p class="bantu">Satu karyawan boleh punya beberapa pengawas. Setiap pengawas mengisi dan melihat observasinya sendiri. Bila karyawan pindah tugas, isi minggu akhirnya supaya riwayatnya tetap ada.</p>' +
        '<div class="saring"><label for="fRq">Cari nama atau No ID<input id="fRq" type="search" value="' + esc(f.q) + '"></label>' + pilihDept('fRd', d, f.d, 'Departemen karyawan') + pilih('fRs', 'Tampilkan', [['aktif', 'Masih berlaku'], ['semua', 'Semua, termasuk yang sudah berakhir'], ['tanpa', 'Belum punya pengawas'], ['beda', 'Lintas departemen'], ['diawasi', 'Pengawas yang ikut diawasi']], f.s) + '</div><div id="hRel"></div></div>';
    });
  };
  function isiRelasi() {
    var w = $('#hRel'); if (!w || !S.cache['admin.relasi']) return;
    var d = dRel(), f = S.fRel = { q: $('#fRq').value, d: $('#fRd').value, s: $('#fRs').value }, q = f.q.trim().toLowerCase(), per = {};
    var cocok = function (o) { return !!o && (o.nama + ' ' + o.id).toLowerCase().indexOf(q) >= 0; }, khusus = f.s === 'beda' || f.s === 'diawasi';
    d.relasi.forEach(function (r, i) {
      if (f.s !== 'semua' && r.st === 'selesai') return;
      var k = d.per['_' + r.karyawan] || {};
      if (f.s === 'beda' && !bedaDept(d, r) || f.s === 'diawasi' && k.peran !== 'pengawas') return;
      if (f.s !== 'tanpa' && !cocok(k) && !cocok(d.per['_' + r.pengawas])) return;        // hanya hubungan yang cocok, karena yang tampil bisa dihapus sekaligus
      (per['_' + r.karyawan] = per['_' + r.karyawan] || []).push({ r: r, i: i });
    });
    var l = d.orang.filter(function (o) {
      var a = per['_' + o.id];
      if (f.d && o.departemen !== f.d) return false;
      if (f.s === 'tanpa') return o.kerja && o.peran === 'karyawan' && !a && cocok(o);
      return a && (o.kerja || f.s === 'semua') && (cocok(o) || a.some(function (x) { return cocok(d.per['_' + x.r.pengawas] || { nama: '', id: x.r.pengawas }); }));
    });
    var tampil = f.s !== 'tanpa' ? l.reduce(function (a, o) { return a.concat(per['_' + o.id].map(function (x) { return x.r; })); }, []) : [];
    S.relTampil = tampil;
    /* Di layar lebar, daftar yang tiap barisnya pendek dibagi dua kolom. Yang pengawasnya banyak tetap satu kolom, dan pengawasnya berjajar ke samping. */
    var dua = l.length > 1 && l.every(function (o) { return f.s === 'tanpa' || per['_' + o.id].length < 2; }), judul = '<div aria-hidden="true"><span>Karyawan</span><span>Diawasi oleh</span></div>';
    w.innerHTML = '<div class="r-atas"><p class="hitung">' + l.length + (f.s === 'tanpa' ? ' karyawan belum punya pengawas' : ' karyawan' + (tampil.length ? ', ' + tampil.length + ' hubungan' : '')) + '</p>' + (tampil.length ? '<button class="tepi kecil merah" data-aksi="formHapusBanyak">Hapus banyak</button>' : '') + '</div>' + (khusus && tampil.length ? kelompok(d, tampil, f.s) : '') + (l.length ? (f.s === 'tanpa' ? '' : '<div class="r-judul' + (dua ? ' dua-kolom' : '') + '">' + judul + (dua ? judul : '') + '</div>') + '<ul class="daftar relasi' + (dua ? ' dua-kolom' : '') + (f.s === 'tanpa' ? ' tanpa' : '') + '">' + l.slice(0, 200).map(function (o) {
      return '<li><span><b>' + esc(o.nama) + '</b><small>' + esc(o.id) + ', ' + esc(o.departemen) + '</small></span>' + (f.s === 'tanpa' ? '<button class="tepi kecil" data-aksi="hubungkan" data-id="' + esc(o.id) + '">Hubungkan</button>' : '<div><p class="r-oleh">Diawasi oleh</p><ul>' + per['_' + o.id].map(function (x) {
        var a = d.per['_' + x.r.pengawas];
        return '<li' + (x.r.st === 'selesai' ? ' class="pudar"' : '') + '><span>' + esc(namaRel(d, x.r.pengawas)) + '<small>' + (a ? esc(a.departemen) + (bedaDept(d, x.r) ? ' <b class="beda">lintas departemen</b>' : '') + ' · ' : '') + masaRelasi(x.r) + (x.r.st === 'selesai' ? ', sudah berakhir' : x.r.st === 'nanti' ? ', belum mulai' : '') + '</small></span><button class="tepi kecil" data-aksi="ubahRelasi" data-i="' + x.i + '" aria-label="Ubah pengawas ' + esc(namaRel(d, x.r.pengawas)) + ' untuk ' + esc(o.nama) + '">Ubah</button></li>';
      }).join('') + '</ul></div>') + '</li>';
    }).join('') + '</ul>' : '<p class="kosong">' + (f.s === 'tanpa' ? 'Semua karyawan yang cocok sudah punya pengawas.' : d.relasi.length ? 'Tidak ada yang cocok.' : 'Belum ada pengawas yang dihubungkan. Klik Hubungkan, atau unggah daftarnya dari Excel.') + '</p>') + (l.length > 200 ? '<p class="bantu">Menampilkan 200 pertama. Pakai pencarian atau pilih departemen untuk yang lain.</p>' : '');
  }
  function formRelasi(i) {
    var d = dRel(), r = S.rel = d.relasi[i];
    dialog('Ubah masa tugas', '<p><b>' + esc(namaRel(d, r.pengawas)) + '</b> mengawasi <b>' + esc(namaRel(d, r.karyawan)) + '</b>.<br>' + masaRelasi(r) + '.</p><form id="fRel"><label for="rSampai">Sampai minggu<input id="rSampai" inputmode="numeric" value="' + (r.sampai ? Number(r.sampai.slice(5)) : '') + '" placeholder="Kosong = masih berlaku"></label><p class="bantu">Pengawas tetap bisa melihat riwayat sampai minggu itu selama karyawannya masih satu departemen dengannya.</p><p class="galat" role="alert"></p><div class="baris"><button class="tombol">Simpan</button><button type="button" class="polos merah" data-aksi="hapusRelasi">Hapus karena salah input</button></div></form>');
  }
  /* Satu baris untuk setiap pengawas dan departemen yang diawasinya, supaya yang benar bisa dibiarkan dan yang salah dihapus sendiri. */
  function pisah(d, l) {
    var g = {}, urut = [];
    l.forEach(function (r) { var k = r.pengawas + '|' + d.per['_' + r.karyawan].departemen.trim().toUpperCase(); if (!g[k]) { g[k] = []; urut.push(k); } g[k].push(r); });
    return urut.map(function (k) { return g[k]; }).sort(function (a, b) { return b.length - a.length; });
  }
  function namaKel(d, x) { var a = d.per['_' + x[0].pengawas]; return '<b>' + esc(a ? a.nama : x[0].pengawas) + (a ? ' (' + esc(a.departemen) + ')' : '') + '</b><small>mengawasi ' + x.length + ' orang di ' + esc(d.per['_' + x[0].karyawan].departemen) + '</small>'; }
  /* Mencentang beberapa kelompok, lalu menghapusnya sekaligus. Isinya mengikuti saringan halaman, dan tidak ada yang tercentang sejak awal. */
  function formHapusBanyak() {
    var d = dRel(), f = S.fRel; S.relKel = pisah(d, S.relTampil);
    dialog('Hapus banyak hubungan', '<p>Centang yang salah. Yang tidak dicentang tetap tersimpan.</p><p class="bantu">' + (f.d ? 'Karyawan departemen ' + esc(f.d) : 'Karyawan semua departemen') + (f.q.trim() ? ', pencarian "' + esc(f.q.trim()) + '"' : '') + '. Untuk mempersempit, tutup dialog ini lalu ubah saringannya.</p><label class="cek"><input type="checkbox" id="hbSemua"><span>Pilih semua (' + S.relTampil.length + ' hubungan)</span></label><ul class="daftar hb">' + S.relKel.map(function (x, i) { return '<li><label class="cek"><input type="checkbox" data-hb="' + i + '"><span>' + namaKel(d, x) + '</span></label></li>'; }).join('') + '</ul><button class="tombol bahaya" data-aksi="lanjutHapus" disabled>Hapus</button>');
  }
  function pilihanHb() { return $$('[data-hb]').filter(function (x) { return x.checked; }).map(function (x) { return S.relKel[Number(x.dataset.hb)]; }); }
  function hitungHb() {
    var p = pilihanHb(), n = p.reduce(function (a, x) { return a + x.length; }, 0), b = $('[data-aksi=lanjutHapus]'), s = $('#hbSemua');
    b.disabled = !n; b.textContent = n ? 'Hapus ' + n + ' hubungan' : 'Hapus'; s.checked = p.length === S.relKel.length; s.indeterminate = p.length > 0 && !s.checked;
  }
  function yakinHapus(kel) {
    var d = dRel(), l = S.relHapus = [].concat.apply([], kel), sisa = d.relasi.length - l.length;
    dialog('Hapus ' + l.length + ' hubungan?', '<ul class="daftar hb">' + kel.map(function (x) { return '<li><span>' + namaKel(d, x) + '</span></li>'; }).join('') + '</ul><p>' + (sisa ? sisa + ' hubungan lain tetap tersimpan.' : '<b>Semua hubungan akan terhapus.</b>') + ' Data karyawan, nilai, dan observasi tidak ikut terhapus.</p><p class="bantu">Tidak ada tombol batal setelah ini. Bila perlu cadangan, klik Salin untuk Excel dulu.</p><div class="baris"><button class="tombol bahaya" data-aksi="hapusTampil">Ya, hapus ' + l.length + '</button><button class="tepi" data-aksi="tutup">Batal</button></div>');
  }
  function kelompok(d, l, s) {
    S.relKel = pisah(d, l);
    return '<div class="kotak awas kel"><p><b>' + (s === 'beda' ? 'Pengawas yang memegang departemen lain' : 'Pengawas yang ikut diawasi') + '</b><br>Biarkan yang memang benar. Hapus hanya yang salah.</p><ul class="daftar">' + S.relKel.map(function (x, i) {
      var a = d.per['_' + x[0].pengawas], o = d.per['_' + x[0].karyawan];
      return '<li><span><b>' + esc(a ? a.nama : x[0].pengawas) + (a ? ' (' + esc(a.departemen) + ')' : '') + '</b><small>mengawasi ' + x.length + (s === 'beda' ? ' karyawan ' : ' pengawas ') + esc(o.departemen) + '</small></span><button class="tepi kecil merah" data-aksi="formHapusRelasi" data-i="' + i + '" aria-label="Hapus ' + x.length + ' hubungan ' + esc(namaRel(d, x[0].pengawas)) + ' dengan ' + esc(o.departemen) + '">Hapus ' + x.length + '</button></li>';
    }).join('') + '</ul></div>';
  }
  function formHapusRelasi(b) {
    var d = dRel(), l = S.relHapus = pisah(d, S.relTampil)[Number(b.dataset.i)];
    dialog('Hapus ' + l.length + ' hubungan', '<p>Hubungan ini akan dihapus. Data karyawan, nilai, dan observasi tidak ikut terhapus.</p><ul class="salah">' + l.slice(0, 100).map(function (r) { return '<li><b>' + esc(namaRel(d, r.karyawan)) + '</b> diawasi oleh ' + esc(namaRel(d, r.pengawas)) + '</li>'; }).join('') + (l.length > 100 ? '<li>dan ' + (l.length - 100) + ' lainnya</li>' : '') + '</ul><div class="baris"><button class="tombol bahaya" data-aksi="hapusTampil">Hapus ' + l.length + ' hubungan</button><button class="tepi" data-aksi="tutup">Batal</button></div>');
  }
  /* Menghubungkan banyak sekaligus: setiap pengawas yang dicentang mendapat setiap karyawan yang dicentang. */
  function formHubungkan(id) {
    var d = dRel(); S.hub = { a: {}, k: {} }; if (id) S.hub.k[id] = 1;
    dialog('Hubungkan pengawas dan karyawan', '<div id="hubPilih"><p class="bantu">Pengawas boleh memegang departemen lain. Pilih departemen karyawannya di kolom Karyawan.</p><div class="dua rapat">' + [['a', 'Pengawas'], ['k', 'Karyawan']].map(function (x) {
      return '<section class="centang">' + pilihDept('hD' + x[0], d, id ? d.per['_' + id].departemen : S.fRel.d, 'Departemen ' + x[1].toLowerCase()) + '<label for="hQ' + x[0] + '">' + x[1] + ' <small id="hN' + x[0] + '" role="status"></small><input id="hQ' + x[0] + '" type="search" placeholder="Cari nama atau No ID"></label><div class="terpilih" id="hT' + x[0] + '"></div><ul id="hL' + x[0] + '"></ul>' + (x[0] === 'k' ? '<button type="button" class="tepi kecil" data-aksi="pilihSemua">Pilih semua yang tampil</button><p class="bantu">Yang bertanda <b>juga pengawas</b> ada di urutan akhir dan tidak ikut Pilih semua. Centang sendiri bila memang perlu diawasi.</p>' : '<p class="bantu">Cari nama untuk menampilkan yang belum berperan pengawas. Perannya berubah sendiri saat disimpan.</p>') + '</section>';
    }).join('') + '</div><label for="hM">Berlaku dari minggu<input id="hM" inputmode="numeric" value="' + (d.relasi.length && d.mingguKini || '') + '" placeholder="Kosong = sejak awal"></label></div><button class="tombol" data-aksi="periksaHub">Periksa</button><div id="uHasil"></div>');
    isiHub();
  }
  function calonHub(j) {
    var d = dRel(), q = $('#hQ' + j).value.trim().toLowerCase(), dep = $('#hD' + j).value;
    return d.orang.filter(function (o) { return o.kerja && (!dep || o.departemen === dep) && (!q || (o.nama + ' ' + o.id).toLowerCase().indexOf(q) >= 0) && !S.hub[j === 'k' ? 'a' : 'k'][o.id] && (S.hub[j][o.id] || (j === 'k' || o.peran === 'pengawas' || q && o.peran !== 'admin')); })
      .sort(function (a, b) { return j === 'k' ? (a.peran === 'pengawas') - (b.peran === 'pengawas') : 0; });      // pengawas bisa diawasi pengawas lain, jadi tampil di urutan akhir
  }
  function isiHub() {
    ['a', 'k'].forEach(function (j) {
      var l = calonHub(j), d = dRel(), p = Object.keys(S.hub[j]);
      $('#hN' + j).textContent = p.length + ' dipilih';
      $('#hT' + j).innerHTML = p.slice(0, 12).map(function (id) { return '<button type="button" data-aksi="lepasHub" data-j="' + j + '" data-id="' + esc(id) + '" aria-label="Batalkan ' + esc(namaRel(d, id)) + '">' + esc(namaRel(d, id)) + ikon('silang') + '</button>'; }).join('') + (p.length > 12 ? '<span>dan ' + (p.length - 12) + ' lainnya</span>' : '');
      $('#hL' + j).innerHTML = l.slice(0, 1000).map(function (o) { return '<li><label class="cek"><input type="checkbox" data-hub="' + j + '" value="' + esc(o.id) + '"' + (S.hub[j][o.id] ? ' checked' : '') + '><span>' + esc(o.nama) + '<small>' + esc(o.id) + ', ' + esc(o.departemen) + (j === 'k' && o.peran === 'pengawas' ? ', <b>juga pengawas</b>' : '') + '</small></span></label></li>'; }).join('') || '<li class="bantu">Tidak ada yang cocok.</li>';
    });
  }
  function batalPeriksa() { S.relasiBaik = null; var w = $('#uHasil'); if (w) w.innerHTML = ''; }
  function periksaHub() {
    var d = dRel(), a = Object.keys(S.hub.a), k = Object.keys(S.hub.k), m = $('#hM').value.trim(), ada = {}, l = [], sudah = 0;
    if (!a.length || !k.length) { $('#uHasil').innerHTML = '<p class="galat">Pilih minimal satu pengawas dan satu karyawan.</p>'; return; }
    d.relasi.forEach(function (r) { if (r.st !== 'selesai') ada[r.pengawas + '|' + r.karyawan] = 1; });
    a.forEach(function (x) { k.forEach(function (y) { if (ada[x + '|' + y]) sudah++; else if (x !== y) l.push({ pengawas: x, karyawan: y, mulai: m, sampai: '' }); }); });
    if (!l.length) { $('#uHasil').innerHTML = '<p class="kotak"><span>Semua pilihan ini sudah terhubung.</span></p>'; return; }
    periksaRelasi(Promise.resolve({ data: l, sudah: sudah, kosong: 0 }));
  }
  function formUnggahRelasi() {
    dialog('Unggah daftar pengawas', '<p>Pakai kolom <b>No ID Pengawas</b> dan <b>No ID Karyawan</b>. Kolom Dari minggu dan Sampai minggu boleh kosong.</p><p class="bantu">Cara termudah: klik <b>Salin untuk Excel</b> di halaman ini, tempel di Excel, isi No ID pengawasnya, lalu salin kembali ke sini. Untuk beberapa pengawas, pisahkan No ID dengan koma. Unggahan hanya menambah atau mengubah, tidak menghapus.</p><label class="tepi berkas">' + ikon('unggah') + 'Pilih file<input id="rFile" type="file" accept=".xlsx,.csv,.txt"></label><label for="rTempel">Atau salin tabel dari Excel, lalu tempel di sini<textarea id="rTempel" rows="4"></textarea></label><button class="tepi" data-aksi="bacaRelasi">Periksa data</button><div id="uHasil"></div>');
  }
  function bacaRelasi(p) { periksaRelasi(p.then(function (l) { var x = BacaTabel.relasi(l); if (!x) throw new Error('Kolom No ID Pengawas dan No ID Karyawan tidak ditemukan. Pastikan baris judul ikut disertakan.'); if (!x.data.length) throw new Error('Kolom No ID Pengawas masih kosong.'); return x; })); }
  function ringkasBeda(d, l) {
    var g = {}; l.forEach(function (x) { var a = d.per['_' + x.data.pengawas], k = '<b>' + esc(a.nama) + ' (' + esc(a.departemen) + ')</b> mengawasi |' + esc(d.per['_' + x.data.karyawan].departemen); g[k] = (g[k] || 0) + 1; });
    return Object.keys(g).map(function (k) { return '<li>' + k.replace('|', g[k] + ' karyawan ') + '</li>'; }).join('');
  }
  function periksaRelasi(p) {
    var w = $('#uHasil'), info, d = dRel(); S.relasiBaik = null; w.innerHTML = '<p class="tunggu">Memeriksa data…</p>';
    p.then(function (x) { info = x; return API.panggil('admin.relasi.periksa', { baris: x.data }, true); }).then(function (h) {
      var j = function (t) { return h.filter(function (x) { return x.jenis === t; }).length; }, buruk = h.filter(function (x) { return x.salah.length; }), baik = h.filter(function (x) { return x.jenis === 'baru' || x.jenis === 'ubah'; }), beda = baik.filter(function (x) { return x.beda; }), tetap = j('tetap') + (info.sudah || 0);
      var orang = function (x) { return esc(namaRel(d, x.data.pengawas) || 'tanpa pengawas') + ' dan ' + esc(namaRel(d, x.data.karyawan) || 'tanpa karyawan'); };
      S.relasiBaik = baik.map(function (x) { return x.data; });
      w.innerHTML = '<div class="kotak ' + (baik.length ? 'ya' : '') + '"><span><b>' + baik.length + ' hubungan siap disimpan</b><br>' + j('baru') + ' baru, ' + j('ubah') + ' diubah masa tugasnya' + (tetap ? ', ' + tetap + ' sudah terhubung' : '') + '.' + (info.kosong ? ' ' + info.kosong + ' karyawan tanpa pengawas dilewati.' : '') + '</span></div>' +
        (beda.length ? '<details class="rinci kotak awas" open><summary>' + beda.length + ' hubungan lintas departemen</summary><p class="bantu">Bisa disimpan bila pengawasnya memang memegang departemen itu.</p><ul class="salah">' + ringkasBeda(d, beda) + '</ul></details>' : '') +
        (buruk.length ? '<h3>' + buruk.length + ' baris perlu diperbaiki</h3><p class="bantu">Baris ini tidak ikut disimpan.</p><ul class="salah">' + buruk.slice(0, 50).map(function (x) { return '<li>' + (info.sudah === undefined ? 'Baris ' + esc(x.baris) + ': ' : '') + orang(x) + '. ' + esc(x.salah.join(', ')) + '.</li>'; }).join('') + '</ul>' : '') +
        (baik.length ? '<button class="tombol besar" data-aksi="simpanRelasi">Simpan ' + baik.length + ' hubungan</button>' : '');
      w.scrollIntoView({ block: 'nearest' });
    }).catch(function (e) { w.innerHTML = '<p class="galat">' + esc(e.message) + '</p>'; });
  }
  function kirimRelasi(aksi, p, t) { return API.panggil(aksi, p).then(function (d) { isiCache('admin.relasi', d); tutup(); gambar(); pesan(t); }); }
  /* Karyawan yang belum punya pengawas ikut disalin dengan kolom pengawas kosong, supaya tinggal diisi di Excel. */
  function salinRelasi() {
    var d = dRel(), per = {}, m = function (id) { return id ? S.b.tahun && Number(id.slice(0, 4)) !== Number(S.b.tahun) ? id : Number(id.slice(5)) : ''; }, br = [['No ID Pengawas', 'Nama Pengawas', 'No ID Karyawan', 'Nama Karyawan', 'Departemen', 'Dari minggu', 'Sampai minggu']];
    d.relasi.forEach(function (r) { (per['_' + r.karyawan] = per['_' + r.karyawan] || []).push(r); });
    d.orang.forEach(function (o) { if (!o.kerja || (!per['_' + o.id] && o.peran !== 'karyawan')) return; (per['_' + o.id] || [{ pengawas: '' }]).forEach(function (r) { br.push([r.pengawas, r.pengawas ? namaRel(d, r.pengawas) : '', o.id, o.nama, o.departemen, m(r.mulai), m(r.sampai)]); }); });
    salin(br.map(function (r) { return r.map(function (x) { x = String(x).replace(/[\t\n]/g, ' '); return /^[=+\-@]/.test(x) ? "'" + x : x; }).join('\t'); }).join('\n'));
  }

  /* ---------- Admin: pengaturan ---------- */
  H.pengaturan = function () {
    var baru = S.logoBaru, u = baru ? posterAman(baru) : urlLogo();
    return '<div class="wadah"><h1>Pengaturan</h1><h2>Logo</h2><p>Logo tampil di kiri atas semua halaman, di samping tulisan EduTW.</p>' +
      '<div class="p-logo"><span class="merek">' + (u ? '<img class="logo" src="' + esc(u) + '" alt="' + (baru ? 'Logo baru' : 'Logo saat ini') + '">' : '') + '<span>Edu<b>TW</b></span></span></div>' +
      '<p class="bantu">' + (baru ? 'Ini contoh tampilannya. Logo baru dipakai setelah disimpan.' : 'Pakai JPG atau PNG, maksimal 2 MB. Logo mendatar paling mudah dibaca. Bagian yang transparan menjadi putih.') + '</p>' +
      '<div class="baris">' + (baru ? '<button class="tombol" data-aksi="simpanLogo">Simpan logo</button><button class="tepi" data-aksi="batalLogo">Batal</button>'
        : '<label class="tepi berkas">' + ikon('unggah') + (S.logo ? 'Ganti logo' : 'Pilih logo') + '<input id="pLogo" type="file" accept="image/jpeg,image/png"></label>' + (S.logo ? '<button class="polos merah" data-aksi="hapusLogo">Hapus logo</button>' : '')) + '</div></div>';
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
    if (!TERBUKA[hal] && !S.b) { ke('masuk'); return; }
    if ({ dashboard: 1, materi: 1, karyawan: 1, relasi: 1, pengaturan: 1 }[hal] && S.b.saya.peran !== 'admin' || hal === 'tim' && S.b.saya.peran !== 'pengawas') { ke('beranda'); return; }
    var pindah = S.hal !== h; S.hal = h; gambarKepala(hal === 'relasi' ? 'karyawan' : hal); var kini = $('nav [aria-current]'); if (kini) kini.parentNode.scrollLeft = kini.offsetLeft - 60;
    if (hal !== 'evaluasi' && S.ujian && S.ujian.hasil) S.ujian = null;
    var t = setTimeout(function () { if (seq === S.seq && pindah) el.innerHTML = '<p class="tunggu">Memuat…</p>'; }, 90);
    Promise.resolve().then(function () { return H[hal](b[1]); }).then(function (html) {
      clearTimeout(t); if (seq !== S.seq || html === null) return;
      el.innerHTML = html; if (pindah) { window.scrollTo(0, 0); el.focus({ preventScroll: true }); }
      if (hal === 'status') isiStatus(); if (hal === 'sop') isiSop(); if (hal === 'karyawan') isiKaryawan(); if (hal === 'relasi') isiRelasi();
    }).catch(function (e) { clearTimeout(t); if (seq === S.seq && e.kode !== 'LOGIN') el.innerHTML = '<div class="wadah"><p class="kosong">' + esc(e.message) + '</p><button class="tombol" data-aksi="ulang">Coba lagi</button></div>'; });
  }

  /* ---------- Kejadian ---------- */
  var A = {
    tutup: tutup, ulang: gambar, perbesar: function (b) { lihatPoster(b.dataset.m); }, zum: function (b) { zum(Number(b.dataset.v)); }, keluar: function () { keluar(); }, demo: function (b) { sibuk(b, true, 'Masuk…'); API.panggil('auth.masuk', { noId: b.dataset.id, pin: '246810' }).then(function (d) { masukkan(d); lanjutkan(); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    mulai: function (b) { mulai(b, Number(b.dataset.m)); }, lompat: function (b) { S.ujian.ke = Number(b.dataset.i); gambar(); }, maju: function () { S.ujian.ke++; gambar(); }, mundur: function () { S.ujian.ke--; gambar(); }, kirim: kirim,
    observasi: function (b) { formObservasi(b.dataset.id); }, salinRekap: function () { salin(rekap('\t')); },
    unduhRekap: function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + rekap(';')], { type: 'text/csv' })); a.download = 'rekap-edutw.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); },
    tambahSoal: function (b) { bacaEditor(); var l = S.edit.soal; if (l.length === 1 && !l[0].tanya.trim() && !l[0].opsi.join('').trim()) l.pop(); l.push(b.dataset.bs ? { id: '', tanya: '', opsi: BS.slice(), kunci: null } : soalKosong()); gambar(); }, hapusSoal: function (b) { bacaEditor(); S.edit.soal.splice(Number(b.dataset.i), 1); gambar(); },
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
    hubungkan: function (b) { formHubungkan(b.dataset.id); }, unggahRelasi: formUnggahRelasi, salinRelasi: salinRelasi, ubahRelasi: function (b) { formRelasi(Number(b.dataset.i)); }, periksaHub: periksaHub,
    bacaRelasi: function () { bacaRelasi(Promise.resolve(BacaTabel.dariTeks($('#rTempel').value))); },
    pilihSemua: function () { calonHub('k').slice(0, 1000).forEach(function (o) { if (o.peran === 'karyawan') S.hub.k[o.id] = 1; }); batalPeriksa(); isiHub(); },
    simpanRelasi: function (b) { if (!S.relasiBaik) return; sibuk(b, true); kirimRelasi('admin.relasi.simpan', { baris: S.relasiBaik }, S.relasiBaik.length + ' hubungan tersimpan.').catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    formHapusRelasi: formHapusRelasi, formHapusBanyak: formHapusBanyak, lanjutHapus: function () { yakinHapus(pilihanHb()); }, lepasHub: function (b) { delete S.hub[b.dataset.j][b.dataset.id]; batalPeriksa(); isiHub(); },
    hapusTampil: function (b) { var l = S.relHapus; sibuk(b, true, 'Menghapus…'); API.panggil('admin.relasi.hapus', { baris: l.map(function (r) { return { pengawas: r.pengawas, karyawan: r.karyawan, mulai: r.mulai }; }) }).then(function (d) { isiCache('admin.relasi', d); tutup(); gambar(); pesan(l.length + ' hubungan dihapus.'); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    hapusRelasi: function (b) { if (!b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Klik sekali lagi untuk menghapus'; return; } sibuk(b, true, 'Menghapus…'); kirimRelasi('admin.relasi.hapus', { pengawas: S.rel.pengawas, karyawan: S.rel.karyawan, mulai: S.rel.mulai }, 'Hubungan dihapus.').catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); },
    kodeSemua: function (b) { buatKode(b, { semuaBelum: true }); }, kodeSatu: function (b) { buatKode(b, { ids: [b.dataset.id] }); }, salinKode: function () { salin(S.kode.map(function (k) { return [k.id, k.nama, k.departemen, k.kode].join('\t'); }).join('\n')); },
    fitur: function (b) { sibuk(b, true); API.panggil('admin.fitur', { aktif: !!b.dataset.v }).then(function (d) { isiCache('admin.karyawan', d); S.b.fitur = d.fitur; gambar(); }).catch(function (e) { sibuk(b, false); pesan(e.message, 'salah'); }); }
  };
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-aksi]'); if (b && !b.disabled) { e.preventDefault(); A[b.dataset.aksi](b); } });
  document.addEventListener('input', function (e) { if (e.target.id === 'fN') isiStatus(); if (e.target.id === 'fK') isiKaryawan(); if (e.target.id === 'fSq') isiSop(); if (e.target.id === 'fRq') isiRelasi(); if (e.target.id === 'hQa' || e.target.id === 'hQk') isiHub(); if (e.target.id === 'hM') batalPeriksa(); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'k_aktif') { var kl = $('#k_keluar'); if (t.checked) kl.value = ''; else if (!kl.value) kl.value = S.cache['admin.karyawan'].d.mingguKini || ''; }
    if (t.id === 'hbSemua') $$('[data-hb]').forEach(function (x) { x.checked = t.checked; });
    if (t.id === 'hbSemua' || t.dataset.hb) hitungHb();
    if (t.id === 'fRd' || t.id === 'fRs') isiRelasi(); if (t.id === 'hDa' || t.id === 'hDk') {
      /* Pilihan di luar departemen yang baru dilepas, supaya tidak ada centang yang tersembunyi. */
      var dr = dRel(), lepas = 0, hs = t.id.slice(-1); if (t.value) Object.keys(S.hub[hs]).forEach(function (id) { if (dr.per['_' + id].departemen !== t.value) { delete S.hub[hs][id]; lepas++; } });
      if (hs === 'a' && !Object.keys(S.hub.k).length) $('#hDk').value = t.value;      // umumnya satu departemen, jadi ikut berpindah selama belum ada karyawan yang dipilih
      batalPeriksa(); isiHub(); if (lepas) pesan(lepas + ' pilihan dari departemen lain dilepas.');
    }
    if (t.dataset.hub) { if (t.checked) S.hub[t.dataset.hub][t.value] = 1; else delete S.hub[t.dataset.hub][t.value]; batalPeriksa(); var gl = $('#hL' + t.dataset.hub), sc = gl.scrollTop, vv = t.value, hj = t.dataset.hub; isiHub(); gl.scrollTop = sc; var ck = $$('[data-hub=' + hj + ']').filter(function (x) { return x.value === vv; })[0]; if (ck) ck.focus({ preventScroll: true }); }
    if (t.id === 'rFile' && t.files[0]) bacaRelasi(BacaTabel.dariBerkas(t.files[0]));
    if (t.id === 'fSb' || t.id === 'fSm') isiSop();
    if (t.id === 'fM' || t.id === 'fD' || t.id === 'fS') isiStatus();
    if (t.id === 'fTim') { S.fTim = Number(t.value); gambar(); } if (t.id === 'fDash') { S.fDash = Number(t.value); gambar(); }
    if (t.name === 'jwb') { var u = S.ujian; u.jawaban[u.soal[u.ke].id] = Number(t.value); simpan('ujian', u); $('#uInfo').textContent = Object.keys(u.jawaban).length + ' dari ' + u.soal.length + ' soal terjawab. Lulus bila minimal ' + u.minimal + ' benar.'; $$('.titik button')[u.ke].classList.add('isi'); }
    if (t.id === 'ePoster' && t.files[0]) { bacaEditor(); kecilkan(t.files[0], 1600, 1600, 'image/jpeg').then(function (d) { S.edit.posterBerkas = d; gambar(); }).catch(function (x) { pesan(x.message, 'salah'); }); }
    if (t.id === 'pLogo' && t.files[0]) pilihLogo(t.files[0]);
    if (t.id === 'sFile' && t.files[0]) periksaSop(BacaTabel.dariBerkas(t.files[0], true));
    if (t.id === 'tFile' && t.files[0]) periksaTautan(BacaTabel.dariBerkas(t.files[0], true));
    if (t.id === 'uFile' && t.files[0]) periksaUnggah(BacaTabel.dariBerkas(t.files[0]));
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, b = $('button:not([type=button])', f), g = $('.galat', f), v = function (id) { return $('#' + id).value; }, p; g.textContent = '';
    if (f.id === 'fCari') p = cariDrive(v('cFolder').trim()).catch(function (x) { $('#uHasil').innerHTML = ''; throw new Error(galatSop(x)); }).then(function () { sibuk(b, false); });
    if (f.id === 'fMasuk') p = API.panggil('auth.masuk', { noId: v('noId'), pin: v('pin') }).then(function (d) { masukkan(d); lanjutkan(); });
    if (f.id === 'fAktif') { if (v('pin') !== v('pin2')) { g.textContent = 'Kedua PIN belum sama.'; return; } p = API.panggil('auth.aktivasi', { noId: v('noId'), kode: v('kode'), pin: v('pin') }).then(function (d) { masukkan(d); lanjutkan(); }); }
    if (f.id === 'fObs') { var r = function (n) { var x = $('input[name=' + n + ']:checked', f); return x ? x.value : ''; }; p = API.panggil('tim.observasi', { karyawan: f.dataset.id, minggu: S.fTim, pemahaman: r('pemahaman'), penerapan: r('penerapan'), catatan: v('obsCat') }).then(function (d) { isiCache('tim.daftar', d); tutup(); gambar(); pesan('Observasi tersimpan.'); }); }
    if (f.id === 'fRel') p = kirimRelasi('admin.relasi.sampai', { pengawas: S.rel.pengawas, karyawan: S.rel.karyawan, mulai: S.rel.mulai, sampai: v('rSampai').trim() }, 'Masa tugas tersimpan.');
    if (f.id === 'fKar') { var o = {}; ['id', 'nama', 'departemen', 'jabatan', 'kimper', 'peran', 'pengawas', 'mulai', 'keluar'].forEach(function (k) { var x = $('#k_' + k); o[k] = x ? x.value : ''; }); var ada = !!f.dataset.id, kd = S.cache['admin.karyawan'] && S.cache['admin.karyawan'].d;
      if (ada && kd && !kd.relasi) o.pengawas = (kd.orang.filter(function (x) { return x.id === o.id; })[0] || {}).pengawas || '';      // backend lama akan mengosongkan kolom ini bila tidak dikirim
      if (!ada && S.cache['admin.karyawan'] && S.cache['admin.karyawan'].d.orang.some(function (x) { return x.id === o.id.toUpperCase().replace(/[^A-Z0-9]/g, ''); })) { g.textContent = 'No ID ini sudah terdaftar.'; return; }
      p = API.panggil('admin.karyawan.simpan', { baris: [o], lengkap: ada, aktif: ada ? $('#k_aktif').checked : true }).then(function (d) { isiCache('admin.karyawan', d); tutup(); gambar(); pesan('Data karyawan tersimpan.'); }); }
    sibuk(b, true, f.id === 'fMasuk' ? 'Memeriksa…' : ''); p.catch(function (x) { sibuk(b, false); g.textContent = x.message; });
  });
  window.addEventListener('hashchange', function () { tutup(); if (location.hash.indexOf('#materi-') !== 0) S.edit = null; if (location.hash.indexOf('#masuk') !== 0) S.tuju = 0; S.logoBaru = null; gambar(); });

  /* ---------- Mulai ---------- */
  if (!API.demo) { API.token = ambil('token') || ''; S.b = API.token ? ambil('beranda') : null; if (S.b) segarkanBeranda().then(function () { if (S.b && S.hal !== 'evaluasi' && S.hal.indexOf('materi-')) gambar(); }); }
  else if (location.hash && !TERBUKA[location.hash.slice(1).split('-')[0]]) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
  gambar();
})();
