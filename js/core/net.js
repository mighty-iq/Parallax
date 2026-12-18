/* PX.core.net: the network layer of Parallax Online (v1.4; docs/dev/v1.4/ONLINE.md "App"). Parallax runs offline; this
   file is used only by the opt-in online layer (js/ui/online.js, js/ui/boards.js) and sends nothing by itself.

     ADDRESS                 the Worker's address ('' until the owner's setup: then no online part shows anywhere)
     SITE                    the website's address, where Parallax Online works
     where() → { on, why, base, app, test }
                             on: online can run on this page. why: 'ok' | 'no-address' or 'browser' (show nothing;
                             'browser': no WebCrypto here, which the sign-in needs) | 'file' | 'framed' | 'single' |
                             'origin' (show one line with SITE instead). base: the Worker's address; app: this page's
                             address (no query, no fragment), where a sign-in returns.
                             Online runs only on https://mighty-iq.github.io from the multi-file app (the installed
                             app is the same), or on http://127.0.0.1 or localhost when a test sets
                             window.PX_ONLINE_TEST = { base: 'http://127.0.0.1:<port>' } before the app loads.
     nonce() → 64 lowercase hex characters (32 random bytes)     sha256Hex(text) → Promise<64 hex characters>
     signInUrl(nh)           the sign-in start on the Worker: ?ret=<this page's path>&nh=<SHA-256 of the device's
                             nonce> (RV-online-1.4 H1: the login code is bound to the device that started it)
     request(method, path, { body, token, timeout, quiet }) → Promise<{ ok, status, data, code, message }>
                             JSON in and out, a timeout (12 s), the bearer token, no cookies, no referrer. Never
                             rejects: failures come back as { ok: false, code, message } in plain words ('offline',
                             'timeout', 'network', 'busy', or the server's own code and message).
     busy() → bool           true while an item or its stimulus is on screen, or while a session or the Climb runs
                             (CLAUDE.md rule 7): request() then sends nothing ('busy'). quiet(fn) adds a test of its own.
     sent                    the last 50 requests ({ at, method, path, status }), for tests
   Code under the MIT licence; built by the Chimera community (https://discord.gg/chmr). */
