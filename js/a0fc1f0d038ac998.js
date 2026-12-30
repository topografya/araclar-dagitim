/* Ortak yardımcılar (window.U) */
(function () {
  'use strict';
  var U = {};
  U.$ = function (sel, root) { return (root || document).querySelector(sel); };
  U.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  U.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // Türkçe sayı biçimi: 4.512.345,678
  U.num = function (v, dec) {
    if (!isFinite(v)) return '—';
    return v.toLocaleString('tr-TR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };
  // Dosya/CSV için noktalı ondalık, binlik ayraçsız
  U.plain = function (v, dec) { return isFinite(v) ? v.toFixed(dec) : ''; };
  U.toast = function (msg) {
    var t = U.$('#toast'); if (!t) return;
    t.textContent = msg; t.hidden = false; clearTimeout(U._tt); U._tt = setTimeout(function () { t.hidden = true; }, 1900);
  };
  U.copy = function (text, selectEl) {
    function fallback() {
      if (selectEl && selectEl.select) { selectEl.focus(); selectEl.select(); U.toast('Metin seçildi; Ctrl+C ile kopyalayın'); }
      else U.toast('Kopyalanamadı; metni elle seçin');
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { U.toast('Kopyalandı'); }, fallback);
      else fallback();
    } catch (e) { fallback(); }
  };
  // Rapor CSV'si (Excel'de açılmak için): UTF-8 BOM, noktalı virgül ayraç, ondalık virgül.
  // Türkçe Excel nokta işaretini binlik ayırıcı saydığından "12.345" sayısı 12345'e, "1.5" tarihe dönüşebilir; bu yüzden
  // ondalık sayılar virgülle yazılır. Koordinat değişim dosyaları (NCN, CAD, CBS) bu işlevi kullanmaz, nokta ondalıkla kalır.
  U.csvRapor = function (rows) {
    return '\ufeff' + rows.map(function (r) { return r.map(function (c) {
      var t = c == null ? '' : String(c);
      if (/^-?\d+\.\d+$/.test(t)) t = t.replace('.', ',');
      if (/[;"\r\n]/.test(t)) t = '"' + t.replace(/"/g, '""') + '"';
      return t;
    }).join(';'); }).join('\r\n') + '\r\n';
  };
  // Dosya indirme. claude.ai önizlemesinde "downloads" yeteneği kullanılır (yalnız izinli uzantılar;
  // diğerleri .zip içinde verilir). Sitede doğrudan tarayıcı indirmesi yapılır.
  var DL_OK = /\.(txt|json|md|csv|zip|html|svg|pdf|png|jpg|jpeg|webp|xlsx|docx)$/i;
  // Kullanım sayımı: kendi sunucumuza yalnız olay adıyla küçük bir istek (ör. osm-indir-zip). Koordinat, dosya ya da girdi gönderilmez;
  // çerez yok. Sayılar sunucunun erişim kayıtlarından çıkarılır (Araçlarda gizlilik sayfası). Önizlemede (dosyadan) çalışmaz.
  U.olay = function (ad) {
    try {
      if (location.protocol !== 'https:' || !/topografya\.com\.tr$/.test(location.hostname)) return;
      var a = String(ad).toLocaleLowerCase('tr').replace(/[^a-z0-9ğüşıöç-]+/g, '-').slice(0, 60);
      var arac = (document.querySelector('.tool[data-tool]:not([hidden])') || {}).getAttribute ? document.querySelector('.tool[data-tool]:not([hidden])').getAttribute('data-tool') : '';
      new Image().src = '/araclar/o.gif?o=' + encodeURIComponent((arac ? arac + '-' : '') + a);
    } catch (e) { /* sayım hiçbir zaman aracı bozmaz */ }
  };
  // SQLite (sql.js 1.10.3, MIT): yalnız GeoPackage indirilince jsDelivr'den bir kez yüklenir (≈ 0,7 MB)
  var SQL_KOK = 'https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/', sqlSoz = null;
  U.sqlYukle = function () {
    if (sqlSoz) return sqlSoz;
    sqlSoz = new Promise(function (ok, red) {
      if (window.initSqlJs) return ok();
      var s = document.createElement('script'); s.src = SQL_KOK + 'sql-wasm.js'; s.integrity = 'sha384-8D3Rsfo535FqoC1pHCCQMrNf75UgzyoG/HQm9zOzITRrz3QKzecc2E7JXKGCXoWu'; s.crossOrigin = 'anonymous';
      s.onload = function () { ok(); }; s.onerror = function () { red(new Error('GeoPackage bileşeni yüklenemedi (jsDelivr). Bağlantınızı denetleyip yeniden deneyin.')); };
      document.head.appendChild(s);
    }).then(function () { return window.initSqlJs({ locateFile: function (f) { return SQL_KOK + f; } }); });
    sqlSoz.catch(function () { sqlSoz = null; });
    return sqlSoz;
  };
  // Katmanları (WGS84 GeoJSON) hedef sisteme çevirip tek GeoPackage dosyası üretir
  U.gpkg = function (katmanlar, crs) {
    var F = window.TA.F, K = window.TA.K, GP = window.TA.GP, S = K.SYSTEMS[crs];
    return U.sqlYukle().then(function (SQL) {
      var kat = katmanlar.map(function (k) { return { ad: k.ad, baslik: k.baslik, aciklama: k.aciklama, features: crs === 'geo-turef' ? k.features : F.reproject({ type: 'FeatureCollection', features: k.features }, 'geo-turef', crs).features }; });
      return GP.yaz(SQL, kat, { id: S.epsg || 4326, ad: S.label, wkt: F.prjFor(crs) });
    });
  };
  // Gömülü görünüm (?gom=1): site şeridi, menü, alt bilgi ve açıklama bölümleri gizlenir; üstte kaynak bağlantısı kalır
  try { if (/[?&]gom=1\b/.test(location.search)) document.documentElement.classList.add('gomulu'); } catch (e) { /* yok */ }
  // [data-kopyala="seçici"]: hedef alanın metnini panoya kopyalar (gömme kodu)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-kopyala]'); if (!b) return;
    var t = document.querySelector(b.getAttribute('data-kopyala')); if (!t) return;
    var m = t.value || t.textContent;
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(m) : Promise.reject()).then(function () { U.toast('Kopyalandı'); }, function () { t.select && t.select(); U.toast('Seçili metni kopyalayın (Ctrl+C)'); });
    U.olay('gom-kopyala');
  });
  U.download = function (name, data, mime) {
    function blobSave() {
      try {
        var blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 40000);
        U.olay('indir-' + (String(name).split('.').pop() || 'dosya'));
        U.toast(name + ' indiriliyor');
      } catch (e) { U.toast('İndirme yapılamadı; Kopyala düğmesini kullanın'); }
    }
    if (!(window.claude && typeof window.claude.use === 'function')) return blobSave();
    window.claude.use('downloads').then(function (dl) {
      if (!dl) return blobSave();
      var n = name, d = data;
      if (!DL_OK.test(n) && U.zipper) { d = U.zipper(n, d); n = n + '.zip'; }
      return dl.save({ filename: n, data: d }).then(function () { U.toast(n + ' kaydedildi'); }, function (e) {
        U.toast(e && e.code === 'declined' ? 'İndirme iptal edildi' : 'İndirme bu görünümde yapılamadı');
      });
    }, blobSave);
  };
  // Alt sekmeler: <div class="subtabs" data-group="x"><button data-tab="a">..</button></div> + <div data-pane="x:a">
  U.subtabs = function (root) {
    U.$$('.subtabs', root).forEach(function (bar) {
      var g = bar.getAttribute('data-group');
      var btns = U.$$('button[data-tab]', bar);
      function sel(id) {
        btns.forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === id ? 'true' : 'false'); });
        U.$$('[data-pane^="' + g + ':"]', root).forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== g + ':' + id; });
        bar.dispatchEvent(new CustomEvent('tabchange', { detail: id }));
      }
      btns.forEach(function (b) { b.setAttribute('role', 'tab'); b.addEventListener('click', function () { sel(b.getAttribute('data-tab')); }); });
      bar.setAttribute('role', 'tablist');
      var first = btns.filter(function (b) { return b.getAttribute('aria-selected') === 'true'; })[0] || btns[0];
      if (first) sel(first.getAttribute('data-tab'));
      bar._select = sel;
    });
  };
  // Tıklanınca data-copy içeriğini kopyalayan düğmeler (temsilci dinleyici)
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-copy]');
    if (b) U.copy(b.getAttribute('data-copy'));
  });
  // Hata durumunda önceki sonucu geçersiz kılar: metin/tablo/çizim boşaltılır, düğmeler kapatılır (Claude denetimi D3-22)
  U.gecersiz = function (root, sels) {
    sels.forEach(function (s) {
      U.$$(s, root).forEach(function (e) {
        var t = e.tagName.toUpperCase();
        if (t === 'BUTTON') e.disabled = true;
        else if (t === 'TABLE') { if (e.tHead) e.tHead.innerHTML = ''; Array.prototype.forEach.call(e.tBodies, function (b) { b.innerHTML = ''; }); }
        else if (t === 'CANVAS') { var c = e.getContext('2d'); if (c) c.clearRect(0, 0, e.width, e.height); }
        else e.innerHTML = '';
      });
    });
  };
  // Düğmeli araçlarda da yazdıkça hesapla: ekranda eski değere ait sonuç kalmasın
  U.yazinca = function (root, secici, fn, ms) {
    var t = null; U.$$(secici, root).forEach(function (e) { e.addEventListener(e.tagName === 'SELECT' || e.type === 'date' || e.type === 'time' ? 'change' : 'input', function () { clearTimeout(t); t = setTimeout(fn, ms || 500); }); });
  };
  U.copyBtn = function (text) { return '<button type="button" class="copy" data-copy="' + U.esc(text) + '">Kopyala</button>'; };
  // Harici betiği bir kez yükle (yalnız izinli CDN'ler)
  U.loadScript = function (src) {
    U._ls = U._ls || {};
    if (!U._ls[src]) U._ls[src] = new Promise(function (res, rej) {
      var s = document.createElement('script'), sri = window.TOPO_SRI && window.TOPO_SRI[src]; if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; } s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Kütüphane yüklenemedi: ' + src)); };
      document.head.appendChild(s);
    });
    return U._ls[src];
  };
  U.cssVar = function (n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); };
  // Dosya adı için güvenli kısa ad: "Çankaya" -> "cankaya"
  U.slug = function (s) {
    var m = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'c', 'Ğ': 'g', 'Ö': 'o', 'Ş': 's', 'Ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
    return String(s || '').replace(/[çğıİöşüÇĞÖŞÜâîû]/g, function (c) { return m[c]; }).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'birim';
  };
  // Yatay kaydırılan tablolar: içerik kutuya sığmıyorsa sağ (ve kaydırılınca sol) kenar soluklaşır; kullanıcı kaydırılabildiğini görür.
  function kaydirmaIsareti(el) {
    var t = el.scrollWidth - el.clientWidth > 2, sol = el.scrollLeft > 2, sag = el.scrollLeft < el.scrollWidth - el.clientWidth - 2;
    el.classList.toggle('kayar', t); el.classList.toggle('kayar-sol', t && sol); el.classList.toggle('kayar-sag', t && sag);
  }
  function kaydirmaTara(kok) {
    U.$$('.scroll, .formula', kok).forEach(function (el) {
      var formul = el.classList.contains('formula');
      if (!formul) { if (!el._ki) { el._ki = 1; el.addEventListener('scroll', function () { kaydirmaIsareti(el); }, { passive: true }); } kaydirmaIsareti(el); }
      // formül kutuları da dar ekranda yatay kayar (Codex denetimi D4-06)
      if (formul && !el.hasAttribute('aria-label')) { el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Formül'); }
      // yatay kayan bölge klavyeyle de kaydırılabilsin (WCAG 2.1.1; axe scrollable-region-focusable — D3-31)
      var tasar = el.scrollWidth > el.clientWidth + 1;
      if (tasar && !el.hasAttribute('tabindex')) { el.tabIndex = 0; el._ti = 1; } else if (!tasar && el._ti) { el.removeAttribute('tabindex'); el._ti = 0; }
    });
  }
  // Harita sütunu, yanındaki panel ondan uzunsa sabitlenir (shell.css .harita-sabit); kısa panelde sabitleme indirme gibi düğmeleri gizlemesin
  function haritaSabit(kok) {
    U.$$('.cols:not(.harita-akis)', kok).forEach(function (cols) {
      var kol = Array.prototype.slice.call(cols.children), mk = kol.filter(function (c) { return c.classList.contains('mapbox') || (c.classList.contains('stack') && c.querySelector(':scope > .mapbox')); })[0];
      if (!mk) return;
      var diger = Math.max.apply(null, kol.filter(function (c) { return c !== mk; }).map(function (c) { return c.scrollHeight; }).concat([0]));
      // Karar haritanın sabitlenmemiş (doğal) yüksekliğine göre verilir; sabitlenince harita büyüdüğü için
      // anlık yükseklikle karşılaştırmak 420↔620 px arasında sonsuz bir aç-kapa döngüsü yaratıyordu.
      if (!mk.classList.contains('harita-sabit') || !mk._dogal) mk._dogal = mk.scrollHeight;
      mk.classList.toggle('harita-sabit', diger > mk._dogal + 80);
    });
  }
  if (typeof MutationObserver !== 'undefined') {
    var bekle = 0;
    new MutationObserver(function () { if (bekle) return; bekle = requestAnimationFrame(function () { bekle = 0; kaydirmaTara(document); haritaSabit(document); }); }).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('resize', function () { kaydirmaTara(document); haritaSabit(document); });
  }
  // Dar ekranda yatay kayan araç menüsünde etkin aracı görünür alana getir (D3-39)
  U.etkinSekme = function () {
    U.$$('nav a[aria-current="page"], .subnav a[aria-current="page"]').forEach(function (a) {
      var p = a.parentElement; while (p && p !== document.body && !(p.scrollWidth > p.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(p).overflowX))) p = p.parentElement;
      if (p && p !== document.body) { var ra = a.getBoundingClientRect(), rp = p.getBoundingClientRect(); p.scrollLeft += (ra.left + ra.width / 2) - (rp.left + rp.width / 2); }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', U.etkinSekme); else setTimeout(U.etkinSekme, 0);
  window.addEventListener('hashchange', function () { setTimeout(U.etkinSekme, 0); });
  // Araçtan araca veri: adresin # bölümünde taşınır, sunucuya gitmez
  U.b64 = function (t) { return btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  U.b64coz = function (t) { return decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))); };
  U.gelen = function (hedef, root) {
    var m = /^#aktar=(.*)$/.exec(location.hash || ''), o; if (!m) return null;
    try { o = JSON.parse(U.b64coz(m[1])); } catch (e) { o = null; }
    if (!o || o.h !== hedef || !o.d) { var x = document.createElement('p'); x.className = 'im-uyar u-gelen'; x.textContent = 'Değerler taşınamadı (bağlantı eksik ya da bozuk). Ekrandaki sayılar örnektir.'; root.insertBefore(x, root.firstChild); return null; }
    var b = document.createElement('p'); b.className = 'im-uyar u-gelen';
    b.innerHTML = '<strong>Değerler İmar Hesaplayıcı’dan geldi' + (o.ad ? ': ' + U.esc(String(o.ad).slice(0, 140)) : '') + '.</strong> ' + U.esc(String(o.not || '').slice(0, 400)) + ' Hepsini değiştirebilirsiniz. ' + (/^#p=[\w-]+$/.test(o.geri || '') ? '<a href="/araclar/imar-hesaplayici/' + o.geri + '">Parsele dön</a>' : '');
    root.insertBefore(b, root.firstChild); return o.d;
  };
  window.U = U;
})();

/* Ortak harita bileşeni (MapLibre GL). window.HARITA
 * Altlık: window.TOPO_BASEMAP = 'openfreemap' (site: altlık seçici) | 'offline' (önizleme: dış kaynak yok, yalnız Türkiye sınırı).
 * Altlıklar (ücretsiz, ticari kullanıma açık, anahtarsız):
 *  - Gri / Koyu / OSM: OpenFreeMap (Positron, Dark, Liberty stilleri), veri © OpenMapTiles, © OpenStreetMap katkıcıları (ODbL).
 *  - Topografik: OpenFreeMap Bright + kabartma gölgesi ve eş yükselti eğrileri (Terrain Tiles, AWS Açık Veri; maplibre-contour BSD-3).
 *  - Uydu: EOxCloudless 2016 (Sentinel-2 bulutsuz mozaik), CC BY 4.0, EOX IT Services GmbH. 2018 ve sonrası yıllar ticari
 *    kullanıma kapalı (CC BY-NC-SA) olduğundan bilerek 2016 katmanı kullanılır.
 *  - Altlık yok: altlıksız açık zemin (çizim ve çıktı için).
 * Altlık değişince araçların kendi katmanları (api.setData) korunur.
 */
(function () {
  'use strict';
  var H = {};
  var C = function (n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888'; };
  var OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıcıları';
  var OFM = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · © <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · ' + OSM;
  // Lisans sayfasındaki atıf metni (cloudless.eox.at/license-non-commercial, 2016 satırı)
  var EOX = '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless https://cloudless.eox.at</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 &amp; 2017), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>';
  // Yükseklik: Terrain Tiles (AWS Açık Veri; Mapzen/Tilezen), kaynakları ayrıca atıf ister
  var DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  var DEM_ATIF = 'Yükseklik: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a> (Mapzen; ' +
    '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">kaynaklar</a>: EU-DEM © Copernicus, SRTM ve GMTED2010 USGS, ETOPO1 NOAA)';
  var OFM_STIL = 'https://tiles.openfreemap.org/styles/';
  var ALTLIK = {
    // OpenFreeMap stillerinin kaynakları kendi atıflarını taşır (OpenFreeMap, OpenMapTiles, OpenStreetMap); MapLibre bunları gösterir.
    gri: { ad: 'Gri', baslik: 'Açık gri tonlu sade harita; tematik veriyi öne çıkarır (OpenFreeMap Positron, OpenStreetMap verisi)', url: OFM_STIL + 'positron' },
    topo: { ad: 'Topografik', baslik: 'Kabartma gölgesi ve eş yükselti eğrileri (20 m, kalın 100 m; uzaklaştıkça seyrekleşir) ile renkli harita. Eğriler yaklaşık 30 m çözünürlüklü yükseklik verisinden üretilir; ölçme ya da proje için kullanılamaz.', url: OFM_STIL + 'bright' },
    uydu: { ad: 'Uydu', baslik: 'Sentinel-2 bulutsuz mozaik, 2016; yaklaşık 10 m çözünürlük, parsel düzeyinde ayrıntı vermez (EOxCloudless)' },
    koyu: { ad: 'Koyu', baslik: 'Koyu zeminli sade harita; açık renkli verileri öne çıkarır (OpenFreeMap Dark, OpenStreetMap verisi)', url: OFM_STIL + 'dark' },
    osm: { ad: 'OSM', baslik: 'OpenStreetMap verisiyle ayrıntılı standart harita: yol sınıfları, yapılar, ilgi noktaları (OpenFreeMap, OSM Liberty stili)', url: OFM_STIL + 'liberty' },
    bos: { ad: 'Altlık yok', baslik: 'Altlık haritasız açık zemin (çizim ve çıktı için)' }
  };
  var SIRA = ['osm', 'gri', 'topo', 'uydu', 'koyu', 'bos'];
  var KOYU_ZEMIN = { uydu: true, koyu: true }; // koyu zeminli altlıklarda koyu çizgiler beyaza çevrilir
  // Topografik altlık: kabartma gölgesi (MapLibre hillshade) + eş yükselti eğrileri (maplibre-contour, BSD-3; tarayıcıda üretilir)
  var demKaynak = null;
  function konturKur() {
    if (demKaynak) return Promise.resolve(demKaynak);
    var yukle = window.mlcontour ? Promise.resolve() : window.U.loadScript('https://cdn.jsdelivr.net/npm/maplibre-contour@0.1.1/dist/index.min.js');
    return yukle.then(function () {
      if (!demKaynak) { demKaynak = new window.mlcontour.DemSource({ url: DEM_URL, encoding: 'terrarium', maxzoom: 13, worker: true, cacheSize: 100, timeoutMs: 15000 }); demKaynak.setupMaplibre(maplibregl); }
      return demKaynak;
    });
  }
  function topoEkle(st, dem) {
    var L = st.layers, i, sembol = -1, ulasim = -1, yazi = ['Noto Sans Regular'];
    for (i = 0; i < L.length; i++) {
      if (sembol < 0 && L[i].type === 'symbol') { sembol = i; if (L[i].layout && Array.isArray(L[i].layout['text-font'])) yazi = L[i].layout['text-font']; }
      if (ulasim < 0 && (L[i]['source-layer'] === 'transportation' || L[i]['source-layer'] === 'building')) ulasim = i;
    }
    if (sembol < 0) sembol = L.length; if (ulasim < 0 || ulasim > sembol) ulasim = sembol;
    st.sources._dem = { type: 'raster-dem', tiles: [dem.sharedDemProtocolUrl], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: DEM_ATIF };
    st.sources._kontur = { type: 'vector', maxzoom: 15, tiles: [dem.contourProtocolUrl({ thresholds: { 9: [200, 1000], 10: [100, 500], 11: [50, 250], 12: [20, 100], 13: [20, 100], 14: [10, 50], 15: [10, 50] }, elevationKey: 'ele', levelKey: 'level', contourLayer: 'kontur' })] };
    var cizgi = { id: '_kontur', type: 'line', source: '_kontur', 'source-layer': 'kontur', paint: { 'line-color': 'rgba(120,82,40,0.55)', 'line-width': ['match', ['get', 'level'], 1, 1.1, 0.5] } };
    var etiket = { id: '_kontur-ad', type: 'symbol', source: '_kontur', 'source-layer': 'kontur', filter: ['>', ['get', 'level'], 0],
      layout: { 'symbol-placement': 'line', 'text-size': 10, 'text-field': ['number-format', ['get', 'ele'], {}], 'text-font': yazi },
      paint: { 'text-color': 'rgba(110,72,30,0.95)', 'text-halo-color': 'rgba(255,255,255,0.85)', 'text-halo-width': 1.2 } };
    var golge = { id: '_kabartma', type: 'hillshade', source: '_dem', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#4A3F2E', 'hillshade-highlight-color': '#FFFFFF' } };
    if (st.glyphs) L.splice(sembol, 0, cizgi, etiket); else L.splice(sembol, 0, cizgi); // yazı tipi tanımı yoksa yalnız çizgiler
    L.splice(ulasim, 0, golge);
    return st;
  }
  function bgLayer(color) { return { id: '_bg', type: 'background', paint: { 'background-color': color } }; }
  function offlineStyle() {
    return { version: 8, sources: { _tr: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: window.TA_TR || [] } } } },
      layers: [bgLayer(C('--map-sea')),
        { id: '_tr-fill', type: 'fill', source: '_tr', paint: { 'fill-color': C('--map-land') } },
        { id: '_tr-line', type: 'line', source: '_tr', paint: { 'line-color': C('--map-edge'), 'line-width': 0.8 } }] };
  }
  var stilOnbellek = {};
  function stilAl(key) {
    var a = ALTLIK[key];
    if (key === 'uydu') return Promise.resolve({ version: 8, sources: { _eox: { type: 'raster', tileSize: 256, maxzoom: 15, attribution: EOX,
      tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'] } }, layers: [bgLayer('#1d2326'), { id: '_eox', type: 'raster', source: '_eox' }] });
    if (key === 'bos') return Promise.resolve({ version: 8, sources: {}, layers: [bgLayer('#FBFBF8')] });
    if (!stilOnbellek[key]) stilOnbellek[key] = fetch(a.url).then(function (r) { if (!r.ok) throw new Error('Altlık stili alınamadı (' + r.status + ')'); return r.json(); })
      .catch(function (e) { delete stilOnbellek[key]; throw e; });
    var kopya = stilOnbellek[key].then(function (s) { return JSON.parse(JSON.stringify(s)); });
    return key === 'topo' ? Promise.all([kopya, konturKur()]).then(function (r) { return topoEkle(r[0], r[1]); }) : kopya;
  }
  // Uydu altlığında koyu çizgiler seçilemez; koyu çizgi rengi uyduda beyaza çevrilir.
  function koyuMu(c) { var m = /^#([0-9a-f]{6})$/i.exec(String(c || '').trim()); if (!m) return false; var n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255 < 0.6; }
  var KAYIT = 'topografya-altlik';
  function kayitli() { try { var k = localStorage.getItem(KAYIT); return ALTLIK[k] ? k : null; } catch (e) { return null; } }
  function kaydet(k) { try { localStorage.setItem(KAYIT, k); } catch (e) { /* özel pencere */ } }

  // MapLibre'yi gerektiğinde yükle (haritası isteğe bağlı araçlar için; sayfa açılışını ağırlaştırmaz)
  H.yukle = function () {
    if (window.maplibregl) return Promise.resolve();
    var V = '4.7.1', css = 'https://cdn.jsdelivr.net/npm/maplibre-gl@' + V + '/dist/maplibre-gl.css', sri = window.TOPO_SRI && window.TOPO_SRI[css];
    if (!document.querySelector('link[href="' + css + '"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; if (sri) { l.integrity = sri; l.crossOrigin = 'anonymous'; } l.href = css; document.head.appendChild(l); }
    return window.U.loadScript('https://cdn.jsdelivr.net/npm/maplibre-gl@' + V + '/dist/maplibre-gl.js');
  };
  H.create = function (el, opts) {
    opts = opts || {};
    var online = window.TOPO_BASEMAP === 'openfreemap';
    var map = new maplibregl.Map({
      container: el, style: online ? { version: 8, sources: {}, layers: [bgLayer('#F2F1EC')] } : offlineStyle(),
      center: opts.center || [35.2, 39.1], zoom: opts.zoom || 5, attributionControl: false, preserveDrawingBuffer: !!opts.preserve, dragRotate: false, pitchWithRotate: false,
      // Türkiye'ye özgü tematik haritalar (nüfus, sınırlar): Türkiye ve yakın çevresi dışına kaydırılamaz (Kıbrıs ve komşu ülkelerin bir kısmı dahil; telefonda dikey ekranda bütün Türkiye sığsın diye kutu geniş)
      maxBounds: opts.sinirla ? [[12.0, 24.0], [58.5, 52.0]] : undefined,
      // Dokunmatik ekranda tek parmak sayfayı kaydırır, harita iki parmakla kayar (sayfada haritaya takılıp kalınmasın); dokunma, nokta koyma ve çizim tek parmakla çalışır.
      // Fareli bilgisayarda davranış değişmez (tekerlekle yakınlaşma Ctrl istemez).
      cooperativeGestures: !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches),
      locale: { 'CooperativeGesturesHandler.MobileHelpText': 'Haritayı kaydırmak için iki parmak kullanın', 'CooperativeGesturesHandler.WindowsHelpText': 'Yakınlaştırmak için Ctrl tuşuna basılı tutarak tekerleği çevirin', 'CooperativeGesturesHandler.MacHelpText': 'Yakınlaştırmak için ⌘ tuşuna basılı tutarak tekerleği çevirin' }
    });
    map.touchZoomRotate.disableRotation();
    // Türkiye görünümü: sabit yakınlaştırma yerine kutuya sığdırma (harita kutusunun boyuna göre tüm ülke görünür)
    if (opts.turkiye) { try { map.fitBounds([[25.6, 35.8], [44.8, 42.2]], { padding: 12, duration: 0 }); } catch (e) { /* boyutsuz kapsayıcı */ } map.once('load', function () { map.fitBounds([[25.6, 35.8], [44.8, 42.2]], { padding: 12, duration: 0 }); }); }
    (window.__haritalar = window.__haritalar || []).push(map); // testler için
    // kapsayıcı boyutu değişince (sekme açılması, yazı tipi yüklenmesi, ekran döndürme) haritayı yeniden boyutlandır
    try { new ResizeObserver(function () { map.resize(); }).observe(el); } catch (e) { window.addEventListener('resize', function () { map.resize(); }); }
    map.once('load', function () { map.resize(); });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    var attrCtl = null, ekAtif = '';
    function attrKur(html) {
      if (attrCtl) map.removeControl(attrCtl);
      var t = [html, ekAtif].filter(Boolean).join(' · ');
      attrCtl = new maplibregl.AttributionControl({ compact: true, customAttribution: t || undefined });
      map.addControl(attrCtl, 'bottom-right');
    }
    var tabanAtif = online ? '' : 'Türkiye sınırı: ' + OSM + ' (ODbL), topografya.com.tr derlemesi';
    attrKur(tabanAtif);
    var api = { map: map, layers: {}, altlik: online ? null : 'cevrimdisi' };
    var kendi = {}; // araçların kendi kaynakları (altlık değişince taşınır)
    api.ready = online ? new Promise(function (res) { if (map.isStyleLoaded()) res(); else map.once('style.load', res); })
      : new Promise(function (res) { if (map.loaded()) res(); else map.on('load', res); });
    // Altlık değiştir: yeni stil + mevcut araç kaynakları ve katmanları (sıralarıyla, en üstte)
    var istek = 0;
    api.setBasemap = function (key) {
      if (!online || !ALTLIK[key]) return Promise.resolve();
      var no = ++istek, onceki = api.ready, bitti;
      api.ready = new Promise(function (res) { bitti = res; });
      // Sıra: önceki geçiş bitmeden yenisi başlamaz; her istek kendi "bitti"sini mutlaka çözer (kilitlenme olmaz).
      function uygula(k) {
        return stilAl(k).then(function (base) {
          if (opts.sinirGizle && base.layers) base.layers = base.layers.filter(function (l) { return l['source-layer'] !== 'boundary'; });
          var cur = map.getStyle();
          Object.keys(cur.sources || {}).forEach(function (id) { if (kendi[id]) base.sources[id] = cur.sources[id]; });
          (cur.layers || []).forEach(function (l) { if (l.source && kendi[l.source]) base.layers.push(l); });
          return new Promise(function (res, rej) {
            // Stil geçersizse MapLibre 'style.load' yerine 'error' verir; beklemede kalmamak için hata da sonlandırır
            var bitti2 = false;
            function hata(e) { if (bitti2) return; bitti2 = true; map.off('error', hata); rej(e && e.error || new Error('Altlık stili yüklenemedi')); }
            map.on('error', hata);
            map.once('style.load', function () { if (bitti2) return; bitti2 = true; map.off('error', hata); api.altlik = k; attrKur(tabanAtif); secici(); renkUyarla(); if (opts.onBasemap) opts.onBasemap(k); res(); });
            map.setStyle(base, { diff: false });
          });
        });
      }
      return onceki.then(function () {
        if (no !== istek) return; // daha yeni bir seçim var; bu atlanır
        return uygula(key).catch(function (e) {
          console.warn(e); // altlık alınamazsa (ağ, servis) altlıksız zeminle devam; araç çalışmaya devam eder
          if (key !== 'bos') return uygula('bos').then(function () { yuklenemedi = ALTLIK[key] ? ALTLIK[key].ad : key; secici(); });
        });
      }).catch(function (e) { console.warn(e); }).then(function () { bitti(); });
    };
    // Altlık seçici (sol üst)
    var kutu = document.createElement('div');
    kutu.className = 'maplibregl-ctrl harita-altlik'; kutu.setAttribute('role', 'group'); kutu.setAttribute('aria-label', 'Altlık harita');
    // Açılır liste: kısa etiket "Altlık" + seçili altlığın adı; ayrıntı (kaynak, çözünürlük) seçeneklerin title'ında
    var yuklenemedi = null; // son başarısız altlık: seçicinin yanında kullanıcıya gösterilir (D3-30)
    function secici() {
      var not = yuklenemedi && api.altlik === 'bos' ? '<span class="harita-altlik-not" role="status">' + yuklenemedi + ' altlığı yüklenemedi; altlıksız gösteriliyor</span>' : '';
      if (api.altlik !== 'bos') yuklenemedi = null;
      kutu.innerHTML = '<label class="harita-altlik-lbl" for="' + map.getContainer().id + '-altlik">Altlık</label><select id="' + map.getContainer().id + '-altlik"' + (online ? '' : ' disabled') + ' title="' + (online ? 'Altlık haritayı seçin' : 'Önizlemede dış altlıklar yüklenemez; sitede çalışır') + '">' + SIRA.filter(function (k) { return (opts.altlikYok || []).indexOf(k) < 0; }).map(function (k) {
        var a = ALTLIK[k];
        return '<option value="' + k + '"' + (api.altlik === k ? ' selected' : '') + ' title="' + a.baslik + '">' + a.ad + '</option>';
      }).join('') + '</select>' + (online ? not : '<span class="harita-altlik-not">Önizlemede kapalı · sitede çalışır</span>');
      if (not && typeof katmanAc === 'function') katmanAc(true); // altlık yüklenemediyse not görünsün
    }
    secici();
    kutu.addEventListener('change', function (e) { var v = e.target.value; if (!ALTLIK[v]) return; kaydet(v); api.setBasemap(v); });
    // Katmanlar düğmesi (sol üst): altlık seçici ve opaklık, CBS uygulamalarındaki gibi açılır panelde; harita yer kaplamasın diye kapalı başlar
    var katman = document.createElement('div'), kpId = (map.getContainer().id || 'harita') + '-katmanlar';
    katman.className = 'maplibregl-ctrl harita-katman';
    katman.innerHTML = '<button type="button" class="harita-katman-btn" aria-expanded="false" aria-controls="' + kpId + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 8.5l10 5.5 10-5.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m2 13 10 5.5L22 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span>Katmanlar</span></button><div class="harita-katman-panel" id="' + kpId + '" hidden></div>';
    var kBtn = katman.firstChild, kPanel = katman.lastChild;
    function katmanAc(ac) { kPanel.hidden = !ac; kBtn.setAttribute('aria-expanded', ac ? 'true' : 'false'); }
    kBtn.addEventListener('click', function (e) { e.stopPropagation(); katmanAc(kPanel.hidden); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !kPanel.hidden) katmanAc(false); });
    map.on('mousedown', function () { katmanAc(false); }); map.on('touchstart', function () { katmanAc(false); });
    kPanel.appendChild(kutu);
    api.katmanPaneli = { el: kPanel, ac: katmanAc };
    map.addControl({ onAdd: function () { return katman; }, onRemove: function () { katman.remove(); } }, 'top-left');
    // Açılış altlığı: kullanıcının son seçimi; yoksa aracın önerdiği (tematik araçlarda Gri), o da yoksa OSM
    if (online) api.setBasemap(((opts.altlikYok || []).indexOf(kayitli()) >= 0 ? null : kayitli()) || (ALTLIK[opts.altlik] ? opts.altlik : 'osm'));
    var _setData = function (id) { kendi[id] = true; };
    var asilRenk = {};
    function cizgiRengi(layerId, c) { asilRenk[layerId] = c; return KOYU_ZEMIN[api.altlik] && koyuMu(c) ? '#FFFFFF' : c; }
    function renkUyarla() { Object.keys(asilRenk).forEach(function (id) { if (map.getLayer(id)) map.setPaintProperty(id, 'line-color', cizgiRengi(id, asilRenk[id])); }); }
    // Katman: tek kaynak, geometri türüne göre alan/çizgi/nokta katmanları
    api.setData = function (id, fc, st) {
      st = st || {}; _setData(id);
      var color = st.color || C('--amber'), line = st.line || C('--text');
      api.ready.then(function () {
        var src = map.getSource(id);
        if (src) { src.setData(fc); return; }
        map.addSource(id, { type: 'geojson', data: fc });
        var poly = ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false];
        var lin = ['match', ['geometry-type'], ['LineString', 'MultiLineString', 'Polygon', 'MultiPolygon'], true, false];
        var pt = ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false];
        if (st.heat) {
          map.addLayer({ id: id + '-heat', type: 'heatmap', source: id, filter: pt, paint: { 'heatmap-radius': st.radius || 18, 'heatmap-opacity': .85,
            'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(242,169,0,0)', 0.25, 'rgba(242,169,0,.45)', 0.6, '#F2A900', 1, '#8A2B00'] } });
          return;
        }
        var fo = st.fillOpacity == null ? 0.25 : st.fillOpacity; asilOpak[id] = fo;
        map.addLayer({ id: id + '-fill', type: 'fill', source: id, maxzoom: st.maxZoom || 24, filter: poly, paint: { 'fill-color': st.fillExpr || color, 'fill-opacity': opakCarpan[id] == null ? fo : fo * opakCarpan[id] } });
        map.addLayer({ id: id + '-line', type: 'line', source: id, maxzoom: st.maxZoom || 24, filter: lin, paint: { 'line-color': cizgiRengi(id + '-line', line), 'line-width': st.width || 1.6, 'line-dasharray': st.dash || [1, 0] } });
        map.addLayer({ id: id + '-pt', type: 'circle', source: id, maxzoom: st.maxZoom || 24, filter: pt, paint: { 'circle-radius': st.radius || 4.5, 'circle-color': color, 'circle-stroke-color': line, 'circle-stroke-width': 1 } });
        api.layers[id] = [id + '-fill', id + '-line', id + '-pt'];
      });
    };
    // Sade (≈500 m) il sınırı parsel ölçeğinde yanıltıcı olacağından z 10'dan sonra gizlenir.
    // İl sınırları (bütün haritalı araçlar; kendi il katmanını çizen nüfus ve sınır araçlarında kapalı): veri deposundaki sade il
    // TopoJSON'unun yayları ince çizgi olarak çizilir. Dosya jsDelivr'den gelir, bir kez indirilir.
    if (opts.ilSinir !== false && window.TOPO_VERI_KOK && window.fetch && location.protocol !== 'file:') { // dosyadan açılan önizlemede fetch çalışmaz
      fetch(window.TOPO_VERI_KOK + 'sinirlar/il-sade.topo.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (t) {
        var sk = t.transform.scale, tr = t.transform.translate;
        var cizgi = t.arcs.map(function (a) { var x = 0, y = 0; return a.map(function (p) { x += p[0]; y += p[1]; return [x * sk[0] + tr[0], y * sk[1] + tr[1]]; }); });
        api.setData('_ilsinir', { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: cizgi } }] }, { line: '#5F5F5F', width: 0.9, fillOpacity: 0, dash: [3, 2], maxZoom: 10 });
        if (opts.ilSec) ilSecKur(t, cizgi);
      }).catch(function () { /* il sınırı alınamazsa harita yine çalışır */ });
    }
    // İle tıklayıp yakınlaşma (opts.ilSec; Mekânsal Analiz, Haritada Ölç): Türkiye görünümünde iller seçilebilir, üzerine gelince
    // il adı görünür ve ilin kenarı koyulaşır; tıklayınca harita kayarak o ile yakınlaşır (nüfus haritasındaki gibi). z 7'den sonra kapanır.
    var IL_SEC_Z = 7;
    // Araçların kendi harita tıklamaları (nokta yüksekliği, bakış noktası) il seçimi etkinken (Türkiye görünümü) çalışmaz
    api.ilSecte = function () { return !!(opts.ilSec && !api._cizim && map.getZoom() < IL_SEC_Z && map.getLayer('_ilsec-fill')); };
    function ilSecKur(t, yay) {
      var o = t.objects[Object.keys(t.objects)[0]];
      function g0(f) { return f && f.properties; }
      function halka(ix) { var c = []; ix.forEach(function (i, k) { var a = i < 0 ? yay[~i].slice().reverse() : yay[i]; c = c.concat(k ? a.slice(1) : a); }); return c; }
      var fc = { type: 'FeatureCollection', features: o.geometries.map(function (g) {
        var c = g.type === 'Polygon' ? g.arcs.map(halka) : g.arcs.map(function (p) { return p.map(halka); });
        return { type: 'Feature', properties: { ad: g.properties.il_adi }, geometry: { type: g.type, coordinates: c } };
      }) };
      api.setData('_ilsec', fc, { fillOpacity: 0.001, line: 'rgba(0,0,0,0)', width: 0, maxZoom: IL_SEC_Z });
      var vurgu = null;
      function vurgula(f) { var ad = f ? f.properties.ad : null; if (ad === vurgu) return; vurgu = ad;
        api.setData('_ilsec-v', { type: 'FeatureCollection', features: f ? fc.features.filter(function (x) { return x.properties.ad === ad; }) : [] }, { line: '#111111', width: 2.2, fillOpacity: 0.12, maxZoom: IL_SEC_Z }); }
      function bul(e) { if (api._cizim || map.getZoom() >= IL_SEC_Z || !map.getLayer('_ilsec-fill')) return null; return map.queryRenderedFeatures(e.point, { layers: ['_ilsec-fill'] })[0] || null; }
      var ip = document.createElement('div'); ip.className = 'harita-ipucu'; ip.hidden = true; el.appendChild(ip);
      map.on('mousemove', function (e) {
        var f = bul(e); vurgula(f); map.getCanvas().style.cursor = f ? 'pointer' : (api._cizim ? 'crosshair' : '');
        if (!f) { ip.hidden = true; return; }
        ip.innerHTML = '<strong></strong><span>Yakınlaşmak için tıklayın</span>'; ip.firstChild.textContent = f.properties.ad;
        ip.hidden = false; ip.style.left = Math.max(4, Math.min(el.clientWidth - 224, e.point.x + 14)) + 'px'; ip.style.top = Math.min(el.clientHeight - 60, e.point.y + 14) + 'px';
      });
      map.on('mouseout', function () { ip.hidden = true; vurgula(null); });
      map.on('click', function (e) {
        var f = bul(e); if (!f) return;
        var ad = f.properties.ad, tam = fc.features.filter(function (x) { return x.properties.ad === ad; })[0], b = api.bboxOf({ features: [tam] });
        ip.hidden = true; vurgula(null);
        // büyük il ya da dar ekranda yakınlaşma il seçim eşiğinin altında kalmasın (yoksa araç tıklamaları açılmaz)
        var cam = map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 30, maxZoom: 11 }) || {};
        map.easeTo({ center: cam.center || [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], zoom: Math.max(cam.zoom || 0, IL_SEC_Z + 0.2), duration: 800 });
        if (opts.ilTik) opts.ilTik(ad, g0(tam)); if (api.ilTik) api.ilTik(ad, g0(tam)); // araç ilin ilçelerini gösterebilsin (il/ilçe seçici)
      });
    }
    // Yer adı etiketleri (DOM): [{ ad, c: [boylam, enlem], tip: 'il'|'ilce', min, max }]; yalnız görünen alandaki ve yakınlaştırma aralığındakiler çizilir
    var etiketler = [], etiketIsaret = [];
    function etiketGuncelle() {
      if (!window.maplibregl) return;
      var z = map.getZoom(), b = map.getBounds(), w = b.getWest(), e2 = b.getEast(), so = b.getSouth(), n = b.getNorth();
      etiketIsaret.forEach(function (m) { m.remove(); }); etiketIsaret = [];
      // çakışma denetimi: liste önem sırasındadır; ekranda başka bir etiketle üst üste gelen etiket çizilmez
      var dolu = [];
      etiketler.forEach(function (x) {
        if (z < (x.min || 0) || z >= (x.max || 99) || x.c[0] < w || x.c[0] > e2 || x.c[1] < so || x.c[1] > n) return;
        var p = map.project(x.c), gw = String(x.ad).length * (x.tip === 'il' ? 7.6 : 6.4) + 6, gh = 15, k = [p.x - gw / 2, p.y - gh / 2, p.x + gw / 2, p.y + gh / 2];
        if (dolu.some(function (d) { return k[0] < d[2] && k[2] > d[0] && k[1] < d[3] && k[3] > d[1]; })) return;
        dolu.push(k);
        var d = document.createElement('div'); d.className = 'harita-etiket ' + (x.tip || ''); d.textContent = x.ad;
        etiketIsaret.push(new maplibregl.Marker({ element: d }).setLngLat(x.c).addTo(map));
      });
    }
    api.etiketler = function (liste) { etiketler = liste || []; api.ready.then(etiketGuncelle); };
    map.on('moveend', etiketGuncelle);
    // Ortak bilgi kutusu (bütün haritalı araçlar): fareyle üzerine gelince, dokunmatik ekranda dokununca birimin adı ve kısa bilgisi.
    // icerik(özellikler) → { ad, alt, satirlar: [] } ya da null. Nüfus haritası aynı görünümü kendi kutusuyla kullanır (.nf-ipucu).
    api.ipucu = function (katmanlar, icerik) {
      var kutu = document.createElement('div'); kutu.className = 'harita-ipucu'; kutu.hidden = true; el.appendChild(kutu);
      function bul(e) { var ls = katmanlar.filter(function (l) { return map.getLayer(l); }); return ls.length ? map.queryRenderedFeatures(e.point, { layers: ls })[0] : null; }
      function goster(e) {
        if (api._cizim) { kutu.hidden = true; return false; } // çizim sürerken gösterme (imleç çizim artısı kalır)
        var f = bul(e), b = f && icerik(f.properties || {});
        if (!b) { kutu.hidden = true; return false; }
        var es = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
        kutu.innerHTML = '<strong>' + es(b.ad) + '</strong>' + (b.alt ? '<span>' + es(b.alt) + '</span>' : '') + (b.satirlar || []).map(function (x) { return '<em>' + es(x) + '</em>'; }).join('');
        kutu.hidden = false; kutu.style.left = Math.max(4, Math.min(el.clientWidth - 224, e.point.x + 14)) + 'px'; kutu.style.top = Math.min(el.clientHeight - 60, e.point.y + 14) + 'px';
        return true;
      }
      api.ready.then(function () {
        map.on('mousemove', function (e) { if (api._cizim) { kutu.hidden = true; return; } var v = goster(e); map.getCanvas().style.cursor = v ? 'pointer' : ''; });
        map.on('mouseout', function () { kutu.hidden = true; });
        map.on('click', goster);
      });
    };
    // Ortak seçim görünümü (bütün haritalı araçlar): seçili birim kalın koyu sınırla çizilir; seçili olmayanlar soluklaşır (SECIM.soluk)
    api.secimCiz = function (id, features) {
      api.setData(id, { type: 'FeatureCollection', features: (features || []).map(function (f) { return { type: 'Feature', properties: {}, geometry: f.geometry }; }) },
        { line: '#111111', width: 2.6, fillOpacity: 0, fillExpr: 'rgba(0,0,0,0)' });
    };
    // Opaklık denetimi (tematik katmanlar: alan dolguları ve görüntü katmanları): kullanıcı opaklığı %0–100 arasında ayarlar; katmanın kendi opaklığıyla çarpılır.
    // Seçim altlık değişince ve katman yeniden kurulunca korunur. katmanlar: setData kimlikleri, ör. ['nf-il', 'nf-ilce']
    var asilOpak = {}, opakCarpan = {}, asilRaster = {};
    api.saydamlik = function (katmanlar, opts) {
      opts = opts || {};
      var kutu2 = document.createElement('div'), kimlik = (map.getContainer().id || 'harita') + '-opak', v0 = opts.deger == null ? 100 : opts.deger;
      kutu2.className = 'maplibregl-ctrl harita-opak';
      kutu2.innerHTML = '<label for="' + kimlik + '">Opaklık</label><input type="range" id="' + kimlik + '" min="0" max="100" step="5" value="' + v0 + '" aria-valuetext="%' + v0 + '"><output for="' + kimlik + '">%' + v0 + '</output>';
      var inp = kutu2.querySelector('input'), out = kutu2.querySelector('output');
      function uygula() {
        var v = +inp.value / 100; out.textContent = '%' + inp.value; inp.setAttribute('aria-valuetext', '%' + inp.value);
        katmanlar.forEach(function (id) {
          opakCarpan[id] = v;
          if (map.getLayer(id + '-fill')) map.setPaintProperty(id + '-fill', 'fill-opacity', (asilOpak[id] == null ? 0.25 : asilOpak[id]) * v);
          if (map.getLayer(id + '-img')) map.setPaintProperty(id + '-img', 'raster-opacity', (asilRaster[id] == null ? 0.75 : asilRaster[id]) * v);
        });
      }
      inp.addEventListener('input', uygula);
      if (opts.konum) map.addControl({ onAdd: function () { return kutu2; }, onRemove: function () { kutu2.remove(); } }, opts.konum); else kPanel.appendChild(kutu2);
      uygula();
      return { el: kutu2, ayarla: function (v) { inp.value = v; uygula(); } };
    };
    // Araç verisinin atfı (ör. yükseklik verisi): altlık değişse de korunur
    api.ekAtif = function (html) { ekAtif = html || ''; attrKur(tabanAtif); };
    // Görüntü katmanı (ör. eğim haritası): url (data: ya da blob:), köşeler [[lon, lat] sol üst, sağ üst, sağ alt, sol alt]
    api.setImage = function (id, url, coords, opacity) {
      kendi[id] = true;
      return api.ready.then(function () {
        var src = map.getSource(id);
        if (opacity != null) asilRaster[id] = opacity;
        var ro = function () { var b = asilRaster[id] == null ? 0.75 : asilRaster[id]; return opakCarpan[id] == null ? b : b * opakCarpan[id]; };
        if (url == null) { if (map.getLayer(id + '-img')) map.setPaintProperty(id + '-img', 'raster-opacity', ro()); return; }
        if (src) { src.updateImage({ url: url, coordinates: coords }); }
        else { map.addSource(id, { type: 'image', url: url, coordinates: coords }); map.addLayer({ id: id + '-img', type: 'raster', source: id, paint: { 'raster-opacity': ro(), 'raster-resampling': 'nearest', 'raster-fade-duration': 0 } }); }
        if (map.getLayer(id + '-img')) map.setPaintProperty(id + '-img', 'raster-opacity', ro());
      });
    };
    api.remove = function (id) { api.ready.then(function () { ['-fill', '-line', '-pt', '-heat', '-img'].forEach(function (s) { if (map.getLayer(id + s)) map.removeLayer(id + s); }); if (map.getSource(id)) map.removeSource(id); }); };
    api.fit = function (b, maxZoom) { if (!b) return; api.ready.then(function () { var same = b[0] === b[2] && b[1] === b[3]; if (same) map.easeTo({ center: [b[0], b[1]], zoom: Math.max(map.getZoom(), 15) }); else map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 40, maxZoom: maxZoom || 17, duration: 0 }); }); };
    api.bboxOf = function (fc) { var b = [Infinity, Infinity, -Infinity, -Infinity]; (fc.features || []).forEach(function (f) { if (!f.geometry) return; (function w(x) { if (typeof x[0] === 'number') { b[0] = Math.min(b[0], x[0]); b[1] = Math.min(b[1], x[1]); b[2] = Math.max(b[2], x[0]); b[3] = Math.max(b[3], x[1]); } else x.forEach(w); })(f.geometry.coordinates || []); }); return isFinite(b[0]) ? b : null; };
    // tema değişince altlık renklerini yenile (yalnız çevrim dışı stil)
    function retheme() { if (online || !map.getLayer('_tr-fill')) return; map.setPaintProperty('_bg', 'background-color', C('--map-sea')); map.setPaintProperty('_tr-fill', 'fill-color', C('--map-land')); map.setPaintProperty('_tr-line', 'line-color', C('--map-edge')); }
    try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme); } catch (e) { /* eski tarayıcı */ }
    new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return api;
  };

  /* Basit çizim aracı: mode 'Point' | 'LineString' | 'Polygon'. onDone(feature). */
  H.drawer = function (api, onDone, onChange, dopts) {
    var map = api.map, mode = null, verts = [], hover = null;
    // Dokunmatik ekranda parmak ucu geniş: ilk köşeye dokunarak kapatma eşiği büyür
    var KAPAT_PX = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 24 : 10;
    // Harita üstü çizim çubuğu (Geri al / Bitir / Vazgeç): telefonda çift dokunma ve Enter güvenilir olmadığından çizim bu düğmelerle bitirilebilir
    var cubuk = null;
    if (!dopts || dopts.cubuk !== false) {
      cubuk = document.createElement('div'); cubuk.className = 'harita-cizim'; cubuk.hidden = true;
      cubuk.innerHTML = '<span class="hc-bilgi"></span><button type="button" data-hc="geri">Geri al</button><button type="button" data-hc="bitir">Bitir</button><button type="button" data-hc="vazgec">Vazgeç</button>';
      map.getContainer().appendChild(cubuk);
      cubuk.addEventListener('click', function (e) { var b = e.target.closest('[data-hc]'); if (!b) return; e.stopPropagation();
        var t = b.getAttribute('data-hc'); if (t === 'geri') { verts.pop(); sketch(); } else if (t === 'bitir') finish(); else { verts = []; hover = null; sketch(); } });
    }
    function cubukGuncelle() {
      if (!cubuk) return;
      var acik = mode === 'Polygon' || mode === 'LineString'; cubuk.hidden = !acik; if (!acik) return;
      var en = mode === 'Polygon' ? 3 : 2, n = verts.length;
      cubuk.querySelector('.hc-bilgi').textContent = !n ? (mode === 'Polygon' ? 'Köşelere dokunun · sürükleyerek kaydırın' : 'Noktalara dokunun · sürükleyerek kaydırın') : n + ' köşe' + (n < en ? ' · en az ' + en : ' · sürükleyerek kaydırın');
      cubuk.querySelector('[data-hc="geri"]').disabled = !n; cubuk.querySelector('[data-hc="vazgec"]').disabled = !n;
      cubuk.querySelector('[data-hc="bitir"]').disabled = n < en;
    }
    function sketch() {
      var f = [];
      if (verts.length) {
        var cs = hover ? verts.concat([hover]) : verts.slice();
        if (mode === 'Polygon' && cs.length >= 3) f.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [cs.concat([cs[0]])] } });
        else if (cs.length >= 2) f.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: cs } });
        verts.forEach(function (c) { f.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }); });
      }
      api.setData('_sketch', { type: 'FeatureCollection', features: f }, { dash: [2, 1.5], radius: 3.5, fillOpacity: 0.15 });
      cubukGuncelle();
      if (onChange) onChange(verts, mode);
    }
    function finish() {
      if (!mode) return;
      var g = null;
      // çift tıklama aynı yere iki köşe bırakır: ekranda 3 pikselden yakın ardışık köşeler (ve ilk köşeye denk gelen son köşe) atılır (D3-21)
      verts = verts.filter(function (v, i) { if (!i) return true; var a = map.project(verts[i - 1]), b = map.project(v); return Math.hypot(a.x - b.x, a.y - b.y) >= 3; });
      if (mode === 'Polygon' && verts.length > 3) { var f0 = map.project(verts[0]), fn = map.project(verts[verts.length - 1]); if (Math.hypot(f0.x - fn.x, f0.y - fn.y) < 3) verts.pop(); }
      if (mode === 'LineString' && verts.length >= 2) g = { type: 'LineString', coordinates: verts.slice() };
      if (mode === 'Polygon' && verts.length >= 3) g = { type: 'Polygon', coordinates: [verts.concat([verts[0]])] };
      verts = []; hover = null; sketch();
      if (g) onDone({ type: 'Feature', properties: {}, geometry: g });
    }
    map.on('click', function (e) {
      if (!mode) return;
      var c = [e.lngLat.lng, e.lngLat.lat];
      if (mode === 'Point') { onDone({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }); return; }
      // ilk noktaya tıklanınca alanı kapat
      if (mode === 'Polygon' && verts.length >= 3) { var p0 = map.project(verts[0]); if (Math.hypot(p0.x - e.point.x, p0.y - e.point.y) < KAPAT_PX) { finish(); return; } }
      verts.push(c); sketch();
      // köşe harita kenarına yakınsa harita o yöne biraz kayar: uzun sınırı çizerken haritayı elle kaydırmak gerekmez
      var cv = map.getCanvas(), W = cv.clientWidth, Hh = cv.clientHeight, pay = Math.min(60, W * 0.08), kx = 0, ky = 0;
      if (e.point.x < pay) kx = -W * 0.3; else if (e.point.x > W - pay) kx = W * 0.3;
      if (e.point.y < pay) ky = -Hh * 0.3; else if (e.point.y > Hh - pay) ky = Hh * 0.3;
      if (kx || ky) map.panBy([kx, ky], { duration: 400 });
    });
    map.on('dblclick', function (e) { if (mode && mode !== 'Point') { e.preventDefault(); if (verts.length && mode === 'LineString') verts.pop(); finish(); } });
    map.on('mousemove', function (e) { if (mode && mode !== 'Point' && verts.length) { hover = [e.lngLat.lng, e.lngLat.lat]; sketch(); } });
    document.addEventListener('keydown', function (e) {
      if (!mode) return;
      // ok tuşları: çizim sürerken haritayı kaydırır (yazı alanında değilken)
      if (/^Arrow/.test(e.key) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { var d = 120; e.preventDefault(); map.panBy(e.key === 'ArrowLeft' ? [-d, 0] : e.key === 'ArrowRight' ? [d, 0] : e.key === 'ArrowUp' ? [0, -d] : [0, d], { duration: 200 }); return; }
      if (e.key === 'Escape') { verts = []; hover = null; sketch(); }
      else if (e.key === 'Enter') finish();
      else if (e.key === 'Backspace' && verts.length && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); verts.pop(); sketch(); }
    });
    return {
      setMode: function (m) { mode = m; api._cizim = m || null; verts = []; hover = null; sketch(); map.getCanvas().style.cursor = m ? 'crosshair' : ''; if (m && m !== 'Point') map.doubleClickZoom.disable(); else map.doubleClickZoom.enable(); },
      finish: finish, undo: function () { verts.pop(); sketch(); }, cancel: function () { verts = []; hover = null; sketch(); },
      get mode() { return mode; }, get vertices() { return verts.slice(); }
    };
  };
  // TopoJSON → GeoJSON (yalnız Polygon/MultiPolygon; nicelenmiş yaylar)
  H.topoFc = function (t) {
    var o = t.objects[Object.keys(t.objects)[0]], tr = t.transform;
    var yay = t.arcs.map(function (a) { var x = 0, y = 0; return a.map(function (p) { if (!tr) return p; x += p[0]; y += p[1]; return [x * tr.scale[0] + tr.translate[0], y * tr.scale[1] + tr.translate[1]]; }); });
    function halka(ix) { var c = []; ix.forEach(function (i, k) { var a = i < 0 ? yay[~i].slice().reverse() : yay[i]; c = c.concat(k ? a.slice(1) : a); }); return c; }
    return { type: 'FeatureCollection', features: o.geometries.filter(function (g) { return g.arcs; }).map(function (g) {
      return { type: 'Feature', properties: g.properties || {}, geometry: { type: g.type, coordinates: g.type === 'Polygon' ? g.arcs.map(halka) : g.arcs.map(function (p) { return p.map(halka); }) } };
    }) };
  };
  // İl ve ilçe seçici (çokgenle alan seçen araçlar): il ve ilçe listeleri; haritada ile tıklayınca ilçeler çizilir, ilçeye tıklayınca seçilir.
  // Sınırlar: topografya/veri deposu (İl ve İlçe Sınırları aracının verisi, OpenStreetMap). onSec({ geo, ad, km2, osm, bbox })
  H.idariSecici = function (api, kutu, onSec) {
    var VERI = window.TOPO_VERI || (window.TOPO_VERI_KOK ? window.TOPO_VERI_KOK + 'sinirlar/' : null), U = window.U, map = api.map, id = (map.getContainer().id || 'harita');
    var es = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var num = function (v) { return Math.round(v).toLocaleString('tr-TR'); };
    kutu.className = 'row r2 harita-idari';
    kutu.innerHTML = '<label class="f" for="' + id + '-il">İl<select id="' + id + '-il" disabled><option value="">Yükleniyor…</option></select></label><label class="f" for="' + id + '-ilce">İlçe<select id="' + id + '-ilce" disabled><option value="">Tüm il</option></select></label><div class="harita-idari-pay" hidden><button type="button" class="tbtn">Bu seçimin bağlantısını kopyala</button></div>';
    var ilSel = kutu.querySelector('#' + id + '-il'), ilceSel = kutu.querySelector('#' + id + '-ilce'), pay = kutu.querySelector('.harita-idari-pay');
    // Seçim adres satırına yazılır (?il=33&ilce=…): bağlantı paylaşılınca aynı seçimle açılır. Son il/ilçe tarayıcıda hatırlanır (araçlar arasında)
    var ANAHTAR = 'topografya-idari';
    function urlYaz(il, ilce) {
      try { var u = new URL(location.href); u.searchParams.delete('il'); u.searchParams.delete('ilce'); if (il) u.searchParams.set('il', il); if (ilce) u.searchParams.set('ilce', ilce); history.replaceState(history.state, '', u.toString()); } catch (e) { /* dosyadan açılan önizleme */ }
      try { if (il) localStorage.setItem(ANAHTAR, JSON.stringify({ il: il, ilce: ilce || '' })); } catch (e) { /* özel pencere */ }
      pay.hidden = !il;
    }
    pay.firstChild.addEventListener('click', function () {
      var m = location.href;
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(m) : Promise.reject()).then(function () { if (window.U && U.toast) U.toast('Bağlantı kopyalandı'); }, function () { window.prompt('Bağlantı:', m); });
    });
    var onbellek = {}, oz = null, ilceFc = null, acikIl = null, gorunur = true, lid = '_idari';
    function getJson(ad) { if (!onbellek[ad]) onbellek[ad] = fetch(VERI + ad).then(function (r) { if (!r.ok) throw new Error(ad + ' alınamadı (' + r.status + ')'); return r.json(); }); return onbellek[ad]; }
    if (VERI && window.fetch && location.protocol !== 'file:') getJson('ozet.json').then(function (o) {
      oz = o;
      ilSel.innerHTML = '<option value="">İl seçin</option>' + o.iller.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); }).map(function (il) { return '<option value="' + il.kod + '">' + es(il.ad) + '</option>'; }).join('');
      ilSel.disabled = false;
      var q = {}; try { var sp = new URLSearchParams(location.search); q = { il: sp.get('il'), ilce: sp.get('ilce') }; } catch (e) { /* eski tarayıcı */ }
      if (q.il && ilBul(q.il)) { ilSel.value = q.il; ilAc(q.il, true, hataFn, q.ilce); } // paylaşılan bağlantı: seçim kurulur
      else { var k = null; try { k = JSON.parse(localStorage.getItem(ANAHTAR) || 'null'); } catch (e) { /* yok */ }
        if (k && ilBul(k.il)) { ilSel.value = k.il; ilAc(k.il, 'hatirla', hataFn, k.ilce); } } // hatırlanan: listeler dolar, alan kendiliğinden seçilmez
    }).catch(function () { ilSel.innerHTML = '<option value="">İl listesi yüklenemedi</option>'; });
    else ilSel.innerHTML = '<option value="">Önizlemede kapalı</option>';
    var nrm = function (x) { return String(x).toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i'); };
    function ilBul(kod) { return oz && oz.iller.filter(function (i) { return i.kod === kod; })[0]; }
    function katman() {
      if (!gorunur || !ilceFc) { api.remove(lid); return; }
      api.setData(lid, ilceFc, { line: '#3A3A3A', width: 1.1, dash: [4, 2], fillOpacity: 0.001 });
    }
    function sec(f, ad, km2, yakinlas) {
      var b = [Infinity, Infinity, -Infinity, -Infinity];
      (function w(x) { if (typeof x[0] === 'number') { b[0] = Math.min(b[0], x[0]); b[1] = Math.min(b[1], x[1]); b[2] = Math.max(b[2], x[0]); b[3] = Math.max(b[3], x[1]); } else x.forEach(w); })(f.geometry.coordinates);
      if (yakinlas !== false) api.fit(b, 14);
      urlYaz(acikIl, / \(il\)$/.test(ad) ? '' : String(f.properties.osm_id));
      if (window.U && U.olay) U.olay('idari-' + (acikIl || '') + (/ \(il\)$/.test(ad) ? '-il' : '-ilce'));
      onSec({ geo: f.geometry, ad: ad, km2: +km2 || 0, osm: f.properties.osm_id, bbox: b });
    }
    function ilAc(kod, yakinlas, hata, ilceKod) {
      var il = ilBul(kod);
      if (!il) { acikIl = null; ilceFc = null; katman(); ilceSel.innerHTML = '<option value="">Tüm il</option>'; ilceSel.disabled = true; return; }
      acikIl = kod; gorunur = true;
      ilceSel.innerHTML = '<option value="">Tüm il (' + num(il.alan_km2) + ' km²)</option>' + il.ilceler.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); }).map(function (c) { return '<option value="' + c.osm_id + '">' + es(c.ad) + '</option>'; }).join('');
      ilceSel.disabled = false;
      Promise.all([getJson('il.topo.json'), getJson('ilce/' + kod + '.topo.json')]).then(function (r) {
        if (acikIl !== kod) return;
        var f = H.topoFc(r[0]).features.filter(function (x) { return x.properties.il_kodu === kod; })[0];
        ilceFc = H.topoFc(r[1]); katman();
        if (yakinlas === 'hatirla') { // yalnız listeleri doldur ve ile yaklaş; hesap başlatma
          var hb = [Infinity, Infinity, -Infinity, -Infinity]; (function w(x) { if (typeof x[0] === 'number') { hb[0] = Math.min(hb[0], x[0]); hb[1] = Math.min(hb[1], x[1]); hb[2] = Math.max(hb[2], x[0]); hb[3] = Math.max(hb[3], x[1]); } else x.forEach(w); })(f ? f.geometry.coordinates : []);
          if (isFinite(hb[0]) && map.getZoom() < 7) api.fit(hb, 10);
          return;
        }
        var ic = ilceKod && ilceFc.features.filter(function (x) { return String(x.properties.osm_id) === String(ilceKod); })[0];
        if (ic) { ilceSel.value = String(ilceKod); sec(ic, ic.properties.ilce_adi + ' (' + il.ad + ')', ic.properties.alan_km2, yakinlas); }
        else if (f) sec(f, il.ad + ' (il)', il.alan_km2, yakinlas);
      }).catch(function (e) { if (hata) hata('Sınır alınamadı: ' + e.message); });
    }
    var hataFn = null;
    ilSel.addEventListener('change', function () { ilAc(ilSel.value, true, hataFn); });
    ilceSel.addEventListener('change', function () {
      var il = ilBul(acikIl); if (!il) return;
      if (!ilceSel.value) { ilAc(acikIl, true, hataFn); return; }
      var f = ilceFc && ilceFc.features.filter(function (x) { return String(x.properties.osm_id) === ilceSel.value; })[0];
      if (f) { gorunur = true; katman(); sec(f, f.properties.ilce_adi + ' (' + il.ad + ')', f.properties.alan_km2, true); }
    });
    api.ilTik = function (ad) { if (!oz) return; var n = nrm(ad), il = oz.iller.filter(function (i) { return nrm(i.ad) === n; })[0]; if (il) { ilSel.value = il.kod; ilAc(il.kod, false, hataFn); } };
    // ilçenin üzerine gelince adı; tıklayınca seçilir
    var ip = document.createElement('div'); ip.className = 'harita-ipucu'; ip.hidden = true; map.getContainer().appendChild(ip);
    function bul(e) { if (api._cizim || (api.ilSecte && api.ilSecte()) || !map.getLayer(lid + '-fill')) return null; return map.queryRenderedFeatures(e.point, { layers: [lid + '-fill'] })[0] || null; }
    api.ready.then(function () {
      map.on('mousemove', function (e) {
        var f = bul(e); if (!f) { ip.hidden = true; return; }
        ip.innerHTML = '<strong></strong><span></span>'; ip.firstChild.textContent = f.properties.ilce_adi; ip.lastChild.textContent = num(+f.properties.alan_km2) + ' km² · seçmek için tıklayın';
        ip.hidden = false; ip.style.left = Math.max(4, Math.min(map.getContainer().clientWidth - 224, e.point.x + 14)) + 'px'; ip.style.top = Math.min(map.getContainer().clientHeight - 60, e.point.y + 14) + 'px';
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseout', function () { ip.hidden = true; });
      map.on('click', function (e) {
        var f = bul(e); if (!f) return; ip.hidden = true;
        var tam = ilceFc.features.filter(function (x) { return String(x.properties.osm_id) === String(f.properties.osm_id); })[0], il = ilBul(acikIl);
        if (!tam || !il) return;
        ilceSel.value = String(tam.properties.osm_id); sec(tam, tam.properties.ilce_adi + ' (' + il.ad + ')', tam.properties.alan_km2, false);
      });
    });
    return {
      hata: function (fn) { hataFn = fn; },
      ilceGizle: function () { gorunur = false; katman(); }, // aracın sonucu çizilince ilçe tıklaması karışmasın
      ilceGoster: function () { gorunur = true; katman(); },
      cizimeGec: function () { if (ilceSel.value) ilceSel.value = ''; try { var u = new URL(location.href); if (u.searchParams.has('il')) { u.searchParams.delete('il'); u.searchParams.delete('ilce'); history.replaceState(history.state, '', u.toString()); } } catch (e) { /* önizleme */ } pay.hidden = true; }
    };
  };
  // seçim dışındaki birimlerin dolgu saydamlığı ve renk yardımcı işlevi (hex → rgba)
  H.SOLUK = 0.32;
  H.rgba = function (hex, a) { var h = String(hex).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
  // Bir alanın etiket noktası: en büyük çokgen halkasının alan ağırlık merkezi; dışta kalırsa halkanın içindeki bir köşe ortası
  H.etiketNoktasi = function (g) {
    if (!g) return null;
    var halkalar = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map(function (p) { return p[0]; }) : [];
    var en = null, enA = -1;
    halkalar.forEach(function (r) { var a = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] * r[i][1] - r[i][0] * r[j][1]); a = Math.abs(a / 2); if (a > enA) { enA = a; en = r; } });
    if (!en) return null;
    var cx = 0, cy = 0, A = 0;
    for (var i = 0, j = en.length - 1; i < en.length; j = i++) { var f = en[j][0] * en[i][1] - en[i][0] * en[j][1]; A += f; cx += (en[j][0] + en[i][0]) * f; cy += (en[j][1] + en[i][1]) * f; }
    var c = A ? [cx / (3 * A), cy / (3 * A)] : en[0];
    function icinde(p) { var k = false; for (var i = 0, j = en.length - 1; i < en.length; j = i++) { var xi = en[i][0], yi = en[i][1], xj = en[j][0], yj = en[j][1]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) k = !k; } return k; }
    if (icinde(c)) return c;
    // yatay tarama: ağırlık merkezinin enleminde halkayı kesen en geniş parçanın ortası
    var xs = []; for (var a = 0, b = en.length - 1; a < en.length; b = a++) { var y1 = en[a][1], y2 = en[b][1]; if ((y1 > c[1]) !== (y2 > c[1])) xs.push(en[a][0] + (c[1] - y1) * (en[b][0] - en[a][0]) / (y2 - y1)); }
    xs.sort(function (p, q) { return p - q; }); var best = null, bw = -1;
    for (var k = 0; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > bw) { bw = xs[k + 1] - xs[k]; best = [(xs[k] + xs[k + 1]) / 2, c[1]]; }
    return best || en[0];
  };
  window.HARITA = H;
})();


/* İmar Hesaplayıcı arayüzü */
(window.TOOLS = window.TOOLS || {}).imar = { init: function (root) {
  'use strict';
  var I = window.TA.I, K = window.TA.K, F = window.TA.F, O = window.TA.O, KU = window.TA.KU, GN = window.TA.GN, GO = window.TA.GO, YN = window.TA.YN, PB = window.TA.PB, U = window.U, $ = function (s) { return U.$(s, root); };
  U.zipper = function (name, data) { var o = {}; o[name] = typeof data === 'string' ? new TextEncoder().encode(data) : data; return F.zip(o); };
  var st = { mode: 'dosya', planKat: 0, cizKat: null, tahmin: false, filePts: null, fileCrs: null, turler: null, ozel: {}, yol: {}, sonuc: null, pts: null, env: null, cepheSor: false, az: -0.6, yuk: 0.5 };
  var TUR = ['on', 'yan', 'arka', 'bitisik', 'kamu'], TUR_AD = { on: 'Ön (yol)', yan: 'Yan', arka: 'Arka', bitisik: 'Bitişik (0)', kamu: 'Park, yeşil alan' }, TUR_KISA = { on: 'Yol', yan: 'Yan', arka: 'Arka', bitisik: 'Bitişik', kamu: 'Park' }, YONLER = ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu', 'güney', 'güneybatı', 'batı', 'kuzeybatı'];
  function err(m) { // hata, yazılan kutunun ya da dosya alanının hemen altında görünür
    var e = $('#im-err'), f = document.activeElement, k = f && f.closest && f.closest('.im-kart');
    if (m && m !== e.textContent) {
      if (k && k.open && f.id !== 'im-file' && !k.querySelector('#im-file')) { var y = f.closest('label.f') || f; if (getComputedStyle(y.parentNode).display === 'grid') y = y.parentNode; y.parentNode.insertBefore(e, y.nextSibling); }
      else { k = $('#im-file').closest('.im-kart'); k.open = true; k.querySelector('.subtabs').insertAdjacentElement('afterend', e); }
    }
    e.textContent = m || ''; e.hidden = !m;
  }
  function num(v) { var t = String(v == null ? '' : v).trim(); if (!t) return null; var pct = /%/.test(t); var n = K.parseNumber(t.replace(/%/g, '')); if (!isFinite(n)) return NaN; return pct ? n / 100 : n; }
  function m2(v) { return U.num(v, 2) + ' m²'; }
  function m(v) { return U.num(v, 2) + ' m'; }

  // sistem listesi (dosya)
  var ORDER = ['geo-turef'].concat(K.TM_CMS.map(function (c) { return 'tm-turef-' + c; }), K.UTM_ZONES.map(function (z) { return 'utm-wgs84-' + z; }), ['geo-ed50'], K.TM_CMS.map(function (c) { return 'tm-ed50-' + c; }));
  ORDER.forEach(function (id) { var s = K.SYSTEMS[id]; $('#im-src').add(new Option(s.kind === 'geo' ? (s.datum === 'ED50' ? 'Coğrafi – ED50' : 'Coğrafi – WGS84 / TUREF') : s.label, id)); });

  // plandaki kullanımlar (EK-1d), kümelere ayrılmış
  (function () { var s = $('#im-bolge'), g = {}; I.KULLANIM.forEach(function (k) { if (!g[k[2]]) { g[k[2]] = document.createElement('optgroup'); g[k[2]].label = k[2]; s.appendChild(g[k[2]]); } g[k[2]].appendChild(new Option(k[1], k[0])); }); s.value = 'konut'; })();
  (function () { var s = $('#im-il'), g = document.createElement('optgroup'); g.label = 'İl yönetmelikleri'; Object.keys(YN.KAYIT).filter(function (k) { return I.ilKural(k); }).sort(function (a, b) { return YN.KAYIT[a].il.localeCompare(YN.KAYIT[b].il, 'tr'); }).forEach(function (k) { g.appendChild(new Option(YN.KAYIT[k].yalniz || YN.KAYIT[k].il, k)); }); s.appendChild(g); })();
  // geçerli il kuralı: elle seçim > parselin yeri > PAİY (null)
  function kurali() { var v = $('#im-il').value, k = v === 'paiy' ? null : v || (st.mode !== 'dik' && st.il && !(YN.KAYIT[st.il.kod] || {}).yalniz ? st.il.kod : null); $('#im-bknw').hidden = k !== '06'; return k ? I.ilKural(k, k === '06' && $('#im-bkn').checked) : null; }
  function md(k, ek) { var kr = st.kural, v = (kr || { md: { bahce: 23, kat: 28, cikma: 41, parsel: 6, yol: 9, ara: 24 } }).md[k]; return 'md. ' + v + (kr ? '' : ek || ''); }
  function pm(x) { return (st.kural ? 'PAİY md. ' : 'md. ') + x; }
  function kul() { return I.kullanim($('#im-bolge').value); }

  // ---------- Parsel ----------
  // Üst üste gelen ardışık köşeler (1 mm'den yakın) ve kapanış noktası atılır
  function tekle(p) { return p.filter(function (a, i) { var b = p[(i + 1) % p.length]; return Math.hypot(a.y - b.y, a.x - b.x) > 0.001; }); }
  function denetle(p) {
    var n = p.length, yn = function (a, b, c) { return (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y); };
    if (n < 3) throw new Error('En az 3 farklı köşe noktası gerekir.');
    for (var i = 0; i < n; i++) for (var j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; var a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % n]; if (yn(a, b, c) * yn(a, b, d) < 0 && yn(c, d, a) * yn(c, d, b) < 0) throw new Error('Parselin kenarları birbirini kesiyor. Köşeleri parselin çevresini dolaşacak sırayla girin.'); }
    if (!(Math.abs(I._ringArea(p)) > 0.01)) throw new Error('Bu köşeler bir alan oluşturmuyor; koordinatları denetleyin.');
  }
  function parsel() {
    if (st.mode === 'dik') {
      var w = num($('#im-w').value), d = num($('#im-d').value);
      if (!(w > 0) || !(d > 0)) throw new Error('Ön cephe genişliğini ve derinliği metre olarak girin.');
      return { pts: [{ y: 0, x: 0 }, { y: w, x: 0 }, { y: w, x: d }, { y: 0, x: d }], yerel: true };
    }
    if (st.mode === 'koor') {
      var rows = O.parsePointList($('#im-pts').value, K.parseNumber);
      if (rows.length < 3) throw new Error('En az 3 köşe noktası girin.');
      var pts = rows.map(function (r) { return { y: r.y, x: r.x, ad: r.ad }; });
      pts = tekle(pts);
      var dz = duzenle(pts, 'tm-turef-33', false); pts = dz.xy; if (K.SYSTEMS[dz.crs].kind === 'geo') { var gc = 'tm-turef-' + K.tmCmFor(pts[0].y); pts = pts.map(function (p) { var q = K.transform('geo-turef', gc, { lat: p.x, lon: p.y }); return { y: q.y, x: q.x, ad: p.ad }; }); dz = { crs: gc, belirsiz: null }; } denetle(pts);
      return { pts: pts, yerel: false, crs: st.koorCrs || (dz.belirsiz ? null : dz.crs) };
    }
    if (!st.filePts) throw new Error('Parsel dosyası yükleyin.');
    return { pts: st.filePts, yerel: false, crs: st.belirsiz ? null : st.fileCrs };
  }
  function varsayilanTurler(n, pts) { return st.mode === 'dosya' ? KU.cepheyeGoreTurler(pts, 0, $('#im-nizam').value) : I.kenarTurleri(n, [0]).map(function (t) { return t === 'yan' && $('#im-nizam').value === 'bitisik' ? 'bitisik' : t; }); }

  // ---------- Hesap ----------
  // Antalya md. 23/1-a: 7 kattan yüksek binada ön cephe yol ekseninden h/2 uzakta (yol genişliği yazılmışsa)
  function kenarMes(b, t, i) { return st.ozel[i] != null ? st.ozel[i] : yonMes(b, t, i); }
  function yonMes(b, t, i) { return t === 'on' ? onMesafe(b, i) : t === 'yan' ? b.yan : t === 'arka' ? b.arka : t === 'kamu' ? b.kamu : 0; }
  function onMesafe(b, i) { return b.onAks && st.yol[i] > 0 ? Math.max(b.on, b.onAks - st.yol[i] / 2) : b.on; }
  // Geçersiz değerde eski sonuç soluklaşır ve indirme kapanır; yanlış girdiyle eski sonuç okunmasın
  function gecersiz(m) { err(m); st.hatali = true; $('#im-devami').hidden = true; U.$$('#im-out, #im-kozet, #im-svg, #im-3b, #im-progout, #im-sec, #im-edges, #im-kpi, #im-dur', root).forEach(function (e) { e.classList.add('im-eski'); }); }
  function hesapla() { try { hesaplaIc(); } catch (e) { err('Hesaplanamadı: ' + (e.message || e)); temizle(); } eksikYaz(); yerSor(); if (st.hazir) adimlar(); gorunum(); }
  // Emsal (KAKS) boşsa ve kullanıcı planda olmadığını onaylamadıysa bina ve inşaat alanı gösterilmez: eksik bilgi yapılaşma hakkını büyütmemeli
  function emsalSor() { return num($('#im-kaks').value) == null && !$('#im-emsyok').checked; }
  function katYok() { return num($('#im-kat').value) == null; }
  // Kat adedi yazılmamışsa: en çok yüksekliğe sığan kat; o da yoksa emsalin tamamını kullanmaya yeten en az kat
  function katBul(g, pts) {
    var h = {}, n, k; Object.keys(g).forEach(function (x) { h[x] = g[x]; });
    if (g.yencok > 0 && konutVar()) { n = Math.max(1, Math.floor((g.yencok - 0.5) / 3 + 1e-6)); return { n: n, neden: 'Kat adedi yazılmadı; en çok yüksekliğe (' + m(g.yencok) + ') göre ' + n + ' kat varsayıldı (kat başına 3,00 m). Planınızdaki kat adedini biliyorsanız yazın.' }; }
    if (g.yencok > 0) { h.yencok = null; for (n = 1; n < 80; n++) { h.katAdedi = n + 1; if (I.hesapla(h).katlar.binaYuksekligi > g.yencok + 0.005) break; } return { n: n, neden: 'Kat adedi yazılmadı; en çok yüksekliğe (' + m(g.yencok) + ') sığan ' + n + ' kat varsayıldı. Planınızdaki kat adedini yazın, bahçe mesafeleri buna göre değişir.' }; }
    var iyi = 1, enc = -1, dolu = false, sak = {};
    for (n = 1; n <= 40; n++) {
      h.katAdedi = n; h.yapilasabilir = null; var b = I.hesapla(h).bahce; k = st.turler.map(function (t, i) { return { tur: t, mesafe: kenarMes(b, t, i) }; });
      var an = k.map(function (x) { return x.mesafe; }).join(); if (sak[an] == null) sak[an] = I.yapilasabilirAlan(pts, k, 8).alan; h.yapilasabilir = sak[an]; if (!(sak[an] > 0)) break; var r = I.hesapla(h), top = Math.min(r.tabanAlani * n, r.emsalAlani); if (top > enc + 0.5) { enc = top; iyi = n; } if (top >= r.emsalAlani * 0.999) { dolu = true; break; }
    }
    return { n: iyi, neden: 'Kat adedi yazılmadı; ' + (dolu ? 'emsalin tamamını kullanmaya yeten en az kat olan ' + iyi + ' kat varsayıldı. Bu en az kattır; planda daha çok olabilir.' : 'emsalin tamamı kullanılamıyor, en çok alanı veren ' + iyi + ' kat varsayıldı.') + ' Planınızdaki kat adedini yazın, bahçe mesafeleri buna göre değişir.' };
  }
  function eksikYaz() {
    var kz = katYok() && !(num($('#im-kaks').value) > 0) && !(num($('#im-hmax').value) > 0), pz = st.mode === 'dosya' && !st.filePts, cz = !pz && !kz && st.cepheSor, ez = !pz && !kz && !st.cepheSor && !!st.sonuc && !!st.emsalSor, e = $('#im-eksik'), h = [];
    $('#im-emsyokw').hidden = num($('#im-kaks').value) != null; U.$('label[for="im-kaks"]', root).className = 'f' + (ez ? ' im-zor' : '');
    U.$('label[for="im-kat"]', root).className = 'f' + (kz && !pz && !st.cepheSor ? ' im-zor' : katYok() && !kz ? ' im-tah' : ''); $('#im-cephel').className = 'f' + (cz ? ' im-zor' : '');
    $('#im-kat').placeholder = katYok() && st.tahKat && !kz ? st.tahKat + ' (tahmin)' : ''; $('#im-kattah').hidden = !(st.tahNeden && !kz); $('#im-kattah').textContent = st.tahNeden || '';
    if (pz) h.push(['#im-drop', 'Parsel dosyasını yükle']); else if (kz) h.push(['#im-kat', 'Kat adedini yaz'], ['#im-kaks', 'KAKS yaz'], ['#im-hmax', 'En çok yüksekliği yaz']);
    if ((pz && !st.belge) || (kz && !pz && st.cepheSor)) h = []; $('.im-sahne').classList.toggle('bos', pz);
    if (ez) { e.hidden = false; e.innerHTML = '<strong>Planda emsal (KAKS, E) yazıyor mu?</strong> KAKS kutusu boş. Emsal bilinmeden bina çizmek yanıltır; olduğundan kat kat büyük sonuç çıkabilir. Belgenin tablosunda yoksa plan paftasındaki <strong>E=…</strong> yazısına bakın.<br><button type="button" class="btn sm" data-git="#im-kaks">KAKS yaz</button><button type="button" class="btn ghost sm" data-emsyok="1">Baktım, planda emsal yok</button>'; return; }
    e.hidden = !h.length; e.innerHTML = h.length ? '<strong>3B bina henüz çizilemiyor.</strong> ' + (pz ? (st.belge ? 'Belgeniz okundu, değerler yazıldı; şimdi parsel dosyası gerekli.' : 'İki şey gerekir: parsel dosyası (KML gibi) ve imar durumu değerleri.') : 'Şunlardan en az biri gerekli:') + '<br>' + h.map(function (x) { return '<button type="button" class="btn sm" data-git="' + x[0] + '">' + x[1] + '</button>'; }).join('') : '';
  }
  function git(q) { var e = $(q); if (!e) return; for (var u = e; u && u !== root; u = u.parentNode) if (u.tagName === 'DETAILS') u.open = true; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); try { e.focus({ preventScroll: true }); } catch (x) { /* odak alınamadı */ } }
  $('#im-eksik').addEventListener('click', function (e) { if (e.target.closest('[data-emsyok]')) { $('#im-emsyok').checked = true; hesapla(); return; } var b = e.target.closest('[data-git]'); if (b) git(b.dataset.git); });

  // ---------- Konumu belirsiz dosya ve koordinatlar: dilim numarası yazmaz, aynı sayılar her dilimde başka ile düşer ----------
  function tmMi(p) { return p.y > 1e5 && p.y < 9e5 && p.x > 3.8e6 && p.x < 4.8e6; }
  function yerSor() {
    var dos = st.mode === 'dosya' && !!st.filePts && !!st.belirsiz, koor = st.mode === 'koor' && !!st.P && !st.P.crs, kutu = $(koor ? '#im-yersor2' : '#im-yersor'), P = dos ? st.filePts : koor ? st.P.pts : null;
    $('#im-yersor').hidden = !dos; $('#im-yersor2').hidden = !(koor || (st.mode === 'koor' && st.koorCrs && st.P));
    if (st.mode === 'koor' && st.koorCrs && st.P) { $('#im-yersor2').innerHTML = 'Konum: ' + U.esc(K.SYSTEMS[st.koorCrs].label) + '. <button type="button" class="btn ghost sm" data-tm="">Konumu değiştir</button>'; return; }
    if (!P) return; var tm = P.every(tmMi), sis = st.sis || 'tm-turef-', key = P.length + ':' + P[0].y + ':' + P[0].x + ':' + st.mode + sis; if (kutu.dataset.key === key && kutu.innerHTML) return; kutu.dataset.key = key;
    if (!tm) { kutu.innerHTML = '<strong>' + (dos ? 'Dosyada' : 'Koordinatlarda') + ' gerçek konum yok.</strong> Köşeler yerel çizim koordinatında; parselin biçimi ve alanı kullanılır, harita açılmaz. İlinizin kuralları için aşağıdan “Uygulanan yönetmelik”i seçin.' + (Math.abs(I._ringArea(P)) > 1e6 ? ' <strong>Alan çok büyük çıktı; çizim birimi metre olmayabilir.</strong>' : '') + (dos ? '<br>Alan ' + m2(Math.abs(I._ringArea(P))) + '. Yanlışsa çizim birimini seçin: ' + [[1, 'Metre'], [0.01, 'Santimetre'], [0.001, 'Milimetre']].map(function (x) { return '<button type="button" class="btn ' + ((st.birim || 1) === x[0] ? '' : 'ghost ') + 'sm" data-birim="' + x[0] + '">' + x[1] + '</button>'; }).join(' ') : ''); return; }
    var bas = '<strong>Parsel hangi ilde?</strong> ' + (dos ? 'Bu dosyada' : 'Koordinatlarda') + ' dilim bilgisi yok; aynı sayılar her dilimde başka bir yeri gösterir. ', son = ' Seçene kadar harita açılmaz, hesap Planlı Alanlar İmar Yönetmeliği’ne göre yapılır.';
    kutu.innerHTML = bas + 'İller aranıyor…'; var o = { y: P.reduce(function (t, p) { return t + p.y; }, 0) / P.length, x: P.reduce(function (t, p) { return t + p.x; }, 0) / P.length };
    var dg = function (id, ad) { return '<button type="button" class="btn sm" data-tm="' + id + '">' + U.esc(ad) + '</button>'; };
    var sisD = /^utm/.test(sis) ? K.UTM_ZONES : K.TM_CMS;
    ilGetir().then(function (t) { return sisD.map(function (c) { var id = sis + c, q = K.transform(id, 'geo-turef', o), b = YN.ilBul(t, q.lon, q.lat); return b ? dg(id, b.ad + ' (dilim ' + c + ')') : ''; }).join(''); }).catch(function () { return sisD.map(function (c) { return dg(sis + c, 'Dilim ' + c); }).join(''); })
      .then(function (h) { if (kutu.dataset.key !== key) return; kutu.innerHTML = bas + '<br>' + (h || 'Bu koordinatlar Türkiye’de bir ile denk gelmiyor; koordinat sistemini denetleyin.') + '<br><span class="hint">' + son + '</span><label class="f">Koordinat sistemi<select data-sis>' + [['tm-turef-', 'TUREF / ITRF96, 3° TM (en yaygın)'], ['tm-ed50-', 'ED50, 3° TM'], ['utm-wgs84-', 'WGS84, UTM 6°'], ['utm-ed50-', 'ED50, UTM 6°']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === sis ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>'; });
  }
  ['#im-yersor', '#im-yersor2'].forEach(function (q) { $(q).addEventListener('change', function (e) { if (e.target.matches('[data-sis]')) { st.sis = e.target.value; yerSor(); } }); $(q).addEventListener('click', function (e) {
    var bi = e.target.closest('[data-birim]'); if (bi && hamOnce) { st.birim = +bi.dataset.birim; ham = hamOnce.map(function (c) { return [c[0] * st.birim, c[1] * st.birim]; }); var dz = duzenle(ham.map(function (c) { return { y: c[0], x: c[1] }; }), 'tm-turef-33', false); st.belirsiz = dz.belirsiz; if (dz.belirsiz !== 'yerel') { ham = dz.xy.map(function (p) { return [p.y, p.x]; }); $('#im-src').value = dz.crs; $('#im-srcw').hidden = false; } delete $(q).dataset.key; try { donustur(); } catch (x) { gecersiz(x.message); } return; }
    var b = e.target.closest('[data-tm]'); if (!b) return; var id = b.dataset.tm; delete $(q).dataset.key; $(q).innerHTML = '';
    if (st.mode === 'koor') { st.koorCrs = id || null; hesapla(); return; }
    $('#im-src').value = id; st.belirsiz = null; var c = st.cepheSor, tr = st.turler, i = st.cepheI, oz = st.ozel, yl = st.yol; donustur(); if (!c) { st.turler = tr; st.cepheI = i; st.ozel = oz; st.yol = yl; st.cepheSor = false; hesapla(); }
  }); });
  var gecersizGenel = gecersiz;
  function hesaplaIc() {
    st.hatali = false; err(''); U.$$('.im-eski', root).forEach(function (e) { e.classList.remove('im-eski'); });
    var P; try { P = parsel(); } catch (e) { st.P = null; if (!(st.mode === 'dosya' && !st.filePts)) err(e.message); temizle(); return; }
    var pts = P.pts, n = pts.length;
    if (!st.turler || st.turler.length !== n) { st.turler = varsayilanTurler(n, pts); st.ozel = {}; st.yol = {}; }
    // yeni parselde geçersiz bir değer varsa eski parsel ekranda kalmasın
    function gecersiz(x) { if (!st.sonuc) { st.kural = kurali(); yalnizParsel(st.brutPts || pts, P); } gecersizGenel(x); }
    var alanNot = null, A = Math.abs(I._ringArea(pts)), B = st.mode === 'dosya' ? st.bilgi : null, Ag = A;
    // tapu alanı dosyada varsa ve çizimle uyumluysa (%3) oranlar tapu alanına uygulanır
    if (B && B.alan > 0 && Math.abs(A - B.alan) / B.alan < 0.03) A = B.alan;
    var ea = num($('#im-alan').value); if (ea != null && !(ea > 0)) { gecersiz('Hesaba esas alan pozitif bir sayı olmalı.'); return; } if (ea != null) A = ea;
    var AgBrut = Ag;
    // Yola terk: derinlik yazılmışsa parsel küçülür, alan yazılmışsa yalnız hesap
    var td = num($('#im-terkd').value), ta = num($('#im-terka').value), Ab = A; st.terk = null; st.brutPts = null;
    if ((td != null && !(td >= 0)) || (ta != null && !(ta >= 0))) { gecersiz('Terk derinliği ya da alanı için yalnız sayı yazın.'); return; }
    if (td > 0 && ta > 0) { gecersiz('Terk için derinlik ya da alandan yalnız birini yazın.'); return; }
    if ((td > 0 || ta > 0) && ea != null) { gecersiz('“Hesaba esas alan” ile terki birlikte yazmayın; terk iki kez düşülmesin. Birini boşaltın.'); return; }
    if (td > 0 && !st.cepheSor) { var yp; try { yp = I.terkUygula(pts, st.turler.map(function (t) { return t === 'on' ? td : 0; })); } catch (e) { gecersiz(e.message); return; } ta = Ag - Math.abs(I._ringArea(yp)); st.brutPts = pts; pts = yp; Ag -= ta; }
    if (ta > 0) { if (!(ta < A)) { gecersiz('Terk alanı parselden büyük olamaz.'); return; } A -= ta; st.terk = { alan: ta, brut: Ab, derinlik: td > 0 ? td : null }; }
    if (Math.abs(A - Ag) / Ag > 0.03) alanNot = 'Hesaba esas alan (' + m2(A) + ') çizimdeki parselden (' + m2(Ag) + ') farklı. Terk varsa yaklaşma sınırı terk sonrası parsele göre çizilmelidir.';
    dosyaBilgisi(AgBrut);
    var taks = num($('#im-taks').value), kaks = num($('#im-kaks').value), kat = num($('#im-kat').value);
    if (taks != null && taks > 1 && taks < 5) { gecersiz('TAKS 0 ile 1 arasında bir orandır (örneğin 0,30). Yüzde yazıyorsanız 30 ya da %30 yazın.'); return; }
    if (taks != null && taks > 1) taks = taks / 100;
    if (taks != null && !(taks > 0 && taks <= 1)) { gecersiz('TAKS 0 ile 1 arasında bir oran (ya da %) olmalı.'); return; }
    if (kaks != null && !(kaks > 0)) { gecersiz('KAKS pozitif bir sayı olmalı.'); return; }
    var tah = kat == null; st.tahmin = tah; if (!tah) st.tahNeden = null;
    if (tah) { if (!(kaks > 0) && !(num($('#im-hmax').value) > 0)) { st.tahNeden = null; st.kural = kurali(); yalnizParsel(pts, P); return; } kat = 1; }
    if (!(kat >= 1 && kat <= 200) || Math.round(kat) !== kat) { gecersiz('Kat adedi 1 ile 200 arasında bir tam sayı olmalı.'); return; }
    var plan = {}, on = num($('#im-on').value), yan = num($('#im-yan').value), arka = num($('#im-arka').value);
    var bz = [['on', 'Ön bahçe'], ['yan', 'Yan bahçe'], ['arka', 'Arka bahçe'], ['kzy', 'Zemin kat yüksekliği'], ['kdy', 'Diğer katların yüksekliği'], ['bod', 'Açığa çıkan bodrum'], ['bodk', 'Kullanılan bodrum']].filter(function (x) { var v = num($('#im-' + x[0]).value); return v != null && !(v >= 0); })[0];
    if (bz) { gecersiz(bz[1] + ' için yalnız sayı yazın (örneğin 4 ya da 4,50).'); return; }
    if (on != null) plan.on = on; if (yan != null) plan.yan = yan; if (arka != null) plan.arka = arka; plan.artisEkle = $('#im-artis').checked;
    if (villaMi() && !konutVar()) { $('#im-yerlesim').value = 'tek'; st.cizKat = null; }
    st.kural = kurali(); var ku = kul(); katNotu(ku); $('#im-koranw').hidden = $('#im-korann').hidden = ku.tur !== 'karma';
    var kro = num($('#im-koran').value); if (kro != null && !(kro > 0 && kro <= 100)) { gecersiz('Konut oranı 1 ile 100 arasında bir yüzde olmalı (örneğin 30).'); return; }
    if (ku.tur === 'yok') { gecersiz('“' + ku.ad + '” bina parseli değildir; bu kullanımda yapılaşma hesabı yapılmaz. Parselin yalnız bir bölümü bu kullanımdaysa kalan bölümün koordinatlarını girin.'); temizle(); return; }
    // köşe başı parsel: parsel ön cephesi değişince arka ve yan kenarlar ona göre yeniden bulunur (elle seçilmediyse)
    if (!st.cepheSor && !st.turElle && st.turler.filter(function (t) { return t === 'on'; }).length > 1) { var o0 = I.parselOlculeri(pts, st.turler.map(function (t, i) { return { tur: t, yolGenisligi: st.yol[i] }; })), T0 = KU.cepheyeGoreTurler(pts, o0.cepheKenari, $('#im-nizam').value); st.turler = st.turler.map(function (t, i) { return t === 'on' ? 'on' : T0[i] === 'on' ? 'yan' : T0[i]; }); }
    var g = { azKatli: $('#im-azkat').checked, parselAlani: A, taks: taks, kaks: kaks, katAdedi: kat, nizam: $('#im-nizam').value, bolge: $('#im-bolge').value, asmaKat: $('#im-asma').checked,
      tekBagimsizKonut: $('#im-tek').checked, bodrumAcik: num($('#im-bod').value) || 0, bodrumKullanimli: num($('#im-bodk').value) || 0, yencok: num($('#im-hmax').value), zeminY: num($('#im-kzy').value), digerY: num($('#im-kdy').value), plan: plan, taksPlandanAcik: $('#im-taksacik').checked, katSayisiyla: $('#im-katsay').checked, kural: st.kural, parselDerinligi: I.parselOlculeri(pts, st.turler.map(function (t, i) { return { tur: t, yolGenisligi: st.yol[i] }; })).derinlik };
    if (g.yencok != null && !(g.yencok > 0)) { gecersiz('En çok yükseklik metre olarak pozitif bir sayı olmalı.'); return; }
    if (tah) { var tk = katBul(g, pts); kat = st.tahKat = tk.n; st.tahNeden = tk.neden; }
    // kat: planın kat adedi (yazılan ya da tahmin); çizilen kat ondan az olabilir
    st.planKat = kat; var cz = st.cizKat, tekH = kul().id === 'ibadet' || (kul().id === 'pazar' && !(cz > 1)), tekY = null; if (tekH) cz = 1; if (villaMi()) cz = Math.min(cz || 2, 3); g.planKat = kat; g.katAdedi = Math.min(cz >= 1 ? cz : kat, cz >= 1 || kul().id === 'akaryakit' ? ustKat() : kat);
    st.emsalSor = emsalSor();
    var on1 = I.hesapla(g), b = on1.bahce;
    var kenarlar = st.turler.map(function (t, i) { var o = st.ozel[i]; return { tur: t, mesafe: o != null ? o : yonMes(b, t, i), yolGenisligi: t === 'on' ? st.yol[i] : undefined }; });
    var env = I.yapilasabilirAlan(pts, kenarlar), cik = I.cikmaSiniri(pts, kenarlar, { kural: st.kural }), cikFark = kenarlar.some(function (k) { return Math.abs(I.cikmaPayi(k, false, st.kural).sinir - I.cikmaPayi(k, true, st.kural).sinir) > 1e-9; }); cik.acik = cikFark ? I.cikmaSiniri(pts, kenarlar, { acik: true, kural: st.kural }) : cik;
    g.yapilasabilir = env.alan;
    if (tekH) { tekY = g.zeminY > 0 ? null : I.hesapla(Object.assign({}, g, { katAdedi: kat })).katlar.binaYuksekligi; if (tekY && kul().id === 'pazar') tekY = Math.min(tekY, 6); }
    var r = I.hesapla(g); if (tekY) r.katlar = Object.assign({}, r.katlar, { katlar: [tekY], binaYuksekligi: tekY, zemin: tekY });
    if (tekH) { r.uyarilar = r.uyarilar.filter(function (x) { return !/^Çizilen bina /.test(x); }); if (kul().id === 'ibadet') r.uyarilar.unshift('Tek hacimli ibadet yapısı esas alındı; yükseklik, planın izin verdiği en çok yüksekliktir. Mahfil ve bodrum kat hesaba dâhil değildir; yapılırsa alanı emsale girebilir (PAİY md. 21).'); else r.notlar.push('Pazar yeri tek katlı açık salon olarak çizildi; saçak yüksekliği için ' + m(r.katlar.binaYuksekligi) + ' alındı. Kat sayısını çizimin altındaki sürgüyle artırabilirsiniz.'); }
    if (g.katAdedi < kat && st.kural && st.kural.kod === '58') r.uyarilar.unshift('Sivas Belediyesi yönetmeliğine göre, planda buna izin veren hüküm yoksa plandan az katlı yapı yapılamaz (md. 25/1).'); if (alanNot) r.uyarilar.unshift(alanNot); if (st.tahNeden) r.uyarilar.unshift(st.tahNeden); if (kaks == null) r.uyarilar.unshift('Planda emsal yazmadığını belirttiniz. Buradaki KAKS ' + U.num(r.kaksGercek, 2) + ', yönetmelikle bulunan üst sınırdır (PAİY md. 5/6); plan notlarında başka bir sınır varsa o geçerlidir.'); if (st.terk) r.notlar.unshift('Terk: ' + m2(st.terk.brut) + ' parselden ' + m2(st.terk.alan) + ' düşüldü, net imar parseli ' + m2(r.parselAlani) + '. Taban alanı ve emsal net alandan hesaplandı (PAİY md. 5/5).'); if (st.mode === 'dosya' && st.delik) r.uyarilar.unshift(st.delik); st.g = g; st.kapaliYasak = r.kapaliCikmaYasak;
    // asgari parsel (md. 6)
    var olc = I.parselOlculeri(pts, kenarlar);
    var nz = g.nizam, yanTop = nz === 'bitisik' ? 0 : nz === 'blok' ? r.bahce.yan : 2 * r.bahce.yan;
    var ap = I.asgariParsel(nz, r.mesafeKat, yanTop, r.bahce.on, ku.parsel, st.kural, r.bahce.arka, ku.id, olc.kose); if (olc.cokYol) ap = null; // üç ve daha çok yola bakan parselde md. 6 ölçüleri tek kenara göre denetlenemez
    if (ap) {
      var kck = []; if (olc.cephe != null && ap.genislik != null && olc.cephe + 1e-9 < ap.genislik) kck.push('genişliği ' + m(olc.cephe) + ' (asgari ' + m(ap.genislik) + ', md. ' + ap.madde + ')'); if (olc.derinlik != null && ap.derinlik != null && olc.derinlik + 1e-9 < ap.derinlik) kck.push('derinliği ' + m(olc.derinlik) + ' (asgari ' + m(ap.derinlik) + ', md. ' + ap.maddeDerinlik + ')'); if (ap.alan && A + 1e-9 < ap.alan) kck.push('alanı ' + m2(A) + ' (asgari ' + m2(ap.alan) + ')');
      if (kck.length) r.uyarilar.unshift('Parselin ' + kck.join(', ') + ' yönetmelik ölçüsünün altında. Bu ölçüler yeni parsel oluşturulurken (ifraz) aranır; mevcut imar parselinde yapı izni için idareye sorun.');
    }
    if (kul().id === 'akaryakit' && kat > 2) r.uyarilar.unshift('Akaryakıt istasyonundaki market ve benzeri tesisler 2 katı geçemez (PAİY md. 35/2); bu yüzden 2 kat çizildi.');
    var prc = (env.geometri || []).length; if (prc > 1 && yer() === 'tek') r.uyarilar.unshift('Yapılaşabilir alan ' + prc + ' ayrı parçaya bölünüyor. Tek bina parçaları birleştiremez; “Bloklar” ile her parçaya ayrı bina deneyebilirsiniz.');
    if (st.terk && !st.terk.derinlik) r.uyarilar.unshift('Hesap terkten sonraki ' + m2(r.parselAlani) + ' ile yapıldı, ama çizim ve indirilen dosyalar terkten önceki parseli gösterir. Çizimin de düzelmesi için terk alanı yerine yola terk derinliğini yazın.');
    st.sonuc = r; st.pts = pts; st.env = env; st.cik = cik; st.kenarlar = kenarlar; st.olc = olc; st.ap = ap; st.P = P;
    cizim(pts, kenarlar, env, cik); kenarTablosu(pts, kenarlar, cik); sonuc(r, olc, ap, A, cik); cepheSecici(pts, kenarlar); kutleKur(); haritaCiz(); yonetmelik(); adimlar(); sakla(); if (st.gor === 'secenek') secenekler();
    // yol kenarı seçilmeden varsayıma dayalı sonuç gösterilmez
    if (st.cepheSor) { $('#im-out').innerHTML = ''; $('#im-edges').innerHTML = ''; } else if (st.emsalSor) $('#im-out').innerHTML = '';
  }
  // Plan değerleri eksikken parsel ve kenarları yine görünür; yalnız bina çizilmez
  function yalnizParsel(pts, P) {
    var ke = st.turler.map(function (t, i) { return { tur: t, mesafe: st.ozel[i] != null ? st.ozel[i] : null }; }), bos = { geometri: [], alan: 0, paylar: [] }; bos.acik = bos;
    temizle(); st.pts = pts; st.P = P; st.env = bos; st.cik = bos; st.kapaliYasak = false; st.kenarlar = ke; st.olc = I.parselOlculeri(pts, ke); st.planKat = 0; st.oni = Math.max(0, st.cepheI != null && st.cepheI < pts.length ? st.cepheI : st.turler.indexOf('on'));
    cizim(pts, ke, bos, bos); cepheSecici(pts, ke); haritaCiz(); yonetmelik(); sakla(); if (st.gor === 'secenek') secenekler();
  }
  function katNotu(ku) {
    var t = ku.tur === 'yok' ? null : I.katYukseklikleri(ku.id, num($('#im-kat').value) || 1, { asmaKat: $('#im-asma').checked, kural: st.kural }), oz = ku.tur === 'ozel';
    $('#im-kzy').placeholder = $('#im-kdy').placeholder = '—'; if (!t) { $('#im-kyn').textContent = ''; return; }
    $('#im-kzy').placeholder = U.num(t.zemin, 2) + (oz ? ' (varsayım)' : ''); $('#im-kdy').placeholder = U.num(t.diger, 2) + (oz ? ' (varsayım)' : '');
    $('#im-kyn').textContent = oz ? 'Bu kullanım için yönetmelikte sabit kat yüksekliği yok. Plandaki ya da projedeki değeri yazın; boşsa 4,00 m varsayılır.' : 'Boş bırakırsanız ' + (st.kural ? YN.KAYIT[st.kural.kod].il + ' yönetmeliğinin' : 'yönetmeliğin') + ' izin verdiği en çok değer kullanılır (md. ' + t.madde + ').';
  }
  function temizle() { $('#im-devami').hidden = true; $('#im-sec').innerHTML = ''; st.kutle = null; $('#im-prog').hidden = true; $('#im-out').innerHTML = ''; $('#im-edges').innerHTML = ''; $('#im-svg').innerHTML = ''; $('#im-3b').innerHTML = ''; $('#im-kozet').innerHTML = ''; $('#im-cephe').innerHTML = ''; st.kutle = null; st.sonuc = null; }

  // ---------- Şema ----------
  function cizim(pts, kenarlar, env, cik) {
    var svg = $('#im-svg'), W = 400, H = 300, pad = 48, isaret = I._ringArea(pts) > 0 ? 1 : -1;
    var bp = st.brutPts || pts, ys = bp.map(function (p) { return p.y; }), xs = bp.map(function (p) { return p.x; });
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var s = Math.min((W - 2 * pad) / Math.max(y1 - y0, 1e-6), (H - 2 * pad) / Math.max(x1 - x0, 1e-6));
    var ox = (W - (y1 - y0) * s) / 2, oy = (H - (x1 - x0) * s) / 2;
    var X = function (y) { return ox + (y - y0) * s; }, Y = function (x) { return H - oy - (x - x0) * s; };
    st.planXY = [X, Y];
    var h = [];
    h.push('<defs><pattern id="im-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--tint)"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--amber)" stroke-width="2"/></pattern></defs>');
    if (st.brutPts) h.push('<polygon points="' + bp.map(function (p) { return X(p.y).toFixed(1) + ',' + Y(p.x).toFixed(1); }).join(' ') + '" fill="var(--rule)" stroke="var(--muted)" stroke-dasharray="3 3"><title>Terk edilen bölüm</title></polygon>');
    h.push('<polygon points="' + pts.map(function (p) { return X(p.y).toFixed(1) + ',' + Y(p.x).toFixed(1); }).join(' ') + '" fill="var(--soft)" stroke="none"/>');
    if (!st.cepheSor) (env.geometri || []).forEach(function (poly) {
      var d = poly.map(function (ring) { return 'M' + ring.map(function (c) { return X(c[0]).toFixed(1) + ',' + Y(c[1]).toFixed(1); }).join('L') + 'Z'; }).join('');
      h.push('<path d="' + d + '" fill="url(#im-hatch)" fill-rule="evenodd" stroke="var(--amber-text)" stroke-width="1.2"/>');
    });
    var cizCik = function (geo, baslik, dash) { if (!st.cepheSor) (geo || []).forEach(function (poly) {
      var d = poly.map(function (ring) { return 'M' + ring.map(function (c) { return X(c[0]).toFixed(1) + ',' + Y(c[1]).toFixed(1); }).join('L') + 'Z'; }).join('');
      h.push('<path d="' + d + '" fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="' + dash + '"><title>' + baslik + '</title></path>');
    }); };
    if (!st.kapaliYasak) cizCik(cik.geometri, 'Kapalı çıkma sınırı (' + md('cikma') + ')', '4 3');
    if (cik.acik !== cik || st.kapaliYasak) cizCik(cik.acik.geometri, 'Açık çıkma sınırı (' + md('cikma') + ')', '1.5 2.5');
    var n = pts.length, cx = pts.reduce(function (a, p) { return a + X(p.y); }, 0) / n, cy = pts.reduce(function (a, p) { return a + Y(p.x); }, 0) / n;
    // çok köşeli parselde aynı tür ve mesafedeki ardışık kenarların yalnız en uzununda yazı
    var etiketsiz = {}; if (n > 8) { var ayni = function (p, q) { return kenarlar[p].tur === kenarlar[q].tur && kenarlar[p].mesafe === kenarlar[q].mesafe; }, bas = 0, kume = []; while (bas < n && ayni(bas, (bas + n - 1) % n)) bas++;
      var bitir = function () { if (kume.length < 2) return; var e = kume[Math.floor(kume.length / 2)]; kume.forEach(function (q) { if (q !== e) etiketsiz[q] = 1; }); };
      for (var kk = 0; kk < n; kk++) { var ii = (bas + kk) % n; if (kume.length && !ayni(kume[kume.length - 1], ii)) { bitir(); kume = []; } kume.push(ii); } bitir(); }
    kenarlar.forEach(function (k, i) {
      var a = pts[i], b = pts[(i + 1) % n], ax = X(a.y), ay = Y(a.x), bx = X(b.y), by = Y(b.x);
      var col = st.cepheSor ? 'var(--text)' : k.tur === 'on' ? 'var(--text)' : k.tur === 'bitisik' ? 'var(--muted)' : 'var(--amber-text)';
      h.push('<line class="im-edge" data-i="' + i + '" x1="' + ax.toFixed(1) + '" y1="' + ay.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + by.toFixed(1) + '" stroke="' + col + '" stroke-width="' + (k.tur === 'on' && !st.cepheSor ? 4 : 2.5) + '"' + (k.tur === 'bitisik' ? ' stroke-dasharray="6 4"' : '') + '/>');
      h.push('<line class="im-hit" data-i="' + i + '" x1="' + ax.toFixed(1) + '" y1="' + ay.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + by.toFixed(1) + '" stroke="transparent" stroke-width="16" style="cursor:pointer"><title>' + (i + 1) + '. kenar: ' + TUR_AD[k.tur] + ' — tıklayarak değiştirin</title></line>');
      // kenar numarası çizginin üstünde, tür ve mesafe parselin dışında
      var mx = (ax + bx) / 2, my = (ay + by) / 2, L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L * isaret, ny = (bx - ax) / L * isaret;
      var yer = Math.abs(nx) < 0.35 ? 'middle' : nx > 0 ? 'start' : 'end', no = k.tur === 'on' && !st.cepheSor;
      if (L > 14) h.push('<g pointer-events="none"><circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="8.5" fill="' + (no ? 'var(--text)' : 'var(--panel)') + '" stroke="var(--text)" stroke-width="1.2"/><text x="' + mx.toFixed(1) + '" y="' + (my + 3.8).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--f-display)" fill="' + (no ? 'var(--panel)' : 'var(--text)') + '">' + (i + 1) + '</text>' +
        (st.cepheSor || etiketsiz[i] ? '' : '<text class="svg-strong" x="' + (mx + nx * 14).toFixed(1) + '" y="' + (my + ny * 17 + 4).toFixed(1) + '" text-anchor="' + yer + '">' + (k.tur === 'on' && k.mesafe != null ? 'Çekme' : TUR_KISA[k.tur]) + (k.tur === 'bitisik' || k.mesafe == null ? '' : ' ' + U.num(k.mesafe, 2) + ' m') + '</text>') + '</g>');
    });
    // ölçek çubuğu
    var nice = [1, 2, 5, 10, 20, 50, 100, 200, 500], len = nice.filter(function (v) { return v * s <= 90; }).pop() || 1;
    h.push('<line x1="12" y1="' + (H - 12) + '" x2="' + (12 + len * s).toFixed(1) + '" y2="' + (H - 12) + '" stroke="var(--text)" stroke-width="2"/><text class="svg-text" x="12" y="' + (H - 18) + '">' + len + ' m</text>');
    if (st.P.crs) h.push('<text class="svg-text" x="' + (W - 14) + '" y="18" text-anchor="end">K ↑</text>');
    svg.innerHTML = h.join('');
  }
  // Plan şemasında bina oturumu ve (seçildiyse) bir konut katındaki daire bölmeleri
  function planBina() {
    var K3 = st.kutle, svg = $('#im-svg'), e = U.$('#im-pbina', svg); if (e) e.remove(); if (!K3 || !st.planXY || st.cepheSor) return;
    var X = st.planXY[0], Y = st.planXY[1], yol = function (r) { return 'M' + r.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('L') + 'Z'; }, kt = K3.katlar.filter(function (k) { return k.hucreler; })[0], z = K3.katlar[0];
    var g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'im-pbina'; g.setAttribute('pointer-events', 'none');
    g.innerHTML = '<path d="' + z.halkalar.map(yol).join('') + '" fill="#A9CFD3" fill-opacity=".9" stroke="#24505A" stroke-width="1.6"><title>Bina oturumu</title></path>' + (kt ? '<path d="' + kt.hucreler.map(yol).join('') + '" fill="none" stroke="#24505A" stroke-width=".9"><title>Bir konut katındaki daireler (şema)</title></path>' : '');
    var ilk = U.$('.im-edge', svg); svg.insertBefore(g, ilk);
  }
  // Daire seçimi ve sonucu ana ekranda
  function daireYaz() {
    var w = $('#im-dairew'), K3 = st.kutle, o = st.prog, dn = daireSayisi(), e = $('#im-dbil'); if (!K3 || w.hidden) { w.hidden = w.hidden || !K3; return; }
    U.$$('#im-dbt [data-dn]', root).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.dn === ($('#im-daire').value.trim() ? String(dn || '-') : '') ? 'true' : 'false'); });
    var L = K3.katlar.filter(konutMu); if (!L.length) { e.innerHTML = '<strong>Konut katı çıkmadı.</strong> ' + (karmaMi() ? 'Konut oranı %' + U.num(konutOrani() * 100, 0) + ' alındı; bu pay bir katın tamamına yetmiyor. Planınızdaki konut oranını “Konut oranı” kutusuna yazın.' : 'Binada zemin dışında kat yok.'); return; }
    var kd = dn || (o && o.kattaDaire) || 1, alan = L[0].alan / K3.blok / kd, top = L.length * kd * K3.blok, ort = K3.katlar.length >= 18 ? 0.30 : K3.katlar.length >= 10 ? 0.25 : K3.katlar.length >= 5 ? 0.20 : 0.15, net = alan * (1 - ort);
    e.innerHTML = '<strong>' + top + ' daire</strong> = ' + (K3.blok > 1 ? K3.blok + ' bina × ' : '') + L.length + ' konut katı × ' + kd + (dn ? '' : ' (otomatik)') + ' · daire başına ≈ ' + U.num(alan, 0) + ' m² emsal alanı' + (karmaMi() ? '<br>' + (K3.katlar.length - L.length) + ' kat ticaret. Konut üst sınırı %' + U.num(konutOrani() * 100, 0) + ', kullanılan %' + U.num(L.reduce(function (t, k) { return t + k.alan; }, 0) / K3.toplamAlan * 100, 1) + (num($('#im-koran').value) > 0 ? '' : '; planda oran yazıyorsa <button type="button" class="im-bag2" data-git="#im-koran">onu yazın</button>') : '') +
      (net < 28.5 ? '<br><strong class="im-kz">Bu kadar daire sığmaz.</strong> Merdiven, asansör ve koridor için %' + U.num(ort * 100, 0) + ' ayrılınca (varsayım) daireye ≈ ' + U.num(net, 0) + ' m² kalıyor; en küçük dairede yalnız odaların toplamı 28,50 m² olmalıdır (PAİY md. 29).' : net < 40 ? '<br><strong>Daireler çok küçük.</strong> Merdiven, asansör ve koridor düşünce ≈ ' + U.num(net, 0) + ' m² kalır (varsayım); mimari planla denetleyin.' : '');
  }
  $('#im-dbt').addEventListener('click', function (e) { var b = e.target.closest('[data-dn]'); if (!b) return; $('#im-daire').value = b.dataset.dn; hesapla(); });
  $('#im-dbil').addEventListener('click', function (e) { var b = e.target.closest('[data-git]'); if (b) git(b.dataset.git); });
  $('#im-svg').addEventListener('click', function (e) {
    var t = e.target.closest('[data-i]'); if (!t) return;
    var i = +t.getAttribute('data-i');
    if (st.cepheSor) { cepheYap(i); return; }
    st.turler[i] = TUR[(TUR.indexOf(st.turler[i]) + 1) % TUR.length]; delete st.ozel[i]; st.cepheSor = false; if (st.turler[i] !== 'on') st.turElle = true; hesapla();
  });
  function kenarTablosu(pts, kenarlar, cik) {
    var n = pts.length, cokOn = kenarlar.filter(function (k) { return k.tur === 'on'; }).length > 1, h = ['<details class="im-adv" id="im-ked"' + (st.kenAc === false ? '' : ' open') + '><summary>Kenarların türü ve bahçe mesafeleri</summary><table class="t"><thead><tr><th>Kenar</th><th class="num">Uzunluk</th><th>Tür</th><th class="num">Bahçe mesafesi (m)</th><th class="num">Çıkma</th>' + (cokOn ? '<th class="num">Yol (m)</th>' : '') + '</tr></thead><tbody>'];
    kenarlar.forEach(function (k, i) {
      var a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b.y - a.y, b.x - a.x);
      if (st.brutPts && L < 0.01) return; // terkle kalkan pah
      h.push('<tr><td class="m">' + (a.ad && b.ad ? U.esc(a.ad + '–' + b.ad) : (i + 1) + '. kenar') + '</td><td class="num">' + U.num(L, 2) + ' m</td><td><select data-tur="' + i + '" aria-label="' + (i + 1) + '. kenar türü">' + TUR.map(function (t) { return '<option value="' + t + '"' + (t === k.tur ? ' selected' : '') + '>' + TUR_AD[t] + '</option>'; }).join('') + '</select></td>' +
        '<td class="num" data-l="Bahçe mesafesi (m)"><input data-mes="' + i + '" inputmode="decimal" value="' + (st.ozel[i] != null ? String(st.ozel[i]).replace('.', ',') : '') + '" placeholder="' + U.num(k.mesafe, 2) + '" style="width:6.5em;text-align:right" aria-label="' + (i + 1) + '. kenar bahçe mesafesi"></td><td class="num" data-l="Çıkma">' + U.num(cik.paylar[i].cikma, 2) + ' m</td>' +
        (cokOn ? '<td class="num" data-l="Yol (m)">' + (k.tur === 'on' ? '<input data-yol="' + i + '" inputmode="decimal" value="' + (st.yol[i] != null ? String(st.yol[i]).replace('.', ',') : '') + '" placeholder="—" style="width:5.5em;text-align:right" aria-label="' + (i + 1) + '. kenarın baktığı yol genişliği">' : '') + '</td>' : '') + '</tr>');
    });
    h.push('</tbody></table><p class="hint">Komşu parsel park ya da yeşil alansa kenarı “Park, yeşil alan” yapın: 5,00 m uygulanır, kat artışı eklenmez (md. 23/1-a, ç). Mesafe boşsa yönetmelik ya da plan mesafesi kullanılır. Köşe başı parselde iki yola bakan kenarı da "Ön" yapın' + (cokOn ? '; parsel ön cephesi geniş yola bakan kenardır, yollar eşitse ya da genişlik girilmemişse dar kenardır (md. 4/1-kkk)' : '') + '.</p>');
    $('#im-edges').innerHTML = h.join('') + '</details>'; $('#im-ked').addEventListener('toggle', function () { st.kenAc = this.open; });
  }
  $('#im-edges').addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.tur != null) { st.turler[+t.dataset.tur] = t.value; if (t.value !== 'on') st.turElle = true; st.cepheSor = false; delete st.ozel[+t.dataset.tur]; hesapla(); }
    if (t.dataset.mes != null) { var v = num(t.value); if (v == null) delete st.ozel[+t.dataset.mes]; else if (v >= 0) st.ozel[+t.dataset.mes] = v; else U.toast('Çekme mesafesi için sıfır ya da pozitif bir sayı yazın'); hesapla(); }
    setTimeout(function () { var q = t.dataset.tur != null ? '[data-tur="' + t.dataset.tur + '"]' : t.dataset.mes != null ? '[data-mes="' + t.dataset.mes + '"]' : '[data-yol="' + t.dataset.yol + '"]', a = document.activeElement; if (!a || a === document.body) { var y = $('#im-edges ' + q); if (y) y.focus({ preventScroll: true }); } }, 0);
    if (t.dataset.yol != null) { var w = num(t.value); if (w == null || !(w > 0)) delete st.yol[+t.dataset.yol]; else st.yol[+t.dataset.yol] = w; hesapla(); }
  });

  // ---------- Sonuç ----------
  function yonAd() { return st.kural ? YN.KAYIT[st.kural.kod].ad : YN.PAIY.ad; }
  function agacAd() { var a = st.kural ? st.kural.agac : { m2: 30 }; return a.insaat ? 'her ' + a.insaat + ' m² inşaat için' : 'her ' + a.m2 + ' m²'; }
  // çıkma kuralının cümlesi (il yönetmeliğine göre)
  function cikmaCumle() {
    var kr = st.kural, c = kr ? kr.cik : { kapali: { on: [1.5, 0], yan: [1.5, 3], arka: [1.5, 3] }, acik: { on: [1.5, 0], yan: [1.5, 3], arka: [1.5, 3] }, bit: [null, 2] }, n2 = function (v) { return U.num(v, 2) + ' m'; };
    var par = function (v) { return v[0] === 0 ? 'yapılamaz' : (isFinite(v[0]) ? 'en çok ' + n2(v[0]) : 'yaklaşma sınırını aşabilir') + (v[1] > 0 ? ', parsel sınırına en çok ' + n2(v[1]) + ' yaklaşır' : ', parsel sınırı içinde'); }, bir = function (x) { return 'yol cephesinde ' + par(x.on) + (String(x.yan) === String(x.arka) ? '; yan ve arka bahçede ' + par(x.yan) : '; yan bahçede ' + par(x.yan) + '; arka bahçede ' + par(x.arka)); };
    var ay = JSON.stringify(c.kapali) === JSON.stringify(c.acik) && String(c.kapali.yan[0]) === String(c.acik.yan[0]) && String(c.kapali.on[0]) === String(c.acik.on[0]);
    return (ay ? 'Çıkmalar: ' + bir(c.kapali) : 'Kapalı çıkma: ' + bir(c.kapali) + '. Açık çıkma: ' + bir(c.acik)) + '. Bitişik nizamda ' + (c.bit[0] ? 'açık ve kapalı çıkma' : 'açık çıkma') + ' komşu sınırına ' + n2(c.bit[1]) + '’den fazla yaklaşamaz (' + md('cikma') + '). ' + (kr ? 'Çıkma altı yüksekliği ve saçak için ilin yönetmeliğine bakın.' : 'Çıkma altı tabii ya da tesviye zeminden en az 2,40 m; ön bahçe 3 m ya da daha azsa yol kotundan 2,40 m. Saçak plan yoksa en çok 1,00 m, çıkma varsa çıkmadan 0,50 m (md. 42).') + ' Şemadaki çıkma sınırı yalnız yatay sınırdır; çıkma altı yüksekliği ve saçak ayrıca denetlenmelidir.';
  }
  function katTop(k) { var o = []; k.forEach(function (v) { var s = U.num(v, 2), z = o[o.length - 1]; if (z && z[1] === s) z[0]++; else o.push([1, s]); }); return o.map(function (x) { return x[0] > 1 ? x[0] + ' × ' + x[1] : x[1]; }).join(' + '); }
  function sonuc(r, olc, ap, A, cik) {
    var h = [];
    h.push('<p class="hint" id="im-hangi">Kullanılan yönetmelik: <strong>' + U.esc(yonAd()) + '</strong></p>');
    h.push('<div class="result-head"><span class="eyebrow">' + U.esc(r.durum) + '</span><span class="big">Taban ' + m2(r.tabanAlani) + ' · Emsal ' + m2(r.emsalAlani) + '</span><span class="meta">' + r.katAdedi + ' kat · bina yüksekliği ' + m(r.katlar.binaYuksekligi) + ' · uygulanan TAKS ' + U.num(r.taksGercek, 3) + ' · KAKS ' + U.num(r.kaksGercek, 3)  + '</span></div>'); if (r.tabanAlani * r.katAdedi < r.emsalAlani * 0.995) h.push('<p class="im-uyar">Bu taban alanı ve kat adediyle en çok ' + m2(r.tabanAlani * r.katAdedi) + ' yapılabilir; emsalin kalanı kullanılamaz.</p>');
    h.push('<div class="scroll"><table class="t im-sonuc"><tbody>' +
      '<tr><td>Parsel alanı (net imar parseli)<span class="sub">' + pm('5/5') + '</span></td><td class="num">' + m2(A) + '</td></tr>' +
      '<tr><td>Bahçe mesafelerine göre yapılaşabilir alan<span class="sub">' + md('bahce') + '</span></td><td class="num">' + m2(r.yapilasabilir) + '</td></tr>' +
      '<tr><td>TAKS ile bulunan taban alanı sınırı<span class="sub">' + pm('5/6') + '</span></td><td class="num">' + m2(r.tabanTaks) + '</td></tr>' +
      '<tr class="hl"><td><strong>Taban alanı</strong><span class="sub">' + pm('20/3') + '</span></td><td class="num"><strong>' + m2(r.tabanAlani) + '</strong></td></tr>' +
      '<tr class="hl"><td><strong>Emsal (katlar alanı)</strong><span class="sub">' + pm('4, 21') + '</span></td><td class="num"><strong>' + m2(r.emsalAlani) + '</strong></td></tr>' +
      '<tr><td>Emsal harici alanlar için üst sınır (%30)<span class="sub">' + pm('5/8') + '</span></td><td class="num">' + m2(r.emsalDisiAzami) + '</td></tr>' +
      '<tr><td>Bina yüksekliği (' + katTop(r.katlar.katlar) + ')<span class="sub">md. ' + r.katlar.madde + '</span></td><td class="num">' + m(r.katlar.binaYuksekligi) + '</td></tr>' +
      '<tr><td>Bahçe mesafeleri: ön / yan / arka<span class="sub">' + md('bahce') + (r.bahce.artis ? ' (+' + U.num(r.bahce.artis, 2) + ')' : '') + '</span></td><td class="num">' + [r.bahce.on, r.bahce.yan, r.bahce.arka].map(function (v) { return U.num(v, 2); }).join(' / ') + ' m</td></tr>' +
      (r.kapaliCikmaYasak ? '' : '<tr><td>Kapalı çıkmalarla en büyük kat izdüşümü<span class="sub">' + md('cikma') + '</span></td><td class="num">' + m2(cik.alan) + '</td></tr>') +
      (cik.acik !== cik || r.kapaliCikmaYasak ? '<tr><td>Açık çıkma sınırı içi alan' + '<span class="sub">' + md('cikma', '/1-b') + '</span></td><td class="num">' + m2(cik.acik.alan) + '</td></tr>' : '') +
      '<tr><td>Bahçeye dikilecek ağaç (' + agacAd() + ')<span class="sub">' + md('bahce', '/6') + '</span></td><td class="num">' + r.agac + ' adet</td></tr>' +
      '</tbody></table></div>');
    if (ap) {
    var okG = olc.cephe == null || ap.genislik == null ? null : olc.cephe + 1e-9 >= ap.genislik, okD = olc.derinlik == null || ap.derinlik == null ? null : olc.derinlik + 1e-9 >= ap.derinlik;
    var badge = function (x) { return x == null ? '<span class="badge">ölçülemedi</span>' : x ? '<span class="badge ok">uygun</span>' : '<span class="badge no">yetersiz</span>'; };
    h.push('<div class="scroll"><table class="t"><thead><tr><th>Denetim</th><th class="num">Parsel</th><th class="num">Asgari</th><th></th></tr></thead><tbody>' +
      '<tr><td>Parsel genişliği (md. ' + ap.madde + ')</td><td class="num">' + (olc.cephe == null ? '—' : m(olc.cephe)) + '</td><td class="num">' + (ap.genislik == null ? '—' : m(ap.genislik)) + '</td><td>' + (ap.genislik == null ? '' : badge(okG)) + '</td></tr>' +
      '<tr><td>Parsel derinliği (md. ' + ap.maddeDerinlik + ')</td><td class="num">' + (olc.derinlik == null ? '—' : m(olc.derinlik)) + '</td><td class="num">' + (ap.derinlik == null ? 'aranmaz' : m(ap.derinlik)) + '</td><td>' + (ap.derinlik == null ? '' : badge(okD)) + '</td></tr>' +
      (ap.alan ? '<tr><td>Parsel alanı (' + md('parsel') + ')</td><td class="num">' + m2(A) + '</td><td class="num">' + m2(ap.alan) + '</td><td>' + badge(A + 1e-9 >= ap.alan) + '</td></tr>' : '') +
      '</tbody></table></div>');
    }
    var li = [r.asansor, cikmaCumle()]; if (r.yuksekYapi) li.push(r.yuksekYapi); r.notlar.forEach(function (x) { li.push(x); });
    h.push('<ul class="im-notes">' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>');
    // bütün mesafeler elle girildiyse md. 23/1-g uyarısı gereksiz
    if (st.kenarlar.every(function (k, i) { return k.tur === 'bitisik' || st.ozel[i] != null; })) r.uyarilar = r.uyarilar.filter(function (x) { return !/^Bina 60,50 m/.test(x); });
    h.push('<p class="hint">Kesin değerler parselin imar durum belgesindedir. Plan ve plan notları farklı değer verebilir; ancak Planlı Alanlar İmar Yönetmeliği’nin değiştirilemeyen hükümlerine aykırı olamaz (md. 69/2).</p>');
    $('#im-out').innerHTML = h.join('');
  }

  // ---------- Kat adedi yola göre ----------
  $('#im-yolkat').addEventListener('click', function () {
    var y = num($('#im-yol').value); if (!(y > 0)) { err('Yol genişliğini metre olarak girin.'); return; }
    if (st.kural && st.kural.yolYok) { U.toast('Ankara yönetmeliğinde yol genişliğine göre kat tablosu yok; kat adedini plandan alın'); return; } var ya = I.yolKatAdedi(y, st.kural, $('#im-bolge').value); st.cizKat = null; $('#im-kat').value = ya; st.elle = true; U.toast('Kat adedi ' + md('yol') + ' tablosundan: ' + (st.kural && st.kural.yolUst && y > 50 ? '12’den fazla (tablo üst sınır vermiyor)' : ya)); hesapla();
  });

  // ---------- Dosya ----------
  var drop = $('#im-drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { e.stopPropagation(); dosya(e.dataTransfer.files); });
  // dosya aracın neresine bırakılırsa bırakılsın okunur
  root.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) e.preventDefault(); });
  root.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); dosya(e.dataTransfer.files); } });
  drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#im-file').click(); } });
  $('#im-file').addEventListener('change', function (e) { dosya(e.target.files); e.target.value = ''; });
  var ham = null, yukNo = 0;
  function dosya(list) {
    var hep = Array.prototype.slice.call(list || []), belge = hep.filter(function (f) { return /\.(pdf|png|jpe?g|webp)$/i.test(f.name); }), files = hep.filter(function (f) { return belge.indexOf(f) < 0; }); if (!hep.length) return;
    if (!files.length) { pdfOku(belge[0]); return; } var sno = ++yukNo;
    Promise.all(files.map(function (f) { return f.arrayBuffer().then(function (b) { var u = new Uint8Array(b), ad = f.name; if (u[0] === 80 && u[1] === 75 && /\.kml$/i.test(ad)) ad = ad.replace(/kml$/i, 'kmz'); /* belediye e-imar sayfaları sıkıştırılmış KML'i .kml adıyla verir */ return { name: ad, data: u }; }); })).then(function (arr) { if (sno !== yukNo) return; dosyaVeri(arr); if (belge.length) pdfOku(belge[0]); }).catch(function (e) { err('Dosya okunamadı: ' + (e.message || e)); });
  }
  var OKU = { blokAc: true, yayAdim: Math.PI / 60, enBuyuk: 20971520 }, aday = null;
  function dosyaVeri(arr) {
    aday = null; $('#im-aday').hidden = true;
    try {
      var r = F.readFiles(arr, OKU); if (r.table) throw new Error('Tablo dosyası yerine alan (poligon) içeren bir dosya seçin ya da köşe koordinatları sekmesini kullanın.');
      var geo = K.SYSTEMS[r.crs].kind === 'geo', D = PB.adaylar(r.fc, geo), L = D.liste;
      if (geo && !L.some(function (x) { return turkiye(x.halka); })) { if (L.length && !r.crsSure || /GeoJSON|DXF/.test(r.format)) { geo = false; r.crsSure = false; r.crs = 'tm-turef-33'; r.yerel = true; L = PB.adaylar(r.fc, false).liste; } }
      if (!r.fc.features.length) throw new Error('Dosya açıldı ama içi boş: parselin çizimi dosyaya konmamış. Bu, dosyayı veren sayfadan kaynaklanır. Parseli o sayfada yeniden seçip haritada sınırı görününce KML’yi tekrar indirin ya da TKGM Parsel Sorgu’dan indirin.');
      if (!L.length) throw new Error(D.cizgi ? 'Kapalı parsel sınırı bulunamadı; dosyada yalnız açık çizgiler var. Sınırı tek parça kapalı çoklu çizgi yapıp (AutoCAD’de PEDIT, Birleştir, Kapat) yeniden kaydedin.' : 'Dosyada alan (poligon) bulunamadı.' + (r.format === 'DXF' ? ' Tarama (HATCH) okunmaz; parsel sınırını kapalı çoklu çizgi olarak çizin.' : ''));
      if (st.mode !== 'dosya') { st.sessiz = true; try { U.$('.subtabs[data-group="im"]', root)._select('dosya'); } finally { st.sessiz = false; } } // sayfanın başka yerine bırakılan ya da yapıştırılan parsel
      L.forEach(function (x) { x.m2 = geo ? x.alan * 12364e6 * Math.cos(x.halka[0][1] * Math.PI / 180) : x.alan; });
      aday = { r: r, L: L };
      if (L.length === 1) { adaySec(0); return; }
      adayYaz(-1); $('#im-aday').scrollIntoView({ block: 'nearest' });
    } catch (e) { gecersiz((/^Dosya açıldı/.test(e.message) ? '' : 'Dosya okunamadı: ') + (e.message || e)); }
  }
  function turkiye(h) { return h.every(function (c) { return (c[0] > 25 && c[0] < 45.5 && c[1] > 35 && c[1] < 43) || (c[1] > 25 && c[1] < 45.5 && c[0] > 35 && c[0] < 43); }); }
  // Dosyada birden çok kapalı alan varsa hangisinin parsel olduğunu kullanıcı seçer
  // alanın içindeki tek ada/parsel yazısı (pafta çerçevesi birden çok parseli içerir)
  function yaziAP(x) { var q = x.yazi.map(function (y) { return PB.bilgi({ name: y }, 0); }).filter(function (b) { return b.ada; }); return q.length === 1 ? q[0] : null; }
  function adayYaz(sec) {
    var e = $('#im-aday'), L = aday.L; e.hidden = false;
    e.innerHTML = '<strong>' + (sec < 0 ? 'Dosyada ' + L.length + ' kapalı alan var. Parselinizi seçin.' : 'Seçilen alan işaretli. Başka bir alan da seçebilirsiniz.') + '</strong><div class="im-adayl">' + L.slice(0, 24).map(function (x, i) {
      var b = PB.bilgi(x.ozellik, x.m2); if (!b.ada) b = yaziAP(x) || b; var ad = b.ada ? b.ada + ' ada ' + b.parsel + ' parsel' : (x.yazi.length === 1 ? x.yazi[0] : '') || (x.ozellik.name ? String(x.ozellik.name).slice(0, 40) : '');
      return '<button type="button" class="btn ' + (i === sec ? '' : 'ghost ') + 'sm" data-aday="' + i + '"' + (i === sec ? ' aria-pressed="true"' : '') + '>' + U.esc([ad, x.katman ? 'katman ' + x.katman : ''].filter(Boolean).join(' · ') || (i + 1) + '. alan') + ' · ' + (x.m2 >= 1e6 ? U.num(x.m2, 0) : U.num(x.m2, x.m2 < 1000 ? 1 : 0)) + ' m²</button>'; }).join('') + '</div>' + (L.length > 24 ? '<span class="hint">İlk 24 alan gösteriliyor. Yalnız parselinizi içeren bir dosya kaydedin.</span>' : '');
  }
  $('#im-aday').addEventListener('click', function (e) { var b = e.target.closest('[data-aday]'); if (!b || !aday) return; if (adaySec(+b.dataset.aday)) adayYaz(+b.dataset.aday); });
  function adaySec(i) {
    var esk = { b: st.bilgi, d: st.delik, h: ham, c: st.cepheI, k: st.fileCrs, z: st.belirsiz, o: hamOnce, bi: st.birim }, x = aday.L[i], r = aday.r;
    try {
      var ring = x.halka, B = PB.bilgi(x.ozellik, x.m2); var yb = B.ada ? null : yaziAP(x); if (yb) { B.ada = yb.ada; B.parsel = yb.parsel; }
      B.kaba = r.crs === 'geo-turef' && ring.every(function (c) { return Math.abs(c[0] * 1e5 - Math.round(c[0] * 1e5)) < 1e-6 && Math.abs(c[1] * 1e5 - Math.round(c[1] * 1e5)) < 1e-6; });
      st.bilgi = B; st.delik = x.delik ? 'Dosyadaki alanın içinde boşluk (delik) var; araç yalnız dış sınırı kullanır, alan olduğundan büyük çıkar.' : null;
      st.cepheI = null; st.birim = 1; hamOnce = null; var crs = r.crs, sure = !!r.crsSure, d = duzenle(ring.map(function (c) { return { y: c[0], x: c[1] }; }), crs, sure);
      ham = d.xy.map(function (p) { return [p.y, p.x]; }); crs = d.crs; st.belirsiz = r.yerel && d.belirsiz !== 'dilim' ? 'yerel' : d.belirsiz; st.dilimSor = d.belirsiz === 'dilim';
      if (st.belirsiz === 'yerel') hamOnce = ham.slice();
      $('#im-src').value = crs; $('#im-srcw').hidden = sure && !st.belirsiz; delete $('#im-yersor').dataset.key;
      donustur(true); return true;
    } catch (e) { st.bilgi = esk.b; st.delik = esk.d; ham = esk.h; st.cepheI = esk.c; st.fileCrs = esk.k; st.belirsiz = esk.z; hamOnce = esk.o; st.birim = esk.bi; gecersiz((/^Dosya açıldı/.test(e.message) ? '' : 'Dosya okunamadı: ') + (e.message || e)); return false; }
  }
  var hamOnce = null;
  // Yer değiştirmiş eksen, sağa değerin başındaki dilim numarası ve belirsiz sistem; dosya ve koordinat sekmesi birlikte kullanır
  function duzenle(xy, crs, sure) {
    var bel = null, ter = function (a) { return a.map(function (p) { return { y: p.x, x: p.y, ad: p.ad }; }); }, geoTR = function (a) { return a.every(function (p) { return p.y > 25.5 && p.y < 45 && p.x > 35.5 && p.x < 42.5; }); }, ekli = function (a) { return a.every(function (p) { return p.y > 1e6 && p.x > 3.8e6 && p.x < 4.8e6 && tmMi({ y: p.y % 1e6, x: p.x }); }); };
    var geoMu = K.SYSTEMS[crs].kind === 'geo'; if (geoMu || !sure) { if (!geoTR(xy) && geoTR(ter(xy))) xy = ter(xy); }
    if (geoMu && sure) return { xy: xy, crs: crs, belirsiz: null };
    if (geoTR(xy)) return { xy: xy, crs: geoMu ? crs : 'geo-turef', belirsiz: null };
    if (!xy.every(tmMi) && !ekli(xy) && (ter(xy).every(tmMi) || ekli(ter(xy)))) xy = ter(xy);
    if (ekli(xy)) {
      var dl = Math.floor(xy[0].y / 1e6), ayni = xy.every(function (p) { return Math.floor(p.y / 1e6) === dl; }), cut = xy.map(function (p) { return { y: p.y - dl * 1e6, x: p.x, ad: p.ad }; });
      if (ayni) { if (sure) return { xy: cut, crs: crs, belirsiz: null };
        if (dl >= 9 && dl <= 15) return { xy: cut, crs: 'tm-turef-' + dl * 3, belirsiz: null };
        if (K.TM_CMS.indexOf(dl) >= 0) return { xy: cut, crs: 'tm-turef-' + dl, belirsiz: dl === 36 ? 'dilim' : null }; // 36 hem TM hem UTM dilimidir: ili kullanıcı doğrular
        if (K.UTM_ZONES.indexOf(dl) >= 0) return { xy: cut, crs: 'utm-wgs84-' + dl, belirsiz: null }; }
    }
    if (sure) return { xy: xy, crs: crs, belirsiz: null };
    return { xy: xy, crs: geoMu ? 'tm-turef-33' : crs, belirsiz: xy.every(tmMi) ? 'dilim' : 'yerel' };
  }
  function dosyaBilgisi(Ag) {
    var e = $('#im-fbilgi'), B = st.mode === 'dosya' ? st.bilgi : null, h = '', uy = false;
    if (B && (B.ada || B.alan > 0)) {
      var kim = [B.mahalle, B.ada && B.parsel ? B.ada + ' ada ' + B.parsel + ' parsel' : ''].filter(Boolean).join(', '); if (kim) h = '<strong>' + U.esc(kim) + '</strong>';
      if (B.alan > 0) { var f = Math.abs(Ag - B.alan) / B.alan; if (f >= 0.03) uy = true; h += (h ? '<br>' : '') + 'Dosyada yazan alan ' + m2(B.alan) + ', köşelerden hesaplanan ' + m2(Ag) + '. ' + (f < 0.03 ? 'Hesapta dosyada yazan alan kullanılıyor.' : 'Fark büyük olduğu için köşelerden hesaplanan alan kullanılıyor; dosyayı denetleyin.'); }
    }
    if (st.mode === 'dosya' && st.delik) { uy = true; h += (h ? '<br>' : '') + U.esc(st.delik); }
    if (B && B.kaba) h += (h ? '<br>' : '') + 'Dosyadaki köşeler yaklaşık 1 m duyarlıkta yuvarlanmış; kenar uzunlukları ve mesafeler bu kadar oynayabilir.';
    e.className = uy ? 'im-uyar' : 'im-bilgi'; e.innerHTML = h; e.hidden = !h;
  }
  // ---------- Parselin ili ve geçerli yönetmelik ----------
  var ilVeri = null;
  function ilGetir() { if (!ilVeri) ilVeri = window.TOPO_VERI_KOK && window.fetch && (location.protocol !== 'file:' || /^https:/.test(window.TOPO_VERI_KOK)) ? fetch(window.TOPO_VERI_KOK + 'sinirlar/il-sade.topo.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { ilVeri = null; throw e; }) : Promise.reject(new Error('önizleme')); return ilVeri; }
  function yonetmelik() {
    var P = st.P; if (!P || P.yerel || !P.crs || (st.bilgi && st.mode === 'dosya' && /^Örnek parsel/.test(st.bilgi.mahalle || ''))) { st.yonKey = null; if (st.il) { st.il = null; if (kod(kurali()) !== kod(st.kural)) return hesapla(); } yonYaz(); return; }
    var c = LL([st.pts.reduce(function (t, p) { return t + p.y; }, 0) / st.pts.length, st.pts.reduce(function (t, p) { return t + p.x; }, 0) / st.pts.length]), key = c[0].toFixed(5) + ',' + c[1].toFixed(5);
    if (st.yonKey === key) { yonYaz(); return; } st.yonKey = key; st.ilHata = false; st.disari = false;
    ilGetir().then(function (t) { if (st.yonKey !== key) return; st.il = YN.ilBul(t, c[0], c[1]); st.disari = !st.il; }).catch(function () { if (st.yonKey !== key) return; st.il = null; st.ilHata = true; }).then(function () { if (st.yonKey !== key) return; if (kod(kurali()) !== kod(st.kural)) hesapla(); else yonYaz(); });
  }
  function kod(k) { return k ? k.kod : ''; }
  function yonYaz() {
    var e = $('#im-yon'), sec = $('#im-il').value, b = st.mode === 'dik' ? null : st.il, kr = st.kural, y = kr ? YN.KAYIT[kr.kod] : null, h = '', url = (y || YN.PAIY).url;
    if (!b && !sec && !st.ilHata) { e.hidden = !(st.disari && st.yonKey); if (!e.hidden) e.innerHTML = '<p><strong>Parsel Türkiye sınırları dışında görünüyor.</strong> Dosyanın koordinat sistemini denetleyin.</p>'; return; }
    if (b) h += '<strong>Parsel ' + U.esc(b.ad) + ' ilinde.</strong> ';
    if (y) h += 'Hesap <strong>' + U.esc(y.ad) + '</strong>’ne göre yapılır (RG ' + y.rg.replace('/', ', sayı ') + (y.yur ? '; yürürlük ' + y.yur : '') + (y.dg ? '; son değişiklik ' + y.dg : '') + ').';
    else if (sec === 'paiy' && b && I.ilKural(b.kod)) h += 'Seçiminiz üzerine hesap Planlı Alanlar İmar Yönetmeliği’ne göre yapılır; bu ilde ' + U.esc(YN.KAYIT[b.kod].ad) + ' yürürlükte.';
    else if (b && b.kod === '58') { url = YN.KAYIT['58'].url; h += 'Parsel Sivas Belediyesi sınırları içindeyse aşağıdaki listeden “Sivas Belediyesi”ni seçin; dışındaysa Planlı Alanlar İmar Yönetmeliği uygulanır.'; }
    else if (st.ilHata && !sec) h += 'Parselin ili bulunamadı (bağlantı sorunu olabilir). Sonuç Planlı Alanlar İmar Yönetmeliği’ne göredir; ili aşağıdaki listeden seçebilirsiniz.';
    else h += 'Hesap Planlı Alanlar İmar Yönetmeliği’ne göre yapılır' + (b && !sec ? '; bu ilin yürürlükte ayrı bir imar yönetmeliği yok (24.12.2026)' : '') + '.';
    if (y && b && sec && sec !== b.kod) h += ' <strong>Seçtiğiniz il, parselin ilinden farklı.</strong>';
    if (b && b.uzaklik < 1500 && b.komsu && !sec) h += ' Parsel ' + U.esc(b.komsu) + ' sınırına çok yakın; ili denetleyin.';
    e.innerHTML = '<p>' + h + '</p><a class="btn sm" target="_blank" rel="noopener" href="' + U.esc(url) + '">Yönetmeliği aç</a>' + (kr && kr.farklar.length ? '<details class="im-fark"><summary>Planlı Alanlar’dan farkı</summary><ul class="im-notes">' + kr.farklar.map(function (f) { return '<li>' + U.esc(f) + '</li>'; }).join('') + '</ul></details>' : ''); e.hidden = false;
  }
  function donustur(yeni) {
    if (!ham) return;
    if (yeni) { st.hatali = false; }
    var src = $('#im-src').value, S = K.SYSTEMS[src], cs = ham.slice();
    if (cs.length > 3 && cs[0][0] === cs[cs.length - 1][0] && cs[0][1] === cs[cs.length - 1][1]) cs.pop();
    var pts;
    if (st.belirsiz === 'yerel') { pts = cs.map(function (c) { return { y: c[0], x: c[1] }; }); $('#im-fnote').textContent = 'Koordinatlar yerel çizim koordinatı olarak kullanıldı.'; }
    else if (S.kind === 'geo') {
      var lon = cs.reduce(function (a, c) { return a + c[0]; }, 0) / cs.length, cm = K.tmCmFor(lon), tm = (S.datum === 'ED50' ? 'tm-ed50-' : 'tm-turef-') + cm;
      pts = cs.map(function (c) { var p = K.transform(src, tm, { lat: c[1], lon: c[0] }); return { y: p.y, x: p.x }; });
      st.fileCrs = tm; $('#im-fnote').textContent = 'Coğrafi koordinatlar ' + K.SYSTEMS[tm].label + ' düzlemine dönüştürüldü. Alan bu düzlemde hesaplanır (dilim ortasında ölçek etkisi ihmal edilebilir).';
    } else { pts = cs.map(function (c) { return { y: c[0], x: c[1] }; }); st.fileCrs = src; $('#im-fnote').textContent = st.belirsiz ? 'Dosyada koordinat sistemi yazmıyor.' : 'Koordinatlar ' + S.label + ' düzleminde kullanıldı.'; }
    pts = tekle(pts); denetle(pts);
    // yeni parsel: önceki parsele özgü değerler taşınmaz (belge parselden önce okunduysa belge değerleri kalır)
    if (yeni) {
      st.cizKat = null; $('#im-yerlesim').value = 'tek'; var once = st.belgeOnce || (st.elle && !st.filePts); $('#im-otoyer').value = '';
      ['terkd', 'terka', 'kzy', 'kdy', 'yol', 'blok', 'vtaban', 'vsira', 'en', 'ara', 'daire', 'dbrut'].concat(once ? [] : ['koran', 'alan', 'on', 'yan', 'arka', 'hmax', 'taks', 'kaks', 'kat']).forEach(function (x) { $('#im-' + x).value = ''; }); $('#im-bod').value = $('#im-bodk').value = '0'; st.belgeOnce = false;
    }
    if (yeni) { $('#im-il').value = ''; $('#im-bkn').checked = false; $('#im-emsyok').checked = false; st.elle = once && st.elle; st.belge = once && st.belge; } st.filePts = pts; if (yeni) { temizle(); st.goster3b = false; } st.turElle = false; st.turler = null; st.ozel = {}; st.yol = {}; st.cepheSor = true; U.$('.subtabs[data-group="imgor"]', root)._select(window.TOPO_BASEMAP === 'openfreemap' && !st.belirsiz ? 'harita' : 'plan'); hesapla(); kartlar();
  }
  $('#im-src').addEventListener('change', function () { st.belirsiz = null; try { donustur(); } catch (e) { gecersiz((/^Dosya açıldı/.test(e.message) ? '' : 'Dosya okunamadı: ') + (e.message || e)); } });

  // ---------- Dışa aktarma ----------
  $('#im-dxf').addEventListener('click', function () {
    if (!st.sonuc) return;
    var ring = st.pts.map(function (p) { return [p.y, p.x]; }); ring.push(ring[0]);
    var feats = [{ type: 'Feature', properties: { katman: 'PARSEL', ad: 'Parsel ' + U.num(st.sonuc.parselAlani, 2) + ' m2' }, geometry: { type: 'Polygon', coordinates: [ring] } }];
    if (st.brutPts) { var br = st.brutPts.map(function (p) { return [p.y, p.x]; }); br.push(br[0]); feats.push({ type: 'Feature', properties: { katman: 'PARSEL_BRUT', ad: 'Terk ' + U.num(st.terk.alan, 2) + ' m2' }, geometry: { type: 'Polygon', coordinates: [br] } }); }
    var yk = Math.min.apply(null, ring.map(function (q) { return q[1]; })), yb = Math.min.apply(null, ring.map(function (q) { return q[0]; })); feats.push({ type: 'Feature', properties: { katman: 'NOT', ad: 'On inceleme icindir; resmi belge degildir. Imar durum belgesi esastir.' }, geometry: { type: 'Point', coordinates: [yb, yk - 3] } });
    if (!st.sonuc.kapaliCikmaYasak) (st.cik.geometri || []).forEach(function (poly) { feats.push({ type: 'Feature', properties: { katman: 'CIKMA_SINIRI', ad: '' }, geometry: { type: 'Polygon', coordinates: poly } }); });
    if (st.cik.acik !== st.cik || st.sonuc.kapaliCikmaYasak) (st.cik.acik.geometri || []).forEach(function (poly) { feats.push({ type: 'Feature', properties: { katman: 'ACIK_CIKMA_SINIRI', ad: '' }, geometry: { type: 'Polygon', coordinates: poly } }); });
    (st.env.geometri || []).forEach(function (poly) { feats.push({ type: 'Feature', properties: { katman: 'YAPI_YAKLASMA_SINIRI', ad: 'Yapilasabilir ' + U.num(st.env.alan, 2) + ' m2' }, geometry: { type: 'Polygon', coordinates: poly } }); });
    var crs = st.P && st.P.crs || 'tm-turef-33';
    var out = F.write({ type: 'FeatureCollection', features: feats }, crs, { format: 'dxf', crs: crs, layerField: 'katman', textField: 'ad', textHeight: Math.max(0.5, Math.sqrt(st.sonuc.parselAlani) / 25), centerText: true }, 'imar_yapilasabilir_alan');
    U.download(out.name, out.data);
  });
  $('#im-csv').addEventListener('click', function () {
    var r = st.sonuc; if (!r) return;
    var B1 = '' + (st.kural ? st.kural.md.bahce : 23), rows = [['kalem', 'deger', 'birim', 'madde'], ['yonetmelik', yonAd(), '', ''], ['aciklama', 'On inceleme icindir; resmi belge degildir. Imar durum belgesi esastir.', '', ''],
      ['parsel_alani', r.parselAlani.toFixed(2), 'm2', '5/5'], ['yapilasabilir_alan', r.yapilasabilir.toFixed(2), 'm2', B1], ['azami_taban_alani', r.tabanAlani.toFixed(2), 'm2', '20/3'],
      ['emsal_alani', r.emsalAlani.toFixed(2), 'm2', '21'], ['emsal_harici_azami', r.emsalDisiAzami.toFixed(2), 'm2', '5/8'], ['kat_adedi', r.katAdedi, 'adet', ''], ['plan_kat_adedi', planKati(), 'adet', st.tahmin ? 'tahmin; planda belirtilmemis' : ''],
      ['bina_yuksekligi', r.katlar.binaYuksekligi.toFixed(2), 'm', r.katlar.madde], ['on_bahce', r.bahce.on, 'm', B1], ['yan_bahce', r.bahce.yan, 'm', B1], ['arka_bahce', r.bahce.arka, 'm', B1], ['agac', r.agac, 'adet', st.kural ? B1 : '23/6'], ['cikma_siniri_alani', st.cik.alan.toFixed(2), 'm2', '' + (st.kural ? st.kural.md.cikma : 41)]];
    if (st.mode === 'dosya' && st.bilgi && st.bilgi.ada) rows.splice(1, 0, ['ada_parsel', st.bilgi.ada + '/' + st.bilgi.parsel, '', '']);
    rows.push(['taks', st.g.taks == null ? '' : st.g.taks, '', ''], ['kaks', st.g.kaks == null ? '' : st.g.kaks, '', '']); if (st.kutle) rows.push(['cizilen_bina_sayisi', st.kutle.blok, 'adet', ''], ['cizilen_taban_alani', st.kutle.katlar[0].alan.toFixed(2), 'm2', ''], ['cizilen_kat_alani', st.kutle.toplamAlan.toFixed(2), 'm2', '']); (st.ihlal || []).forEach(function (x) { rows.push(['sinira_uymuyor', x, '', '']); });
    if (st.terk) rows.push(['terk_alani', st.terk.alan.toFixed(2), 'm2', '5/5']);
    if (st.prog) { var o = st.prog; if (o.daire) rows.push(['tahmini_daire_sayisi', o.daire, 'adet', '']); if (o.oto != null) rows.push(['tahmini_otopark', o.oto, 'arac', 'Otopark Yon. Ek-1']); rows.push(['tahmini_toplam_insaat_alt', o.enAz.toFixed(2), 'm2', ''], ['tahmini_toplam_insaat', o.toplam.toFixed(2), 'm2', '']); if (o.maliyet) rows.push(['tahmini_maliyet', o.maliyet.toFixed(0), 'TL', o.sinif], ['maliyet_dayanagi', o.yil + ' yapi yaklasik birim maliyeti ' + o.birim.toFixed(0) + ' TL/m2; KDV ve arsa haric', '', '']); rows.push(['not', 'Tahmindir; resmi belge degildir', '', '']); }
    U.download('imar_hesabi.csv', U.csvRapor(rows));
  });

  // ---------- Adım göstergesi ----------
  // Kapalı adımın tek satırlık özeti
  function ozetK(a, t) {
    if (a === 1) { if (!t) return 'Dosyanızı yükleyin ya da ölçüyü yazın'; var B = st.mode === 'dosya' && st.bilgi, h = []; if (B && B.ada) h.push(B.ada + ' ada ' + B.parsel + ' parsel'); if (st.pts) h.push(U.num(Math.abs(I._ringArea(st.pts)), 0) + ' m²'); return h.join(' · '); }
    if (a === 2) { if (!t) return 'Ön bahçe buna göre bulunur'; var s = $('#im-cephe'), o = s.options[s.selectedIndex]; var y = st.turler ? st.turler.map(function (x, i) { return x === 'on' ? i + 1 : 0; }).filter(Boolean) : []; if (y.length > 1) return y.length + ' kenar yola bakıyor: ' + y.join(', '); return o && s.value !== '' ? o.textContent : 'Yola bakan kenar yok'; }
    var d = [], tk = $('#im-taks').value.trim(), kk = $('#im-kaks').value.trim(), kt = $('#im-kat').value.trim(); if (tk) d.push('TAKS ' + tk); if (kk) d.push('KAKS ' + kk); if (kt) d.push(kt + ' kat'); else if (st.tahmin && st.tahKat && st.sonuc) d.push(st.tahKat + ' kat (tahmin)'); return d.join(' · ') || 'TAKS, KAKS, kat adedi';
  }
  // Biten adım kapanır, sıradaki açılır; dar ekranda kenar seçilene kadar form kısa tutulur
  function kartlar() {
    var K = U.$$('.im-kart', root), dar = window.innerWidth <= 880, p1 = st.mode === 'dosya' ? !!st.filePts : true;
    K[0].open = !p1 || st.mode !== 'dosya' || !!st.belirsiz || !!(aday && aday.L.length > 1 && st.cepheSor); K[1].open = p1 && st.cepheSor; K[2].open = !(dar && p1 && st.cepheSor);
  }
  // Ana görünüm: özet sayılar, uyarılar, indirme düğmeleri ve sonuç sekmeleri
  function gorunum() {
    var K3 = st.cepheSor || st.hatali ? null : st.kutle, S = !!st.sonuc && !st.cepheSor && !st.emsalSor && !st.hatali, o = st.prog, h = [], e = $('#im-kpi'), d = $('#im-dur'), crs = !!(st.P && st.P.crs);
    ['rapor', 'png', 'dxf3', 'kml3'].forEach(function (x) { $('#im-' + x).disabled = !K3 || (x === 'kml3' && !crs); }); ['dxf', 'csv'].forEach(function (x) { $('#im-' + x).disabled = !S; });
    $('#im-indn').textContent = S ? '' : 'Bina çizilince indirebilirsiniz.'; $('#im-indn').hidden = S; $('#im-kmln').hidden = !K3 || crs;
    U.$$('#im-yerb button', root).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.yer === yer() ? 'true' : 'false'); b.hidden = /villa|ikiz/.test(b.dataset.yer) && !konutVar(); }); $('#im-yerb').hidden = !S;
    if (st.hatali) return;
    $('#im-son').hidden = !S; $('#im-progyok').hidden = !$('#im-prog').hidden; if (!S) { e.hidden = d.hidden = true; cubuk(null); return; }
    if (K3) {
      var kart = function (a, v, n) { return '<div><span>' + a + '</span><strong>' + String(v).replace(/ (m²|TL)$/, '\u00a0$1') + '</strong><small>' + n + '</small></div>'; };
      if (o) { h.push(kart('Toplam inşaat', toplamYaz(o), o.toplam - o.enAz < 1 ? 'emsale giren ' + tam(o.emsal) : 'emsal dışı alan %0–%30 kullanılırsa')); h.push(o.daire ? kart(villaMi() ? 'Villa' : 'Daire', (villaMi() ? '' : '≈ ') + o.daire, 'her birine ≈ ' + tam(o.daireAlan) + ' emsal payı') : kart('Taban alanı', tam(K3.katlar[0].alan), K3.katlar.length + ' kat')); h.push(o.oto != null ? kart('Otopark ihtiyacı', '≈ ' + o.oto + ' araç', (o.esik ? 'daire büyüklüğüne bağlı; ' : '') + 'yeri çizilmedi') : kart('Bina yüksekliği', m(K3.yukseklik), K3.katlar.length + ' kat')); h.push(o.maliyet ? kart('Yaklaşık maliyet', maliyetYaz(o), 'resmî birim fiyatla, arsa ve KDV hariç') : kart('Emsal', tam(st.sonuc.emsalAlani), 'en çok kat alanı')); }
      else h = [kart('Kat alanı toplamı', tam(K3.toplamAlan), 'emsale giren'), kart('Taban alanı', tam(K3.katlar[0].alan), 'zemin'), kart('Kat', K3.katlar.length, 'planda en çok ' + pkYaz()), kart('Yükseklik', m(K3.yukseklik), 'bina')];
      e.innerHTML = st.cumle + '<div class="im-kpg">' + h.join('') + '</div>'; e.hidden = false;
    } else e.hidden = true;
    var ih = st.ihlal || [], uy = st.sonuc.uyarilar, ky = st.kUyari || [], q = '';
    if (!K3 && st.tasti) q += '<p class="im-dk no">Bina çizimi denetimden geçmedi, bu yüzden gösterilmedi. Kenar mesafelerini ya da bina oturumunu değiştirip yeniden deneyin.</p>'; else if (!K3) q += '<p class="im-dk no">Bu mesafelerle parselde bina oturacak alan kalmıyor. Kenar türlerini ve bahçe mesafelerini denetleyin.</p>';
    else if (ih.length) q += '<div class="im-dk no"><strong>Sınıra uymuyor</strong><ul>' + ih.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul></div>';
    else q += '<p class="im-dk ok">Girdiğiniz değerlere göre sınırların içinde. Ruhsat uygunluğu denetlenmedi.</p>';
    if (st.tahmin) q += '<p class="im-dk tah">Kat adedi tahmindir; plandaki kat adedini yazınca sonuç değişebilir.</p>';
    var pvs = st.g.plan || {}, elK = st.kenarlar.map(function (k, i) { return st.ozel[i] != null && st.ozel[i] < yonMes(st.sonuc.bahce, k.tur, i) - 1e-9 && k.tur !== 'bitisik' ? i + 1 : 0; }).filter(Boolean);
    if (pvs.on == null && pvs.yan == null && pvs.arka == null && !Object.keys(st.ozel).length) q += '<p class="im-dk tah">Bahçe mesafeleri yönetmelikten alındı. Plan paftasında kesik çizgiyle <strong>yapı yaklaşma sınırı</strong> çizilmişse oradaki metreler geçerlidir; <button type="button" class="im-bag2" data-git="#im-yollar [data-ym]">mesafeleri yazın</button>.</p>';
    if (elK.length) q += '<p class="im-dk tah">' + elK.join(', ') + '. kenarda yazdığınız mesafe yönetmeliğin genel değerinden küçük. Yalnız planda ya da plan notunda böyle yazıyorsa geçerlidir.</p>';
    if (uy.length) q += '<p class="im-dk tah">' + U.esc(uy[0]) + '</p>';
    var ka = uy.slice(1).concat(ky); if (ka.length) q += '<details class="im-adv"><summary>Bilmeniz gereken ' + ka.length + ' konu' + (uy.length ? ' daha' : '') + '</summary><ul class="im-notes">' + ka.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul></details>';
    if (!st.terk && num($('#im-alan').value) == null) q += '<p class="im-net">Hesap ' + m2(st.sonuc.parselAlani) + ' üzerinden yapıldı; bunun net imar parseli olduğu doğrulanmadı. Yola ya da parka terk varsa <button type="button" data-git="#im-terkd">terki yazın</button>.</p>';
    d.innerHTML = q; d.hidden = false; cubuk(K3);
    if (K3 && !st.goster3b) { st.goster3b = true; if (st.hazir && (st.gor === 'plan' || st.gor === 'harita' || !st.gor)) U.$('.subtabs[data-group="imgor"]', root)._select('kutle'); }
  }
  // Dar ekranda altta sabit özet; sayılar görünürken gizlenir
  var cb = document.createElement('div'), kpGor = false; cb.className = 'im-cubuk'; cb.hidden = true; cb.innerHTML = '<span></span><button type="button" class="btn sm" data-git="#im-kpi">Sonuç</button><button type="button" class="btn sm" data-git="#im-exp">İndir</button>'; root.appendChild(cb);
  function cubuk(K3) { cb.dataset.var = K3 ? 1 : ''; if (K3) cb.firstChild.textContent = (K3.blok > 1 ? binaAd(K3) + ' · ' : '') + K3.katlar.length + ' kat · ' + tam(K3.toplamAlan); cb.hidden = !K3 || kpGor; }
  if (window.IntersectionObserver) { var gz = new IntersectionObserver(function (L) { L.forEach(function (x) { x.target._g = x.isIntersecting; }); kpGor = !!($('#im-kpi')._g || $('#im-exp')._g || $('#im-kpi').getBoundingClientRect().bottom < 0); cb.hidden = !cb.dataset.var || kpGor; }); gz.observe($('#im-kpi')); gz.observe($('#im-exp')); }
  cb.addEventListener('click', function (e) { var b = e.target.closest('[data-git]'); if (b) git(b.dataset.git); });
  $('#im-yerb').addEventListener('click', function (e) { var b = e.target.closest('[data-yer]'); if (!b || b.dataset.yer === yer()) return; var s = $('#im-yerlesim'); s.value = b.dataset.yer; s.dispatchEvent(new Event('change', { bubbles: true })); });
  $('#im-mes').addEventListener('change', function () { st.mesafe = this.checked; if (st.sonuc) kutleCiz(); });
  $('#im-dur').addEventListener('click', function (e) { var b = e.target.closest('[data-git]'); if (b) git(b.dataset.git); });
  $('#im-bosorn').addEventListener('click', function () { $('#im-ornek').click(); });
  function adimlar() {
    var p1 = st.mode === 'dosya' ? !!st.filePts : !!st.pts, p2 = p1 && !st.cepheSor, p3 = p1 && !!(st.belge || st.elle) && !!st.sonuc && !st.hatali, sm = !p1 ? 1 : !p2 ? 2 : !p3 ? 3 : 4, T = [0, p1, p2, p3];
    U.$$('.im-kart', root).forEach(function (l) { var a = +l.dataset.a, t = T[a], n = U.$('.im-kn', l); l.classList.toggle('tamam', t); l.classList.toggle('simdi', a === sm); n.textContent = t ? '✓' : a; n.title = t ? 'Tamam' : a === sm ? 'Sıradaki adım' : 'Sırası gelmedi'; U.$('small', l).textContent = ozetK(a, t); if (a === sm) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current'); });
    $('#im-degsor').hidden = !(p1 && st.sonuc && !(st.belge || st.elle) && st.mode === 'dosya');
  }
  $('#im-degtamam').addEventListener('click', function () { st.elle = true; adimlar(); });
  ['#im-taks', '#im-kaks', '#im-kat', '#im-hmax'].forEach(function (x) { $(x).addEventListener('input', function () { st.elle = true; adimlar(); }); });

  // ---------- Kaydetme ve paylaşım: durum yalnız tarayıcıda ya da adresin # bölümünde (sunucuya gitmez) ----------
  var ALANLAR = ['il', 'w', 'd', 'pts', 'nizam', 'bolge', 'taks', 'kaks', 'kat', 'hmax', 'alan', 'kzy', 'kdy', 'yol', 'on', 'yan', 'arka', 'bod', 'bodk', 'bicim', 'dagilim', 'blok', 'daire', 'en', 'konum', 'ara', 'yerlesim', 'vtaban', 'vsira', 'terkd', 'terka', 'dalan', 'dbrut', 'harici', 'otoyer', 'koran'], KUTULAR = ['emsyok', 'asma', 'tek', 'taksacik', 'artis', 'katsay', 'bkn', 'azkat'], KY = 'topografya-imar-son';
  function durum() {
    var o = { v: 1, m: st.mode, a: {}, k: {} }; ALANLAR.forEach(function (x) { var v = $('#im-' + x).value; if (v !== '' && !(x === 'pts' && st.mode !== 'koor')) o.a[x] = v; }); KUTULAR.forEach(function (x) { if ($('#im-' + x).checked) o.k[x] = 1; });
    if (st.mode === 'dosya' && st.filePts) { o.p = st.filePts.map(function (p) { return [+p.y.toFixed(4), +p.x.toFixed(4)]; }); o.c = st.fileCrs || 'tm-turef-33'; o.b = st.bilgi; if (st.belirsiz) o.bz = st.belirsiz; }
    if (st.mode === 'koor' && st.koorCrs) o.kc = st.koorCrs;
    o.t = st.turler; o.o = st.ozel; o.y = st.yol; o.s = st.cepheSor ? 1 : 0; o.i = st.cepheI; if (st.cizKat) o.ck = st.cizKat; o.e = st.elle || st.belge ? 1 : 0; if (st.turElle) o.te = 1; if (st.tarz) o.tz = st.tarz; return o;
  }
  function durumYukle(o) {
    st.koorCrs = o && K.SYSTEMS[o.kc] ? o.kc : null; if (o && o.m !== 'dosya') st.belirsiz = null;
    if (!o || o.v !== 1 || ['dik', 'koor', 'dosya'].indexOf(o.m) < 0) throw new Error('Tanınmayan kayıt');
    ALANLAR.forEach(function (x) { var e = $('#im-' + x), v = o.a && o.a[x]; if (v != null) e.value = String(v).slice(0, 20000); else if (e.tagName !== 'SELECT' && x !== 'pts' && x !== 'w' && x !== 'd') e.value = x === 'bod' || x === 'bodk' ? '0' : ''; });
    if (!o.a || o.a.il == null || !Array.prototype.some.call($('#im-il').options, function (p) { return p.value === o.a.il; })) $('#im-il').value = '';
    if (!o.a || !o.a.otoyer) $('#im-otoyer').value = '';
    if (!o.a || !o.a.yerlesim) { $('#im-yerlesim').value = +(o.a && o.a.blok) >= 2 ? 'blok' : 'tek'; }
    KUTULAR.forEach(function (x) { $('#im-' + x).checked = !!(o.k && o.k[x]); });
    if (o.m === 'dosya') { var P = (o.p || []).slice(0, 2000).map(function (p) { return { y: +p[0], x: +p[1] }; }); if (P.length < 3 || !P.every(function (p) { return isFinite(p.y) && isFinite(p.x); }) || !K.SYSTEMS[o.c]) throw new Error('Parsel okunamadı'); st.filePts = P; st.fileCrs = o.c; st.belirsiz = o.bz === 'dilim' || o.bz === 'yerel' ? o.bz : null; ham = P.map(function (p) { return [p.y, p.x]; }); $('#im-src').value = o.c; $('#im-srcw').hidden = !o.bz || o.bz === 'yerel'; var b = o.b || {}; st.bilgi = { ada: String(b.ada || '').slice(0, 12), parsel: String(b.parsel || '').slice(0, 12), mahalle: String(b.mahalle || '').slice(0, 60), alan: +b.alan || 0, kaba: !!b.kaba }; $('#im-fnote').textContent = 'Koordinatlar ' + K.SYSTEMS[o.c].label + ' düzleminde.'; }
    U.$('.subtabs[data-group="im"]', root)._select(o.m);
    var n = o.t && o.t.length; st.turler = n && o.t.every(function (t) { return TUR.indexOf(t) >= 0; }) ? o.t.slice() : null;
    var say = function (q) { var z = {}; Object.keys(q || {}).forEach(function (k) { if (isFinite(+k) && isFinite(+q[k]) && +q[k] >= 0) z[+k] = +q[k]; }); return z; }; st.ozel = say(o.o); st.yol = say(o.y); st.cepheSor = !!o.s && o.m === 'dosya'; st.cepheI = o.i == null ? null : +o.i; st.elle = o.e !== 0; st.belge = false; st.turElle = !!o.te; st.haritaYer = null; st.cizKat = o.ck >= 1 && o.ck <= 200 ? Math.round(+o.ck) : null;
    if (o.pk > 0 && o.pk <= 200 && +o.pk > num($('#im-kat').value)) { st.cizKat = num($('#im-kat').value); $('#im-kat').value = String(Math.round(+o.pk)); } // 25.12.2026 öncesi kayıtlar: kutuda çizilen kat yazıyordu
    st.tarz = o.tz && typeof o.tz === 'object' ? { villa: String(o.tz.villa || ''), ibadet: String(o.tz.ibadet || '') } : null; hesapla();
  }
  function sakla() { if (!st.hazir || st.paylasim || (st.mode === 'dik' && !st.elle)) return; clearTimeout(st.tk); st.tk = setTimeout(function () { try { localStorage.setItem(KY, JSON.stringify(durum())); } catch (e) { /* özel pencere */ } }, 600); }
  var b64 = function (t) { return btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, b64coz = function (t) { return decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))); };
  $('#im-bag').addEventListener('click', function () { if (!st.sonuc) { U.toast('Önce bir parsel girin'); return; } var u = location.href.split('#')[0] + '#p=' + b64(JSON.stringify(durum())), e = $('#im-bagk'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { e.hidden = true; U.toast('Bağlantı kopyalandı'); }, elle); else elle(); function elle() { e.hidden = false; e.querySelector('input').value = u; e.querySelector('input').select(); } });
  $('#im-sil').addEventListener('click', function () { try { localStorage.removeItem(KY); } catch (e) { /* yok */ } this.hidden = true; $('#im-devam').hidden = true; U.toast('Tarayıcınızdaki kayıt silindi'); });
  function kayitli() { try { return JSON.parse(localStorage.getItem(KY)); } catch (e) { return null; } }
  $('#im-devam').addEventListener('click', function () { try { durumYukle(kayitli()); kartlar(); st.paylasim = false; adimlar(); this.hidden = true; } catch (e) { U.toast('Kayıt açılamadı'); } });
  $('#im-ornek').addEventListener('click', function () {
    durumYukle({ v: 1, m: 'dosya', c: 'tm-turef-36', p: [[370010, 4074820], [370034.5, 4074816], [370039, 4074850.5], [370024, 4074856], [370008, 4074853]], b: { mahalle: 'Örnek parsel (gerçek değildir)' }, a: { nizam: 'ayrik', bolge: 'konut', taks: '0,30', kaks: '1,20', kat: '4', bod: '0', bodk: '0', bicim: 'dikdortgen', dagilim: 'esit', daire: '2', konum: 'on' }, t: ['on', 'yan', 'arka', 'arka', 'yan'], i: 0 });
    U.$('.subtabs[data-group="imgor"]', root)._select('kutle'); kartlar(); U.toast('Örnek yüklendi; değerleri değiştirerek deneyin');
  });

  // ---------- Haritada 3B ----------
  var hr = null, hrKur = null, isaretler = [];
  function LL(p) { var g = K.transform(st.P.crs, 'geo-turef', { y: p[0], x: p[1] }); return [g.lon, g.lat]; }
  function haritaAc() {
    if (hr) { hr.map.resize(); haritaCiz(true); return; } if (hrKur) return;
    hrKur = window.HARITA.yukle().then(function () {
      hr = window.HARITA.create($('#im-map'), { center: [35.2, 39.1], zoom: 5, altlik: 'osm', altlikYok: ['uydu'], ilSinir: false, onBasemap: function () { st.bf = {}; cevreBinalar(); mevcutGizle(); } });
      var mp = hr.map; try { mp.dragRotate._pitchWithRotate = true; mp.dragRotate.enable(); mp.touchZoomRotate.enableRotation(); mp.touchPitch.enable(); } catch (e) { /* sürüm farkı */ }
      mp.addControl(new maplibregl.NavigationControl({ showZoom: false, visualizePitch: true }), 'top-right');
      mp.on('idle', function () { yolBul(); mevcutGizle(); });
      return hr.ready.then(function () { cevreBinalar(); haritaCiz(true); });
    }).catch(function (e) { hrKur = null; $('#im-mapn').textContent = 'Harita yüklenemedi: ' + (e.message || e); });
  }
  // Altlıkta 3B bina katmanı yoksa OpenMapTiles bina katmanından eklenir (z 15 ve üstü)
  function cevreBinalar() {
    if (!hr) return; var mp = hr.map, s = mp.getStyle(); if (!s || !s.sources || !s.sources.openmaptiles || s.layers.some(function (l) { return l.type === 'fill-extrusion' && l['source-layer'] === 'building'; })) return;
    var ilk = s.layers.filter(function (l) { return l.type === 'symbol'; })[0];
    try { mp.addLayer({ id: 'im-cevre', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 15, paint: { 'fill-extrusion-color': '#D5D3CC', 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.75 } }, ilk && ilk.id); } catch (e) { /* katman yoksa geç */ }
  }
  // Parselin üstündeki kayıtlı yapılar gizlenir; yoksa çizilen binayla iç içe görünüp sınırı aşmış izlenimi verir
  // MapLibre eski süzgeç yazımı ("$type", ["==", "alan", değer]) yeni ifadelerle karıştırılamaz
  function eskiSuzgec(f) { if (!f) return false; if (/^(all|any|none)$/.test(f[0])) return f[0] === 'none' || f.slice(1).some(eskiSuzgec); return /^(==|!=|<|<=|>|>=|in|!in|!has)$/.test(f[0]) && typeof f[1] === 'string'; }
  function mevcutGizle() {
    if (!hr || !st.P || !st.pts) return; var mp = hr.map, s; try { s = mp.getStyle(); } catch (e) { return; } if (!s || !s.layers) return;
    st.bf = st.bf || {}; var L = s.layers.filter(function (l) { return l['source-layer'] === 'building'; }), goster = $('#im-mevcut').checked, ic = null;
    if (st.P.crs && !st.cepheSor) { try { ic = I.yapilasabilirAlan(st.pts, st.pts.map(function () { return { tur: 'yan', mesafe: 1.5 }; }), 4).geometri; } catch (e) { /* çok ince parsel */ } }
    var geo = ic && ic.length ? { type: 'MultiPolygon', coordinates: ic.map(function (p) { return [p[0].map(LL)]; }) } : null, an = JSON.stringify(geo) + goster;
    L.forEach(function (l) {
      if (!st.bf[l.id]) st.bf[l.id] = { f: l.filter || null }; var b = st.bf[l.id]; if (b.an === an) return; b.an = an; var f = b.f, eski = eskiSuzgec(f);
      var y = !geo || goster ? f : ['all'].concat(f && !eski ? [f] : [], [['>', ['distance', geo], 0]]); try { mp.setFilter(l.id, y); } catch (e) { mp.setFilter(l.id, f); }
    });
    if (!geo) { $('#im-mevcutw').hidden = true; return; }
    var hb = I.icinde, var2 = false; try { (mp.querySourceFeatures('openmaptiles', { sourceLayer: 'building' }) || []).some(function (q) { var g = q.geometry; return (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []).some(function (p) { var r = p[0], c = [0, 0]; r.forEach(function (v) { c[0] += v[0] / r.length; c[1] += v[1] / r.length; }); return (var2 = r.concat([c]).some(function (v) { return geo.coordinates.some(function (h) { return hb(h[0], v); }); })); }); }); } catch (e) { /* kaynak yok */ }
    $('#im-mevcutw').hidden = !var2;
  }
  $('#im-mevcut').addEventListener('change', mevcutGizle);
  function haritaCiz(git) {
    if (!hr) return; var var1 = st.P && st.pts && st.P.crs, FC = function (f) { return { type: 'FeatureCollection', features: f }; }, bos = FC([]), PG = function (r, pr) { var c = r.map(LL); c.push(c[0]); return { type: 'Feature', properties: pr || {}, geometry: { type: 'Polygon', coordinates: [c] } }; };
    isaretler.forEach(function (m) { m.remove(); }); isaretler = [];
    $('#im-mapn').hidden = false; if (!var1) { ['im-parsel', 'im-sinir', 'im-katlar'].forEach(function (k) { hr.setData(k, bos, {}); }); $('#im-yolo').hidden = false; $('#im-yolo').textContent = 'Haritada göstermek için parseli “Dosyadan” sekmesinden yükleyin; elle girilen ölçülerin haritada yeri yoktur.'; return; }
    var par = parHalka(), n = par.length, K3 = st.cepheSor ? null : st.kutle, hx = function (c) { return 'rgb(' + c.join(',') + ')'; };
    hr.setData('im-parsel', FC([PG(par)]), { color: '#F2A900', line: '#111111', width: 2.6, fillOpacity: 0.18 });
    hr.setData('im-sinir', FC(st.cepheSor ? [] : (st.env.geometri || []).map(function (g) { return PG(g[0].slice(0, -1)); })), { color: '#F2A900', line: '#C77700', width: 2, dash: [3, 2], fillOpacity: 0.12 });
    var kf = []; if (K3) K3.katlar.forEach(function (k) { var ton = katTonu(k); (k.hucreler || k.halkalar).forEach(function (h, i) { kf.push(PG(h, { alt: k.z0 + 0.12, ust: k.z1 - 0.12, renk: hx(ton[1].map(function (v) { return Math.round(v * ((k.no + (k.hucreler ? i : 0)) % 2 ? 0.94 : 1)); })) })); }); });
    hr.setData('im-katlar', FC(kf), { fillOpacity: 0, line: 'rgba(0,0,0,0)', width: 0 });
    hr.ready.then(function () { if (!hr.map.getLayer('im-katlar-3b') && hr.map.getSource('im-katlar')) hr.map.addLayer({ id: 'im-katlar-3b', type: 'fill-extrusion', source: 'im-katlar', paint: { 'fill-extrusion-color': ['get', 'renk'], 'fill-extrusion-base': ['get', 'alt'], 'fill-extrusion-height': ['get', 'ust'], 'fill-extrusion-opacity': 0.96 } }); });
    var cev = 0, Ls = par.map(function (a, i) { var b = par[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); cev += L; return L; });
    par.forEach(function (a, i) {
      if (n > 10 && Ls[i] < cev * 0.04 && !(i === st.oni && !st.cepheSor) && !(st.yolOneri || []).slice(0, 2).some(function (z) { return z.i === i; })) return; var b = par[(i + 1) % n], e = document.createElement('button'), yl = !st.cepheSor && st.kenarlar[i].tur === 'on'; e.type = 'button'; e.className = 'im-no' + (yl ? ' yol' : ''); e.textContent = i + 1; e.dataset.i = i; e.title = (i + 1) + '. kenar: ' + (st.cepheSor ? 'yola bakıyorsa basın' : (yl ? 'yola bakıyor; işareti kaldırmak için basın' : TUR_AD[st.kenarlar[i].tur] + '. Yola bakıyorsa basın')); e.setAttribute('aria-label', e.title);
      e.addEventListener('click', function (x) { x.stopPropagation(); if (st.cepheSor) cepheYap(i); else yolYap(i, st.kenarlar[i].tur !== 'on'); });
      isaretler.push(new maplibregl.Marker({ element: e }).setLngLat(LL([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])).addTo(hr.map));
    });
    // yeni parselde haritayı parsele götür; yol seçilince eğik görünüme geç
    var yer = par[0].join(), kip = st.cepheSor ? 'plan' : '3b';
    if (git || st.haritaYer !== yer || st.haritaKip !== kip) {
      var ll = par.map(LL), b4 = [Math.min.apply(null, ll.map(function (p) { return p[0]; })), Math.min.apply(null, ll.map(function (p) { return p[1]; })), Math.max.apply(null, ll.map(function (p) { return p[0]; })), Math.max.apply(null, ll.map(function (p) { return p[1]; }))];
      var cam = hr.map.cameraForBounds([[b4[0], b4[1]], [b4[2], b4[3]]], { padding: 90, maxZoom: 18.5 }), uz = K3 ? Math.min(1.6, Math.max(0, Math.log(K3.yukseklik * 1.2 / Math.sqrt(st.sonuc.parselAlani)) / Math.LN2)) : 0;
      if (cam) hr.map.easeTo({ center: cam.center, zoom: Math.max(13, cam.zoom - 0.3 - uz), pitch: kip === 'plan' ? 0 : 58, bearing: kip === 'plan' ? 0 : onYonu() + 32, duration: st.haritaYer === yer ? 900 : 0 });
      if (st.haritaYer !== yer) { st.yolOneri = null; st.yolBakildi = false; } st.haritaYer = yer; st.haritaKip = kip;
    }
    oneriYaz(); mevcutGizle();
  }
  // Kameranın bakış yönü: ön cephenin karşısından
  function onYonu() { var P = st.pts, n = P.length, a = P[st.oni], b = P[(st.oni + 1) % n], w = I._ringArea(P) > 0 ? 1 : -1; return (Math.atan2(-(b.x - a.x) * w, (b.y - a.y) * w) * 180 / Math.PI + 360) % 360; }
  // Yol önerisi: görünen harita verisindeki yollar (OpenStreetMap)
  function yolBul() {
    if (!hr || !st.P || !st.P.crs || st.yolBakildi || hr.map.getZoom() < 14.5) return; var mp = hr.map, s = mp.getStyle(); if (!s.sources || !s.sources.openmaptiles) return;
    var P = st.pts, ll = LL([P[0].y, P[0].x]), Y = [], al = function (kat, adli) {
      (mp.querySourceFeatures('openmaptiles', { sourceLayer: kat }) || []).forEach(function (f) {
        var p = f.properties || {}; if (/path|rail|transit|ferry|aerialway|track|motorway/.test(p['class'] || '') || p.brunnel === 'tunnel') return; var g = f.geometry; (g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []).forEach(function (c) {
          if (!c.some(function (q) { return Math.abs(q[0] - ll[0]) < 0.006 && Math.abs(q[1] - ll[1]) < 0.005; })) return;
          Y.push({ cizgi: c.map(function (q) { var t = K.transform('geo-turef', st.P.crs, { lat: q[1], lon: q[0] }); return [t.y, t.x]; }), ad: adli ? p['name:tr'] || p.name || p['name:latin'] || null : null });
        });
      });
    };
    al('transportation', false); al('transportation_name', true); if (!Y.length) return;
    st.yolBakildi = true; st.yolOneri = KU.yolOner(P, Y); haritaCiz();
  }
  function oneriYaz() {
    var e = $('#im-yolo'), o = st.yolOneri; if (!st.P || !st.P.crs) return; e.hidden = true; yolOnerYaz(); U.$$('.im-no', root).forEach(function (b) { b.classList.remove('oneri'); }); if (!st.cepheSor) return;
    e.hidden = false; if (!o || !o.length) { e.innerHTML = '<strong>Hangi kenar yola bakıyor?</strong> Haritada o kenarın numarasına basın.'; return; }
    var a = o[0]; U.$$('.im-no', root).forEach(function (b) { if (+b.dataset.i === a.i) b.classList.add('oneri'); });
    e.innerHTML = '<strong>' + (a.i + 1) + '. kenar yola bakıyor gibi görünüyor</strong>' + (a.ad ? ' (' + U.esc(a.ad) + ')' : '') + ', yol ekseni yaklaşık ' + U.num(a.d, 0) + ' m ötede. <button class="btn sm" type="button" data-oner="' + a.i + '">Bu kenarı seç</button>' + (o.length > 1 && o[1].d < 30 ? '<br>' + (o[1].i + 1) + '. kenar da ' + (o[1].ad ? U.esc(o[1].ad) + ' tarafında ' : '') + 'yola yakın; seçimden sonra listeden onu da işaretleyebilirsiniz.' : '');
  }
  $('#im-yolo').addEventListener('click', function (e) { var i = e.target.dataset && e.target.dataset.oner; if (i != null) cepheYap(+i); });

  // ---------- Her yerden yapıştırma: belediye sayfasının yazısı ya da ekran görüntüsü ----------
  document.addEventListener('paste', function (e) {
    if (root.hidden || (e.target.closest && e.target.closest('input,textarea,select'))) return; var c = e.clipboardData; if (!c) return;
    var f = Array.prototype.filter.call(c.files || [], function (x) { return /^image\/|pdf$/.test(x.type); })[0]; if (f) { e.preventDefault(); pdfOku(f); $('#im-pdfo').scrollIntoView({ block: 'center' }); return; }
    var t = c.getData('text/plain'); if (!t || t.length < 40) return; if (/^\s*<\?xml|<kml/i.test(t.slice(0, 300)) || /^\s*\{\s*"type"/.test(t)) { e.preventDefault(); U.$('.subtabs[data-group="im"]', root)._select('dosya'); dosyaVeri([{ name: /<kml/i.test(t) ? 'yapistirilan.kml' : 'yapistirilan.geojson', data: new TextEncoder().encode(t) }]); return; }
    var r = KU.belgedenOku(t); if (Object.keys(r.degerler).length) { e.preventDefault(); $('#im-pdfo').hidden = false; oneriGoster(r, false); $('#im-pdfo').scrollIntoView({ block: 'center' }); }
  });

  // ---------- Yola bakan kenar ----------
  function cepheSecici(pts, kenarlar) {
    var n = pts.length, ilk = -1, h = '', isaret = I._ringArea(pts) > 0 ? 1 : -1;
    kenarlar.forEach(function (k, i) { if (k.tur === 'on' && ilk < 0) ilk = i; });
    if (st.cepheSor) h += '<option value="">Seçin</option>'; else if (ilk < 0) h += '<option value="">Yok</option>';
    pts.forEach(function (a, i) { var b = pts[(i + 1) % n]; h += '<option value="' + i + '">' + (i + 1) + '. kenar' + (st.P.yerel ? '' : ' · ' + YONLER[Math.round(((Math.atan2((b.x - a.x) * isaret, -(b.y - a.y) * isaret) * 180 / Math.PI + 360) % 360) / 45) % 8]) + ' · ' + m(Math.hypot(b.y - a.y, b.x - a.x)) + '</option>'; });
    $('#im-cephe').innerHTML = h; if (st.cepheI != null && st.cepheI < n && kenarlar[st.cepheI].tur === 'on') ilk = st.cepheI; $('#im-cephe').value = st.cepheSor || ilk < 0 ? '' : String(ilk); $('#im-cepheu').hidden = !st.cepheSor;
    yolListesi(pts, kenarlar, isaret);
    $('#im-cap').textContent = st.cepheSor ? 'Yola bakan kenarın üstüne tıklayın. Şemada yukarısı kuzeydir.' : 'Bir kenarın türünü değiştirmek için üstüne tıklayın: yol → yan → arka → bitişik.';
    var hr = $('#im-harita'); hr.hidden = !st.P.crs;
    if (st.P.crs) { var g = K.transform(st.P.crs, 'geo-turef', { y: pts.reduce(function (t, p) { return t + p.y / n; }, 0), x: pts.reduce(function (t, p) { return t + p.x / n; }, 0) }); $('#im-harita a').href = 'https://www.google.com/maps/@?api=1&map_action=map&center=' + g.lat.toFixed(6) + '%2C' + g.lon.toFixed(6) + '&zoom=19&basemap=satellite'; }
  }
  // Kenar listesi: hangi kenarlar yola bakıyor ve plandaki mesafeler. Parsel dört yanından yola bakabilir (ada parseli).
  function yonu(a, b, isaret) { return YONLER[Math.round(((Math.atan2((b.x - a.x) * isaret, -(b.y - a.y) * isaret) * 180 / Math.PI + 360) % 360) / 45) % 8]; }
  function yolListesi(pts, kenarlar, isaret) {
    var e = $('#im-yollar'), n = pts.length, odak = document.activeElement, od = odak && e.contains(odak) ? (odak.dataset.yk != null ? '[data-yk="' + odak.dataset.yk + '"]' : odak.dataset.ym != null ? '[data-ym="' + odak.dataset.ym + '"]' : null) : null;
    e.hidden = st.cepheSor; $('#im-cephet').innerHTML = st.cepheSor ? 'Yola bakan kenar (ön cephe) <b class="im-yildiz" aria-hidden="true">*</b>' : 'Ana ön cephe (bina buna göre döner)'; if (st.cepheSor) { e.innerHTML = ''; return; }
    var on = kenarlar.filter(function (k) { return k.tur === 'on'; }).length;
    e.innerHTML = '<p><strong>Yola bakan bütün kenarları işaretleyin.</strong> Paftada kesik çizgiyle yapı yaklaşma sınırı varsa mesafesini yazın; boşsa yönetmelik uygulanır.</p><div id="im-yolon"></div><div class="im-yl im-ylb"><span>Yola bakıyor</span><span>Plandaki mesafe (m)</span></div>' + kenarlar.map(function (k, i) {
      var a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b.y - a.y, b.x - a.x); if (st.brutPts && L < 0.01) return '';
      return '<div class="im-yl"><label><input type="checkbox" data-yk="' + i + '"' + (k.tur === 'on' ? ' checked' : '') + (k.tur === 'on' && on === 1 ? ' title="En az bir kenar yola bakmalı"' : '') + '> <b>' + (i + 1) + '</b> ' + (st.P.yerel ? '' : yonu(a, b, isaret) + ' · ') + U.num(L, 1) + ' m</label>' + (k.tur === 'bitisik' ? '<span class="im-ylk">bitişik</span>' : '<input data-ym="' + i + '" inputmode="decimal" value="' + (st.ozel[i] != null ? String(st.ozel[i]).replace('.', ',') : '') + '" placeholder="' + (k.mesafe == null ? '' : U.num(k.mesafe, 2)) + '" aria-label="' + (i + 1) + '. kenarda plandaki mesafe (m)">') + '</div>';
    }).join('');
    yolOnerYaz(); if (od) { var y = $('#im-yollar ' + od); if (y) y.focus({ preventScroll: true }); }
  }
  function yolOnerYaz() {
    var e = $('#im-yolon'); if (!e || st.cepheSor) return; var d = (st.yolOneri || []).filter(function (x) { return x.i < st.turler.length && st.turler[x.i] !== 'on' && x.d < 40; }).map(function (x) { return x.i; }).sort(function (p, q) { return p - q; });
    e.innerHTML = d.length ? '<p class="im-uyar">Haritaya göre ' + d.map(function (i) { return i + 1; }).join(', ') + '. kenar' + (d.length > 1 ? 'lar' : '') + ' da yola bakıyor gibi. <button type="button" class="btn sm" data-yon="' + d.join() + '">İşaretle</button></p>' : '';
  }
  // iki yanı yola bakan kısa köşe kırığı (pah) da yol kenarıdır
  function pahEkle() { var P = st.pts, n = P.length, L = function (i) { var a = P[i], b = P[(i + 1) % n]; return Math.hypot(b.y - a.y, b.x - a.x); }; st.turler.forEach(function (t, i) { var o = (i + n - 1) % n, z = (i + 1) % n; if (t !== 'on' && st.turler[o] === 'on' && st.turler[z] === 'on' && L(i) < 15 && L(i) < 0.3 * Math.min(L(o), L(z))) st.turler[i] = 'on'; }); }
  function yolBoy(i) { var a = st.pts[i], b = st.pts[(i + 1) % st.pts.length]; return Math.hypot(b.y - a.y, b.x - a.x); }
  function yolYap(i, ac) {
    if (!st.turler || st.cepheSor) return;
    if (!ac && st.turler.filter(function (t) { return t === 'on'; }).length < 2) { U.toast('En az bir kenar yola bakmalı'); hesapla(); return; }
    var ana = st.cepheI != null && st.turler[st.cepheI] === 'on' ? st.cepheI : st.turler.indexOf('on');
    if (ac) { st.turler[i] = 'on'; pahEkle(); } else { if (i === ana) { st.cepheI = ana = st.turler.map(function (t, j) { return t === 'on' && j !== i ? j : -1; }).filter(function (j) { return j >= 0; }).sort(function (p, q) { return yolBoy(q) - yolBoy(p); })[0]; } var T = KU.cepheyeGoreTurler(st.pts, ana, $('#im-nizam').value); st.turler[i] = T[i] === 'on' ? 'yan' : T[i]; }
    hesapla();
  }
  $('#im-yollar').addEventListener('change', function (e) {
    var t = e.target; if (t.dataset.yk != null) yolYap(+t.dataset.yk, t.checked);
    if (t.dataset.ym != null) { var v = num(t.value); if (v == null) delete st.ozel[+t.dataset.ym]; else if (v >= 0) st.ozel[+t.dataset.ym] = v; else U.toast('Mesafe için sıfır ya da pozitif bir sayı yazın'); hesapla(); }
  });
  $('#im-yollar').addEventListener('click', function (e) { var b = e.target.closest('[data-yon]'); if (!b) return; b.dataset.yon.split(',').forEach(function (i) { st.turler[+i] = 'on'; }); pahEkle(); hesapla(); });
  $('#im-cephe').addEventListener('change', function (e) { if (e.target.value !== '' && st.pts) cepheYap(+e.target.value); });
  function cepheYap(i) { var il = st.cepheSor, coklu = !il && st.turler && st.turler.filter(function (t) { return t === 'on'; }).length > 1; if (coklu) { st.cepheI = i; st.turler[i] = 'on'; pahEkle(); hesapla(); return; } st.cepheI = i; st.turElle = false; st.turler = KU.cepheyeGoreTurler(st.pts, i, $('#im-nizam').value); st.ozel = {}; st.yol = {}; st.cepheSor = false; hesapla(); if (il) { kartlar(); if (st.mode === 'dosya' && window.innerWidth > 880) $('#im-yollar').closest('details').open = true; } }

  // nizam değişince yan kenarlar bitişik ya da yan olur (kullanıcının elle seçtiği ön ve arka korunur)
  function nizamDegisti() {
    if (!st.turler) return; var b = $('#im-nizam').value === 'bitisik', degisti = false;
    st.turler = st.turler.map(function (t) { var y = b && t === 'yan' ? 'bitisik' : !b && t === 'bitisik' ? 'yan' : t; if (y !== t) degisti = true; return y; });
    if (degisti) st.ozel = {};
  }

  // ---------- 3B kütle ----------
  function daireSayisi() { var n = num($('#im-daire').value); return konutVar() && !villaMi() && n >= 1 && n <= 30 ? Math.round(n) : 0; }
  // Ticaret + konut alanında konut payı: yazılan oran, yoksa %30 (Mekânsal Planlar Yapım Yönetmeliği md. 21/10)
  function karmaMi() { return kul().tur === 'karma'; }
  function konutOrani() { var v = num($('#im-koran').value); if (v > 1) v /= 100; return v > 0 && v <= 1 ? v : 0.30; }
  // o kat konut mu: karma alanda KU.konutKatlari belirler, zemininde ticaret olabilen konutta zemin dışı, konutta hepsi
  function konutMu(k) { return konutVar() && (villaMi() || (k.konut != null ? k.konut : k.no > 0 || kul().tur === 'konut')); }
  function konutVar() { return ['konut', 'konut-zt', 'karma'].indexOf(kul().tur) >= 0; }
  // seçilen cepheye paralel bina sığmazsa denenecek yönler: önce yola bakan, sonra en uzun kenarlar
  function yonAdaylari(oi) { var P = st.pts, n = P.length; return P.map(function (a, i) { var b = P[(i + 1) % n]; return { i: i, L: Math.hypot(b.y - a.y, b.x - a.x) + (st.turler[i] === 'on' ? 1e6 : 0), k: [[a.y, a.x], [b.y, b.x]] }; }).filter(function (x) { return x.i !== oi && x.L > 3; }).sort(function (p, q) { return q.L - p.L; }).slice(0, 4).map(function (x) { return x.k; }); }
  function kutleKur() {
    $('#im-dairew').hidden = !konutVar();
    var r = st.sonuc, P = st.pts, n = P.length, oi = st.olc.cepheKenari; st.kutle = null;
    if (oi == null) { oi = 0; st.kenarlar.some(function (k, i) { if (k.tur === 'on') { oi = i; return true; } return false; }); }
    if (st.cepheI != null && st.cepheI < n && st.turler[st.cepheI] === 'on' && st.mode === 'dosya') oi = st.cepheI; // kullanıcının seçtiği cephe
    st.oni = oi;
    if (st.emsalSor && !st.cepheSor) { $('#im-dairew').hidden = true; $('#im-kozet').innerHTML = ''; $('#im-kmln').hidden = true; $('#im-katsw').hidden = true; yerlesim(r); programYaz(); kutleCiz(); return; }
    if (st.cepheSor) { $('#im-dairew').hidden = true; $('#im-kozet').innerHTML = '<p class="im-uyar">Binanın yerleşebilmesi için önce yola bakan kenarı seçin.</p>'; $('#im-kmln').hidden = !!st.P.crs; programYaz(); kutleCiz(); return; }
    var a = P[oi], b = P[(oi + 1) % n];
    var vl = yerlesim(r); st.cok = vl; ['bicim', 'dagilim'].forEach(function (x) { $('#im-' + x + 'w').hidden = !!vl; }); if (villaMi()) $('#im-dairew').hidden = true;
    var nb = vl ? vl.n : 1, araV = I.binalarArasi(r.kendiKat, r.gorunurYukseklik, r.kr || st.kural), ara = num($('#im-ara').value), en = num($('#im-en').value);
    $('#im-araw').hidden = nb < 2 && !vl; $('#im-konumw').hidden = nb > 1; $('#im-ara').placeholder = U.num(araV, 2) + ' (' + md('ara', '/2') + ')'; st.araV = araV; st.ara = ara >= 0 && ara != null ? ara : araV; st.nb = nb;
    st.kutle = KU.kur({ blok: nb, ara: st.ara, araSira: vl ? vl.sira : 0, en: en > 0 ? en : 0, konum: $('#im-konum').value, geometri: st.env.geometri, taban: vl ? vl.n * vl.taban : r.tabanAlani, emsal: vl ? vl.n * vl.taban * r.katAdedi : r.emsalAlani, kat: r.katAdedi, yukseklikler: r.katlar.katlar, on: [[a.y, a.x], [b.y, b.x]], bitisik: st.kenarlar.filter(function (k) { return k.tur === 'bitisik'; }).length > 1, tamEn: st.kenarlar.some(function (k) { return k.tur === 'bitisik'; }), bicim: vl ? 'dikdortgen' : $('#im-bicim').value, dagilim: vl ? 'esit' : $('#im-dagilim').value, ikiz: yer() === 'ikiz', daire: yer() === 'ikiz' ? 2 : daireSayisi(), zeminBolme: kul().tur === 'konut' || yer() === 'ikiz', konutSec: karmaMi() && !villaMi() ? function (K) { return KU.konutKatlari(K, konutOrani()); } : null, onAday: yonAdaylari(oi) });
    // değişmez denetim: hiçbir kat yapı yaklaşma sınırının dışına çıkamaz
    if (st.kutle) { var ts = 0, gor = []; st.kutle.katlar.forEach(function (k) { if (gor.indexOf(k.halkalar) >= 0) return; gor.push(k.halkalar); try { ts = Math.max(ts, I.tasma(k.halkalar, st.env.geometri)); } catch (e) { /* poligon kitaplığı: aşağıdaki sınama yeter */ } }); if (!(ts < 0.05)) { st.kutle = null; st.tasti = true; } else st.tasti = false; }
    kutleOzet(); programYaz(); kutleCiz(); planBina(); daireYaz();
  }
  // Birden çok bina: tek motor. Sayı, taban ve kat kullanıcıdan; boşsa öneri. Toplamlar emsali ve taban alanı sınırını aşmaz.
  function yer() { return $('#im-yerlesim').value; }
  function villaMi() { return yer() === 'villa' || yer() === 'ikiz'; }
  function planKati() { return st.planKat || 0; }
  // çizilebilecek en çok kat: planın katı; kat emsalden tahmin edildiyse üst sınır bilinmediği için daha geniş
  function ustKat() { var p = st.planKat || 1; p = st.tahmin && !(num($('#im-hmax').value) > 0) ? Math.max(p + 3, 2 * p) : p; return kul().id === 'ibadet' ? 1 : kul().id === 'akaryakit' ? Math.min(2, p) : p; }
  function pkYaz() { return planKati() + (st.tahmin ? ' (tahmin)' : ''); }
  function yerlesim(r) {
    var kv = konutVar(); U.$$('#im-yerlesim option', root).forEach(function (o) { o.disabled = !kv && (o.value === 'villa' || o.value === 'ikiz'); });
    if (villaMi() && !kv) $('#im-yerlesim').value = 'tek';
    var y = yer(), cok = y !== 'tek', v = villaMi(), pk = planKati(), not = $('#im-yernot'), vk = $('#im-vkat'); $('#im-blokw').hidden = $('#im-cokw').hidden = !cok;
    if (document.activeElement !== vk) vk.value = String(r.katAdedi);
    not.hidden = cok || r.parselAlani < 2000; not.textContent = not.hidden ? '' : 'Parsel büyük; birden çok blok' + (kv ? ' ya da villa' : '') + ' olarak da deneyebilirsiniz.' + (pk > 3 ? ' Plandan az katlı yapı için idarenin uygun görmesi ya da planda hüküm gerekir.' : '');
    if (!cok) return null;
    var top = Math.min(r.tabanAlani, r.emsalAlani / r.katAdedi), t = num($('#im-vtaban').value), n = num($('#im-blok').value), s = num($('#im-vsira').value), bir = y === 'ikiz' ? 200 : y === 'villa' ? 100 : 400, istT = t > 0 ? t : null, istN = n >= 1 ? Math.min(200, Math.round(n)) : null, kucul = false;
    if (istN && !istT) { t = v ? Math.min(bir, top / istN) : top / istN; }
    else if (istN) { t = Math.min(istT, top / istN); kucul = t < istT - 0.05; }
    else if (istT) { t = Math.min(istT, top); kucul = t < istT - 0.05; }
    else if (v) t = Math.min(bir, top); else { n = Math.max(2, Math.min(200, Math.round(top / bir))); t = top / n; istN = n; }
    n = istN || Math.max(1, Math.min(200, Math.floor(top / t + 1e-9)));
    $('#im-vtaban').placeholder = U.num(t, 0); $('#im-vsira').placeholder = v ? '10' : 'en az';
    return { tur: y, taban: t, n: n, sira: s != null && s >= 0 ? s : v ? 10 : 0, otoSayi: !(num($('#im-blok').value) >= 1), kucul: kucul };
  }
  function bozuk() { // okunamayan seçim kutuları: varsayılan kullanılır, kullanıcıya söylenir
    var u = [], b = function (id, ad, ok, son) { var e = $('#im-' + id); if (!e.value.trim() || (e.closest('[hidden]') && id !== 'en')) return; var v = num(e.value); if (!(v != null && ok(v))) u.push(ad + ' “' + e.value.trim() + '” kullanılamadı; ' + (son || 'otomatik değer alındı') + '.'); };
    b('blok', 'Bina sayısı', function (v) { return v >= 1 && v <= 200; }); b('vtaban', 'Bir binanın tabanı', function (v) { return v > 0; }); b('vsira', 'Sıralar arası', function (v) { return v >= 0; }); b('ara', 'Binalar arası', function (v) { return v >= 0; }); b('en', 'Bina cephesi', function (v) { return v > 0; }); b('daire', 'Katta daire', function (v) { return v >= 1 && v <= 30; }, 'katta 1–30 daire çizilebilir'); return u;
  }
  function yerlesimSec(v, kat) {
    $('#im-yerlesim').value = v; $('#im-vkat').blur();
    if (kat == null) ['blok', 'vtaban', 'vsira'].forEach(function (x) { $('#im-' + x).value = ''; });
    st.cizKat = kat; hesapla();
  }
  // Otopark, sığınak, toplam inşaat ve maliyet tahmini: öteki araçların motorlarıyla, çizilen binaya göre
  function program(K3, r) {
    var P = window.TA.P, S = window.TA.S, M = window.TA.M, tur = kul().tur, id = kul().id, v = villaMi(), kat = K3.katlar.length, tic = 0, kon = 0;
    if (konutVar()) { K3.katlar.forEach(function (k) { if (!konutMu(k)) tic += k.alan; else kon += k.alan; }); } else tic = K3.toplamAlan;
    var o = { konut: kon, ticaret: konutVar() ? tic : 0, bir: 0, emsal: K3.toplamAlan, daire: 0 }, sat = [], ort = num($('#im-dalan').value), dn = daireSayisi(), kk = K3.katlar.filter(konutMu).length;
    if (!(ort >= 20)) ort = 120;
    if (kon > 0) { o.daire = yer() === 'ikiz' ? 2 * K3.blok : v ? K3.blok : 0; if (!o.daire) { var ka = kon / K3.blok / kk, kd = dn || Math.max(1, Math.round(ka / ort)); o.daire = kd * kk * K3.blok; o.kattaDaire = kd; } o.daireAlan = Math.round(kon / o.daire * 100) / 100; o.daireKaynak = v ? '' : (K3.blok > 1 ? 'her binada ' : '') + 'katta ' + o.kattaDaire + (dn ? '' : ' daire varsayıldı (ortalama ' + U.num(ort, 0) + ' m²)') + (karmaMi() ? '; konut payı %' + U.num(konutOrani() * 100, 0) + (num($('#im-koran').value) > 0 ? '' : ' varsayıldı') : ''); var db = num($('#im-dbrut').value); o.brut = db >= 20 && db <= 2000 ? db : null; sat.push({ id: 'mesken', liste: [{ adet: o.daire, deger: o.brut || o.daireAlan }] }); }
    var OT = { ticaret: 'dukkan', toptan: 'sanayi', sanayi: 'sanayi', ksanayi: 'kucuksanayi', imalat: 'sanayi', depo: 'sanayi', resmi: 'kamu', belediye: 'kamu', egitim: 'ilkorta', ibadet: 'ibadet' }[id], bb = OT || (konutVar() && tic > 0 ? 'dukkan' : null), isy = tur === 'ticaret' || konutVar();
    if (tic > 0 && bb) sat.push(P.BY_ID[bb].tur === 'bbAlan' ? { id: bb, liste: [{ adet: K3.blok, deger: Math.round(tic / K3.blok * 100) / 100 }] } : { id: bb, miktar: tic });
    o.sat = sat; o.kullanim = tic > 0 && bb ? P.BY_ID[bb].ad : null;
    var onB = 0; st.kenarlar.forEach(function (k, i) { if (k.tur !== 'on') return; var a = st.pts[i], b = st.pts[(i + 1) % st.pts.length]; onB += Math.hypot(b.y - a.y, b.x - a.x) * k.mesafe; });
    o.acik = Math.max(0, r.parselAlani - K3.katlar[0].alan - (v ? 0 : onB)); /* ön bahçe otopark sayılmaz (Otopark Yön. md. 5/1) */ var tam = kon > 0 ? !(tic > 0) || !!bb : !!bb;
    if (sat.length && tam) { var h = P.hesapla({ satirlar: sat }); o.oto = h.otopark; o.otoAlan = h.otoparkAlani; o.elektrikli = h.elektrikli; if (o.daire && !o.brut) o.esik = P.MESKEN.map(function (x) { return [x.ad.split(':')[0], P.hesapla({ satirlar: [{ id: 'mesken', liste: [{ adet: o.daire, deger: x.alt + 1 }] }].concat(sat.slice(1)) }).otopark]; }); }
    var y = $('#im-otoyer').value; o.yer = o.oto ? y || (v ? 'acik' : o.otoAlan > 0.5 * o.acik ? 'bodrum' : 'acik') : null;
    try {
      var bas = Math.round(o.daire / K3.blok), sg = kon > 0 && tic > 0 ? { tur: 'karma', konut: { o3: bas }, konutDisiAlan: K3.toplamAlan / K3.blok, konutDisiNet: tic / K3.blok } : kon > 0 ? { tur: 'konut', konut: { o3: bas } } : isy ? { tur: 'konutDisi', konutDisiAlan: tic / K3.blok } : null;
      o.sg = sg; if (sg) { var q = S.hesapla(sg); o.siginak = q.zorunlu ? q.netAlan * K3.blok : 0; o.siginakMadde = q.madde; }
    } catch (e) { /* bu kullanımda sığınak tahmini yok */ }
    var hz = num($('#im-harici').value); if (hz == null || !(hz >= 0)) hz = 30; o.hariciOran = Math.min(30, hz); o.harici = o.emsal * o.hariciOran / 100;
    o.bodrumAlan = (o.yer === 'bodrum' ? o.otoAlan : 0) + (o.siginak || 0); o.bodrumKat = o.yer === 'bodrum' ? Math.ceil(o.bodrumAlan / K3.katlar[0].alan - 1e-9) : o.siginak > 0 ? 1 : 0; o.yapiY = K3.yukseklik + 3 * o.bodrumKat; /* yapı yüksekliği bodrumları da içerir (PAİY md. 4) */
    o.toplam = o.emsal + o.harici + o.bodrumAlan; o.enAz = $('#im-harici').value.trim() ? o.toplam : o.emsal + o.bodrumAlan; /* oran yazılmadıysa %0–%30 senaryosu */
    try { if (kon > 0 || isy) { var mus = v || (o.daire === 1 && !(tic > 0)); o.mustakil = mus; o.sinif = mus ? M.oner('mustakil', { bbAlan: o.toplam / o.daire }) : M.oner(kon > 0 ? 'konut' : 'is', { kat: kat, yukseklik: o.yapiY }); var ml = M.hesapla([{ kod: o.sinif, alan: o.toplam }]); o.maliyet = ml.toplam; o.maliyetAz = M.hesapla([{ kod: o.sinif, alan: o.enAz }]).toplam; o.birim = ml.ortalama; o.yil = M.YIL; } } catch (e) { /* sınıf bulunamadı */ }
    return o;
  }
  // Yapılamayacak kadar ince ya da küçük bina
  function yapiUyari(K3) { var k = K3.katlar[0], u = [], n = K3.katlar.length, e = k.en > 0 ? Math.min(k.en, k.boy) : 0, t = k.alan / K3.blok; if (!e || incecik(K3)) return u; if (villaMi()) { if (t / (yer() === 'ikiz' ? 2 : 1) < 45) u.push('Bir villanın tabanı ' + tam(t / (yer() === 'ikiz' ? 2 : 1)) + '; rahat bir plan için küçük.'); return u; } if (e < 7 && n >= 3) u.push('Bina ' + m(e) + ' genişliğinde; merdiven ve asansörle birlikte kullanışlı plan çıkmayabilir.'); if (K3.yukseklik / e > 6) u.push('Bina ince ve yüksek (yükseklik, genişliğin ' + U.num(K3.yukseklik / e, 1) + ' katı); taşıyıcı sistem ve maliyet açısından zorlayıcıdır.'); if (n >= 6 && t < 150) u.push('Bir katı ' + tam(t) + '; ' + n + ' katlı binada merdiven, asansör ve kaçış yolu alanın büyük bölümünü alır.'); if (konutVar() && e > 20) u.push('Binanın kısa kenarı ' + m(e) + '; ortada kalan odalar pencere alamayabilir, iç avlu ya da ışıklık gerekebilir.'); return u; }
  function incecik(K3) { var k = K3 && K3.katlar[0]; return !!k && ((k.en > 0 && Math.min(k.en, k.boy) < 4) || k.alan / K3.blok < 30); }
  // Öteki araçlara taşınacak değerler
  function aktarim() {
    var K3 = st.kutle, r = st.sonuc, o = st.prog, k0 = K3.katlar[0], t = function (v, h) { return U.num(v, h == null ? 2 : h).replace(/\./g, ''); }, A = {}, B = st.bilgi, not = {};
    var ad = (st.mode === 'dosya' && B && B.ada ? B.ada + ' ada ' + B.parsel + ' parsel, ' : '') + (K3.blok > 1 ? binaAd(K3) + ', ' : '') + K3.katlar.length + ' kat' + (st.tahmin ? ' (tahmin)' : '');
    if (o) {
      if (o.sat && o.sat.length) A.otopark = { s: o.sat.map(function (x) { return x.liste ? { id: x.id, liste: x.liste.map(function (l) { return l.adet + ' x ' + t(l.deger); }).join('; ') } : { id: x.id, miktar: t(x.miktar) }; }), kaks: num($('#im-kaks').value) > 0 ? $('#im-kaks').value : '' };
      if (o.sg) { A.siginak = { tur: o.sg.tur, o3: o.sg.konut ? o.sg.konut.o3 : null, alan: o.sg.konutDisiAlan ? t(o.sg.konutDisiAlan) : null, kdnet: o.sg.konutDisiNet ? t(o.sg.konutDisiNet) : null }; not.siginak = (K3.blok > 1 ? 'Değerler bir bina içindir; her bina ayrı hesaplanır. ' : '') + (o.sg.konut ? 'Daireler üç ve daha çok odalı sayıldı.' : ''); }
      if (o.sinif) { A.maliyet = { tur: o.mustakil ? 'mustakil' : o.konut > 0 ? 'konut' : 'is', kat: K3.katlar.length, y: t(o.yapiY), bb: o.mustakil ? t(o.toplam / o.daire) : '', alan: t(o.toplam) }; not.maliyet = 'Toplam inşaat alanı tahmindir.'; }
      if (o.daire) { A.donati = { n: String(Math.max(1, Math.round(o.daire * 3.08))) }; not.donati = 'Nüfus: ' + o.daire + (villaMi() ? ' villa' : ' daire') + ' × 3,08 kişi (TÜİK 2025 Türkiye ortalaması).'; }
    }
    A.kot = { L: k0.en > 0 ? t(k0.en) : t(st.olc.cephe || 0), on: t(r.bahce.on), kb: st.turler.filter(function (x) { return x === 'on'; }).length > 1 && st.olc.cepheOlcut !== 'tek' }; not.kot = 'Yol ve köşe kotları örnektir; kendi kotlarınızı yazın.';
    if (st.P.crs) A.golge = { crs: st.P.crs, y: t(K3.yukseklik), b: k0.halkalar.map(function (h) { return h.map(function (p) { return [+p[0].toFixed(2), +p[1].toFixed(2)]; }); }) };
    else if (k0.en > 0) { A.golge = { w: t(k0.en), d: t(k0.boy), y: t(K3.yukseklik) }; not.golge = 'Parselin yeri bilinmediği için enlem, boylam ve yönü siz yazın.' + (K3.blok > 1 ? ' Yalnız bir bina taşındı.' : ''); }
    A.parsel = { p: st.pts.map(function (p, i) { return (i + 1) + '  ' + p.y.toFixed(3) + '  ' + p.x.toFixed(3); }).join('\n'), a: t(r.parselAlani / Math.max(2, villaMi() && o ? o.daire : 2)) };
    return { A: A, ad: ad, not: not };
  }
  function aktarYaz() {
    var x = null, geri = ''; try { x = aktarim(); geri = '#p=' + b64(JSON.stringify(durum())); } catch (e) { if (window.console) console.warn(e); }
    U.$$('#im-aktar a', root).forEach(function (a) { var k = a.dataset.ak, d = x && x.A[k], u = a.getAttribute('href').split('#')[0]; a.classList.toggle('im-bos', !!st.sonuc && !d); a.title = st.sonuc && !d ? 'Bu kullanım için değer taşınamıyor; araç örnek değerle açılır.' : ''; a.setAttribute('href', d ? u + '#aktar=' + b64(JSON.stringify({ h: k, d: d, ad: x.ad, not: x.not[k] || '', geri: geri.length < 12000 ? geri : '' })) : u); });
  }
  $('#im-aktar').addEventListener('pointerdown', aktarYaz); $('#im-aktar').addEventListener('focusin', aktarYaz); $('#im-aktar').addEventListener('click', aktarYaz, true);
  function tam(v) { return U.num(v, 0) + ' m²'; }
  // iki anlamlı basamak: tahmin olduğundan daha kesin görünmesin
  function milyon(v) { var x = v / 1e6, k = Math.pow(10, Math.max(0, Math.floor(Math.log(x) / Math.LN10) - 1)); return x < 10 ? U.num(x, 1) + ' milyon TL' : x >= 1000 ? U.num(Math.round(x / k) * k / 1000, 1) + ' milyar TL' : U.num(Math.round(x / k) * k, 0) + ' milyon TL'; }
  function toplamYaz(o) { return o.toplam - o.enAz < 1 ? '≈ ' + tam(o.toplam) : U.num(o.enAz, 0) + '–' + tam(o.toplam); }
  function maliyetYaz(o) { var a = milyon(o.maliyetAz), b = milyon(o.maliyet), k = a.replace(/^\S+ /, ''); return a === b ? '≈ ' + b : '≈ ' + (b.slice(-k.length) === k ? a.slice(0, -k.length - 1) : a) + '–' + b; }
  function programYaz() {
    var K3 = st.kutle, r = st.sonuc, e = $('#im-prog'); st.prog = null; $('#im-devami').hidden = !K3 || st.cepheSor; if (!K3 || !r || st.cepheSor || incecik(K3)) { e.hidden = true; return; }
    var o = st.prog = program(K3, r), s = [], n = [], da = $('#im-dalan').value.trim(), hr = $('#im-harici').value.trim(); if (da && !(num(da) >= 20) && o.daireKaynak && !daireSayisi()) n.push('Ortalama daire “' + da + '” kullanılamadı (en az 20 m²); 120 m² alındı.'); if (hr && !(num(hr) >= 0 && num(hr) <= 30)) n.push('Emsal dışı oran “' + hr + '” kullanılamadı; yönetmeliğin üst sınırı olan %30 alındı.'); e.hidden = false; $('#im-dalanw').hidden = !(o.konut > 0) || villaMi() || !!daireSayisi();
    if (o.daire) s.push([villaMi() ? 'Villa sayısı' : 'Daire sayısı', o.daire + ' adet', (o.daireKaynak ? o.daireKaynak + '; ' : '') + 'her birine yaklaşık ' + tam(o.daireAlan) + ' emsal alanı düşer; dairenin brüt alanı projeyle belli olur']);
    if (o.oto != null) { s.push(['Otopark ihtiyacı', o.oto + ' araç', 'Otopark Yönetmeliği Ek-1' + (o.elektrikli ? '; en az ' + o.elektrikli + ' tanesi elektrikli araç için' : '') + (o.kullanim ? '; ' + (o.konut > 0 ? 'ticaret kısmı' : 'kullanım') + ' “' + o.kullanim + '” sayıldı' : '')]);
      s.push(['Otoparkın kapladığı alan', 'en az ' + tam(o.otoAlan), o.yer === 'acik' ? 'bahçede; ' + (villaMi() ? 'bina' : 'bina ve ön bahçe') + ' dışında kalan alanın %' + U.num(o.otoAlan / o.acik * 100, 0) + ' kadarı' : 'bodrumda; sığınakla birlikte binanın altında yaklaşık ' + o.bodrumKat + ' bodrum kat']);
      if (o.yer === 'acik' && o.otoAlan > 0.5 * o.acik) n.push('Otopark, kullanılabilir bahçenin yarısından çoğunu kaplıyor. Ağaç, bahçe ve yollarla birlikte sığmayabilir; bodrum otoparkı gerekebilir.');
      if (o.bodrumKat > 3) n.push('Bodrum kat sayısı yüksek çıktı. Bodrum, bina dışına da uzatılabiliyorsa azalır; daha az daire ya da daha geniş taban deneyin.');
      if (o.konut > 0 && !villaMi() && o.daireAlan >= 100 && o.daireAlan < 200) { /* eşik tablosu aşağıda */ }
      if (o.kullanim === 'Dükkân' || (o.ticaret > 0 && /dükkan|dükkân|ticaret/i.test(o.kullanim || ''))) n.push('Her binada tek dükkân sayıldı; dükkânlar bölünürse her biri için en az 1 araç yeri gerekir.');
      if (kul().id === 'egitim') n.push('Otopark sayısı ilk ve ortaöğretim okuluna göredir; kreş ve üniversitede farklıdır.');
      n.push('Otopark yerleri ve giriş rampası çizilmedi.');
    } else n.push('Bu kullanımın alt türü seçilmeden otopark sayısı hesaplanamaz; otopark aracında türü seçin.');
    if (o.siginak != null) { s.push(['Sığınak', o.siginak > 0 ? 'yaklaşık ' + tam(o.siginak) + ' (net)' : 'aranmaz', 'Sığınak Yönetmeliği md. ' + o.siginakMadde + (o.siginak > 0 ? (o.daire ? '; daireler üç ve daha çok odalı sayıldı' : '') + '; tuvalet, mutfak nişi ve duvarlar hariç' : '')]); var bd = o.daire / K3.blok; if (!villaMi() && o.daire && bd >= 8 && bd < 10 && !(o.siginak > 0)) n.push('Bir binada 10 daireye ulaşılırsa sığınak zorunlu olur.'); }
    else s.push(['Sığınak', 'hesaplanmadı', 'bu kullanım için Sığınak hesabı aracına bakın']);
    s.push(['Emsale giren alan', tam(o.emsal), 'çizilen bina']); s.push(['Emsal harici alan', (o.hariciOran >= 30 ? 'en çok ' : '') + tam(o.harici), 'balkon, merdiven, tesisat gibi (emsalin %' + U.num(o.hariciOran, 0) + '; PAİY md. 5/8, 22)']);
    if (o.bodrumAlan > 0) s.push([o.yer === 'bodrum' ? 'Bodrum otoparkı ve sığınak' : 'Sığınak alanı', tam(o.bodrumAlan), '%30 sınırına girmez (PAİY md. 5/8)']);
    s.push(['Toplam inşaat alanı', toplamYaz(o), o.toplam - o.enAz < 1 ? 'yukarıdaki alanların toplamı' : 'üst değer, emsal harici %30’un tamamı kullanılırsa; bir hesap senaryosudur, kazanılmış hak değildir', 1]);
    if (o.maliyet) { s.push(['Resmî birim maliyete göre yaklaşık maliyet', maliyetYaz(o), o.yil + ' yapı yaklaşık birim maliyeti ' + U.num(o.birim, 0) + ' TL/m² (sınıf ' + o.sinif + '); KDV, arsa, çevre düzenlemesi ve altyapı hariç', 1]); n.unshift('Maliyet, Bakanlığın yıllık birim fiyatıyla bulunur; müteahhit teklifi ya da satış değeri değildir, gerçek maliyet farklı olabilir.'); }
    else n.push('Bu kullanımda yapı sınıfı ayrıntıya bağlıdır; maliyet aracında seçin.');
    var kz = K3.katlar.filter(function (k) { return konutMu(k) && k.no > 0; }).length * (o.kattaDaire || 0); if (kz > 20 && K3.katlar.length < 10) n.push('Bir binada zemin kat üzerinde 20’den fazla konut var; en az 2 asansör gerekir (PAİY md. 34/4).');
    n.push('İtfaiye yaklaşımı, yangın merdiveni ve kaçış yolları denetlenmedi; Binaların Yangından Korunması Hakkında Yönetmelik’e göre ayrıca bakılmalıdır.');
    aktarYaz();
    var es = o.esik ? '<div class="im-esik"><p><strong>Otopark sayısı dairenin brüt alanına göre değişir</strong> (Otopark Yönetmeliği md. 8/3, Ek-1). ' + o.daire + (villaMi() ? ' villa' : ' daire') + ' için:</p><table class="t"><tbody>' + o.esik.map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num">' + x[1] + ' araç</td></tr>'; }).join('') + '</tbody></table><p class="hint">Dairenin brüt alanını biliyorsanız “Varsayımları değiştir” bölümüne yazın.</p></div>' : '';
    $('#im-progout').innerHTML = '<div class="scroll"><table class="t"><tbody>' + s.map(function (x) { return '<tr' + (x[3] ? ' class="hl"' : '') + '><td>' + (x[3] ? '<strong>' + x[0] + '</strong>' : x[0]) + '<span class="sub">' + U.esc(x[2]) + '</span></td><td class="num">' + (x[3] ? '<strong>' + x[1] + '</strong>' : x[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>' + es + (n.length ? '<ul class="im-notes">' + n.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>' : '');
  }
  // Yerleşimin sınırlara göre denetimi
  // çizilen binaların birbirine gerçek en kısa uzaklığı
  function enYakin(H) {
    var e = Infinity, nd = function (p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    for (var i = 0; i < H.length; i++) for (var j = 0; j < H.length; j++) if (i !== j) H[i].forEach(function (p) { H[j].forEach(function (a, k) { var d = nd(p, a, H[j][(k + 1) % H[j].length]); if (d < e) e = d; }); });
    return e;
  }
  function yerDenetim(K3, r) {
    var gy = K3.blok > 1 ? enYakin(K3.katlar[0].halkalar) : 0;
    var pk = planKati(), sat = [['Toplam kat alanı (emsal)', m2(K3.toplamAlan), 'en çok ' + m2(r.emsalAlani), K3.toplamAlan <= r.emsalAlani + 0.5], ['Toplam taban alanı', m2(K3.katlar[0].alan), 'en çok ' + m2(r.tabanAlani), K3.katlar[0].alan <= r.tabanAlani + 0.5], ['Kat adedi', String(K3.katlar.length), 'en çok ' + pkYaz(), K3.katlar.length <= Math.max(pk, st.tahmin ? ustKat() : 0)]];
    if (st.g.yencok > 0) sat.push(['Bina yüksekliği', m(K3.yukseklik), 'en çok ' + m(st.g.yencok), K3.yukseklik <= st.g.yencok + 0.005]);
    var az = st.kenarlar.map(function (k, i) { return { i: i, m: k.mesafe, g: yonMes(r.bahce, k.tur, i) }; }).filter(function (k) { return k.m < k.g - 1e-9 && st.ozel[k.i] == null; })[0], pl = st.kenarlar.filter(function (k, i) { return st.ozel[i] != null; }).length;
    sat.push(['Yola ve komşuya mesafe', az ? (az.i + 1) + '. kenarda ' + m(az.m) : 'sınırın içinde', pl === st.kenarlar.length ? 'plandaki mesafeler' : (pl ? pl + ' kenarda plan, ötekilerde ' : '') + [r.bahce.on, r.bahce.yan, r.bahce.arka].map(function (v) { return U.num(v, 2); }).join(' / ') + ' m', !az, 1]);
    if (K3.blok > 1) sat.push(['Binalar arası (en yakın iki bina)', m(gy), 'en az ' + m(st.araV), gy >= st.araV - 0.005, 1]);
    st.ihlal = sat.filter(function (x) { return !x[3]; }).map(function (x) { return x[0] + ' ' + x[1] + '; ' + x[2] + ' olmalı'; });
    return '<div class="scroll"><table class="t im-den"><thead><tr><th>Denetim</th><th class="num">Yerleşim</th><th class="num">Sınır</th><th></th></tr></thead><tbody>' + sat.map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num">' + x[1] + '</td><td class="num">' + x[2] + '</td><td><span class="badge ' + (x[3] ? 'ok">sınır içinde' : 'no">' + (x[4] ? 'yetersiz' : 'aşıyor')) + '</span></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function binaAd(K3) { return yer() === 'ikiz' ? K3.blok + ' ikiz yapı (' + 2 * K3.blok + ' villa)' : K3.blok + (yer() === 'villa' ? ' villa' : ' bina'); }
  function katAdi(k) { return k.no === 0 ? 'Zemin' : k.no + '. kat'; }
  function katstYaz(k) { $('#im-katst').textContent = 'Çizilen kat adedi: ' + k + (st.tahmin ? ' (plandaki kat bilinmiyor, tahmin ' + planKati() + ')' : ' (planda en çok ' + planKati() + ')'); }
  function kutleOzet() {
    var K3 = st.kutle, r = st.sonuc, crsVar = !!st.P.crs;
    $('#im-kmln').hidden = crsVar;
    st.ihlal = []; st.kUyari = []; if (!K3) { $('#im-kozet').innerHTML = '<p class="im-uyar">Bu mesafelerle parselde bina oturacak alan kalmıyor. Kenar türlerini ve bahçe mesafelerini denetleyin.</p>'; return; }
    var kz = $('#im-kats'), pk = ustKat(); $('#im-katsw').hidden = pk < 2 || !!st.cok; kz.max = pk; kz.value = r.katAdedi; katstYaz(r.katAdedi);
    var pay = r.emsalAlani > 0 ? K3.toplamAlan / r.emsalAlani : 0;
    var h = ''; st.cumle = '<p class="im-cumle">Bu değerlerle parsele ' + (K3.blok > 1 ? 'en çok ' + binaAd(K3) + ' yerleşiyor; her biri ' : '') + '<strong>' + (kul().id === 'ibadet' ? 'tek hacimli, ' + m(K3.yukseklik) + ' yüksekliğinde' : K3.katlar.length + ' katlı') + '</strong>' + (K3.blok > 1 ? ', bir katı ' + U.num(K3.katlar[0].alan / K3.blok, 0) + ' m²' : (kul().id === 'ibadet' ? ', tabanı ' : ', bir katı ') + U.num(K3.katlar[0].alan, 0) + ' m² olan bir bina sığıyor') + '. Toplam ' + U.num(K3.toplamAlan, 0) + ' m²; ' + (pay > 0.995 ? 'emsal sınırı doluyor.' : 'emsal sınırının yaklaşık %' + U.num(Math.floor(pay * 100), 0) + ' kadarı kullanılıyor.') + '</p>';
    h += '<p class="im-olcu">Bina yüksekliği <strong>' + m(K3.yukseklik) + '</strong>' + (K3.katlar[0].en ? (K3.blok > 1 ? ', her binanın oturumu ' : ', oturumu ') + '<strong>' + U.num(K3.katlar[0].en, 2) + ' × ' + m(K3.katlar[0].boy) + '</strong>' : '') + '</p>';
    h += yerDenetim(K3, r);
    h += '<details class="im-adv"><summary>Kat kat alanlar</summary>' + '<div class="scroll"><table class="t"><thead><tr><th>Kat</th><th class="num">Yükseklik</th><th class="num">Alan</th></tr></thead><tbody>' + K3.katlar.slice().reverse().map(function (k) { return '<tr><td>' + katAdi(k) + '</td><td class="num">' + m(k.z1 - k.z0) + '</td><td class="num">' + m2(k.alan) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
    var dn = daireSayisi(), dk = K3.katlar.filter(konutMu);
    if (dn && dk.length) { var ort = dk.reduce(function (t, k) { return t + k.alan; }, 0) / (dk.length * dn * K3.blok), dt = dk.length * dn * K3.blok; if (kul().tur !== 'konut' || ort < 35) h += '<p class="im-uyar"><strong>' + dt + ' daire</strong> (' + (K3.blok > 1 ? K3.blok + ' binada, ' : '') + dk.length + ' katta ' + dn + '’' + (dn % 10 ? { 1: 'er', 2: 'şer', 3: 'er', 4: 'er', 5: 'er', 6: 'şar', 7: 'şer', 8: 'er', 9: 'ar' }[dn % 10] : dn === 10 || dn === 30 ? 'ar' : 'şer') + '), daire başına yaklaşık ' + m2(ort) + '. Merdiven, asansör ve koridor bu alanın içindedir; dairelerin net alanı daha küçük olur.' + (kul().tur !== 'konut' ? (karmaMi() ? ' Kalan katlar ticaret sayıldı.' : ' Zemin kat ticaret sayıldı.') : '') + (ort < 35 ? ' <strong>Bu kat alanına bu kadar daire sığmayabilir.</strong>' : '') + '</p>'; }
    var u = bozuk(); if (incecik(K3)) u.unshift('Sığan bina çok küçük ya da çok dar (' + (K3.katlar[0].en ? U.num(Math.min(K3.katlar[0].en, K3.katlar[0].boy), 2) + ' m genişlik, ' : '') + m2(K3.katlar[0].alan / K3.blok) + '). Bu ölçüde kullanılabilir bir bina yapılamaz; otopark ve maliyet tahmini bu yüzden gösterilmiyor. Kat adedini, bina sayısını ya da oturum biçimini değiştirin.');
    if (K3.blok > 1 && st.kural && st.kural.cikmaArasi) u.push('Bu ilde aynı parseldeki binaların çıkma uçları arasında en az ' + m(st.kural.cikmaArasi) + ' kalmalıdır; çıkma yapılacaksa binalar arasını artırın.');
    if (K3.blok > 1 && enYakin(K3.katlar[0].halkalar) < st.araV - 0.005) u.push('Binalar arası mesafe yönetmeliğin verdiği ' + m(st.araV) + ' değerinden küçük (' + md('ara', '/2') + '). Plan notunda farklı bir hüküm yoksa artırın.');
    if (st.cok) {
      var C = st.cok; if (C.kucul) u.push('Yazdığınız taban emsal ya da taban alanı sınırını aşıyor; bir binanın tabanı ' + m2(C.taban) + ' alındı.');
      if (K3.blok < st.nb) u.push((C.otoSayi ? 'Emsal ' + st.nb + ' binaya yeter' : 'İstenen sayı ' + st.nb) + '; ancak bahçe mesafeleri ve binaların arasındaki boşluklarla ' + K3.blok + ' bina sığıyor. Kat adedini, taban ölçüsünü ya da sıra arasını değiştirerek deneyin.');
      if (villaMi() && K3.blok > 1) u.push('Sıralar arasında ' + m(Math.max(C.sira, st.ara)) + ' boşluk bırakıldı (site içi yol için varsayılan değer).');
      if (K3.blok > 1) u.push('Bu kaba bir yerleşimdir: otopark, sosyal tesis, yangın yolu ve site içi yollar çizilmedi; gerçek sayı daha az olabilir. Binalar ayrı tapu demek değildir.');
      if (yer() === 'ikiz' && st.g.nizam === 'ayrik') u.push('Yapı nizamı “Ayrık” seçili. İkiz yapı için planda ikiz ya da blok nizam bulunup bulunmadığını denetleyin.');
      if (villaMi() && kul().tur !== 'konut') u.push('Planda ticaret de var. Zemin katta ticaret zorunlu olup olmadığını plan notlarından denetleyin; zorunluysa villa yapılamayabilir.');
    }
    yapiUyari(K3).forEach(function (x) { u.push(x); });
    if (K3.enOlmadi) u.push('Yazdığınız bina cephesi bu alana sığmıyor; sığan ölçü çizildi.');
    if (!st.cok && K3.katlar[0].alan > 1200) u.push('Bu taban alanı (' + m2(K3.katlar[0].alan) + ') tek bina için çok büyük. Yerleşimi “Birden çok blok” yaparak deneyin.');
    if (K3.sinirli && st.nb === 1 && !K3.enOlmadi) u.push('Dikdörtgen bina bu alana tam sığmıyor; sığan en büyük dikdörtgen çizildi. Oturumu “Yaklaşma sınırının biçiminde” yaparak deneyebilirsiniz.');
    if (K3.toplamAlan < r.emsalAlani - 1 && !K3.sinirli && !st.cok) u.push('Bu taban alanı ve kat adediyle emsalin ' + m2(r.emsalAlani - K3.toplamAlan) + ' kadarı kullanılamıyor.');
    if (!st.cok && $('#im-dagilim').value === 'esit' && K3.katlar[0].alan < r.tabanAlani - 1 && !K3.sinirli) u.push('Emsal sınırı nedeniyle kat alanı, izin verilen en büyük taban alanından (' + m2(r.tabanAlani) + ') küçük tutuldu.');
    if (K3.katlar.length < r.katAdedi) u.push('Emsal ' + K3.katlar.length + ' katta doluyor; ' + r.katAdedi + ' katın kalanı kullanılmıyor.');
    st.kUyari = u.slice();
    $('#im-kozet').innerHTML = h;
  }
  // Renkler: konut camgöbeği, ticaret kehribar (kapak paletinden); çizim indirilebildiği için sabit değerler
  var TON = { konut: [[221, 238, 239], [169, 207, 211], [103, 154, 165]], ticaret: [[255, 233, 173], [244, 193, 74], [201, 138, 10]],
    'Turizm': [[255, 220, 190], [247, 170, 110], [206, 118, 52]], 'Sosyal altyapı': [[214, 234, 255], [150, 197, 243], [88, 141, 196]], 'Kamu hizmeti': [[219, 228, 242], [164, 186, 217], [104, 131, 172]], 'Sanayi ve depolama': [[234, 220, 243], [196, 165, 217], [142, 104, 170]], 'Teknik altyapı': [[232, 232, 232], [190, 190, 190], [140, 140, 140]] };
  function renk(t, k) { var a = t[1], b = t[2]; return 'rgb(' + a.map(function (v, i) { return Math.round(b[i] + (v - b[i]) * k); }).join(',') + ')'; }
  function katTonu(k) { var u = kul(); return TON[u.kume] || (u.tur === 'ticaret' || u.tur === 'karma-ks' || ((u.tur === 'karma' || u.tur === 'konut-zt') && !konutMu(k)) ? TON.ticaret : TON.konut); }
  // Kullanıma göre temsilî cephe (biçim ve bahçe lib/gorunum.js'te). A, B alt köşeler (ekranda sol, sağ), D sol üst
  function yuzeyCiz(q, A, B, D) {
    var ux = B[0] - A[0], uy = B[1] - A[1], vx = D[0] - A[0], vy = D[1] - A[1], gp = Math.hypot(ux, uy), yp = Math.abs(vy), L = q.L || 1, H = q.h || 1, o = '';
    if (yp < 2.6 || gp < 5) return '';
    var N = function (a, b) { return (A[0] + ux * a + vx * b).toFixed(1) + ',' + (A[1] + uy * a + vy * b).toFixed(1); }, D4 = function (a, b, c, d) { return 'M' + N(a, c) + 'L' + N(b, c) + 'L' + N(b, d) + 'L' + N(a, d) + 'Z'; }, CZ = function (a, c, b, d) { return 'M' + N(a, c) + 'L' + N(b, d); };
    var P = function (yl, f, op) { if (yl) o += '<path d="' + yl + '" fill="' + f + '"' + (op ? ' fill-opacity="' + op + '"' : '') + '/>'; }, S = function (yl, r, w) { if (yl) o += '<path d="' + yl + '" stroke="' + r + '" stroke-width="' + (w || 0.8) + '" fill="none"/>'; };
    // yüzeyin eğimine oturan yazı; a orta, c alt kenar (oran), by harf boyu (m)
    var yaz = function (t, a, c, by, f, zem, enCok) { var g = t.length * by * 0.66, sg = (enCok || 0.92) * L; if (g > sg) { by *= sg / g; g = sg; } if (by * yp / H < 4.4) return; if (zem) P(D4(a - g / 2 / L - 0.25 * by / L, a + g / 2 / L + 0.25 * by / L, c - 0.2 * by / H, c + 1 * by / H), zem); var o0 = N(a, c + 0.04 * by / H).split(','); o += '<text transform="matrix(' + [ux / L / 10, uy / L / 10, -vx / H / 10, -vy / H / 10].map(function (v) { return v.toFixed(5); }).join(',') + ',' + o0[0] + ',' + o0[1] + ')" font-size="' + (by * 10).toFixed(1) + '" text-anchor="middle" font-family="Space Grotesk,Arial,sans-serif" font-weight="700" fill="' + f + '">' + t + '</text>'; };
    var CAM = '#5C8596', KOYU = '#2C4652', BY = '#FFFFFF', n, i, j, a, w, x = '', y = '', c = '', e = '', mod = function (m0, px) { return Math.max(1, Math.min(Math.round(L / m0), Math.floor(gp / (px || 7)))); };
    if (q.tabela) { yaz(q.tabela, 0.5, 0.2, H * 0.72, BY); return o; }
    if (q.dik === 'totem') { P(D4(0.08, 0.92, 0.78, 0.97), '#D62C24'); P(D4(0.12, 0.88, 0.56, 0.7) + D4(0.12, 0.88, 0.36, 0.5) + D4(0.12, 0.88, 0.16, 0.3), '#1D2B33'); P(D4(0.5, 0.82, 0.59, 0.67) + D4(0.5, 0.82, 0.39, 0.47) + D4(0.5, 0.82, 0.19, 0.27), '#F6C343'); return o; }
    if (q.serit) { P(D4(0, 1, 0.3, 0.62), 'rgb(' + q.serit.join(',') + ')'); return o; }
    if (q.cam) { n = mod(3, 7); for (i = 1; i < n; i++) c += CZ(i / n, 0, i / n, 1); S(c, BY, 0.7); return o; }
    var t = q.cephe, m1 = 1 / H, kucuk = yp < 8, kapi = function (g, h2, f) { g = Math.min(0.42, Math.max(g / L, 6 / gp)); h2 = Math.min(0.92, h2 * m1); P(D4(0.5 - g * 0.62, 0.5 + g * 0.62, 0, Math.min(0.97, h2 * 1.12)), '#FFFFFF'); P(D4(0.5 - g / 2, 0.5 + g / 2, 0, h2), f || KOYU); S(CZ(0.5, 0, 0.5, h2), BY); };
    var pencere = function (m0, a0, a1, c0, c1, f) { n = mod(m0, 7); w = 1 / n; x = c = ''; for (i = 0; i < n; i++) { x += D4(i * w + w * a0, i * w + w * a1, c0, c1); } P(x, f || CAM); };
    if (/^(fabrika|depo|atolye|hol)$/.test(t) && !q.zemin) { // üst katlar: şerit pencere, son katta yazı
      n = mod(t === 'hol' ? 5 : 2, 6); if (t === 'hol') { P(D4(0.01, 0.99, 0.08, 0.94), '#A9CBD6'); for (i = 0; i <= n; i++) c += CZ(i / n, 0, i / n, 1); S(c, BY, 2); S(CZ(0, 0.3, 1, 0.3), '#8FA3AC', 0.8); }
      else { for (i = 1; i < n; i++) e += CZ(i / n, 0, i / n, 1); S(e, '#AEB5BD', 0.6); P(D4(0.03, 0.97, 0.4, 0.78), CAM); n = mod(3, 7); for (i = 1; i < n; i++) c += CZ(0.03 + 0.94 * i / n, 0.4, 0.03 + 0.94 * i / n, 0.78); S(c, BY, 0.9); }
      S(CZ(0, 1, 1, 1), '#9AA3AB', 0.9); return o;
    }
    if (t === 'hol') { // pazar yeri: çelik kolonlu, açık salon
      n = mod(5, 13); if (q.on && n % 2 === 0) n = Math.max(1, n - 1); w = 1 / n; P(D4(0, 1, 0, 0.94), '#5F7178', 0.55); for (i = 0; i < n; i++) { if (q.on && i === (n - 1) / 2) { P(D4(i * w, i * w + w, 0, 0.8), '#33434A', 0.75); P(D4(i * w + w * 0.2, i * w + w * 0.8, 0, 0.1), '#D9D4C8'); continue; } P(D4(i * w + w * 0.16, i * w + w * 0.84, 0, 1.0 / H), '#C89A62'); for (j = 0; j < 4; j++) P(D4(i * w + w * (0.18 + 0.165 * j), i * w + w * (0.18 + 0.165 * j) + w * 0.14, 1.0 / H, 1.5 / H), ['#D9483B', '#F2A93B', '#5B9A3B', '#E8D9A8', '#8E4BA0'][(i + j) % 5]); P(D4(i * w + w * 0.1, i * w + w * 0.9, 0.44, 0.58), i % 2 ? '#3E8E5A' : '#D9483B'); }
      for (i = 0; i <= n; i++) y += D4(Math.max(0, i * w - 0.25 / L), Math.min(1, i * w + 0.25 / L), 0, 1); P(y, '#FFFFFF'); for (i = 0; i < n * 2; i++) c += CZ(i * w / 2, i % 2 ? 0.97 : 0.8, (i + 1) * w / 2, i % 2 ? 0.8 : 0.97); S(CZ(0, 0.8, 1, 0.8) + CZ(0, 0.97, 1, 0.97), BY, 1.6); S(c, BY, 1); return o;
    }
    if (q.alinlik) { var or = q.alinlik; S(CZ(0, 0, 0.5, 1) + CZ(0.5, 1, 1, 0), BY, 2); return o; }
    if (/^(fabrika|depo|atolye|salon|ibadet)$/.test(t)) { // tek hacim: bütün yükseklik
      if (t === 'fabrika') { n = mod(9, 26); w = 1 / n; for (i = 0; i < n; i++) { x += D4(i * w + w * 0.24, i * w + w * 0.76, 0, Math.min(0.6, 4.6 * m1)); for (j = 1; j < 6; j++) e += CZ(i * w + w * 0.24, Math.min(0.6, 4.6 * m1) * j / 6, i * w + w * 0.76, Math.min(0.6, 4.6 * m1) * j / 6); } for (i = 1; i < mod(4, 9); i++) y += CZ(i / mod(4, 9), 0, i / mod(4, 9), 1); S(y, '#A9AFB8', 0.6); P(x, '#F0C24B'); S(e, '#A98420', 0.6); P(D4(0.03, 0.97, 0.7, 0.8), CAM); }
      if (t === 'depo') { n = mod(6, 20); w = 1 / n; for (i = 0; i < n; i++) { x += D4(i * w + w * 0.2, i * w + w * 0.8, 1.1 * m1, Math.min(0.62, 4.8 * m1)); y += D4(i * w + w * 0.14, i * w + w * 0.86, 0.4 * m1, 1.1 * m1); } for (i = 1; i < mod(1.6, 5); i++) e += CZ(i / mod(1.6, 5), 0, i / mod(1.6, 5), 1); S(e, '#B4BBC3', 0.6); P(D4(0, 1, 0.86, 1), '#2F5D9B'); P(y, '#3A3F45'); P(x, '#FFFFFF'); }
      if (t === 'atolye') { n = Math.max(1, Math.min(8, Math.round(L / 9))); w = 1 / n; if (q.on) for (i = 0; i < n; i++) { P(D4(i * w + w * 0.14, i * w + w * 0.6, 0, Math.min(0.66, 4 * m1)), ['#C8553D', '#3E7CB1', '#5B9A5B', '#D49A2A'][i % 4]); P(D4(i * w + w * 0.68, i * w + w * 0.88, 0, Math.min(0.5, 2.3 * m1)), KOYU); P(D4(i * w + w * 0.14, i * w + w * 0.88, 0.76, 0.9), CAM); c += CZ(i * w, 0, i * w, 1); for (j = 1; j < 5; j++) e += CZ(i * w + w * 0.14, Math.min(0.66, 4 * m1) * j / 5, i * w + w * 0.6, Math.min(0.66, 4 * m1) * j / 5); } else pencere(4, 0.2, 0.8, 0.62, 0.84); S(c, '#A39A88', 1); S(e, '#FFFFFF', 0.6); }
      if (t === 'salon') { P(D4(0.03, 0.97, 0.05, 0.8), CAM); n = mod(3.4, 8); for (i = 1; i < n; i++) c += CZ(0.03 + 0.94 * i / n, 0.05, 0.03 + 0.94 * i / n, 0.8); j = Math.max(2, Math.min(5, Math.round(H / 3.4))); for (i = 1; i < j; i++) c += CZ(0.03, 0.05 + 0.75 * i / j, 0.97, 0.05 + 0.75 * i / j); S(c, BY, 0.9); if (q.on && q.zemin) { kapi(5, 3); } }
      if (t === 'ibadet') { n = mod(4.6, 13); if (q.on && n % 2 === 0 && n > 1) n--; w = 1 / n; for (i = 0; i < n; i++) { var g = w * 0.2, orta = q.on && i === (n - 1) / 2, us = orta ? 0.62 : 0.74, al = orta ? 0 : 0.2; a = i * w + w / 2; if (orta) g = w * 0.3; var ke = g * L / H, yl = 'M' + N(a - g, al) + 'L' + N(a - g, us); for (j = 1; j <= 8; j++) yl += 'L' + N(a - g * Math.cos(Math.PI * j / 8), us + ke * Math.sin(Math.PI * j / 8)); yl += 'L' + N(a + g, al) + 'Z'; if (orta) P(yl, '#6B4A2E'); else x += yl; } P(x, '#4F87A0'); S(x, '#C9B995', 1); P(D4(0, 1, 0.95, 1), '#CFC3A8'); }
      if (q.on && q.yazi) yaz(q.yazi, 0.5, t === 'depo' ? 0.875 : t === 'salon' ? 0.86 : 0.84, Math.min(1.5, H * 0.11), t === 'depo' ? BY : '#1D2B33');
      return o;
    }
    if (kucuk) { P(D4(0.05, 0.95, 0.3, 0.76), CAM); if (gp > 20) { n = mod(3.4, 5); for (i = 1; i < n; i++) c += CZ(0.05 + 0.9 * i / n, 0.3, 0.05 + 0.9 * i / n, 0.76); S(c, 'rgb(' + q.f.join(',') + ')', 1.4); } }
    else if (t === 'konut') { n = mod(3.4, 11); w = 1 / n; for (i = 0; i < n; i++) { a = i * w; if (n > 1 && i % 3 === 1 && !q.zemin) { x += D4(a + w * 0.14, a + w * 0.86, 0.06, 0.8); y += D4(a + w * 0.02, a + w * 0.98, 0.02, 0.36); e += CZ(a + w * 0.02, 0.36, a + w * 0.98, 0.36); if (gp / n > 13) for (j = 1; j < 8; j++) e += CZ(a + w * (0.02 + 0.12 * j), 0.06, a + w * (0.02 + 0.12 * j), 0.36); } else { x += D4(a + w * 0.26, a + w * 0.74, 0.34, 0.8); c += CZ(a + w * 0.5, 0.34, a + w * 0.5, 0.8) + CZ(a + w * 0.2, 0.31, a + w * 0.8, 0.31); } } P(x, CAM); P(y, '#FFFFFF', 0.9); S(e, '#7C868A', 0.6); S(c, BY, 1); if (q.zemin && q.on) kapi(2, 2.5, '#7A4A2E'); }
    else if (t === 'villa-klasik') { pencere(3, 0.24, 0.76, 0.3, 0.78); for (i = 0; i < n; i++) { y += D4(i * w + w * 0.12, i * w + w * 0.23, 0.28, 0.8) + D4(i * w + w * 0.77, i * w + w * 0.88, 0.28, 0.8); c += CZ(i * w + w * 0.5, 0.3, i * w + w * 0.5, 0.78); } P(y, '#6E8F6A'); S(c, BY, 1); if (q.zemin && q.on) kapi(1.6, 2.4, '#8A4B2C'); }
    else if (t === 'villa-modern') { P(q.on || !q.zemin ? D4(0.06, 0.62, 0.06, 0.9) : D4(0.1, 0.5, 0.3, 0.8), CAM); for (i = 1; i < 4; i++) c += CZ(0.06 + 0.14 * i, 0.06, 0.06 + 0.14 * i, 0.9); if (q.on || !q.zemin) S(c, BY, 1); P(D4(0.68, 0.98, 0, 1), '#B98A5E'); for (i = 1; i < 6; i++) e += CZ(0.68, i / 6, 0.98, i / 6); S(e, '#9C7048', 0.6); if (q.zemin && q.on) P(D4(0.75, 0.91, 0, Math.min(0.85, 2.5 * m1)), KOYU); if (!q.zemin) { P(D4(0.04, 0.64, 0.02, 0.3), '#DCEBF0', 0.75); } }
    else if (t === 'villa-tas') { for (j = 1; j < 6; j++) for (i = 0; i < Math.min(12, Math.floor(gp / 9)); i++) e += CZ((i + (j % 2 ? 0.15 : 0.55)) / Math.min(12, Math.floor(gp / 9)), j / 6, Math.min(1, (i + (j % 2 ? 0.8 : 1.1)) / Math.min(12, Math.floor(gp / 9))), j / 6); S(e, '#A58F6C', 0.8); n = mod(3.6, 10); w = 1 / n; for (i = 0; i < n; i++) { y += D4(i * w + w * 0.28, i * w + w * 0.72, 0.26, 0.8); x += D4(i * w + w * 0.34, i * w + w * 0.66, 0.31, 0.75); c += CZ(i * w + w * 0.5, 0.31, i * w + w * 0.5, 0.75); } P(y, '#6B4A2E'); P(x, CAM); S(c, '#6B4A2E', 1); if (q.zemin && q.on) kapi(1.5, 2.3, '#5A3B22'); }
    else if (t === 'vitrin' || t === 'market') { n = mod(4, 12); w = 1 / n; for (i = 0; i < n; i++) { x += D4(i * w + w * 0.04, i * w + w * 0.96, 0.03, 0.62); c += CZ(i * w + w * 0.5, 0.03, i * w + w * 0.5, 0.62); if (t === 'vitrin') P(D4(i * w + w * 0.02, i * w + w * 0.98, 0.58, 0.72), i % 2 ? '#F4EFE6' : '#C8372D'); } P(x, q.zemin ? '#7FB3C4' : CAM); S(c, BY, 1); P(D4(0, 1, 0.76, 1), t === 'market' ? '#D62C24' : '#33424A'); if (q.on && q.yazi) yaz(q.yazi, 0.5, 0.79, 0.17 * H, BY); }
    else if (t === 'ticaret') { P(D4(0, 1, 0.08, 0.96), '#6FA3B8'); n = mod(1.9, 6); for (i = 1; i < n; i++) c += CZ(i / n, 0.08, i / n, 0.96); S(c, '#E8F1F4', 0.9); }
    else if (t === 'pazar') { n = mod(4.4, 13); w = 1 / n; for (i = 0; i < n; i++) x += D4(i * w + w * 0.07, i * w + w * 0.93, q.zemin ? 0 : 0.26, 0.86); P(x, '#4B5A5E'); for (i = 0; i < n; i++) for (j = 0; j < 6; j++) P(D4(i * w + w * (0.04 + 0.153 * j), i * w + w * (0.04 + 0.153 * (j + 1)), 0.6, 0.92), j % 2 ? '#FFFFFF' : ['#D9483B', '#3E8E5A', '#F2A93B'][(i + q.kat) % 3]); if (!q.zemin) S(CZ(0, 0.26, 1, 0.26), '#FFFFFF', 1); else for (i = 0; i < n; i++) { P(D4(i * w + w * 0.14, i * w + w * 0.86, 0, 0.24), '#C89A62'); P(D4(i * w + w * 0.17, i * w + w * 0.83, 0.22, 0.36), ['#D9483B', '#F2A93B', '#5B9A3B', '#8E4BA0'][i % 4]); } }
    else if (t === 'otel') { if (q.zemin) { P(D4(0.03, 0.97, 0.04, 0.8), '#7FB3C4'); n = mod(2.6, 8); for (i = 1; i < n; i++) c += CZ(0.03 + 0.94 * i / n, 0.04, 0.03 + 0.94 * i / n, 0.8); S(c, BY, 1); if (q.on) { kapi(3.4, 2.8); if (q.yazi) yaz(q.yazi, 0.5, 0.83, 0.14 * H, '#8A3A1E'); } } else { n = mod(3, 9); w = 1 / n; for (i = 0; i < n; i++) { x += D4(i * w + w * 0.2, i * w + w * 0.8, 0.08, 0.84); y += D4(i * w + w * 0.12, i * w + w * 0.88, 0.04, 0.34); c += CZ(i * w + w * 0.5, 0.34, i * w + w * 0.5, 0.84); } P(x, CAM); P(y, '#E07B39', 0.92); S(c, BY, 0.9); } }
    else if (t === 'tatil') { n = mod(5.5, 16); w = 1 / n; for (i = 0; i < n; i++) { x += D4(i * w + w * 0.08, i * w + w * 0.92, 0.02, 0.8); y += D4(i * w + w * 0.02, i * w + w * 0.98, 0, 0.26); c += D4(i * w + w * 0.02, i * w + w * 0.98, 0.76, 0.9) + D4(i * w + w * 0.02, i * w + w * 0.08, 0, 0.9) + D4(i * w + w * 0.92, i * w + w * 0.98, 0, 0.9); for (j = 1; j < 9; j++) e += CZ(i * w + w * (0.02 + 0.107 * j), 0.62, i * w + w * (0.02 + 0.107 * j), 0.78); } P(x, '#6FA3B8'); S(e, '#A8713F', 1.2); P(c, '#A8713F'); if (!q.zemin) P(y, '#FFFFFF', 0.92); else { P(y, '#7DB36B'); if (q.on) { kapi(3.6, 2.8, '#7A4A2E'); if (q.yazi) yaz(q.yazi, 0.5, 0.8, 0.17 * H, BY, '#8A5A30'); } } }
    else if (t === 'kamu') { n = mod(3.2, 10); w = 1 / n; for (i = 0; i < n; i++) { x += D4(i * w + w * 0.32, i * w + w * 0.7, 0.14, 0.86); y += D4(i * w - (i ? w * 0.1 : 0), i * w + w * 0.1, 0, 1); } P(x, CAM); P(y + D4(1 - w * 0.1, 1, 0, 1), '#FFFFFF'); if (q.zemin && q.on) { kapi(3.4, 2.8, '#6B4A2E'); if (q.yazi) yaz(q.yazi, 0.5, 0.78, 0.2 * H, BY, '#2F5D9B'); } }
    else if (t === 'okul') { n = mod(6.5, 20); w = 1 / n; for (i = 0; i < n; i++) { x += D4(i * w + w * 0.08, i * w + w * 0.92, 0.32, 0.86); for (j = 1; j < 4; j++) c += CZ(i * w + w * (0.08 + 0.21 * j), 0.32, i * w + w * (0.08 + 0.21 * j), 0.86); P(D4(i * w + w * 0.08, i * w + w * 0.92, 0.16, 0.3), ['#D9643B', '#3E7CB1', '#5B9A5B'][(i + q.kat) % 3]); } P(x, CAM); S(c, BY, 1.1); if (q.zemin && q.on) { kapi(3.4, 2.7, '#B5452F'); if (q.yazi) yaz(q.yazi, 0.5, 0.83, 0.16 * H, BY, '#B5452F'); } }
    else if (t === 'saglik') { P(D4(0, 1, 0.36, 0.8), '#6FA9C4'); n = mod(3, 8); for (i = 1; i < n; i++) c += CZ(i / n, 0.36, i / n, 0.8); S(c, BY, 1.1); P(D4(0, 1, 0, 0.09), '#4DA3C7'); if (q.zemin && q.on) { kapi(3.4, 2.7); yaz('ACİL', 0.5 + Math.min(0.32, 6 / L), 0.5, 0.26 * H, BY, '#D62C24', 0.3); } }
    else if (t === 'otopark') { P(D4(0.02, 0.98, 0.3, 0.88), '#3D474C'); n = mod(3, 9); for (i = 0; i < n; i++) if (i % 4 !== 2) { a = 0.03 + 0.94 * (i + 0.12) / n; w = 0.94 / n * 0.74; P('M' + N(a, 0.3) + 'L' + N(a, 0.44) + 'L' + N(a + w * 0.2, 0.46) + 'L' + N(a + w * 0.32, 0.6) + 'L' + N(a + w * 0.72, 0.6) + 'L' + N(a + w * 0.86, 0.46) + 'L' + N(a + w, 0.43) + 'L' + N(a + w, 0.3) + 'Z', ['#D9483B', '#E8E8E4', '#4F87C0', '#C9CDD0'][(i + q.kat) % 4]); } if (q.zemin && q.on) { P(D4(0.4, 0.6, 0, 0.82), '#22363F'); P(D4(0.08, 0.08 + 0.8 * H / L, 0.1, 0.9), '#1F5FA8'); yaz('P', 0.08 + 0.4 * H / L, 0.2, 0.66 * H, BY); } }
    if (q.cizgi) S(CZ(0, 1, 1, 1), t === 'villa-tas' ? '#A58F6C' : '#CFC9BC', 0.9);
    return o;
  }
  // Çizilen binadan parsel kenarına en kısa gerçek uzaklık (yönetmelik mesafesi değil, ölçülen)
  function uzakliklar(K3, par) {
    var u = [], H = K3.katlar[0].halkalar;
    par.forEach(function (a, i) {
      var b = par[(i + 1) % par.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 2) return; var e = null;
      H.forEach(function (r) { var t = r.map(function (p) { return { s: ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, z: Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L }; });
        t.forEach(function (q, j) { var w = t[(j + 1) % t.length], s = q.s, o1 = Math.max(0, Math.min(q.s, w.s)), o2 = Math.min(L, Math.max(q.s, w.s)); if (Math.abs(q.z - w.z) < 0.02 && o2 - o1 > 0.5) s = (o1 + o2) / 2; if (s < 0 || s > L) return; if (!e || q.z < e.z - 0.01) e = { z: q.z, s: s }; }); });
      if (!e) return; var x = a[0] + dx * e.s / L, y = a[1] + dy * e.s / L, nx = -dy / L, ny = dx / L, m0 = H[0][0], yn = (m0[0] - a[0]) * nx + (m0[1] - a[1]) * ny > 0 ? 1 : -1;
      u.push({ i: i, z: e.z, a: [x, y], b: [x + nx * yn * e.z, y + ny * yn * e.z], L: L });
    });
    return u.sort(function (p, q) { return q.L - p.L; }).slice(0, 4);
  }
  // Villa ve ibadet alanında kullanıcı görünümü seçebilir; hesap değişmez
  function tarzTur() { return villaMi() ? 'villa' : kul().id === 'ibadet' ? 'ibadet' : ''; }
  function tarz() { var t = tarzTur(), l = GO.SECENEK[t]; if (!l) return ''; var v = (st.tarz || {})[t]; return l.some(function (x) { return x[0] === v; }) ? v : l[0][0]; }
  function lejYaz(LJ) {
    var e = $('#im-lej'), t = tarzTur(), l = GO.SECENEK[t], w = $('#im-tarz'); e.innerHTML = LJ ? '<i style="background:rgb(' + LJ[0].join(',') + ')"></i>Zemin rengi, imar planı gösterimindeki <strong>' + LJ[1].toLocaleLowerCase('tr') + '</strong> rengidir.' : '';
    w.hidden = !l; if (l && w.dataset.t !== t) { w.dataset.t = t; w.innerHTML = '<span>' + (t === 'villa' ? 'Villa tipi' : 'Yapı görünümü') + '</span>' + l.map(function (x) { return '<button type="button" data-tz="' + x[0] + '">' + x[1] + '</button>'; }).join(''); }
    if (l) U.$$('button', w).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tz === tarz() ? 'true' : 'false'); });
  }
  $('#im-tarz').addEventListener('click', function (e) { var b = e.target.closest('[data-tz]'); if (!b) return; st.tarz = st.tarz || {}; st.tarz[tarzTur()] = b.dataset.tz; kutleCiz(); sakla(); });
  function kutleCiz() {
    var svg = $('#im-3b'), K3 = st.kutle, P = st.pts; if (!P || !st.sonuc) { svg.innerHTML = ''; return; }
    var n = P.length, a = P[st.oni], b = P[(st.oni + 1) % n], cy = 0, cx = 0; P.forEach(function (p) { cy += p.y / n; cx += p.x / n; });
    // ön cephe izleyiciye bakacak biçimde yerel eksen: u cephe boyunca, v parselin içine
    var t = Math.atan2(b.x - a.x, b.y - a.y), ters = -(cy - a.y) * Math.sin(t) + (cx - a.x) * Math.cos(t) < 0 ? Math.PI : 0, T = t + ters - st.az;
    var c = Math.cos(T), s = Math.sin(T), se = Math.sin(st.yuk), ce = Math.cos(st.yuk);
    var pr = function (p, z) { var y = p[0] - cy, x = p[1] - cx, u = y * c + x * s, v = -y * s + x * c; return [u, -(v * se + (z || 0) * ce), v]; };
    var par = P.map(function (p) { return [p.y, p.x]; }), H = K3 ? K3.yukseklik : 0, R = 0; par.forEach(function (p) { R = Math.max(R, Math.hypot(p[0] - cy, p[1] - cx)); });
    // ölçek dönüşten bağımsız: parsel çemberi ve yükseklik hep sığar
    var W = 560, HH = 440, yolG = Math.max(Math.min(7, R * 0.35), R * 0.09), k = Math.min((W - 90) / (2 * (R + yolG * 0.6)), (HH - 60) / (2 * (R + yolG * 0.6) * se + H * ce)), oy = HH / 2 + H * ce * k / 2, ox = W / 2;
    // ekranda üst ve alttaki boşluk kırpılır; rapor ve görsel tam çerçeveyi kullanır
    var gy = Math.min(HH, Math.max(250, (2 * (R + yolG * 0.6) * se + H * ce) * k + 40)), ust0 = (HH - gy) / 2; svg.setAttribute('viewBox', '0 ' + ust0.toFixed(1) + ' 560 ' + gy.toFixed(1));
    var XY = function (q) { return [ox + q[0] * k, oy + q[1] * k]; }, d = function (pts, z) { return 'M' + pts.map(function (p) { var q = XY(pr(p, z)); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join('L') + 'Z'; };
    var h = ['<rect width="560" height="440" fill="#FFFFFF"/>'], yon = KU._alan(par) > 0 ? 1 : -1;
    // yol şeritleri
    st.kenarlar.forEach(function (e, i) {
      if (e.tur !== 'on' || st.cepheSor) return; var p = par[i], q = par[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / L * yon * yolG, ny = -(q[0] - p[0]) / L * yon * yolG;
      h.push('<path d="' + d([p, q, [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]], 0) + '" fill="#D9D9D4"/>');
      if (i === st.oni) st.yolY = [0.5, 0.8, 0.2].map(function (t) { return XY(pr([p[0] + (q[0] - p[0]) * t + nx / 2, p[1] + (q[1] - p[1]) * t + ny / 2], 0)); });
    });
    if (st.cepheSor) h.push('<text x="280" y="24" text-anchor="middle" font-size="13" font-family="Space Grotesk,Arial,sans-serif" fill="#8A4B00">Önce yola bakan kenarı seçin</text>');
    var LJ = GO.LEJANT[kul().id], lr = LJ ? LJ[0].map(function (v) { return Math.round(v + (255 - v) * 0.42); }).join(',') : '224,228,214'; lejYaz(LJ);
    h.push('<path d="' + d(par, 0) + '" fill="rgb(' + lr + ')" stroke="#111111" stroke-width="1.6" stroke-linejoin="round"/>');
    if (!st.cepheSor) (st.env.geometri || []).forEach(function (poly) { h.push('<path d="' + poly.map(function (r) { return d(r.slice(0, -1), 0); }).join('') + '" fill="#FFFFFF" fill-opacity=".34" fill-rule="evenodd" stroke="#FFFFFF" stroke-width="3"/><path d="' + poly.map(function (r) { return d(r.slice(0, -1), 0); }).join('') + '" fill="none" stroke="#9A4A00" stroke-width="1.5" stroke-dasharray="6 4"/>'); });
    var ara = [], yolA = st.yolY && st.kenarlar[st.oni].tur === 'on' && !st.cepheSor ? st.yolY : null; st.yolY = null;
    var yukY = null, uz = [], uzk = [], icinde = function () { return false; };
    if (K3) { // binaların ekrandaki dış hattı
      var dis = K3.katlar[0].halkalar.map(function (r, ri) { var N2 = [], T2 = 0; K3.katlar.forEach(function (kt) { if (kt.halkalar[ri]) T2 = kt.z1; }); r.forEach(function (p) { N2.push(XY(pr(p, 0)), XY(pr(p, T2))); }); N2.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }); var yari = function (l) { var o = []; l.forEach(function (p) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (p[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (p[0] - o[o.length - 2][0]) <= 0) o.pop(); o.push(p); }); o.pop(); return o; }; return yari(N2).concat(yari(N2.slice().reverse())); });
      icinde = function (p) { return dis.some(function (z) { return z.every(function (a, i) { var b = z[(i + 1) % z.length]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0; }); }); };
    }
    if (K3 && !st.cepheSor && st.mesafe !== false) uzakliklar(K3, par).forEach(function (u) {
      if (u.z < 0.05) return; var A = XY(pr(u.a, 0)), B = XY(pr(u.b, 0)), g = Math.hypot(B[0] - A[0], B[1] - A[1]); if (g < 5) return; var tx = -(B[1] - A[1]) / g * 3.5, ty = (B[0] - A[0]) / g * 3.5;
      ara.push('<path d="M' + A[0].toFixed(1) + ',' + A[1].toFixed(1) + 'L' + B[0].toFixed(1) + ',' + B[1].toFixed(1) + [A, B].map(function (q) { return 'M' + (q[0] - tx).toFixed(1) + ',' + (q[1] - ty).toFixed(1) + 'L' + (q[0] + tx).toFixed(1) + ',' + (q[1] + ty).toFixed(1); }).join('') + '" stroke="#1F5FA8" stroke-width="1.6" fill="none"/>');
      uz.push({ A: A, x: (A[0] - B[0]) / g, y: (A[1] - B[1]) / g, t: U.num(u.z, 2) + ' m' });
    });
    if (K3) {
      var gv = golgeVektoru();
      if (gv) { // bütün parçalar tek grupta: üst üste binen yerler koyulaşmaz
        ara.push('<g opacity=".28" fill="#1D2B33" stroke="none">');
        K3.katlar.forEach(function (kt) { kt.halkalar.forEach(function (r) { var ot = function (p, z) { return [p[0] + gv[0] * z, p[1] + gv[1] * z]; }; ara.push('<path d="' + d(r.map(function (p) { return ot(p, kt.z1); }), 0) + '"/>'); r.forEach(function (p, i) { var q = r[(i + 1) % r.length]; ara.push('<path d="' + d([ot(p, kt.z0), ot(q, kt.z0), ot(q, kt.z1), ot(p, kt.z1)], 0) + '"/>'); }); }); });
        ara.push('</g>');
      }
      // kullanıma göre temsilî sahne; kütle değişmedikçe yeniden kurulmaz
      var tz = tarz(), ah = [kul().id, tz, villaMi()].join();
      if (!st.sahne || st.sahne.K !== K3 || st.sahne.a !== ah) st.sahne = { K: K3, a: ah, s: GO.kur({ katlar: K3.katlar, par: par, yol: [par[st.oni], par[(st.oni + 1) % n]], id: kul().id, villa: villaMi(), tarz: tz, bitisik: st.kenarlar.some(function (e) { return e.tur === 'bitisik'; }) }) };
      var p3 = function (p) { var q = pr(p, p[2]), e = XY(q); return [e[0], e[1], q[2] * ce - (p[2] || 0) * se]; };
      h = h.concat(GO.ciz(st.sahne.s, p3, { s: [c, s], v: [s * ce, -c * ce, se], dik: ce }, k, yuzeyCiz, ara));
      var sag = null, sol = null; K3.katlar[0].halkalar.forEach(function (r) { r.forEach(function (p) { var o = XY(pr(p, 0)); if (!sag || o[0] > sag[0]) sag = o; if (!sol || o[0] < sol[0]) sol = [o[0], o[1]]; }); });
      if (K3.blok === 1 && sol && K3.katlar.length > 1) K3.katlar.forEach(function (kt) { var y0 = sol[1] - kt.z0 * ce * k, e = (kt.z1 - kt.z0) * ce * k; if (e <= 11) return; if (kt.no === 0) uzk.push([sol[0] - 25, y0 - e / 2 + 4, 20]); h.push('<text x="' + (sol[0] - 9).toFixed(1) + '" y="' + (y0 - e / 2 + 4).toFixed(1) + '" text-anchor="end" font-size="' + Math.min(13, e * 0.62).toFixed(1) + '" font-family="Space Grotesk,Arial,sans-serif" font-weight="500" fill="#111111" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round" paint-order="stroke">' + katAdi(kt) + '</text>'); });
      if (sag) { var X = sag[0] + 16, y0 = sag[1], y1 = sag[1] - H * ce * k; yukY = [X + 8 + 28 * (window.innerWidth <= 640 ? 1.45 : 1), (y0 + y1) / 2 + 4, 28 * (window.innerWidth <= 640 ? 1.45 : 1)]; h.push('<path d="M' + (X - 5) + ',' + y0 + 'h10M' + (X - 5) + ',' + y1 + 'h10M' + X + ',' + y0 + 'V' + y1 + '" stroke="#111111" stroke-width="1.2" fill="none"/><text x="' + (X + 8) + '" y="' + ((y0 + y1) / 2 + 4) + '" font-size="13" class="im-ol" font-family="IBM Plex Mono,monospace" fill="#111111" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">' + m(H) + '</text>'); }
    }
    // yazılar: önce bina yüksekliği ve zemin yazısının yeri ayrılır, uzaklıklar gerekirse dışa kayar
    var dar = window.innerWidth <= 640 ? 1.45 : 1, bosMu = function (X, Y, w) { return ![[-w, -9], [w, -9], [-w, 3], [w, 3]].some(function (q) { return icinde([X + q[0], Y + q[1]]); }) && !uzk.some(function (q) { return Math.abs(q[0] - X) < q[2] + w && Math.abs(q[1] - Y) < 13 * dar; }); };
    if (yukY) uzk.push(yukY);
    uz.forEach(function (u) {
      var w = u.t.length * 7 * dar / 2; if (icinde(u.A)) return; for (var e = 0; e < 2.5; e += 0.5) {
        var X = u.A[0] + u.x * (w + 7 + 13 * e), Y = u.A[1] + u.y * (13 * dar + 13 * e) + (Math.abs(u.y) < 0.3 ? 4 : u.y > 0 ? 7 : 0); if (!e && [[-w, -9], [w, -9], [-w, 3], [w, 3]].some(function (q) { return icinde([X + q[0], Y + q[1]]); })) return; if (X - w < 2 || X + w > 558 || !bosMu(X, Y, w)) continue;
        uzk.push([X, Y, w]); h.push('<text class="im-uz" x="' + X.toFixed(1) + '" y="' + Y.toFixed(1) + '" text-anchor="middle" font-size="11.5" font-family="IBM Plex Mono,monospace" font-weight="500" fill="#1F5FA8" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round" paint-order="stroke">' + u.t + '</text>'); break;
      }
    });
    if (yolA) yolA.some(function (q) { if (!bosMu(q[0], q[1] + 4, 16 * dar)) return false; h.push('<text x="' + q[0].toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-family="Space Grotesk,Arial,sans-serif" font-weight="700" class="im-ol" fill="#555555">YOL</text>'); return true; });
    if (st.P.crs) { // kuzey oku (yatay düzlemde)
      var q0 = pr([cy, cx], 0), q1 = pr([cy, cx + 1], 0), nx = q1[0] - q0[0], ny = q1[1] - q0[1], NL = 24, o0 = [44, ust0 + gy - 42], ux = nx * NL, uy = ny * NL, ln = Math.hypot(nx, ny) || 1;
      h.push('<g font-family="Space Grotesk,Arial,sans-serif"><path d="M' + (o0[0] - ux) + ',' + (o0[1] - uy) + 'L' + (o0[0] + ux) + ',' + (o0[1] + uy) + '" stroke="#111111" stroke-width="2"/><circle cx="' + (o0[0] + ux) + '" cy="' + (o0[1] + uy) + '" r="3.5" fill="#111111"/><text x="' + (o0[0] + ux + nx / ln * 13).toFixed(1) + '" y="' + (o0[1] + uy + ny / ln * 13 + 4).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#111111">K</text></g>');
    }
    svg.innerHTML = h.join('');
  }
  // Birim yükseklik başına gölge kayması [doğu, kuzey]; güneş ufka çok yakınsa ya da konum bilinmiyorsa yok
  function golgeVektoru() {
    var t = $('#im-golge').value, s = +$('#im-saat').value, yz = $('#im-saatt'); $('#im-golgew').hidden = !st.P.crs; if (!t || !st.P.crs) return null;
    var P = st.pts, n = P.length, S = K.SYSTEMS[st.P.crs], g = K.transform(st.P.crs, 'geo-turef', { y: P.reduce(function (a, p) { return a + p.y / n; }, 0), x: P.reduce(function (a, p) { return a + p.x / n; }, 0) }), ay = t.split('-').map(Number);
    var c = GN.position(new Date(Date.UTC(2026, ay[0] - 1, ay[1], 0, Math.round(s * 60) - 180)), g.lat, g.lon), el = c.apparentElevation != null ? c.apparentElevation : c.elevation, sa = 'Saat ' + Math.floor(s) + '.' + (s % 1 ? '30' : '00');
    if (!(el > 4)) { yz.textContent = sa + ' · güneş ufkun altında ya da çok alçak'; return null; }
    yz.textContent = sa + ' · güneş yüksekliği ' + U.num(el, 0) + '°, gölge boyu yüksekliğin ' + U.num(1 / Math.tan(el * Math.PI / 180), 1) + ' katı';
    var gm = S.cm != null ? Math.atan(Math.tan((g.lon - S.cm) * Math.PI / 180) * Math.sin(g.lat * Math.PI / 180)) : 0, A = c.azimuth * Math.PI / 180 - gm, k = 1 / Math.tan(el * Math.PI / 180);
    return [-Math.sin(A) * k, -Math.cos(A) * k];
  }

  // ---------- Seçenekler (kat adedine göre) ----------
  function secenekler() {
    var e = $('#im-sec'); if (st.sonuc && !st.cepheSor && st.emsalSor) { e.innerHTML = '<p class="im-uyar">Önce KAKS (emsal) değerini yazın ya da planda olmadığını işaretleyin.</p>'; return; } if (!st.sonuc || st.cepheSor) { e.innerHTML = '<p class="im-uyar">Önce parseli girin ve yola bakan kenarı seçin.</p>'; return; }
    var G = st.g, mx = Math.max(ustKat(), G.katAdedi), ks = [], onb = {};
    if (mx <= 9) for (var i = 1; i <= mx; i++) ks.push(i); else { [2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 25, 30].forEach(function (k) { if (k < mx) ks.push(k); }); ks.push(mx); while (ks.length > 9) ks.splice(1 + ks.length % 3, 1); }
    if (ks.indexOf(G.katAdedi) < 0) { ks.push(G.katAdedi); ks.sort(function (a, b) { return a - b; }); }
    var sat = ks.map(function (k) {
      var g = Object.assign({}, G, { katAdedi: k }), b; delete g.yapilasabilir; b = I.hesapla(g).bahce;
      var ke = st.turler.map(function (t, i) { return { tur: t, mesafe: kenarMes(b, t, i) }; }), an = ke.map(function (x) { return x.mesafe; }).join();
      if (onb[an] == null) onb[an] = I.yapilasabilirAlan(st.pts, ke).alan;
      g.yapilasabilir = onb[an]; var r = I.hesapla(g), ta = Math.min(r.tabanAlani, r.emsalAlani / k), to = ta * k;
      return { k: k, ta: ta, to: to, pay: r.emsalAlani > 0 ? to / r.emsalAlani : 0, h: r.katlar.binaYuksekligi, b: b, acik: 1 - ta / r.parselAlani };
    });
    var enCok = Math.max.apply(null, sat.map(function (x) { return x.to; })), ilk = sat.filter(function (x) { return x.to >= enCok - 1; })[0];
    e.innerHTML = '<div class="scroll"><table class="t im-sect"><thead><tr><th>Kat</th><th class="num">Bir kat</th><th class="num">Toplam</th><th class="num">Emsalin</th><th class="num">Yükseklik</th><th class="num">Boş alan</th><th class="num">Yan / arka çekme</th></tr></thead><tbody>' + sat.map(function (x) { return '<tr data-k="' + x.k + '"' + (x.k === G.katAdedi ? ' class="hl"' : '') + '><td><button type="button" class="pf-n" aria-label="' + x.k + ' katı seç">' + x.k + '</button></td><td class="num">' + m2(x.ta) + '</td><td class="num">' + m2(x.to) + '</td><td class="num">%' + U.num(x.pay * 100, 0) + '</td><td class="num">' + m(x.h) + '</td><td class="num">%' + U.num(x.acik * 100, 0) + '</td><td class="num">' + U.num(x.b.yan, 2) + ' / ' + U.num(x.b.arka, 2) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (ilk ? '<p class="im-uyar">' + (enCok >= st.sonuc.emsalAlani - 1 || ilk.pay > 0.995 ? 'Emsal sınırı en az <strong>' + ilk.k + ' katla</strong> doluyor. ' : 'Bu parselde emsalin tamamı hiçbir seçenekte kullanılamıyor; en çok ' + m2(enCok) + ' yapılabiliyor. ') + 'Kat arttıkça bina incelir, bahçe büyür' + (st.g.azKatli ? '' : '. Bahçe mesafeleri kaç kat çizilirse çizilsin planın kat adedine (' + pkYaz() + ') göredir') + '.</p>' : '') + '<p class="hint">“Boş alan”, parselin binanın oturmadığı bölümüdür. Emsal harici alanlar hesaba katılmaz.</p>';
  }
  $('#im-sec').addEventListener('click', function (e) { var t = e.target.closest('tr[data-k]'); if (!t) return; st.cizKat = +t.dataset.k; hesapla(); var y = $('#im-sec tr[data-k="' + st.cizKat + '"] button'); if (y) y.focus({ preventScroll: true }); });
  U.$('.subtabs[data-group="imgor"]', root).addEventListener('tabchange', function (e) { st.gor = e.detail; if (e.detail === 'secenek') secenekler(); if (e.detail === 'harita') haritaAc(); });
  $('#im-kat').addEventListener('input', function () { st.cizKat = null; });
  $('#im-kaks').addEventListener('input', function () { if (this.value.trim()) $('#im-emsyok').checked = false; }); // emsal yazılınca “planda yok” onayı düşer

  // ---------- PDF rapor (tek sayfa A4; görüntü olarak gömülür) ----------
  function raporSvg() {
    var r = st.sonuc, K3 = st.kutle, B = st.mode === 'dosya' ? st.bilgi : null, W = 1240, H = 1754, h = [], esc = U.esc, F1 = 'font-family="Arial,Helvetica,sans-serif"';
    var yaz = function (x, y, t, b, o) { o = o || {}; h.push('<text x="' + x + '" y="' + y + '" ' + F1 + ' font-size="' + b + '" fill="' + (o.renk || '#111111') + '"' + (o.kalin ? ' font-weight="700"' : '') + (o.sag ? ' text-anchor="end"' : '') + '>' + esc(t) + '</text>'); };
    var sar = function (t, n) { var o = [], c = ''; String(t).split(' ').forEach(function (w) { if ((c + ' ' + w).length > n) { o.push(c); c = w; } else c = c ? c + ' ' + w : w; }); if (c) o.push(c); return o; };
    var degis = function (t) { return t.replace(/var\((--[a-z-]+)\)/g, function (_, n) { return { '--text': '#111111', '--paper': '#FFFFFF', '--panel': '#FFFFFF', '--soft': '#F7F7F4', '--rule': '#DDDDD8', '--muted': '#555555', '--amber': '#F2A900', '--amber-text': '#8A4B00', '--tint': '#FFF6DC', '--f-display': 'Arial' }[n] || '#111111'; }); };
    h.push('<rect width="' + W + '" height="' + H + '" fill="#FFFFFF"/><rect width="' + W + '" height="14" fill="#F2A900"/><style>.svg-strong{font:700 11px Arial}.svg-text{font:10px Arial;fill:#555}</style>');
    var orn = B && /^Örnek parsel/.test(B.mahalle || ''), ad = orn ? 'ÖRNEK PARSEL (gerçek değildir)' : B && B.ada ? [B.mahalle, B.ada + ' ada ' + B.parsel + ' parsel'].filter(Boolean).join(', ') : 'Parsel';
    yaz(70, 84, ad, 38, { kalin: 1 }); yaz(70, 122, 'Yapılaşma ön inceleme şeması · ' + new Date().toLocaleDateString('tr-TR'), 20, { renk: '#555555' });
    h.push('<svg x="60" y="150" width="540" height="405" viewBox="0 0 400 300">' + degis($('#im-svg').innerHTML) + '</svg><svg x="630" y="150" width="550" height="432" viewBox="0 0 560 440">' + $('#im-3b').innerHTML + '</svg>');
    var tablo = function (x, y, w, bas, sat) { yaz(x, y, bas, 23, { kalin: 1 }); h.push('<rect x="' + x + '" y="' + (y + 12) + '" width="' + w + '" height="3" fill="#111111"/>'); sat.forEach(function (s, i) { var yy = y + 46 + i * 34; yaz(x, yy, s[0], 18.5, { renk: '#333333' }); yaz(x + w, yy, s[1], 18.5, { sag: 1, kalin: s[2] }); h.push('<rect x="' + x + '" y="' + (yy + 10) + '" width="' + w + '" height="1" fill="#DDDDD8"/>'); }); return y + 46 + sat.length * 34; };
    var G = st.g, bos = 'planda yok', NZ = { ayrik: 'Ayrık', blok: 'Blok', bitisik: 'Bitişik' }, pv = G.plan || {}, dn = daireSayisi();
    var y1 = tablo(70, 650, 520, 'Plan kararları', [['Kullanım', kul().ad.length > 34 ? kul().ad.slice(0, 33) + '…' : kul().ad], ['Yapı nizamı', NZ[G.nizam]], ['TAKS', G.taks == null ? bos : U.num(G.taks, 2)], ['KAKS (emsal)', G.kaks == null ? bos : U.num(G.kaks, 2)], ['Kat adedi', st.tahmin ? planKati() + ' (tahmin)' : String(planKati())], ['En çok yükseklik', G.yencok == null ? bos : m(G.yencok)], ['Ön / yan / arka bahçe' + (pv.on == null && pv.yan == null && pv.arka == null ? ' (yönetmelikten)' : ''), [r.bahce.on, r.bahce.yan, r.bahce.arka].map(function (v) { return U.num(v, 2); }).join(' / ') + ' m']]);
    var sag = [['Hesaba esas alan', m2(r.parselAlani)], ['Yapılaşabilir alan', m2(r.yapilasabilir)], ['En büyük taban alanı', m2(r.tabanAlani)], ['Emsal alanı', m2(r.emsalAlani), 1]];
    if (K3) { sag.push(['Şemadaki bina', (K3.blok > 1 ? binaAd(K3) + ', ' : '') + K3.katlar.length + ' kat, ' + m(K3.yukseklik)], ['Şemadaki toplam kat alanı', m2(K3.toplamAlan), 1], ['Bir binanın bir katı', m2(K3.katlar[0].alan / K3.blok)]); if (dn) { var dk = K3.katlar.filter(konutMu).length; if (dk > 0) sag.push(['Daire sayısı', dk * dn * K3.blok + ' (katta ' + dn + ')']); } }
    if (st.terk) sag.splice(1, 0, ['Yola ya da kamuya terk', m2(st.terk.alan)]);
    if (st.prog) { if (st.prog.oto != null) { if (st.prog.daire && !dn) sag.push([villaMi() ? 'Villa sayısı' : 'Daire sayısı (tahmin)', st.prog.daire + (villaMi() ? '' : ', daire başına ' + tam(st.prog.daireAlan) + ' emsal')]); sag.push(['Otopark (tahmin)', st.prog.oto + ' araç, yeri çizilmedi']); } sag.push(['Toplam inşaat (tahmin)', toplamYaz(st.prog)]); if (st.prog.maliyet) sag.push(['Resmî birim maliyetle (tahmin)', maliyetYaz(st.prog)]); }
    var y2 = tablo(650, 650, 520, 'Sonuç', sag);
    // aynı tür ve mesafedeki ardışık kenarlar tek satırda
    var ks = []; st.kenarlar.forEach(function (k, i) { var a = st.pts[i], b = st.pts[(i + 1) % st.pts.length], L = Math.hypot(b.y - a.y, b.x - a.x), s = ks[ks.length - 1]; if (st.kenarlar.length > 8 && s && s.tur === k.tur && s.mesafe === k.mesafe) { s.b = i + 1; s.L += L; } else ks.push({ a: i + 1, b: i + 1, L: L, tur: k.tur, mesafe: k.mesafe }); });
    var y = tablo(70, Math.max(y1, y2) + 40, 1100, 'Kenarlar ve bahçe mesafeleri', ks.slice(0, 9).map(function (k) { return [(k.a === k.b ? k.a : k.a + '–' + k.b) + '. kenar, ' + m(k.L), TUR_AD[k.tur] + (k.tur === 'bitisik' ? '' : ', ' + m(k.mesafe))]; }));
    if (ks.length > 9) { yaz(70, y, 'Kenarların bir bölümü gösterildi; parselde ' + st.kenarlar.length + ' kenar var.', 16, { renk: '#555555' }); y += 26; }
    var n = (K3 && incecik(K3) ? ['Şemadaki bina çok küçük ya da çok dar; bu ölçüde kullanılabilir bir bina yapılamaz.'] : []).concat(st.terk ? [] : ['Ruhsat uygunluğu denetlenmedi. Hesaba esas alanın net imar parseli olduğu doğrulanmadı; terk varsa sonuç değişir.'], st.P.crs ? [] : ['Parselin haritadaki yeri bilinmiyor; seçilmediyse il yönetmeliği uygulanmamıştır.'], st.prog && st.prog.maliyet ? ['Maliyet: ' + st.prog.yil + ' resmî birim maliyeti ' + U.num(st.prog.birim, 0) + ' TL/m² (' + st.prog.sinif + '); KDV, arsa ve çevre düzenlemesi hariç, emsal harici alan ' + (st.prog.toplam - st.prog.enAz < 1 ? '%' : '%0–%') + U.num(st.prog.hariciOran, 0) + ' varsayıldı. Müteahhit teklifi değildir.'] : [], r.uyarilar, st.kUyari || [], r.notlar); y += 34; if ((st.ihlal || []).length) { yaz(70, y, 'SINIRA UYMAYAN KALEMLER', 23, { kalin: 1, renk: '#B3261E' }); y += 32; st.ihlal.forEach(function (x) { sar('• ' + x, 120).forEach(function (q) { yaz(70, y, q, 18, { renk: '#B3261E', kalin: 1 }); y += 24; }); }); y += 14; } if (n.length) { yaz(70, y, 'Uyarılar ve notlar', 23, { kalin: 1 }); y += 30; n.some(function (x) { var s = sar('• ' + x, 128); if (y + s.length * 22 > H - 130) { yaz(70, y, 'Diğer notlar araç sayfasındadır.', 16, { renk: '#555555' }); return true; } s.forEach(function (q) { yaz(70, y, q, 16.5, { renk: '#333333' }); y += 22; }); y += 5; return false; }); }
    h.push('<rect x="70" y="' + (H - 100) + '" width="1100" height="1.5" fill="#111111"/>'); yaz(70, H - 70, 'Ön inceleme içindir; resmî belge değildir. Bina biçimi ve bahçe temsilîdir. Kesin değerler idarenin imar durum belgesindedir.', 16.5); yaz(70, H - 44, 'topografya.com.tr/araclar/imar-hesaplayici · ' + (st.kural ? yonAd() + ' (mevzuat.gov.tr, 25.12.2026)' : 'Planlı Alanlar İmar Yönetmeliği (RG 24.12.2026, 33470 değişikliği dâhil)'), 15, { renk: '#555555' });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + h.join('') + '</svg>';
  }
  function jpegPdf(jpg, w, h) { // tek sayfalık PDF: A4'e yayılan bir JPEG
    var enc = function (t) { var u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i) & 255; return u; }, par = [], boy = 0, yer = [], ek = function (x) { var u = typeof x === 'string' ? enc(x) : x; par.push(u); boy += u.length; };
    ek('%PDF-1.4\n'); var ob = function (t) { yer.push(boy); ek(yer.length + ' 0 obj\n' + t); };
    ob('<</Type/Catalog/Pages 2 0 R>>\nendobj\n'); ob('<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n'); ob('<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>\nendobj\n');
    ob('<</Type/XObject/Subtype/Image/Width ' + w + '/Height ' + h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>\nstream\n'); ek(jpg); ek('\nendstream\nendobj\n');
    var c = 'q 595.28 0 0 841.89 0 0 cm /I Do Q'; ob('<</Length ' + c.length + '>>\nstream\n' + c + '\nendstream\nendobj\n');
    var x = boy; ek('xref\n0 6\n0000000000 65535 f \n' + yer.map(function (v) { return ('0000000000' + v).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer<</Size 6/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF');
    var o = new Uint8Array(boy), k = 0; par.forEach(function (u) { o.set(u, k); k += u.length; }); return o;
  }
  $('#im-rapor').addEventListener('click', function () {
    if (!st.kutle) return; var g = new Image(), W = 2480, H = 3508;
    g.onload = function () { var c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(g, 0, 0, W, H); c.toBlob(function (b) { if (!b) { U.toast('Dosya oluşturulamadı; sayfayı yenileyip yeniden deneyin'); return; } b.arrayBuffer().then(function (q) { var B = st.mode === 'dosya' ? st.bilgi : null; U.download('imar_raporu' + (B && B.ada ? '_' + B.ada + '_' + B.parsel : '') + '.pdf', jpegPdf(new Uint8Array(q), W, H), 'application/pdf'); }); }, 'image/jpeg', 0.9); };
    g.onerror = function () { U.toast('Rapor oluşturulamadı'); };
    g.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(raporSvg());
  });
  (function () {
    var svg = $('#im-3b'), s = null;
    var don = function (dx, dy) { st.az += dx; st.yuk = Math.max(0.2, Math.min(1.35, st.yuk + dy)); if (st.sonuc) kutleCiz(); };
    svg.addEventListener('pointerdown', function (e) { s = [e.clientX, e.clientY]; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* yok */ } });
    svg.addEventListener('pointermove', function (e) { if (!s) return; don((e.clientX - s[0]) * 0.01, e.pointerType === 'touch' ? 0 : (e.clientY - s[1]) * 0.006); s = [e.clientX, e.clientY]; });
    ['pointerup', 'pointercancel'].forEach(function (x) { svg.addEventListener(x, function () { s = null; }); });
    svg.addEventListener('keydown', function (e) { var y = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (y) { e.preventDefault(); don(y[0], y[1]); } });
  })();
  ['#im-bicim', '#im-dagilim', '#im-konum'].forEach(function (x) { $(x).addEventListener('change', function () { if (st.sonuc) { kutleKur(); haritaCiz(); sakla(); } }); });
  ['#im-dalan', '#im-dbrut', '#im-harici'].forEach(function (x) { $(x).addEventListener('input', function () { if (st.sonuc) { programYaz(); gorunum(); sakla(); } }); }); $('#im-otoyer').addEventListener('change', function () { if (st.sonuc) { programYaz(); gorunum(); sakla(); } });
  $('#im-yerlesim').addEventListener('change', function () { yerlesimSec(this.value); });
  $('#im-vkat').addEventListener('change', function () { var k = num(this.value), pk = ustKat(), en = villaMi() ? Math.min(3, pk) : pk; if (!(k >= 1)) k = st.sonuc.katAdedi; k = Math.round(k); if (k > en) U.toast(en < pk ? 'Villa en çok 3 katlı çizilir; daha yüksek için “Birden çok blok” seçin' : 'En çok ' + pk + ' kat çizilebilir'); yerlesimSec(yer(), Math.min(k, en)); });
  ['#im-daire', '#im-blok', '#im-ara', '#im-en', '#im-vtaban', '#im-vsira'].forEach(function (x) { $(x).addEventListener('input', function () { clearTimeout(st.td); st.td = setTimeout(function () { if (st.sonuc) { kutleKur(); haritaCiz(); sakla(); } }, 250); }); }); // ayrı zamanlayıcı: bekleyen hesabı iptal etmez
  $('#im-kats').addEventListener('input', function () { st.cizKat = +this.value; katstYaz(this.value); clearTimeout(st.t); st.t = setTimeout(hesapla, 60); });
  $('#im-katsw').addEventListener('click', function (e) { var b = e.target.closest('[data-kd]'); if (!b) return; var k = $('#im-kats'), v = Math.min(+k.max, Math.max(1, +k.value + +b.dataset.kd)); st.cizKat = v; k.value = v; katstYaz(v); hesapla(); });
  $('#im-golge').addEventListener('change', function () { $('#im-saatw').hidden = !$('#im-golge').value; if (st.sonuc) kutleCiz(); });
  $('#im-saat').addEventListener('input', function () { if (st.sonuc) kutleCiz(); });
  function parHalka() { return st.pts.map(function (p) { return [p.y, p.x]; }); }
  $('#im-dxf3').addEventListener('click', function () { if (st.kutle) U.download('bina_kutlesi_3b.dxf', F.encodeDxf(KU.dxf3b(st.kutle, parHalka(), st.env.geometri))); });
  function bgr(t) { return [t[1][2], t[1][1], t[1][0]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  $('#im-kml3').addEventListener('click', function () {
    if (!st.sonuc || !st.P.crs) return; var crs = st.P.crs;
    U.download('imar_parsel.kml', KU.kml3b(st.kutle, parHalka(), function (p) { return K.transform(crs, 'geo-turef', { y: p[0], x: p[1] }); }, 'Parsel, yapı yaklaşma sınırı ve bina', { zemin: bgr(katTonu({ no: 0 })), kat: bgr(katTonu({ no: 1 })) }, st.env.geometri, st.mode === 'dosya' ? st.bilgi : null));
  });
  $('#im-png').addEventListener('click', function () {
    if (!st.kutle) return; var g = new Image(), x = '<svg xmlns="http://www.w3.org/2000/svg" width="1680" height="1320" viewBox="0 0 560 440">' + $('#im-3b').innerHTML + '<text x="548" y="430" text-anchor="end" font-size="10" font-family="Arial,sans-serif" fill="#555555">' + U.esc((st.mode === 'dosya' && st.bilgi && st.bilgi.ada ? st.bilgi.ada + ' ada ' + st.bilgi.parsel + ' parsel · ' : '') + new Date().toLocaleDateString('tr-TR')) + ' · topografya.com.tr · ön inceleme şeması, resmî belge değildir; görünüm temsilîdir</text></svg>';
    g.onload = function () { var c = document.createElement('canvas'); c.width = 1680; c.height = 1320; c.getContext('2d').drawImage(g, 0, 0); c.toBlob(function (b) { if (!b) { U.toast('Dosya oluşturulamadı; sayfayı yenileyip yeniden deneyin'); return; } b.arrayBuffer().then(function (q) { U.download('bina_kutlesi.png', new Uint8Array(q), 'image/png'); }); }, 'image/png'); };
    g.onerror = function () { U.toast('Görsel oluşturulamadı'); };
    g.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(x);
  });

  // ---------- İmar durumu belgesi (pdf.js 3.11.174, Apache-2.0; yalnız dosya seçilince yüklenir) ----------
  var PDFK = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/', oneri = null;
  $('#im-metb').addEventListener('click', function () { var o = $('#im-pdfo'); o.hidden = false; o.innerHTML = '<label class="f" for="im-met">Sayfanın yazısını buraya yapıştırın<textarea id="im-met" spellcheck="false" rows="5"></textarea></label><p class="hint">Belediyenin imar durumu sayfasında Ctrl+A ve Ctrl+C ile kopyalayıp burada Ctrl+V yapın. En doğru sonucu bu yöntem verir.</p><button class="btn sm" type="button" id="im-meto">Oku</button>'; $('#im-met').focus(); });
  $('#im-pdfo').addEventListener('click', function (e) { if (e.target.id === 'im-meto') { var t = $('#im-met').value; if (t.trim()) oneriGoster(KU.belgedenOku(t), false); } });
  $('#im-pdfo').addEventListener('paste', function (e) { if (e.target.id === 'im-met') setTimeout(function () { var m = $('#im-met'); if (m && m.value.trim().length > 20) oneriGoster(KU.belgedenOku(m.value), false); }, 0); });
  $('#im-pdfb').addEventListener('click', function () { $('#im-pdf').click(); });
  $('#im-pdf').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) pdfOku(f); });
  function pdfAc(buf) {
    // işçi betiği ana sayfada yüklenir (window.pdfjsWorker); isEvalSupported kapalı: PDF içindeki yazı tipi kodu çalıştırılmaz (CVE-2024-4367)
    return U.loadScript(PDFK + 'pdf.min.js').then(function () { return U.loadScript(PDFK + 'pdf.worker.min.js'); }).then(function () {
      return window.pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise;
    });
  }
  function sayfalar(doc, enCok, f) { var is = [], n = Math.min(doc.numPages, enCok); for (var i = 1; i <= n; i++) is.push(doc.getPage(i).then(f)); return Promise.all(is); }
  function pdfMetin(doc) { return sayfalar(doc, 10, function (pg) { return pg.getTextContent().then(function (t) { return t.items.map(function (x) { return x.str; }).join(' '); }); }).then(function (a) { return a.join(' '); }); }
  function pdfResim(doc) { // ilk iki sayfa, 250 dpi
    return sayfalar(doc, 2, function (pg) { var v = pg.getViewport({ scale: Math.min(250 / 72, 3000 / pg.getViewport({ scale: 1 }).width) }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; return pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise.then(function () { return c; }); });
  }
  function resimAc(f) { return Promise.resolve().then(function () { return createImageBitmap(f); }).catch(function () { return new Promise(function (ok, no) { var g = new Image(); g.onload = function () { ok(g); }; g.onerror = function () { no(new Error('Görsel açılamadı')); }; g.src = URL.createObjectURL(f); }); }).then(function (b) { var k = Math.min(3, Math.max(1, 1700 / b.width)), c = document.createElement('canvas'); if (b.width * k > 3000) k = 3000 / b.width; k = Math.min(k, Math.sqrt(16e6 / (b.width * b.height))); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return [c]; }); }
  // Belgelerdeki açık kırmızı “ÖRNEKTİR” filigranı beyaza çevrilir; başka işlem yapılmaz (denemede rakam hatası en az bu ayarda)
  function sadelestir(c) { var x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), q = d.data; for (var i = 0; i < q.length; i += 4) if (q[i] > 225 && q[i + 1] > 150) q[i] = q[i + 1] = q[i + 2] = 255; x.putImageData(d, 0, 0); return c; }
  // Karakter tanıma: tesseract.js 7.0.0 (Apache-2.0) + Türkçe dil verisi, jsDelivr; yalnız belge resimse yüklenir
  var NPM = 'https://cdn.jsdelivr.net/npm/', isci = null;
  function tani(tuvaller, durum) {
    durum('Belge resim biçiminde; yazılar tanınıyor. İlk seferde gerekli dosyaların inmesi yarım dakika sürebilir…');
    if (!isci) { isci = U.loadScript(NPM + 'tesseract.js@7.0.0/dist/tesseract.min.js').then(function () { return window.Tesseract.createWorker('tur', 1, Object.assign({ workerPath: NPM + 'tesseract.js@7.0.0/dist/worker.min.js', corePath: NPM + 'tesseract.js-core@7.0.0', langPath: NPM + '@tesseract.js-data/tur@1.0.0/4.0.0_best_int' }, window.TOPO_OCR || {})); }); isci.catch(function () { isci = null; }); }
    return isci.then(function (w) { var s = Promise.resolve([]); tuvaller.forEach(function (c, i) { s = s.then(function (a) { durum('Yazılar tanınıyor: sayfa ' + (i + 1) + ' / ' + tuvaller.length + '…'); return w.recognize(sadelestir(c)).then(function (r) { return a.concat(r.data.text); }); }); }); return s; }).then(function (a) { return a.join('\n'); });
  }
  var okuNo = 0;
  function pdfOku(f) {
    var no = ++okuNo; if (f.size > 31457280) { $('#im-pdfo').hidden = false; $('#im-pdfo').innerHTML = '<p class="im-uyar">Belge çok büyük (en çok 30 MB).</p>'; return; }
    var o = $('#im-pdfo'), pdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name), durum = function (x) { if (no !== okuNo) return; o.hidden = false; o.innerHTML = '<p class="hint">' + x + '</p>'; };
    durum('Belge okunuyor…');
    var is = pdf ? f.arrayBuffer().then(function (b) { return pdfAc(new Uint8Array(b)); }).then(function (doc) { return pdfMetin(doc).then(function (t) { var r = KU.belgedenOku(t); return r.metinVar ? { r: r } : pdfResim(doc).then(function (c) { return tani(c, durum); }).then(function (t2) { return { r: KU.belgedenOku(t2), ocr: true }; }); }); })
      : resimAc(f).then(function (c) { return tani(c, durum); }).then(function (t) { return { r: KU.belgedenOku(t), ocr: true }; });
    is.then(function (s) { if (no === okuNo) oneriGoster(s.r, s.ocr); }).catch(function (e) { if (no !== okuNo) return; o.innerHTML = '<p class="im-uyar">Belge okunamadı' + (e && e.name === 'PasswordException' ? '; parola korumalı' : '') + '. Değerleri elle girebilirsiniz.</p>'; if (window.console) console.warn(e); });
  }
  function oneriGoster(r, ocr) {
    var o = $('#im-pdfo'), d = r.degerler, AD = { bolge: 'Kullanım', nizam: 'Yapı nizamı', taks: 'TAKS', kaks: 'KAKS (emsal)', kat: 'Kat adedi', hmax: 'En çok yükseklik (m)', on: 'Ön bahçe (m)', yan: 'Yan bahçe (m)', arka: 'Arka bahçe (m)', alan: 'Hesaba esas alan (m²)' }, NZ = { ayrik: 'Ayrık', blok: 'Blok', bitisik: 'Bitişik' }, BG = {}; I.KULLANIM.forEach(function (k) { BG[k[0]] = k[1]; });
    if (r.tapuAlani) d.alan = { deger: r.tapuAlani, parca: 'Tapu alanı ' + m2(r.tapuAlani), celiski: false };
    var ks = Object.keys(AD).filter(function (k) { return d[k]; });
    if (!ks.length) { o.innerHTML = '<p class="im-uyar">Belgede tanınan bir plan değeri bulunamadı. Değerleri elle girin.</p>'; return; }
    oneri = d; var B = st.mode === 'dosya' ? st.bilgi : null, h = '';
    if (r.ada && B && B.ada && (r.ada !== B.ada || r.parsel !== B.parsel)) h += '<p class="im-uyar"><strong>Belge ile parsel dosyası farklı.</strong> Belge ' + U.esc(r.ada + ' ada ' + r.parsel) + ' parsele, yüklediğiniz dosya ' + U.esc(B.ada + ' ada ' + B.parsel) + ' parsele ait. ' + (ocr ? 'Numara resimden okunduğu için belgeden de denetleyin.' : 'Doğru belgeyi seçtiğinizden emin olun.') + '</p>';
    else if (r.ada) h += '<p class="hint">Belgedeki parsel: ' + U.esc(r.ada + ' ada ' + r.parsel + ' parsel') + (B && B.ada ? ' (dosyayla aynı)' : '') + '</p>';
    if (!r.ada && B && B.ada && r.hamAdaParsel && r.hamAdaParsel.indexOf(B.ada) === 0 && r.hamAdaParsel.slice(-B.parsel.length) === B.parsel) h += '<p class="hint">Belgedeki parsel: ' + U.esc(B.ada + ' ada ' + B.parsel + ' parsel') + ' (dosyayla aynı)</p>';
    if (d.taks && d.taks.deger == null && d.kaks && d.kaks.deger == null && (!d.kat || d.kat.deger == null) && (!d.hmax || d.hmax.deger == null)) h += '<p class="im-uyar"><strong>Belgede yapılaşma koşulu yazmıyor.</strong> TAKS, emsal, kat ve yükseklik boş. Böyle alanlarda koşullar çoğunlukla plan notlarında ya da vaziyet planında belirlenir; onlara bakmadan bu araçla sonuç çıkarmayın.</p>';
    if (r.fonksiyonAlani && r.tapuAlani && r.tapuAlani - r.fonksiyonAlani > 1) h += '<p class="hint">Seçili kullanım parselin ' + m2(r.fonksiyonAlani) + '’lik bölümünde; tapu alanı ' + m2(r.tapuAlani) + '. Kalan ' + m2(r.tapuAlani - r.fonksiyonAlani) + ' başka bir kullanımda ya da terk olabilir.</p>';
    if (r.kismen) h += '<p class="im-uyar">Parsel planda birden çok kullanıma ayrılmış görünüyor (“Kısmen”). Hesap yalnız yapılaşmaya açık bölüm için yapılmalıdır; parselin tamamı kullanılmaz.</p>';
    var bos = function (k) { return !d[k] || d[k].deger == null; }, yk = [['taks', 'TAKS'], ['kaks', 'KAKS'], ['kat', 'Kat adedi'], ['hmax', 'En çok yükseklik']].filter(function (x) { return bos(x[0]); });
    if (yk.length && yk.length < 4) h += '<p class="im-uyar"><strong>Belgede bulunamayan:</strong> ' + yk.map(function (x) { return x[1]; }).join(', ') + '. Bu kutular boş bırakılır. ' + (!bos('kat') ? 'Bina yine çizilir.' : !bos('hmax') || !bos('kaks') ? 'Kat adedi ' + (!bos('hmax') ? 'en çok yükseklikten' : 'emsalden') + ' tahmin edilip bina çizilir; planınızdaki kat adedini biliyorsanız yazın.' : 'Binanın çizilmesi için kat adedini siz yazın.') + '</p>';
    if (ocr) h += '<p class="hint">Değerler resimden okundu. Her birini belgeyle karşılaştırın.</p>';
    o.innerHTML = h + '<div class="scroll"><table class="t"><thead><tr><th></th><th>Kalem</th><th class="num">Değer</th><th>Belgede geçtiği yer</th></tr></thead><tbody>' + ks.map(function (k) { var x = d[k]; return '<tr><td><input type="checkbox" data-on="' + k + '"' + (x.celiski ? '' : ' checked') + ' aria-label="' + AD[k] + ' değerini kullan"></td><td>' + AD[k] + '</td><td class="num">' + (x.deger == null ? 'boş' : k === 'bolge' ? BG[x.deger] : k === 'nizam' ? NZ[x.deger] : String(x.deger).replace('.', ',')) + '</td><td class="m">' + U.esc(x.parca) + (x.aralik ? '<br><strong>Aralık ya da şüpheli değer; belgeden bakıp siz yazın</strong>' : x.celiski ? '<br><strong>Belgede birden çok farklı değer var</strong>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="actions" style="margin-top:8px"><button class="btn sm" type="button" id="im-pdfu">İşaretli değerleri kullan</button><button class="btn ghost sm" type="button" id="im-pdfk">Vazgeç</button></div>';
  }
  // okuma sonrası: tapu alanı ve parsel eşleşmesi
  $('#im-pdfo').addEventListener('click', function (e) {
    var o = $('#im-pdfo');
    if (e.target.id === 'im-pdfk') { o.hidden = true; o.innerHTML = ''; }
    if (e.target.id !== 'im-pdfu' || !oneri) return;
    var ID = { bolge: '#im-bolge', nizam: '#im-nizam', taks: '#im-taks', kaks: '#im-kaks', kat: '#im-kat', hmax: '#im-hmax', on: '#im-on', yan: '#im-yan', arka: '#im-arka', alan: '#im-alan' }, n = 0; st.cizKat = null;
    U.$$('[data-on]', o).forEach(function (c) { if (!c.checked) return; var k = c.dataset.on; $(ID[k]).value = oneri[k].deger == null ? '' : k === 'nizam' || k === 'bolge' ? oneri[k].deger : String(oneri[k].deger).replace('.', ','); n++; if (k === 'taks') $('#im-taksacik').checked = oneri[k].deger != null; if (oneri[k].deger != null && (k === 'on' || k === 'yan' || k === 'arka')) $('#im-on').closest('details').open = $('#im-ayr').open = true; });
    var bosal = []; ['taks', 'kaks', 'kat', 'hmax'].forEach(function (k) { var c = U.$('[data-on="' + k + '"]', o); if ((!c || !c.checked) && $(ID[k]).value.trim()) bosal.push({ taks: 'TAKS', kaks: 'KAKS', kat: 'kat adedi', hmax: 'en çok yükseklik' }[k]); });
    ['taks', 'kaks', 'kat', 'hmax'].forEach(function (k) { var c = U.$('[data-on="' + k + '"]', o); if (!c || !c.checked) $(ID[k]).value = ''; }); // örnek ya da eski değer kalmasın
    o.hidden = true; o.innerHTML = ''; U.toast(n + ' değer yazıldı' + (bosal.length ? '; belgede olmayan ' + bosal.join(', ') + ' boşaltıldı' : '')); st.belge = true; st.belgeOnce = !st.filePts; if (!st.filePts && st.mode === 'dik' && !st.elleOlcu) U.$('.subtabs[data-group="im"]', root)._select('dosya'); nizamDegisti(); hesapla();
  });

  // ---------- Olaylar ----------
  U.$('.subtabs[data-group="im"]', root).addEventListener('tabchange', function (e) { if (st.sessiz) { st.mode = e.detail; return; } if (e.detail === st.mode && st.hazir) return; st.mode = e.detail; st.cepheSor = e.detail === 'dosya' && !!st.filePts; st.turler = null; st.ozel = {}; st.yol = {}; hesapla(); });
  ['#im-w', '#im-d', '#im-taks', '#im-kaks', '#im-kat', '#im-hmax', '#im-on', '#im-yan', '#im-arka', '#im-bod', '#im-bodk', '#im-kzy', '#im-kdy', '#im-alan', '#im-terkd', '#im-terka', '#im-koran'].forEach(function (s) { $(s).addEventListener('input', function () { clearTimeout(st.t); st.t = setTimeout(hesapla, 250); }); });
  ['#im-w', '#im-d'].forEach(function (x) { $(x).addEventListener('input', function () { st.elleOlcu = true; }); });
  $('#im-pts').addEventListener('input', function () { st.koorCrs = null;  clearTimeout(st.t); st.t = setTimeout(function () { st.turler = null; hesapla(); }, 400); });
  $('#im-nizam').addEventListener('change', nizamDegisti);
  ['#im-il', '#im-bkn', '#im-katsay', '#im-nizam', '#im-bolge', '#im-asma', '#im-tek', '#im-taksacik', '#im-artis', '#im-azkat', '#im-emsyok'].forEach(function (s) { $(s).addEventListener('change', hesapla); });
  $('#im-pts').value = '1 500000,00 4400000,00\n2 500022,50 4400002,00\n3 500020,00 4400031,00\n4 500004,00 4400030,00\n5 499999,00 4400016,00';
  hesapla();
  // paylaşılan bağlantı: kullanıcı bir şey değiştirene kadar tarayıcıdaki kendi kaydının üstüne yazılmaz
  function baglanti(h) { st.paylasim = true; durumYukle(JSON.parse(b64coz(h))); kartlar(); adimlar(); U.$('.subtabs[data-group="imgor"]', root)._select('kutle'); }
  ['input', 'change'].forEach(function (x) { root.addEventListener(x, function () { st.paylasim = false; }, true); });
  window.addEventListener('hashchange', function () { var h = /^#p=([\w-]+)$/.exec(location.hash); if (h) try { baglanti(h[1]); } catch (e) { U.toast('Bağlantı açılamadı'); } });
  // açılış: paylaşım bağlantısı ya da son çalışma
  try {
    var hp = /^#p=([\w-]+)$/.exec(location.hash);
    if (hp) baglanti(hp[1]);
    { var ky = kayitli(); if (ky && ky.v === 1) { var kb = ky.b || {}; $('#im-devam').hidden = $('#im-sil').hidden = false; $('#im-devam').textContent = 'Kaldığım yerden devam et' + (kb.ada ? ' (' + kb.ada + '/' + kb.parsel + ')' : ''); } }
  } catch (e) { U.toast('Bağlantı açılamadı'); }
  st.hazir = true; adimlar();
}};

(function(){var s=document.getElementById('t-imar');U.subtabs(s);TOOLS['imar'].init(s);})();