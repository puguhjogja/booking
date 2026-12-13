/*! FREEDOM Booking — skrip embed untuk website hotel
 *
 * Pasang SATU dari tiga cara ini di website hotel Anda (ganti jogja dengan kode hotel):
 *
 * 1) Tombol popup melayang (paling mudah):
 *    <script src="https://DOMAIN-ANDA/js/embed.js" data-hotel="jogja" data-mode="float" async></script>
 *
 * 2) Tombol popup di tempat skrip diletakkan:
 *    <script src="https://DOMAIN-ANDA/js/embed.js" data-hotel="jogja" data-mode="button" data-label="Pesan Sekarang" async></script>
 *
 * 3) Formulir pemesanan tertanam (tinggi menyesuaikan otomatis):
 *    <div data-freedom-booking data-hotel="jogja"></div>
 *    <script src="https://DOMAIN-ANDA/js/embed.js" async></script>
 *
 * Opsi (atribut data-*): data-hotel, data-mode (float | button | inline), data-label, data-accent (warna hex, mis. #0f766e),
 * data-hero="0" (sembunyikan header hero), data-src (alamat booking.html bila berbeda lokasi).
 * API: FreedomBooking.open('jogja', { accent: '#0f766e' })
 *
 * Stok kamar SAMA dengan yang dijual di OTA (satu sumber data), tanpa komisi OTA, dan overbooking dicegah oleh database.
 */