(function (PX) {
  'use strict';

  var win = window;
  var ADDRESS = ''; // the Worker's address, e.g. 'https://parallax.<subdomain>.workers.dev' (the lead fills it in)
  var APP_ORIGIN = 'https://mighty-iq.github.io';
  var SITE = 'https://mighty-iq.github.io/Parallax/';
  var TEST_RE = /^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}$/;
  var TIMEOUT = 12000;

  function loc() { try { return win.location || null; } catch (e) { return null; } }
  function framed() { try { return win.self !== win.top; } catch (e) { return true; } }
  // The multi-file app links its stylesheets; the single-file build has them inline (as app.js's home-screen links)
  function multiFile() {
    try { return !!(win.document && win.document.querySelector('link[rel="stylesheet"][href$="css/base.css"]')); } catch (e) { return false; }
  }

  // WebCrypto: random bytes and SHA-256 (a secure context has both: the live site is https, the local test origins
  // are 127.0.0.1 and localhost)
  function cryptoOk() {
    try { var c = win.crypto; return !!(c && typeof c.getRandomValues === 'function' && c.subtle && typeof c.subtle.digest === 'function'); } catch (e) { return false; }
  }

  var cached = null;
  function where() {
    if (cached) return cached;
    var L = loc(), origin = '', proto = '';
    try { origin = String(L && L.origin || ''); proto = String(L && L.protocol || ''); } catch (e) { origin = ''; }
    var app = '';
    try { app = L ? String(L.origin) + String(L.pathname || '/') : ''; } catch (e) { app = ''; }
    var t = null;
    try { t = win.PX_ONLINE_TEST && typeof win.PX_ONLINE_TEST === 'object' ? win.PX_ONLINE_TEST : null; } catch (e) { t = null; }
    // the test switch stands in for the address (so tests see the website line from a file or a frame too), but
    // online runs on it only from a local test origin
    var tBase = t && typeof t.base === 'string' && TEST_RE.test(t.base) ? t.base : null;
    var base = tBase || ADDRESS, testOk = !!tBase && TEST_RE.test(origin);
    var out = { on: false, why: 'ok', base: base, app: app, test: testOk, site: SITE };
    if (!base) out.why = 'no-address';
    else if (proto === 'file:') out.why = 'file';
    else if (framed() || origin === 'null' || !origin) out.why = 'framed';
    else if (!multiFile()) out.why = 'single';
    else if (!testOk && origin !== APP_ORIGIN) out.why = 'origin';
    else if (!cryptoOk()) out.why = 'browser';
    else out.on = true;
    cached = out;
    return out;
  }

  /* ---------- the rule-7 guard ---------- */

  var quiets = [];
  function quiet(fn) { if (typeof fn === 'function') quiets.push(fn); }
  function busy() {
    try {
      var b = win.document && win.document.body;
      if (b && (b.classList.contains('px-stim') || b.classList.contains('px-item'))) return true;
    } catch (e) { /* no document: not busy */ }
    for (var i = 0; i < quiets.length; i++) { try { if (quiets[i]()) return true; } catch (e) { /* a broken test never blocks */ } }
    return false;
  }

  /* ---------- requests ---------- */

  var MSG = {
    offline: 'You seem to be offline. Parallax works as before; online parts wait until you are connected.',
    timeout: 'Parallax Online did not answer in time. Try again in a moment.',
    network: 'Parallax Online could not be reached. Check your connection and try again.',
    busy: 'Parallax Online waits until you are between items.',
    off: 'Parallax Online is not available here.',
    server: 'Something went wrong on the server. Try again later.',
  };
  var sent = [];
  function note(method, path, status) {
    sent.push({ at: Date.now(), method: method, path: path, status: status });
    if (sent.length > 50) sent.shift();
  }
  function fail(code, status, message) { return { ok: false, status: status || 0, data: null, code: code, message: message || MSG[code] || MSG.server }; }

  function request(method, path, opts) {
    opts = opts || {};
    var w = where();
    if (!w.on) return Promise.resolve(fail('off'));
    if (!opts.quiet && busy()) return Promise.resolve(fail('busy'));
    try { if (win.navigator && win.navigator.onLine === false) return Promise.resolve(fail('offline')); } catch (e) { /* unknown: try */ }
    if (typeof win.fetch !== 'function') return Promise.resolve(fail('network'));
    var headers = { Accept: 'application/json' }, body;
    if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }
    var ctl = null, timer = null, timedOut = false;
    try { ctl = typeof win.AbortController === 'function' ? new win.AbortController() : null; } catch (e) { ctl = null; }
    var init = { method: method, headers: headers, body: body, mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error' };
    if (ctl) init.signal = ctl.signal;
    var ms = opts.timeout > 0 ? opts.timeout : TIMEOUT;
    return new Promise(function (resolve) {
      var done = false;
      function end(x) { if (done) return; done = true; if (timer) win.clearTimeout(timer); note(method, path, x.status || x.code); resolve(x); }
      timer = win.setTimeout(function () { timedOut = true; try { if (ctl) ctl.abort(); } catch (e) { /* gone */ } end(fail('timeout')); }, ms);
      var p;
      try { p = win.fetch(w.base + '/v1' + path, init); } catch (e) { end(fail('network')); return; }
      p.then(function (res) {
        return res.text().then(function (text) {
          var data = null;
          try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
          if (res.ok) end({ ok: true, status: res.status, data: data, code: null, message: '' });
          else {
            var code = data && typeof data.error === 'string' ? data.error : res.status >= 500 ? 'server' : 'http-' + res.status;
            var msg = data && typeof data.message === 'string' && data.message ? data.message : MSG[code] || MSG.server;
            var x = fail(code, res.status, msg);
            x.data = data;
            end(x);
          }
        });
      }).then(null, function () { end(fail(timedOut ? 'timeout' : 'network')); });
    });
  }

  /* ---------- the sign-in's device binding (RV-online-1.4 H1) ---------- */

  var HEX_RE = /^[0-9a-f]{64}$/;
  function hex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return s;
  }
  // 32 random bytes as 64 lowercase hex characters (null without WebCrypto: online is off there anyway)
  function nonce() {
    try { var b = new Uint8Array(32); win.crypto.getRandomValues(b); return hex(b); } catch (e) { return null; }
  }
  // The SHA-256 of an ASCII text (a nonce) as 64 lowercase hex characters
  function sha256Hex(text) {
    try {
      var s = String(text), b = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c > 127) throw new Error('not ASCII'); b[i] = c; }
      return Promise.resolve(win.crypto.subtle.digest('SHA-256', b)).then(function (d) { return hex(new Uint8Array(d)); });
    } catch (e) { return Promise.reject(e); }
  }

  // A navigation to the Worker (the sign-in start): this page's path to come back to and the SHA-256 of the nonce
  // this device keeps (`return`, the whole address, goes along for a Worker from before the binding).
  function signInUrl(nh) {
    var w = where();
    if (!w.on || !HEX_RE.test(String(nh))) return null;
    var path = '/';
    try { path = String(loc().pathname || '/'); } catch (e) { path = '/'; }
    return w.base + '/v1/auth/discord/start?ret=' + encodeURIComponent(path) + '&nh=' + nh + '&return=' + encodeURIComponent(w.app);
  }

  PX.core.net = {
    ADDRESS: ADDRESS, SITE: SITE, APP_ORIGIN: APP_ORIGIN, MSG: MSG,
    where: where, request: request, busy: busy, quiet: quiet, signInUrl: signInUrl, sent: sent, nonce: nonce, sha256Hex: sha256Hex,
    _reset: function () { cached = null; }, // tests: where() again after a test switch changed
  };
})(window.PX);
