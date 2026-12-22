/* PX.ui.install: "Parallax as an app" (1.4.1; DECISIONS 2026-12-22). The website's copy installs on a phone (and on a
   computer) from the browser: free, with no app store. This file holds the permanent screen #/install (More → Parallax
   as an app, the footer, Settings → Your data), Today's one offer and the note that a new version is ready. Under it
   sit js/ui/app.js (the held install prompt PX.ui.app.install, the worker's registration PX.ui.app.sw) and sw.js (the
   offline copy, the update check).

     kindOf(facts) → what this copy can do about installing (pure):
                     'installed' opened from the home screen, or installed in this visit | 'button' the browser offers
                     its install prompt (Chrome and Edge) | 'ios' an iPhone or iPad browser: the Add to Home Screen
                     steps | 'inapp' an app's built-in browser | 'menu' another browser on the website | 'elsewhere' a
                     file, the single file or a frame
     offerDue({ kind, touch, sessions, shown }) → bool (pure): Today's offer, on phones and tablets, where a tap or the
                     iPhone steps install it, once OFFER_AFTER sessions that count are finished (PX.engine.streak.counts:
                     10 answers or 5 minutes), and once: the setting installOffer is the time it was first shown
     facts(), kind(), summary()   the facts here, their kind, and one line for Settings
     update { ready, version }    a complete copy of another version waits (the worker's message 'sw-check'). It starts
                     at the next launch, or on "Update now": applyUpdate() reloads the page, which the worker answers
                     from the newest copy. An app left open asks the worker for a check when it comes back to the screen,
                     at most every CHECK_EVERY
   Nothing of this runs during a session: the offer and the update card are Today's (today:slots), the update's toast
   waits for a screen outside the player, and applyUpdate() refuses while a session is open. */
