/* Tom Kit · silent updates (v1.0)
   Drop-in for every app: load this file with defer (or inline it: it never contains a closing script tag),
   put a meta tag name="app-version" content="1.2.3" in index.html and the same "version" in app.json.

   What it does, with zero taps from the user:
   - checks app.json (never from cache) on open, when the app comes back to the screen, when the
     network returns and every few minutes;
   - when the version changed, it reloads at a safe moment: right away if the app is in the background,
     otherwise as soon as nobody is typing, no dialog is open and the screen has been idle a few seconds;
   - keeps the scroll position and the #route across the reload and shows a tiny "Updated" chip;
   - never loops: at most 2 automatic reloads per version.
   Apps can veto a moment with  TomUpdate.canReload = () => !hayCambiosSinGuardar;
   (or set it before this file loads:  window.TOM_UPDATE = { canReload: () => … })
   and read the version with  TomUpdate.version. Works with or without a service worker
   (Mothership Apps on Android 5 has none), in Chrome 60+, Safari 12+ and Firefox. */
(function () {
  'use strict';
  var meta = document.querySelector('meta[name="app-version"]');
  var VERSION = meta ? meta.content : '';
  var cfg = window.TOM_UPDATE || {};
  var EVERY = (cfg.everyMinutes || 5) * 60000, IDLE = cfg.idleMs || 4000, CHIP = cfg.chip !== false;
  var manifestUrl = cfg.url || 'app.json';
  var KEY = 'tom-update:' + location.pathname;
  var pending = null, lastInput = Date.now(), timer = null, checking = false;

  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function forget(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

  function busy() {
    var a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
    if (document.querySelector('dialog[open],[data-busy],[aria-busy="true"]')) return true;
    try { if (api.canReload && api.canReload() === false) return true; } catch (e) { return true; }
    return false;
  }

  function reloadNow() {
    var tries = Number(store(KEY + ':tries:' + pending) || 0);
    if (tries >= 2) return;                      // already tried twice for this version: wait for next open
    store(KEY + ':tries:' + pending, String(tries + 1));
    store(KEY + ':restore', JSON.stringify({ y: window.scrollY, from: VERSION, to: pending, t: Date.now() }));
    var go = function () { location.reload(); };
    var sw = navigator.serviceWorker;
    // refresh the HTTP cache of the page first, so a plain reload can't bring back the old copy
    var page = fetch(location.href, { cache: 'reload', credentials: 'same-origin' }).catch(function () {});
    var reg = sw && sw.getRegistration ? sw.getRegistration().then(function (r) { return r && r.update(); }).catch(function () {}) : null;
    Promise.all([page, reg]).then(go, go);
    setTimeout(go, 4000);
  }

  function maybeApply() {
    if (!pending) return;
    if (document.visibilityState === 'hidden') return reloadNow();
    if (!busy() && Date.now() - lastInput >= IDLE) return reloadNow();
    clearTimeout(timer);
    timer = setTimeout(maybeApply, 1000);
  }

  function check() {
    if (checking || !VERSION || navigator.onLine === false || !/^https?:$/.test(location.protocol)) return Promise.resolve(false);
    checking = true;
    var sep = manifestUrl.indexOf('?') < 0 ? '?' : '&';
    return fetch(manifestUrl + sep + 't=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        checking = false;
        var v = j && j.version ? String(j.version) : '';
        if (v && v !== VERSION) { pending = v; maybeApply(); return true; }
        return false;
      }, function () { checking = false; return false; });
  }

  function restore() {
    var raw = store(KEY + ':restore');
    if (!raw) return;
    forget(KEY + ':restore');
    var s; try { s = JSON.parse(raw); } catch (e) { return; }
    if (!s || Date.now() - s.t > 60000) return;
    if (s.to === VERSION) forget(KEY + ':tries:' + s.to);
    var y = s.y || 0;
    var back = function () { window.scrollTo(0, y); };
    if (document.readyState === 'complete') back(); else window.addEventListener('load', back);
    if (CHIP && s.to === VERSION) chip((cfg.chipText || (/^es/i.test(document.documentElement.lang) ? 'Actualizada' : 'Updated')) + ' · v' + VERSION);
  }

  function chip(text) {
    var go = function () {
      var c = document.createElement('div');
      c.textContent = text;
      c.setAttribute('role', 'status');
      c.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);' +
        'background:rgba(20,20,20,.88);color:#fff;font:500 13px/1 system-ui,sans-serif;padding:8px 14px;border-radius:999px;' +
        'z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .25s';
      document.body.appendChild(c);
      requestAnimationFrame(function () { c.style.opacity = '1'; });
      setTimeout(function () { c.style.opacity = '0'; setTimeout(function () { c.remove(); }, 400); }, 1800);
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }

  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastInput = Date.now(); }, { passive: true, capture: true });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') maybeApply(); else check();
  });
  window.addEventListener('focus', check);
  window.addEventListener('online', check);
  setInterval(check, EVERY);

  if ('serviceWorker' in navigator && cfg.sw !== false) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(cfg.sw || 'sw.js', { updateViaCache: 'none' }).catch(function () {});
    });
  }

  var api = window.TomUpdate = { version: VERSION, check: check, canReload: cfg.canReload || null, _apply: maybeApply };
  restore();
  setTimeout(check, 1500);
})();
