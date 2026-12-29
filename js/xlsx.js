/* Pembaca Excel (.xlsx, .xlsm) dan CSV sederhana, tanpa pustaka luar. Hasil: [{nama, baris: [[sel, ...], ...]}] */
var BacaTabel = {
  dariTeks: function (t) {
    t = t.replace(/^\uFEFF/, '');
    var awal = t.split('\n')[0], p = awal.indexOf('\t') >= 0 ? '\t' : awal.split(';').length > awal.split(',').length ? ';' : ',';
    var baris = [], r = [], s = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { s += '"'; i++; } else q = false; } else s += c; }
      else if (c === '"' && s === '') q = true;
      else if (c === p) { r.push(s); s = ''; }
      else if (c === '\n') { r.push(s); baris.push(r); r = []; s = ''; }
      else if (c !== '\r') s += c;
    }
    if (s !== '' || r.length) { r.push(s); baris.push(r); }
    return [{ nama: 'Data', baris: baris }];
  },
  dariBerkas: function (f, semua) {
    if (!/\.xls[xm]$/i.test(f.name)) {
      if (/\.xls$/i.test(f.name)) return Promise.reject(new Error('Format .xls lama belum didukung. Simpan ulang sebagai .xlsx.'));
      return f.text().then(this.dariTeks);
    }
    return f.arrayBuffer().then(function (b) { return BacaTabel.xlsx(new Uint8Array(b), semua); });
  },
  /* semua: baca semua tab yang tidak disembunyikan (Register SOP). Tanpa itu, cukup 5 tab pertama. */
  xlsx: async function (u8, semua) {
    var dv = new DataView(u8.buffer), e = u8.length - 22, isi = {}, td = new TextDecoder();
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('File Excel tidak bisa dibaca.');
    for (var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true); n > 0; n--) {
      var nl = dv.getUint16(p + 28, true);
      isi[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { cara: dv.getUint16(p + 10, true), uk: dv.getUint32(p + 20, true), di: dv.getUint32(p + 42, true) };
      p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    }
    var buka = async function (nama) {
      var x = isi[nama]; if (!x) return null;
      var a = x.di + 30 + dv.getUint16(x.di + 26, true) + dv.getUint16(x.di + 28, true), d = u8.subarray(a, a + x.uk);
      var t = x.cara === 0 ? td.decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return new DOMParser().parseFromString(t, 'application/xml');
    };
    var ambil = function (el, tag) { return Array.prototype.slice.call(el.getElementsByTagNameNS('*', tag)); };
    var teks = function (el) { return ambil(el, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); };
    var wb = await buka('xl/workbook.xml'), rel = await buka('xl/_rels/workbook.xml.rels'), ss = await buka('xl/sharedStrings.xml'), arah = {};
    if (!wb || !rel) throw new Error('File Excel tidak bisa dibaca.');
    ambil(rel, 'Relationship').forEach(function (r) { arah[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); });
    var kata = ss ? ambil(ss, 'si').map(teks) : [];
    var lembar = ambil(wb, 'sheet').map(function (s) { return { nama: s.getAttribute('name'), sembunyi: /hidden/i.test(s.getAttribute('state') || ''), jalur: arah[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')] }; });
    var utama = lembar.filter(function (s) { return /^datadashboard$/i.test(s.nama); });       // file lama EduTW: cukup baca daftar karyawannya
    if (semua) lembar = lembar.filter(function (s) { return !s.sembunyi; });
    else if (utama.length) lembar = utama;
    var hasil = [], wp = ambil(wb, 'workbookPr')[0], d1904 = !!wp && /^(1|true)$/.test(wp.getAttribute('date1904') || '');
    for (var i = 0; i < Math.min(lembar.length, semua ? 60 : 5); i++) {
      var x = await buka(lembar[i].jalur); if (!x) continue;
      hasil.push({ nama: lembar[i].nama, d1904: d1904, baris: ambil(x, 'row').slice(0, 5000).map(function (r) {
        var b = [];
        ambil(r, 'c').forEach(function (c) {
          var h = (c.getAttribute('r') || '').replace(/\d/g, ''), k = 0, v = ambil(c, 'v')[0], t = c.getAttribute('t');
          for (var j = 0; j < h.length; j++) k = k * 26 + h.charCodeAt(j) - 64;
          b[h ? k - 1 : b.length] = t === 's' ? kata[Number(v && v.textContent)] || '' : t === 'inlineStr' ? teks(c) : v ? v.textContent : '';
        });
        return Array.from(b, function (z) { return z === undefined ? '' : z; });
      }) });
    }
    return hasil;
  },
  /* Tanggal dari sel: angka tanggal Excel, 31-12-2027, 31/12/27, 2027-12-31, atau 31 Desember 2027. Hasil "2027-12-31", atau '' bila tidak terbaca. Hari selalu ditulis sebelum bulan. */
  tanggal: function (v, d1904) {
    v = String(v).trim(); var c, y, m, h;
    if (/^\d{5}(\.\d+)?$/.test(v)) { var n = Math.floor(v) + (d1904 ? 1462 : 0); return n >= 36526 && n < 73051 ? new Date(Date.UTC(1899, 11, 30) + n * 864e5).toISOString().slice(0, 10) : ''; }
    if ((c = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T ].*)?$/.exec(v))) { y = c[1]; m = c[2]; h = c[3]; }
    else if ((c = /^(\d{1,2})\s*[-\/. ]\s*(\d{1,2})\s*[-\/. ]\s*(\d{4}|\d{2})$/.exec(v))) { h = c[1]; m = c[2]; y = c[3]; }
    else if ((c = /^(\d{1,2})[-\/. ]+([a-z]{3,9})[-\/., ]+(\d{4}|\d{2})$/i.exec(v))) {
      h = c[1]; y = c[3]; m = { jan: 1, feb: 2, peb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, ags: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, nop: 11, des: 12, dec: 12 }[c[2].slice(0, 3).toLowerCase()];
    }
    if (!m) return '';
    y = Number(y) + (y.length === 2 ? 2000 : 0); if (y < 2000 || y > 2099) return '';
    var d = new Date(Date.UTC(y, m - 1, h)); return d.getUTCMonth() === m - 1 && d.getUTCDate() === Number(h) ? d.toISOString().slice(0, 10) : '';
  },
  /* Register SOP: satu sel berisi nomor dan judul, misalnya "TW/HSE/SOP/001 Tanggap darurat". Nama tab menjadi bagian pemiliknya.
     Kolom berjudul "Masa berlaku" boleh ada. Tab tanpa kolom itu dikirim tanpa tanggal, sehingga tanggal yang sudah tersimpan tidak berubah. */
  sop: function (lembar) {
    var data = [], lewat = [], salahTgl = [], kolom = false, judulKol = /^(masa berlaku|berlaku (sampai|hingga|s[.\/]?d)|(tanggal |tgl\.? )?(kedaluwarsa|kadaluwarsa|kadaluarsa|expired|expiry)( date)?$)/i;
    lembar.forEach(function (l) {
      var kt = -1; l.baris.slice(0, 15).some(function (r) { kt = r.findIndex(function (v) { return judulKol.test(String(v || '').replace(/\s+/g, ' ').trim()); }); return kt >= 0; });
      if (kt >= 0) kolom = true;
      l.baris.forEach(function (r) {
        r.forEach(function (v) {
          v = String(v || '').replace(/\s+/g, ' ').trim();
          var c = /^(.{1,60}?\/SOP\/\d+[A-Z]?) (.+)$/i.exec(v);
          if (c) {
            var o = { bagian: l.nama.trim(), nomor: c[1], judul: c[2] }, t = kt < 0 ? '' : String(r[kt] || '').trim();
            if (kt >= 0) { var g = BacaTabel.tanggal(t, l.d1904); if (g || /^-*$/.test(t)) o.berlaku = g; else salahTgl.push({ sop: o, teks: t }); }
            data.push(o);
          }
          else if (/^[A-Z]+\/\S+\/\S*\d/i.test(v)) lewat.push({ bagian: l.nama.trim(), teks: v });      // bernomor dokumen, tetapi bukan SOP
        });
      });
    });
    return { data: data, lewat: lewat, kolom: kolom, salahTgl: salahTgl };
  },
  /* Daftar tautan SOP: kolom Bagian, Nomor, dan Tautan. Kolom lain diabaikan. */
  tautan: function (lembar) {
    var peta = [['bagian', /^bagian$/i], ['nomor', /^nomor( sop)?$/i], ['tautan', /^tautan( drive)?$/i]];
    for (var s = 0; s < lembar.length; s++) for (var i = 0; i < Math.min(15, lembar[s].baris.length); i++) {
      var kol = {};
      lembar[s].baris[i].forEach(function (h, j) { h = String(h).trim(); peta.forEach(function (p) { if (kol[p[0]] === undefined && p[1].test(h)) kol[p[0]] = j; }); });
      if (Object.keys(kol).length < 3) continue;
      return lembar[s].baris.slice(i + 1).map(function (r) { var o = {}; Object.keys(kol).forEach(function (k) { o[k] = String(r[kol[k]] || '').replace(/\s+/g, ' ').trim(); }); return o; }).filter(function (o) { return o.nomor; });
    }
    return [];
  },
  /* Daftar relasi: No ID Pengawas, No ID Karyawan, dan boleh ada minggu berlakunya. Satu sel pengawas boleh berisi beberapa No ID. Baris tanpa pengawas dilewati. */
  relasi: function (lembar) {
    var peta = [['pengawas', /^(no\.?\s*)?id pengawas$/i], ['karyawan', /^(no\.?\s*)?id( karyawan)?$/i], ['mulai', /^(berlaku )?(dari|mulai)( minggu)?$|^minggu mulai$/i], ['sampai', /^(berlaku )?sampai( minggu)?$|^minggu akhir$/i]];
    for (var s = 0; s < lembar.length; s++) for (var i = 0; i < Math.min(15, lembar[s].baris.length); i++) {
      var kol = {};
      lembar[s].baris[i].forEach(function (h, j) { h = String(h).replace(/\s+/g, ' ').trim(); peta.forEach(function (p) { if (kol[p[0]] === undefined && p[1].test(h)) kol[p[0]] = j; }); });
      if (kol.pengawas === undefined || kol.karyawan === undefined) continue;
      var data = [], kosong = 0;
      lembar[s].baris.slice(i + 1).forEach(function (r, n) {
        var o = {}; Object.keys(kol).forEach(function (k) { o[k] = String(r[kol[k]] === undefined ? '' : r[kol[k]]).trim(); });
        if (!o.pengawas) { if (o.karyawan) kosong++; return; }
        o.pengawas.split(/[,;\/\n]/).forEach(function (a) { if (a.trim()) data.push({ baris: i + n + 2, pengawas: a.trim(), karyawan: o.karyawan, mulai: o.mulai || '', sampai: o.sampai || '' }); });
      });
      return { data: data, kosong: kosong };
    }
    return null;
  },
  /* Cari baris judul, lalu ubah menjadi data karyawan */
  karyawan: function (lembar) {
    var peta = [['id', /^(no\.?\s*id|id karyawan|nomor id)$/i], ['nama', /^nama( karyawan)?$/i], ['departemen', /^(departemen|dept)/i], ['jabatan', /^(jabatan|posisi)/i], ['kimper', /^kimper/i],
      ['peran', /^peran$/i], ['pengawas', /pengawas/i], ['mulai', /^minggu mulai$/i], ['keluar', /^minggu keluar$/i], ['keluarLama', /^exit week$/i]];
    for (var s = 0; s < lembar.length; s++) for (var i = 0; i < Math.min(15, lembar[s].baris.length); i++) {
      var kol = {};
      lembar[s].baris[i].forEach(function (h, j) { h = String(h).trim(); peta.forEach(function (p) { if (kol[p[0]] === undefined && p[1].test(h)) kol[p[0]] = j; }); });
      if (kol.id === undefined || kol.nama === undefined) continue;
      var data = [], keluar = 0;
      lembar[s].baris.slice(i + 1).forEach(function (r, n) {
        var o = { baris: i + n + 2 };
        Object.keys(kol).forEach(function (k) { o[k] = String(r[kol[k]] === undefined ? '' : r[kol[k]]).trim(); });
        if (!o.id && (!o.nama || !o.departemen)) return;                  // baris kosong atau baris ringkasan
        if (o.keluarLama) { keluar++; return; }                           // sudah keluar menurut file lama
        delete o.keluarLama; data.push(o);
      });
      return { lembar: lembar[s].nama, data: data, keluar: keluar };
    }
    return null;
  }
};