(function () {
  'use strict';
  if (window.FreedomBooking) return;

  var script = document.currentScript;
  if (!script) { var all = document.getElementsByTagName('script'); for (var i = all.length - 1; i >= 0; i--) { if (/embed\.js(\?|#|$)/.test(all[i].src)) { script = all[i]; break; } } }
  var DEFAULT_SRC = script && script.src ? new URL('../booking.html', script.src).href : '';

  var frames = [];

  function cleanCode(c) { c = String(c || '').toLowerCase(); return /^[a-z0-9][a-z0-9_-]{1,39}$/.test(c) ? c : ''; }
  function cleanAccent(a) { a = String(a || '').replace(/^#/, ''); return /^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(a) ? '#' + a : ''; }
  function frameUrl(hotel, o) {
    var u = new URL((o && o.src) || DEFAULT_SRC);
    u.searchParams.set('h', hotel);
    u.searchParams.set('embed', '1');
    var ac = cleanAccent(o && o.accent); if (ac) u.searchParams.set('accent', ac.slice(1));
    if (o && String(o.hero) === '0') u.searchParams.set('hero', '0');
    return u.href;
  }
  function makeFrame(src, css) {
    var f = document.createElement('iframe');
    f.src = src; f.title = 'Pemesanan kamar'; f.setAttribute('loading', 'lazy'); f.setAttribute('allow', 'clipboard-write');
    f.style.cssText = 'width:100%;max-width:100%;border:0;display:block;background:transparent;' + (css || '');
    return f;
  }
  function note(host, msg) { host.textContent = msg; host.style.cssText = 'font:14px system-ui,sans-serif;color:#b3262b;padding:12px'; }

  /* pesan dari halaman booking: tinggi konten & dialog terbuka */
  window.addEventListener('message', function (e) {
    var d = e.data; if (!d || d.type !== 'freedom-booking') return;
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i]; if (f.el.contentWindow !== e.source) continue;
      if (d.event === 'height' && f.auto && d.height > 0) f.el.style.height = Math.max(420, Math.ceil(d.height)) + 'px';
      if (d.event === 'modal' && d.open && f.auto) { try { f.el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) { f.el.scrollIntoView(); } }
    }
  });

  /* ---- formulir tertanam ---- */
  function mountInline(host) {
    if (host.getAttribute('data-mounted')) return; host.setAttribute('data-mounted', '1');
    var hotel = cleanCode(host.getAttribute('data-hotel'));
    if (!hotel) return note(host, 'FREEDOM Booking: atribut data-hotel tidak valid.');
    if (!DEFAULT_SRC && !host.getAttribute('data-src')) return note(host, 'FREEDOM Booking: alamat booking.html tidak diketahui.');
    var f = makeFrame(frameUrl(hotel, { src: host.getAttribute('data-src'), accent: host.getAttribute('data-accent'), hero: host.getAttribute('data-hero') }), 'height:900px;border-radius:18px;');
    host.appendChild(f); frames.push({ el: f, auto: true });
  }

  /* ---- popup ---- */
  var popup = null;
  function closePopup() {
    if (!popup) return;
    frames = frames.filter(function (f) { return f.el !== popup.frame; });
    popup.ov.remove(); document.documentElement.style.overflow = popup.prevOverflow; document.removeEventListener('keydown', onKey); popup = null;
  }
  function onKey(e) { if (e.key === 'Escape') closePopup(); }
  function openPopup(hotel, o) {
    hotel = cleanCode(hotel); o = o || {};
    if (!hotel) { console.warn('FreedomBooking: kode hotel tidak valid'); return; }
    if (popup) closePopup();
    var small = window.innerWidth < 640;
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;background:rgba(15,18,45,.62);display:flex;align-items:center;justify-content:center;padding:' + (small ? '0' : '24px');
    var box = document.createElement('div');
    box.style.cssText = 'position:relative;background:#fff;overflow:hidden;box-shadow:0 40px 80px -30px rgba(10,15,60,.7);width:' + (small ? '100%' : 'min(1120px,100%)') + ';height:' + (small ? '100%' : 'min(92vh,920px)') + ';border-radius:' + (small ? '0' : '22px');
    var bar = document.createElement('div');
    bar.style.cssText = 'height:48px;display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 18px;background:#fff;border-bottom:1px solid #e6e9f5;font:700 14px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#14182f';
    bar.textContent = 'Pesan kamar';
    var x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Tutup');
    x.textContent = '✕'; x.style.cssText = 'width:36px;height:36px;border-radius:50%;border:0;background:#eef1fb;cursor:pointer;font-size:15px;line-height:1;color:#14182f';
    x.onclick = closePopup; bar.appendChild(x);
    var f = makeFrame(frameUrl(hotel, o), 'height:calc(100% - 48px);border-radius:0;');
    f.removeAttribute('loading');
    box.appendChild(bar); box.appendChild(f); ov.appendChild(box);
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) closePopup(); });
    document.body.appendChild(ov);
    popup = { ov: ov, frame: f, prevOverflow: document.documentElement.style.overflow };
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    frames.push({ el: f, auto: false });
  }

  function buttonEl(label, accent, floating) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = label || 'Pesan Sekarang';
    var ac = cleanAccent(accent) || '#4f46e5';
    b.style.cssText = 'font:700 15px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;border:0;cursor:pointer;border-radius:999px;padding:14px 24px;background:' + ac + ';box-shadow:0 14px 28px -12px ' + ac + ';' +
      (floating ? 'position:fixed;right:20px;bottom:20px;z-index:2147482000;' : '');
    return b;
  }

  function init() {
    var nodes = document.querySelectorAll('[data-freedom-booking]');
    for (var i = 0; i < nodes.length; i++) mountInline(nodes[i]);
    if (script && script.getAttribute('data-hotel')) {
      var hotel = script.getAttribute('data-hotel'), mode = (script.getAttribute('data-mode') || 'float').toLowerCase();
      var o = { src: script.getAttribute('data-src'), accent: script.getAttribute('data-accent'), hero: script.getAttribute('data-hero') };
      if (mode === 'inline') {
        var host = document.createElement('div'); host.setAttribute('data-freedom-booking', ''); host.setAttribute('data-hotel', hotel);
        ['data-src', 'data-accent', 'data-hero'].forEach(function (k) { if (script.getAttribute(k)) host.setAttribute(k, script.getAttribute(k)); });
        script.parentNode.insertBefore(host, script); mountInline(host);
      } else {
        var b = buttonEl(script.getAttribute('data-label'), o.accent, mode !== 'button');
        b.onclick = function () { openPopup(hotel, o); };
        if (mode === 'button') script.parentNode.insertBefore(b, script); else document.body.appendChild(b);
      }
    }
  }

  window.FreedomBooking = { open: openPopup, mount: mountInline };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