(function (PX) {
  'use strict';

  var ui = PX.ui, h = ui.h, bus = PX.bus, store = PX.core.store, router = PX.core.router;
  var win = window, doc = win.document;
  var SITE = (PX.core.net && PX.core.net.SITE) || 'https://mighty-iq.github.io/Parallax/';
  var OFFER_AFTER = 2;        // finished sessions before Today's offer
  var CHECK_EVERY = 6 * 36e5; // ms between two checks an app left open asks for

  function log(what, e) { if (win.console) console.error('PX.ui.install: ' + what, e); }
  if (router && Array.isArray(router.NAMES) && router.NAMES.indexOf('install') < 0) router.NAMES.push('install');
  try { store.setting('installOffer', { def: 0, type: 'num', min: 0, max: 1e13 }); } catch (e) { log('the installOffer setting', e); }

  function app() { return PX.ui.app || {}; }
  function S() { return store.state.settings; }

  /* ---------- the rules (pure; tests/node/install.test.mjs) ---------- */

  function kindOf(f) {
    if (f.standalone || f.installed) return 'installed';
    if (!f.site) return 'elsewhere';
    if (f.offered) return 'button';
    if (f.inApp) return 'inapp';
    return f.ios ? 'ios' : 'menu';
  }
  function offerDue(o) {
    return !!o.touch && (o.kind === 'button' || o.kind === 'ios') && o.sessions >= OFFER_AFTER && !(o.shown > 0);
  }
  // The version in a copy's name ('parallax-1.4.2-k3j2@/Parallax/'), for a worker whose message does not name it.
  function versionOf(name) { var m = /^parallax-(.+)-[a-z0-9.]+@/.exec(String(name || '')); return m ? m[1] : null; }

  /* ---------- the facts here ---------- */

  var installed = false; // installed in this visit
  var saved = false;     // the worker is active, so a complete copy is on this device

  function facts() {
    var d = {}, why = 'frame', I = app().install;
    try { d = PX.ui.welcome.device(); } catch (e) { d = {}; }
    try { if (typeof app().swWhyNot === 'function') why = app().swWhyNot(); } catch (e) { why = 'frame'; }
    return {
      standalone: !!d.standalone, installed: installed, offered: !!(I && I.available), ios: !!d.ios, inApp: !!d.inApp, touch: !!d.touch,
      site: why === null || why === 'unsupported', // the website's own page, with or without service workers
    };
  }
  function kind() { return kindOf(facts()); }
  function hasProgress() { var R = store.state; return !!((R.sessions && R.sessions.length) || (R.trials && R.trials.length)); }
  function finished() {
    var R = store.state, st = PX.engine && PX.engine.streak;
    try { return (R.sessions || []).filter(function (s) { return st.counts(s); }).length; } catch (e) { return 0; }
  }
  function inSession() { var n = router.current().name; return n === 'play' || n === 'section' || !!(doc.body && doc.body.classList.contains('px-stim')); }

  function summary() {
    var f = facts(), k = kindOf(f);
    if (k === 'installed') return 'Installed: Parallax opens from its own icon, with or without a connection.';
    if (k === 'elsewhere') return 'This copy already works without a connection. The website’s copy installs as an app.';
    if (k === 'ios') return 'Add it to your home screen: full screen, with or without a connection. The steps are inside.';
    if (k === 'button') return 'Install it in one tap: full screen, with or without a connection, and with the progress you have here.';
    return 'Opens full screen, with or without a connection. How to install it, and updates.';
  }

  /* ---------- installing ---------- */

  // The browser's own prompt → 'accepted' | 'dismissed' | 'unavailable'.
  function install() {
    var I = app().install;
    if (!I || !I.available) return Promise.resolve('unavailable');
    return I.prompt().then(function (how) {
      if (how === 'accepted') { installed = true; bus.emit('install:state', { installed: true }); }
      return how;
    });
  }
  try { win.addEventListener('appinstalled', function () { installed = true; bus.emit('install:state', { installed: true }); }); } catch (e) { /* no window events here */ }

  function focusMain() { try { app().focusMain(); } catch (e) { /* no shell */ } }

  /* ---------- a new version ---------- */

  var update = { ready: false, version: null };
  var later = false; // "Later" on Today's card, for this visit

  function onWorker(e) {
    var d = e && e.data;
    if (!d || d.px !== 'sw-check' || d.outcome !== 'written') return;
    var v = d.version || versionOf(d.name);
    if (!v || v === PX.version) return; // the same version: the next launch takes the copy without a word
    var first = !update.ready || update.version !== v;
    update.ready = true;
    update.version = v;
    bus.emit('app:update', { version: v });
    if (!first || later || inSession() || ui.modalOpen()) return; // Today's card says it after the session
    ui.toast('Parallax ' + v + ' is ready. It starts the next time you open Parallax.', { ms: 10000, action: { label: 'Update now', onClick: applyUpdate } });
  }
  function applyUpdate() {
    if (inSession()) return false;
    try { store.flush(); } catch (e) { /* the page saves again as it goes */ }
    try { win.location.reload(); } catch (e) { return false; }
    return true;
  }
  var askedAt = Date.now(); // a launch checks by itself (sw.js)
  function askWorker() {
    try {
      var c = win.navigator.serviceWorker && win.navigator.serviceWorker.controller;
      if (!c || inSession() || Date.now() - askedAt < CHECK_EVERY) return false;
      askedAt = Date.now();
      c.postMessage({ px: 'check' });
      return true;
    } catch (e) { return false; }
  }
  try {
    if (win.navigator && win.navigator.serviceWorker && typeof win.navigator.serviceWorker.addEventListener === 'function') {
      win.navigator.serviceWorker.addEventListener('message', onWorker);
      doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible') askWorker(); });
    }
  } catch (e) { /* no service workers here (a sandboxed frame throws on the property) */ }
  bus.on('app:ready', function () {
    if (!facts().site) return;
    try { win.navigator.serviceWorker.ready.then(function () { saved = true; bus.emit('install:state', { saved: true }); }, function () { /* none */ }); } catch (e) { /* none */ }
  });

  /* ---------- Today: the update, else the one offer ---------- */

  var showing = false; // this visit shows the offer, until it is answered or a session starts
  bus.on('route', function (e) { var n = e && e.cur && e.cur.name; if (n === 'play' || n === 'section') showing = false; });

  function card(what, title, text, foot, note) {
    var p = PX.ui.kit.panel({ title: title, className: 'px-slot in-slot' });
    p.el.setAttribute('data-install', what);
    p.body.appendChild(h('p.px-slot-text', text));
    if (note) p.body.appendChild(h('p.px-meta.in-note', note));
    p.body.appendChild(h('div.px-slot-foot', foot));
    return p;
  }
  function drop(el) { if (el && el.parentNode) el.parentNode.removeChild(el); focusMain(); }

  function updateCard() {
    var now = ui.button('Update now', { kind: 'secondary', onClick: applyUpdate });
    var no = ui.button('Later', { kind: 'ghost', onClick: function () { later = true; drop(p.el); } });
    var p = card('update', 'Parallax ' + update.version + ' is ready', 'It starts the next time you open Parallax, or now. Your progress stays as it is.', [now, no]);
    return p.el;
  }
  function offerCard(k) {
    var go = ui.button(k === 'ios' ? 'Show me the steps' : 'Install Parallax', {
      kind: 'secondary',
      onClick: function () {
        showing = false;
        if (k === 'ios') { router.go('install'); return; }
        install().then(function (how) {
          if (how === 'unavailable') { router.go('install'); return; }
          if (how !== 'accepted') { drop(p.el); return; }
          ui.clear(p.body);
          p.body.appendChild(h('p.px-slot-text', { role: 'status' }, 'Installed. Open Parallax from your home screen: your progress is there too.'));
        });
      },
    });
    var no = ui.button('Not now', { kind: 'ghost', onClick: function () { showing = false; drop(p.el); } });
    var p = card('offer', 'Parallax as an app', k === 'ios'
      ? 'Add Parallax to your home screen and it opens like any other app: full screen, with or without a connection. A backup brings your progress along.'
      : 'Install Parallax and it opens from your home screen like any other app: full screen, with or without a connection. Your progress comes along.',
      [go, no], 'You see this once. It stays under More.');
    return p.el;
  }
  function todaySlot() {
    if (update.ready && !later) return { el: updateCard(), after: 'session', order: 10 };
    var f = facts(), k = kindOf(f);
    if (!showing) {
      if (!offerDue({ kind: k, touch: f.touch, sessions: finished(), shown: S().installOffer })) return null;
      showing = true;
      S().installOffer = Date.now();
      store.save();
    } else if (k !== 'button' && k !== 'ios') return null;
    return { el: offerCard(k), after: 'session', order: 44 };
  }
  if (PX.ui.hooks && typeof PX.ui.hooks.on === 'function') PX.ui.hooks.on('today:slots', todaySlot, { id: 'install.today', order: 44 });

  /* ---------- the screen ---------- */

  function siteRow() {
    var said = h('span.px-meta', { role: 'status', 'aria-live': 'polite' });
    var copy = ui.button('Copy the address', {
      kind: 'secondary',
      onClick: function () { ui.copyText(SITE).then(function (ok) { said.textContent = ok ? 'Copied.' : 'Copying is blocked here: select the address above.'; }); },
    });
    copy.setAttribute('data-install-copy', '');
    return h('div.in-site', h('p.in-address', SITE), h('div.px-slot-foot', copy, said));
  }
  function backupButton() {
    var b = ui.button('Back up now', { kind: 'secondary', onClick: function () { app().backup(); } });
    b.setAttribute('data-install-backup', '');
    return b;
  }

  function fillInstall(body) {
    var f = facts(), k = kindOf(f), some = hasProgress();
    ui.clear(body);
    body.setAttribute('data-kind', k);
    function p(t) { body.appendChild(h('p', t)); }
    if (k === 'installed') {
      p(f.standalone ? 'You are using the installed app.' : 'Parallax is installed. Open it from your home screen or your list of apps.');
      if (f.ios && f.standalone) {
        p('It keeps its own progress, apart from Safari. To bring over what you trained in Safari: open Parallax there, go to More, Settings, and tap Back up now. Then import that file here.');
        body.appendChild(h('div.px-slot-foot', ui.button('Import a backup', { kind: 'secondary', go: 'settings?section=import' })));
      } else p('It shares its progress with the browser you installed it from.');
    } else if (k === 'button') {
      p(f.touch ? 'Parallax gets its own icon on your home screen and opens full screen. Your progress comes along.'
        : 'Parallax gets its own icon and window on this computer. Your progress comes along.');
      var b = ui.button('Install Parallax', { kind: 'primary', onClick: function () { install().then(focusMain); } });
      b.setAttribute('data-install-go', '');
      body.appendChild(h('div.px-slot-foot', b));
    } else if (k === 'ios') {
      p('On iPhone and iPad you add it yourself, in ' + (some ? 'four' : 'three') + ' steps. The home-screen app keeps its own progress, apart from this browser' + (some ? ', so take a backup first.' : ', so train there from then on.'));
      body.appendChild(h('ol.in-steps',
        some ? h('li', 'Tap Back up now and save the file.', h('div.px-slot-foot', backupButton())) : null,
        h('li', 'Tap Share. On newer iPhones it is behind the … button next to the address.'),
        h('li', 'Choose Add to Home Screen. If you see Open as Web App, leave it on. Tap Add.'),
        some ? h('li', 'Open Parallax from your home screen. There, go to More, then Settings, and use Import a backup with that file.')
          : h('li', 'Open Parallax from your home screen.')));
      // a link opened from Discord or another app may sit in that app's own browser, which iOS does not let us tell apart
      p('No Add to Home Screen in the list? You may be in Discord’s own browser: open the website in Safari and come to this page there.');
      body.appendChild(siteRow());
    } else if (k === 'inapp') {
      p('This page is open inside another app, which cannot install Parallax and keeps a copy of your progress of its own. Open the website in your phone’s browser (Chrome or Edge on Android, Safari on iPhone), then come back to this page there.');
      if (some) { p('To take your progress along, back up here and import the file there, in Settings.'); body.appendChild(h('div.px-slot-foot', backupButton())); }
      body.appendChild(siteRow());
    } else if (k === 'menu') {
      p('This browser shows no install button here. If Parallax is installed already, open it from its icon.');
      p(f.touch ? 'On Android, open the browser’s menu and choose Install app or Add to Home screen; Chrome and Edge have it.'
        : 'On a computer, Chrome and Edge install it from the address bar or their menu. On your phone, open the website and come to this page.');
      body.appendChild(siteRow());
    } else {
      p('This copy of Parallax is a file or a preview: it works without a connection, and it cannot be installed. For the app, open the website in your phone’s browser and come to this page there.');
      body.appendChild(siteRow());
    }
  }

  function offlineText() {
    var sw = app().sw || {};
    if (saved) return 'Parallax is saved on this device and opens without a connection.';
    if (sw.state === 'off' || sw.state === 'failed') return 'This browser does not let Parallax save itself here, so it needs a connection to open. A private window can be the reason.';
    return 'Parallax is saving itself on this device. That happens once, after the first visit, and takes a moment.';
  }

  function render(host) {
    var K = PX.ui.kit, live = ['install:change', 'install:state', 'app:ready'], site = facts().site;
    host.appendChild(h('div.px-screen-head', h('h1', 'Parallax as an app'),
      h('p.px-lead', 'Put Parallax on your home screen and it opens like any other app. It is free and comes straight from the website, with no app store.')));
    var box = h('div.in-page');
    var a = K.panel({ title: 'Install' });
    a.el.setAttribute('data-install', 'page');
    box.appendChild(K.live(a.el, live, function () { fillInstall(a.body); }));
    if (site) {
      var o = K.panel({ title: 'Without a connection' }), text = h('p', { role: 'status' });
      o.el.setAttribute('data-install', 'offline');
      o.body.appendChild(text);
      box.appendChild(K.live(o.el, live, function () { text.textContent = offlineText(); }));
      var u = K.panel({ title: 'Updates' });
      u.el.setAttribute('data-install', 'updates');
      box.appendChild(K.live(u.el, ['app:update'], function () {
        ui.clear(u.body);
        u.body.appendChild(h('p', 'New versions download by themselves and start the next time you open Parallax, never during a session.'));
        if (!update.ready) { u.body.appendChild(h('p.px-meta', 'You have version ' + PX.version + '.')); return; }
        var now = ui.button('Update now', { kind: 'secondary', onClick: applyUpdate });
        now.setAttribute('data-install-update', '');
        u.body.appendChild(h('p', { role: 'status' }, 'Version ' + update.version + ' is ready.'));
        u.body.appendChild(h('div.px-slot-foot', now));
      }));
    }
    host.appendChild(box);
  }

  PX.ui.install = {
    kindOf: kindOf, offerDue: offerDue, versionOf: versionOf, facts: facts, kind: kind, summary: summary,
    install: install, update: update, applyUpdate: applyUpdate, OFFER_AFTER: OFFER_AFTER, CHECK_EVERY: CHECK_EVERY,
    _: { onWorker: onWorker, askWorker: askWorker, asked: function (t) { if (t !== undefined) askedAt = t; return askedAt; } },
  };
  PX.ui.screens = PX.ui.screens || {};
  PX.ui.screens.install = { title: 'Parallax as an app', render: render };
})(window.PX);
