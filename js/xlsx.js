/* Pembaca Excel (.xlsx) dan CSV sederhana, tanpa pustaka luar. Hasil: [{nama, baris: [[sel, ...], ...]}] */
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
  dariBerkas: function (f) {
    if (!/\.xlsx$/i.test(f.name)) {
      if (/\.xls$/i.test(f.name)) return Promise.reject(new Error('Format .xls lama belum didukung. Simpan ulang sebagai .xlsx.'));
      return f.text().then(this.dariTeks);
    }
    return f.arrayBuffer().then(function (b) { return BacaTabel.xlsx(new Uint8Array(b)); });
  },
  xlsx: async function (u8) {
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
    var lembar = ambil(wb, 'sheet').map(function (s) { return { nama: s.getAttribute('name'), jalur: arah[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')] }; });
    var utama = lembar.filter(function (s) { return /^datadashboard$/i.test(s.nama); });       // file lama EduTW: cukup baca daftar karyawannya
    if (utama.length) lembar = utama;
    var hasil = [];
    for (var i = 0; i < Math.min(lembar.length, 5); i++) {
      var x = await buka(lembar[i].jalur); if (!x) continue;
      hasil.push({ nama: lembar[i].nama, baris: ambil(x, 'row').slice(0, 5000).map(function (r) {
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
