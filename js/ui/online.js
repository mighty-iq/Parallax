/* PX.ui.online: Parallax Online in the app (v1.4; docs/dev/v1.4/ONLINE.md "App", requests.md items 1–4, 11): the
   account (sign-in with Discord, the nickname, the switches), posting Daily and Climb results, the invitations to sign
   up, the Settings section and the result panels. The Boards screen, profiles, reports and challenge links are in
   js/ui/boards.js. Signed out, nothing here sends anything about the player; with no Worker address (PX.core.net)
   nothing here shows at all, and from a file, the single file or a preview Settings shows one line with the website.

     result({ kind: 'daily' | 'climb' | 'challenge', res, plan, host, after, code })   the panel of a result screen
                       (js/ui/play.js: the Daily's end and an online challenge's summary; js/ui/climb.js: the Climb's
                       end): posts the result, or shows where it would rank with "Sign in to post it"
     api(method, path, body, opts) → Promise<{ ok, status, data, code, message }>   a call with the session token
     signedIn(), player(), offers(), signIn(route), askNickname(opts), flush(), privacy(), finishSignIn(params)
     on, line           online can run here; the website line is shown instead (file, single file, preview)
   Invitations (the owner's request, ONLINE.md): the Home card once, the result preview, the Settings section; one per
   screen (a Chimera invite or the one-tap card on the same screen wins), never inside a training block, all off with
   "Don't ask again" (the record field onlineAsk). No request runs during an item or a session (PX.core.net.busy).
   The review round of 18 Dec (docs/dev/reviews/RV-online-1.4.md, RV-code-1.4.md):
   - a sign-in is bound to this device: Sign in keeps a nonce (online.pending, 10 minutes) and sends its SHA-256 in the
     start address; a return with a login code is refused unless this device started a sign-in, and the exchange
     carries the nonce (H1);
   - the public profile and data sharing send only after their switch was turned on on this device (online.consent,
     for that player), and nothing goes out on its own in the visit where the sign-in happened (H1, defence in depth);
   - "Post my results" off: nothing is posted, challenge results included; a result that ends while it is off stays
     on this device (M5);
   - the background work stops as soon as a session runs or starts (L7, RV-code M1); a sign-out whose call failed is
     tried once more (L5);
   - the record has no online block until the player starts a sign-in, and no onlineAsk until an invitation is
     answered, so a record that never went online is exactly 1.3's (RV-code L2); both fields are registered
     everywhere, the block as a secret (RV-code L1). A signed-out player's kept answers live in memory meanwhile.
   Code under the MIT licence; built by the Chimera community (https://discord.gg/chmr). */
(function (PX) {
  'use strict';

  var win = window, doc = win.document;
  var ui = PX.ui, h = ui.h;
  var store = PX.core.store, router = PX.core.router, net = PX.core.net, bus = PX.bus;
  var W = net.where();
  var ON = W.on, LINE = !W.on && W.why !== 'no-address' && W.why !== 'browser';
  var hasOwn = Object.prototype.hasOwnProperty;

  function E() { return PX.engine; }
  function EO() { return PX.engine.online; }
  function K() { return PX.ui.kit; }
  function rec() { return store.state; }
  // the online block, or null before the player ever started a sign-in on this device
  function O() { var s = ON ? store.state : null; return s && isObj(s.online) ? s.online : null; }
  function now() { return Date.now(); }
  function save() { try { store.save(); } catch (e) { /* the next save writes it */ } }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function log(m, e) { if (win.console) console.error('PX.ui.online: ' + m, e || ''); }
  function emit(what) { try { bus.emit('online', { what: what, signedIn: signedIn() }); } catch (e) { /* a listener failed */ } }

  /* ---------- wiring ---------- */

  // The two record fields everywhere (a record holding a token never carries it into a backup, wherever it is loaded:
  // RV-code-1.4 L1), with no default: neither is in the record until it is needed (L2).
  try {
    store.field('online', function () { return undefined; }, function (x) { return isObj(x) ? EO().fix(x) : undefined; });
    store.exportRule('online', { secret: true, pooled: false }); // the session token: never in a backup or an export
  } catch (e) { log('the record field', e); }
  try {
    store.field('onlineAsk', function () { return undefined; }, function (x) { return EO().fixAsk(x); });
    store.exportRule('onlineAsk', { pooled: false }); // the invitations' answers: in a backup, never in the community export
  } catch (e) { log('the onlineAsk field', e); }
  try {
    if (E().merge && E().merge.register) {
      E().merge.register('online', function (a, b, info) { return EO().merge(a, b, info); });
      E().merge.register('onlineAsk', function (a, b) { return EO().mergeAsk(a, b); });
    }
  } catch (e) { log('merge', e); }

  // A signed-out player's kept answers and queue, in memory only (copied into the block when a sign-in starts).
  var scratch = null;
  function scratchO() { return scratch || (scratch = EO().blank()); }
  function capTarget() { return O() || scratchO(); }
  // The block, made when the player starts a sign-in (or signs in), with the answers kept in memory so far.
  function ensureO() {
    var s = rec();
    if (!ON || !s) return null;
    if (!isObj(s.online)) s.online = EO().blank();
    if (scratch) { s.online = EO().merge(scratch, s.online, { newer: 'mine' }); scratch = null; }
    return s.online;
  }
  function queueOf() { var o = O() || scratch; return o ? o.queue : []; }

  if (ON) {
    try { E().modes.hook('answer', function (plan, r, step, result, out, t) { EO().capture(plan, r, step, result, out, t, capTarget()); }, { id: 'online.capture', order: 90 }); } catch (e) { log('the answer hook', e); }
    ['online', 'c'].forEach(function (n) { if (router && Array.isArray(router.NAMES) && router.NAMES.indexOf(n) < 0) router.NAMES.push(n); });
    // no request while a session or the Climb runs an item (rule 7): the player's state is idle between screens
    net.quiet(function () { var P = PX.ui.play; return !!(P && typeof P.state === 'function' && P.state() !== 'idle'); });
  }

  function signedIn() { var o = O(); return !!(o && o.token && o.player); }
  function player() { var o = O(); return o && o.token ? o.player : null; }
  function ask() { var s = rec(); return s ? EO().fixAsk(s.onlineAsk) || null : null; }
  function offers() { var a = ask(); return !(a && a.off); }
  // An invitation's answer ({ off } or { home }); an onlineAsk left with no answer leaves the record again.
  function setAsk(patch) {
    var s = rec();
    if (!s) return;
    var a = Object.assign({}, ask() || {}, patch, { at: now() });
    if (a.off !== true) delete a.off;
    s.onlineAsk = EO().fixAsk(a);
    save();
  }
  function inSession() { var r = router.current().name; return r === 'play' || r === 'climb' || r === 'section'; }
  // Rule 7 (RV-online-1.4 L7, RV-code-1.4 M1): background work stops while a session runs or starts.
  function stopIdle() { return !ON || inSession() || net.busy(); }
  // A save between items only; one held back is written by the session's own next save (the whole record).
  function saveIdle() { if (!inSession() && !net.busy()) save(); }
  // The sharing switches as this device has them: on for the account and turned on here, for this player.
  function consentOk(key) { var o = O(), p = player(); return !!(o && p && o.consent && o.consent.pid === p.id && o.consent[key] === true); }
  function shareOn(key) { var p = player(); return !!(p && p[key] === true && consentOk(key)); }

  /* ---------- the account ---------- */

  // The account in memory too: an import or an undo replaces the record (the backup never holds the token), and the
  // session belongs to this device, not to the progress file.
  var acct = null;
  function remember() {
    var o = O();
    acct = o && o.token ? { token: o.token, player: JSON.parse(JSON.stringify(o.player)), at: o.at, consent: o.consent ? JSON.parse(JSON.stringify(o.consent)) : null } : null;
  }
  function setAccount(token, p) {
    var o = ensureO();
    if (!o) return;
    o.token = token; o.player = EO().fix({ token: token, player: p }).player; o.at = now();
    if (!o.player) o.token = null;
    // consent given on this device counts only for the player it was given for
    if (o.consent && (!o.player || o.consent.pid !== o.player.id)) o.consent = null;
    if (o.bye === o.token) o.bye = null;
    save(); remember(); emit('account');
  }
  // A switch the server has off is off here too: turning it on again needs this device's own tap.
  function dropConsent(o, fp) {
    if (!o.consent || o.consent.pid !== fp.id) return;
    if (!fp.publicProfile) o.consent.publicProfile = false;
    if (!fp.donate) o.consent.donate = false;
  }
  function setPlayer(p) {
    var o = O();
    if (!o || !o.token) return;
    var fp = EO().fix({ token: o.token, player: p }).player;
    if (fp) { o.player = fp; o.at = now(); dropConsent(o, fp); save(); remember(); emit('player'); }
  }
  function setConsent(key, on) {
    var o = O(), p = player();
    if (!o || !p) return;
    if (!o.consent || o.consent.pid !== p.id) o.consent = { pid: p.id, publicProfile: false, donate: false };
    o.consent[key] = !!on;
  }
  function endSession(why) {
    var o = O();
    if (!o) return;
    var had = !!o.token;
    o.token = null; o.player = null; o.at = now();
    save(); remember();
    if (had && why === 'expired') ui.toast('Your Parallax Online session ended. Sign in again to post your results.', { kind: 'info' });
    emit('signout');
  }

  function api(method, path, body, opts) {
    opts = opts || {};
    var o = O(), token = opts.auth === false || !o ? null : o.token;
    return net.request(method, path, { body: body, token: token, timeout: opts.timeout, quiet: opts.quiet }).then(function (res) {
      if (!res.ok && res.status === 401 && token && O() && O().token === token) endSession('expired');
      return res;
    });
  }

  // Sign in: to the Worker, which sends the player to Discord and back to #/online?login=<code> (requests.md item 4).
  // The device keeps a nonce for 10 minutes and the start address carries its SHA-256; the exchange then needs the
  // nonce itself, so a login code from anyone else's sign-in cannot sign this device in (RV-online-1.4 H1).
  var starting = 0;
  function signIn(route) {
    var o = ON ? ensureO() : null, nonce = o ? net.nonce() : null;
    if (!o || !nonce) { ui.toast('Parallax Online is not available here.', { kind: 'info' }); return Promise.resolve(false); }
    if (now() - starting < 4000) return Promise.resolve(false); // one tap is enough: a second would replace the nonce
    starting = now();
    o.pending = { nonce: nonce, t: now() };
    o.ret = route ? { route: String(route).slice(0, 200), at: now() } : null;
    save();
    try { store.flush({ evenIfHeld: true }); } catch (e) { /* saved with the next write */ }
    return net.sha256Hex(nonce).then(function (nh) {
      var url = net.signInUrl(nh);
      if (!url) throw new Error('no start address');
      win.location.assign(url);
      return true;
    }).then(null, function (e) {
      starting = 0;
      log('sign-in start', e);
      ui.toast('Sign-in could not start here. Reload Parallax and try again.', { kind: 'warn' });
      return false;
    });
  }

  var usedLogins = {}, signInVisit = false;
  var NOT_HERE = 'This sign-in was not started on this device. Tap Sign in to start one.';
  // The return from Discord (route online?login=… or ?error=…). Resolves with { ok, message } once done.
  function finishSignIn(params) {
    params = params || {};
    if (!ON) return Promise.resolve({ ok: false, message: net.MSG.off });
    var o = O(), pend = o && o.pending ? o.pending : null, live = !!pend && EO().pendingOk(pend, now());
    if (params.error) {
      if (o) { o.ret = null; o.pending = null; save(); }
      if (!pend) return Promise.resolve({ ok: false, message: '' }); // not this device's sign-in: nothing to say
      return Promise.resolve({ ok: false, message: params.error === 'denied' ? 'Sign-in was cancelled at Discord. Nothing changed.' :
        params.error === 'server' ? 'Parallax Online could not finish the sign-in just now. Try again later.' : 'Discord did not finish the sign-in. Try again in a moment.' });
    }
    var code = typeof params.login === 'string' ? params.login : '';
    // RV-online re-check N3: the one-time code leaves the address bar at once, whatever happens next
    try { if (PX.core.router && typeof PX.core.router.forget === 'function') PX.core.router.forget(['login', 'error']); } catch (e) { /* mirror only */ }
    // a used code (back to the old address, a reload): nothing to do, and no "expired" line for a signed-in player
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(code) || usedLogins[code] || signedIn()) return Promise.resolve({ ok: false, message: '' });
    usedLogins[code] = 1;
    if (o && pend) { o.pending = null; save(); } // one exchange per nonce, whatever it answers
    if (!live) return Promise.resolve({ ok: false, message: pend ? 'This sign-in took too long. Tap Sign in to start again.' : NOT_HERE });
    return api('POST', '/auth/exchange', { code: code, nonce: pend.nonce }, { auth: false, quiet: true }).then(function (res) {
      if (!res.ok) return { ok: false, message: res.message };
      setAccount(res.data.token, res.data.player);
      signInVisit = true; // nothing goes out on its own in this visit (the snapshot, the donation)
      return { ok: true, message: '' };
    });
  }

  // GET /me once a load (menus only): the switches as the server has them; a session that ended signs out here.
  var refreshed = false;
  function refresh(force) {
    if (!signedIn() || (refreshed && !force)) return Promise.resolve(player());
    refreshed = true;
    return api('GET', '/me').then(function (res) {
      if (res.ok && res.data && res.data.player) setPlayer(res.data.player);
      return player();
    });
  }

  /* ---------- the nickname (nothing is posted before one) ---------- */

  var NICK_RE = /^[A-Za-z0-9 _.-]+$/;
  function nickCheck(raw) {
    var v = String(raw || '').trim().replace(/ {2,}/g, ' ');
    if (v.length < 3 || v.length > 20) return { ok: false, value: v, message: 'A nickname has 3 to 20 characters.' };
    if (!NICK_RE.test(v) || !/[A-Za-z0-9]/.test(v)) return { ok: false, value: v, message: 'Use letters, digits, spaces and _ - . only.' };
    return { ok: true, value: v, message: '' };
  }
  function askNickname() {
    var p = player();
    if (!p) return Promise.resolve(false);
    var first = !p.nickname, local = rec().settings && typeof rec().settings.nickname === 'string' ? rec().settings.nickname : '';
    var input = h('input.px-input.on-nick-input', { id: 'on-nick', type: 'text', maxlength: '20', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': 'on-nick-hint on-nick-msg' });
    input.value = p.nickname || (nickCheck(local).ok ? nickCheck(local).value : '');
    var msg = h('p.on-msg', { id: 'on-nick-msg', role: 'alert' });
    return new Promise(function (resolve) {
      var done = false;
      function submit(close) {
        var c = nickCheck(input.value);
        if (!c.ok) { msg.textContent = c.message; msg.className = 'on-msg is-error'; input.focus(); return; }
        if (p.nickname && c.value === p.nickname) { done = true; close('same'); return; }
        msg.textContent = 'Saving…'; msg.className = 'on-msg';
        api('PATCH', '/me', { nickname: c.value }, { quiet: true }).then(function (res) {
          if (!res.ok) { msg.textContent = res.message; msg.className = 'on-msg is-error'; input.focus(); return; }
          setPlayer(res.data.player);
          done = true;
          close('saved');
        });
      }
      var close = ui.modal({
        title: first ? 'Pick a nickname' : 'Change your nickname', className: 'on-sheet on-nick',
        body: [
          h('p', first ? 'One last step: the name others see beside your results on the boards, on your profile and in challenges. Nothing is posted before you pick it.' :
            'The name others see on the boards, your profile and in challenges.'),
          h('label.px-setting-label', { for: 'on-nick' }, 'Nickname'), input,
          h('p.px-field-hint', { id: 'on-nick-hint' }, '3 to 20 characters: letters, digits, spaces and _ - . Your Discord name is never shown or stored.'),
          msg,
        ],
        actions: [
          { label: first ? 'Not now' : 'Cancel', value: 'later', kind: 'secondary' },
          { label: 'Save', kind: 'primary', onClick: function (cl) { submit(cl); return false; } },
        ],
        onClose: function (v) {
          if (v === 'saved' && !first) ui.toast('Nickname saved: ' + player().nickname + '.', { kind: 'ok' }); // a first one: the sign-in's own line says it
          resolve(done);
        },
      });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(close); } });
      win.setTimeout(function () { try { input.focus(); if (input.value) input.select(); } catch (e) { /* not focusable yet */ } }, 30);
    });
  }

  /* ---------- posting (the queue: requests.md items 1, 3, 11) ---------- */

  var flushing = null, lastPost = {};
  // Posts the queue (from result screens and menus: never while an item runs, rule 7). With "Post my results" off
  // nothing goes: queued results wait (they ended while it was on), new ones are kept on this device (M5).
  function flush() {
    if (!ON || net.busy()) return Promise.resolve([]);
    if (flushing) return flushing;
    var o = O();
    if (!o) return Promise.resolve([]);
    EO().prune(o, now());
    var p = player();
    if (!p || !p.nickname || !p.postResults || !o.queue.length) return Promise.resolve([]);
    var list = o.queue.slice();
    flushing = list.reduce(function (chain, q) {
      return chain.then(function (acc) { return postOne(q).then(function (x) { acc.push(x); return acc; }); });
    }, Promise.resolve([])).then(function (acc) {
      flushing = null;
      saveIdle();
      if (acc.length) emit('posted');
      return acc;
    }, function (e) { flushing = null; log('posting failed', e); return []; });
    return flushing;
  }
  function postOne(q) {
    var o = O(), p = player(), name = EO().nameOf(q);
    if (!p) return Promise.resolve({ q: q, name: name, res: null });
    if (!p.postResults) return Promise.resolve({ q: q, name: name, res: null, off: true });
    var req = q.kind === 'challenge' ? api('POST', '/challenges/' + q.key + '/results', { score: q.score, detail: q.detail, appVersion: q.app || PX.version })
      : api('POST', '/results', { kind: q.kind, key: q.key, score: q.score, detail: q.detail, appVersion: q.app || PX.version });
    return req.then(function (res) {
      var mark = null;
      if (res.ok) mark = { at: now(), status: 'posted', rank: isNum(res.data.rank) ? res.data.rank : null, of: isNum(res.data.of) ? res.data.of : null,
        shared: !!(res.data.board && res.data.board.me && res.data.board.me.shared) };
      else if (res.code === 'already-posted') mark = { at: now(), status: 'posted' }; // posted before (another tab, a retry): sent
      else if (res.code === 'old-version') mark = { at: now(), status: 'old-version' };
      else if (res.code === 'account-hidden') mark = { at: now(), status: 'account-hidden' };
      else if (res.status === 400 || res.status === 404 || res.status === 410) mark = { at: now(), status: 'refused', code: res.code };
      else if (res.code === 'posting-off') setPlayer(Object.assign({}, p, { postResults: false }));
      if (mark) {
        o.queue = o.queue.filter(function (x) { return EO().nameOf(x) !== name; });
        EO().markSent(o, name, mark);
      }
      lastPost[name] = res;
      return { q: q, name: name, res: res, mark: mark };
    });
  }
  // The outcome of a result's last post, or of its mark: { state: 'queued' | 'posted' | …, … }
  function statusOf(name) {
    var o = O();
    if (!o) return null;
    if (o.queue.some(function (q) { return EO().nameOf(q) === name; })) return { state: 'queued', res: lastPost[name] || null };
    return hasOwn.call(o.sent, name) ? { state: o.sent[name].status, mark: o.sent[name], res: lastPost[name] || null } : null;
  }

  /* ---------- the profile snapshot (one a day while public) and the data donation (one a week) ---------- */

  // Both go only while their switch is on for the account and was turned on on this device (a server-side value alone
  // never uploads anything), never on their own in the visit where the sign-in happened (`tap`: the player's own tap
  // on the switch, just now), and never while a session runs or starts (checked again right before the payload is
  // built and before the save).
  var tried = {};
  function snapshotSoon(tap) {
    var o = O(), p = player();
    if (!o || !p || !p.nickname || !shareOn('publicProfile') || stopIdle() || (signInVisit && !tap)) return Promise.resolve(null);
    var day = EO().dates.utcDay(now());
    if (o.snap === day || (tried.snap === day && !tap)) return Promise.resolve(null);
    tried.snap = day;
    var data = EO().snapshot(rec(), now());
    if (!Object.keys(data).length) return Promise.resolve(null);
    return api('POST', '/me/snapshot', { data: data }).then(function (res) {
      if (res.ok) { // counts past what the server shows yet come back in `clamped` (never refused): one line in Settings
        var cl = res.data && Array.isArray(res.data.clamped) ? res.data.clamped : [];
        o.clamp = EO().fixClamp({ day: day, list: cl });
        emit('snapshot');
      }
      if (res.ok || res.code === 'limit') { o.snap = day; saveIdle(); }
      else if (res.code === 'profile-private') setPlayer(Object.assign({}, p, { publicProfile: false }));
      else if (res.code === 'busy') tried.snap = null; // not sent: the next menu tries again
      return res;
    });
  }
  var DONATE_MAX = 512 * 1024; // requests.md item 13: the app sends at most 512 KB (the server's cap is 1 MB)
  function donateSoon(tap) {
    var o = O(), p = player();
    if (!o || !p || !shareOn('donate') || stopIdle() || (signInVisit && !tap)) return Promise.resolve(null);
    var week = EO().dates.mondayOf(EO().dates.utcDay(now()));
    if (o.gift === week || (tried.gift === week && !tap)) return Promise.resolve(null);
    tried.gift = week;
    var t = null;
    try { t = EO().trim(store.pooled({ nickname: false, device: false }), DONATE_MAX); } catch (e) { log('the community export', e); }
    if (!t) return Promise.resolve(null);
    return api('POST', '/me/donate', { data: t.data }, { timeout: 30000 }).then(function (res) {
      if (res.ok || res.code === 'limit') { o.gift = week; saveIdle(); }
      else if (res.code === 'donate-off') setPlayer(Object.assign({}, p, { donate: false }));
      else if (res.code === 'busy') tried.gift = null;
      return res;
    });
  }

  // A sign-out whose call did not reach the server: tried once more, at the next online moment (L5). byeMem: the
  // session of a record erased in this visit (kept in memory only).
  var byeMem = null;
  function retryBye() {
    var o = O(), tok = byeMem || (o && o.bye);
    if (!tok) return Promise.resolve(null);
    return net.request('POST', '/auth/logout', { body: {}, token: tok }).then(function (res) {
      if (res.code === 'busy' || res.code === 'offline' || res.code === 'off') return res; // not sent: still to try
      if (byeMem === tok) byeMem = null;
      var o2 = O();
      if (o2 && o2.bye === tok) { o2.bye = null; saveIdle(); } // one more try only, whatever it met
      return res;
    });
  }

  // Menus only: after the app is ready and when the player leaves a session for another screen. Each step starts only
  // while no session runs; the chain gives up as soon as one runs or starts (the next menu starts it again).
  var idleTimer = null, STOP = {};
  function step(fn) { return function () { if (stopIdle()) throw STOP; return fn(); }; }
  function idleWork() {
    if (stopIdle()) return;
    var o = O();
    if (!o && !byeMem) return;
    if (o) EO().prune(o, now());
    Promise.resolve().then(step(retryBye)).then(function () {
      if (!signedIn()) throw STOP;
    }).then(step(function () { return refresh(); })).then(step(flush)).then(step(function () { return snapshotSoon(); }))
      .then(step(function () { return donateSoon(); })).then(null, function (e) { if (e !== STOP) log('background work', e); });
  }
  function idleSoon(ms) { win.clearTimeout(idleTimer); idleTimer = win.setTimeout(idleWork, ms || 600); }

  /* ---------- the privacy notice (docs/privacy.md, in the app: reachable before signing in) ---------- */

  // "Post my results" off, as docs/privacy.md says it (the Settings line and the notice below use it word for word)
  var POST_OFF = 'your results leave every board and challenge page at once, and nothing new is posted, challenge results included.';
  var POST_HINT = 'Your Daily, Climb and challenge results go to the boards and the challenge pages when you finish them. Off: ' + POST_OFF + ' A result you finish meanwhile stays on this device.';
  var ELSEWHERE = 'It is on for your account from another device; this device sends nothing until you switch it on here.';

  // Kept in step with docs/privacy.md (tests/node/online-ui.test.mjs compares the headings and the choices).
  var PRIVACY = [
    ['', ['Parallax works offline, and everything you train stays on your device. Parallax Online is an extra you can switch on: sign in with Discord to see how you rank on the Daily and the weekly Climb, show a profile, and challenge friends. If you never sign in, Parallax sends nothing about you. It only reads public pages: the boards, to show where a result would rank, and any board, profile or challenge you open. Don’t ask again on an invitation stops the reading on result screens.']],
    ['What signing in shares', ['You sign in with Discord, asking only for Discord’s identify permission. Discord’s answer holds your account number, your username and your picture. Parallax reads only the number and drops the rest unread. It keeps only a keyed code made from the number (an HMAC-SHA256 with a secret only the server holds), never the number itself.',
      'Parallax does not keep your Discord name, avatar or email, and keeps no Discord token: the one Discord gives at sign-in is used once, to read your account number, and then revoked, so it stops working at once (Parallax also leaves your Discord list of authorised apps). A sign-in works only on the device that started it: a sign-in link someone else sends you signs nobody in.']],
    ['What the server stores', ['A random player id, the keyed code, the nickname you pick, your switches, when your account was made and last used: until you delete it, or 24 months without signed-in use.',
      'A scrambled form (SHA-256) of each sign-in token, for 180 days, renewed while you use it; during a sign-in, for two minutes, a scrambled one-time code and a scrambled check from the device that started it.',
      'The Daily, Climb and challenge results you post: the score, your answer to each item, the app version and the time, to re-score them automatically with the app’s own engine; weekly totals made from them (Daily plays and points, Climb metres), for the community goal and most improved.',
      'Stat snapshots (levels by ability with their ranges, achievements, Atlas tiles, weeks at your goal, Daily days, your best Climb; at most one a day), only while your profile is public.',
      'Challenges you make and reports you send (reports other players made about you are their words: your export gives them as a count); a data donation if you switch on “Share my training data” (the latest one only); a count of today’s requests, for the daily limits (two days).',
      'Never stored: your IP address, your browser or device, your language, your time zone, your Discord profile. Spatial Check results never go online.']],
    ['Who sees what', ['Boards show your nickname, score and rank on the Daily and the weekly Climb, with the top three and the players just above and below you. Equal scores share a rank; speed is never ranked. A new result shows at once, marked as being checked until the automatic re-scoring has run (within about an hour).',
      'Most improved lists the largest rises in Daily points among players whose results are on the boards: the mean points of your re-scored Dailies in the last two weeks against the two weeks before, with at least three in each.',
      'Your profile shows only your nickname until you switch the public profile on; then also your latest snapshot (your own report of your levels and counts, marked as such), your recent Daily results and your best Climb. Challenges show the nicknames and scores of the players who posted results there. An admin sees reports and can hide a nickname or a result.',
      'The public part of the boards, most improved and the community goal is a copy up to a minute old, so a change can take a minute to show to others; your own place on a board is always fresh.']],
    // word for word as docs/privacy.md's "Your choices" (tests/node/online-ui.test.mjs checks every line)
    ['Your choices', ['Post my results off: ' + POST_OFF,
      'Public profile and Share my training data send only from a device where you switched them on.',
      'Public profile off: your snapshots are deleted and your profile shows your nickname only.',
      'Export my data: one file with everything the server stores about you.',
      'Delete my online account: everything above is deleted at once and cannot be brought back. Results other players posted on a challenge you made stay theirs; the challenge itself goes.',
      'Sign out ends the session on that device.',
      'Accounts not used signed in for 24 months are deleted automatically, with everything in them.']],
    // word for word as docs/privacy.md's "Fair play" (tests/node/online-ui.test.mjs checks it)
    ['Fair play', ['Every posted Daily, Climb and challenge result is re-scored automatically with the app’s own engine, within about an hour. A result whose score does not match its answers is flagged and leaves the boards and challenge pages; its owner sees that it was flagged. A result played on an older version of Parallax is left off the boards the same way, without a flag. A Climb rung your device skipped (its item voided twice, by stutters or a drawing problem) counts as a miss on the board, because a posted run cannot show why it was skipped; a rung skipped on every device, where the app cannot build the item, does not. The most-improved board counts re-scored Dailies only; profile stats are the player’s own report and say so, with counts held to what the app can make by then (after an imported backup or a merge of two devices, Daily days and weeks at your goal catch up as days pass). Players can report a nickname or a result; an admin decides whether to hide it.']],
    ['Where it runs', ['Parallax Online runs on Cloudflare (Workers and the D1 database), under Cloudflare’s own privacy policy for network traffic. Sign-in goes through Discord under Discord’s policy, and Discord’s own minimum age applies.']],
    ['Contact', ['The issues page of the Parallax repository on GitHub: https://github.com/mighty-iq/Parallax/issues. Please post no personal details there: an issue is public. This is a plain-words notice, not legal advice.']],
  ];
  function privacy() {
    var body = [];
    PRIVACY.forEach(function (s) {
      if (s[0]) body.push(h('h3.on-privacy-h', s[0]));
      s[1].forEach(function (t) { body.push(h('p', t)); });
    });
    // opens at its top (no autofocus on Done, which would scroll a long notice to its end)
    return ui.modal({ title: 'Parallax Online: privacy', className: 'on-sheet on-privacy', body: body, actions: [{ label: 'Done', kind: 'secondary' }] });
  }

  /* ---------- invitations ---------- */

  function offersOff(where) {
    setAsk({ off: true });
    ui.toast('Parallax Online won’t ask again. It stays in Settings whenever you want it.', { kind: 'info' });
    emit('offers');
    return where;
  }
  // A Chimera invite (or the one-tap card) on the same screen wins: checked once the screen is drawn.
  function yieldToChimera(el) {
    Promise.resolve().then(function () {
      if (!el.isConnected) return;
      var scr = el.closest('[data-screen]') || el.parentNode;
      var card = PX.ui.welcome && typeof PX.ui.welcome.cardShown === 'function' && PX.ui.welcome.cardShown();
      if (card || (scr && scr.querySelector('[data-invite]'))) {
        if (el.hasAttribute('data-online-invite')) el.parentNode.removeChild(el);
        else Array.prototype.forEach.call(el.querySelectorAll('[data-online-invite]'), function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
      }
    });
    return el;
  }
  function signInButton(label, route, kind) {
    var b = ui.button(label || 'Sign in with Discord', { kind: kind || 'primary' });
    b.setAttribute('data-online', 'signin');
    b.addEventListener('click', function () { signIn(route); });
    return b;
  }
  function noMoreButton(after) {
    var b = ui.button('Don’t ask again', { kind: 'ghost', small: true });
    b.setAttribute('data-online', 'nomore');
    b.addEventListener('click', function () { offersOff(); if (typeof after === 'function') after(); });
    return b;
  }

  // The Home card: once, after a first session, to a signed-out player (Sign in, Later, Don't ask again).
  function homeCard() {
    var p = K().panel({ title: 'Parallax Online', className: 'px-slot on-slot on-home', aside: h('span.px-meta', 'optional') });
    p.el.setAttribute('data-online', 'home');
    p.el.setAttribute('data-online-invite', 'home');
    p.body.appendChild(h('p.on-home-lead', 'See how you rank on today’s Daily and challenge friends: sign in with Discord.'));
    p.body.appendChild(h('p.px-slot-text', 'Training works the same either way, and nothing is posted until you pick a nickname.'));
    function answer(v) {
      setAsk({ home: v });
      if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
    }
    var later = ui.button('Later', { kind: 'ghost', small: true });
    later.setAttribute('data-online', 'later');
    later.addEventListener('click', function () { answer('later'); try { PX.ui.app.focusMain(); } catch (e) { /* no focus */ } });
    var sb = signInButton('Sign in with Discord', 'online?tab=daily', 'secondary');
    sb.addEventListener('click', function () { setAsk({ home: 'signin' }); }, true);
    p.body.appendChild(h('div.px-slot-foot', sb, later, noMoreButton(function () { if (p.el.parentNode) p.el.parentNode.removeChild(p.el); })));
    return yieldToChimera(p.el);
  }
  // Signed in: a small card with the last posted place and the way to the boards.
  function accountSlot() {
    var o = O(), p = player();
    var panel = K().panel({ title: 'Parallax Online', className: 'px-slot on-slot on-account', aside: h('span.px-num', p.nickname || 'no nickname yet') });
    panel.el.setAttribute('data-online', 'today');
    var last = null;
    Object.keys(o.sent).forEach(function (n) { var m = o.sent[n]; if (/^(daily|climb):/.test(n) && m.status === 'posted' && isNum(m.rank) && (!last || m.at > last.m.at)) last = { n: n, m: m }; });
    var txt;
    if (!p.nickname) txt = 'Pick a nickname to post your results.';
    else if (o.queue.length) txt = o.queue.length === 1 ? 'One result waits to be posted; it goes out when you are online.' : o.queue.length + ' results wait to be posted; they go out when you are online.';
    else if (last) txt = (/^daily:/.test(last.n) ? 'Daily of ' + last.n.split(':')[1] : 'Climb, week of ' + last.n.split(':')[1]) + ': ' + (last.m.shared ? 'you shared ' : 'you were ') + EO().ordinal(last.m.rank) + (isNum(last.m.of) ? ' of ' + last.m.of : '') + ' when you posted.';
    else txt = p.postResults ? 'Your Daily and Climb results go to the boards when you finish them.' : 'Posting your results is off (Settings).';
    panel.body.appendChild(h('p.px-slot-text', txt));
    var foot = h('div.px-slot-foot', ui.button('Boards', { kind: 'secondary', go: 'online' }));
    if (!p.nickname) { var nb = ui.button('Pick a nickname', { kind: 'ghost', small: true }); nb.addEventListener('click', function () { askNickname().then(function (ok) { if (ok) idleSoon(50); }); }); foot.appendChild(nb); }
    panel.body.appendChild(foot);
    return panel.el;
  }

  /* ---------- result screens: the Daily, the Climb, an online challenge ---------- */

  function resultPanel(aside) {
    var p = K().panel({ title: 'Parallax Online', className: 'pl-panel on-result', aside: aside || null });
    p.el.setAttribute('data-online', 'result');
    var line = h('p.on-result-line', { role: 'status', 'aria-live': 'polite' }, 'Looking at the board…');
    p.body.appendChild(line);
    return { el: p.el, body: p.body, line: line };
  }
  function topList(board, kind) {
    var rows = (board && board.top) || [];
    if (!rows.length) return null;
    return h('ol.on-mini', { 'aria-label': 'Top of the board' }, rows.map(function (e) {
      return h('li', h('span.px-num.on-rank', (e.rank ? String(e.rank) : '')), h('span.on-nick', e.nickname || '—'), h('span.px-num.on-score', EO().scoreParts(kind, e.score, e.extra)[0]));
    }));
  }
  function boardsButton(kind) { return ui.button('Boards', { kind: 'secondary', small: true, go: 'online?tab=' + kind }); }
  function readBoard(kind, key) { return api('GET', '/boards/' + kind + '/' + key); }

  // A personal best on this result screen (the "line at personal bests"): the Daily's best points, the Climb's best.
  function dailyBest(d) {
    var best = null;
    try {
      Object.keys(rec().daily || {}).forEach(function (k) {
        var x = rec().daily[k];
        if (k !== d.day && isObj(x) && !x.partial && !x.archive && isNum(x.points) && (best === null || x.points > best)) best = x.points;
      });
    } catch (e) { best = null; }
    return best !== null && isNum(d.points) && d.points > best;
  }

  // The posted or would-be place of one result, then its invite or its status. sc: { kind, key, name, score, misses,
  // extra, best, ret }.
  function fillResult(R, sc) {
    var p = player();
    function invite(lead) {
      if (!offers()) return;
      var row = h('div.on-invite', { 'data-online-invite': 'result' },
        h('p.on-invite-text', (lead ? lead + ' ' : '') + 'Sign in with Discord to post it: everyone plays the same items, and equal scores share a rank.'),
        h('div.on-invite-actions', signInButton('Sign in to post it', 'online?tab=' + sc.kind, 'primary'), noMoreButton(function () { if (row.parentNode) row.parentNode.removeChild(row); })));
      R.body.appendChild(row);
      yieldToChimera(R.el);
    }
    function preview(prefix, lead) {
      return readBoard(sc.kind, sc.key).then(function (res) {
        R.line.textContent = (prefix ? prefix + ' ' : '') + (res.ok ? EO().boardLine(sc.kind, res.data, sc.score, sc.misses, sc.extra) : 'The board could not be read just now (' + res.message.replace(/\.$/, '') + ').');
        if (res.ok) { var tl = topList(res.data, sc.kind); if (tl) R.body.appendChild(tl); }
        return res;
      }).then(function () { if (lead !== false && !p) invite(lead); });
    }
    if (!p) return preview(sc.best ? sc.bestWords : '', null);
    if (!p.nickname) {
      R.line.textContent = 'Pick a nickname to post your result to the board.';
      var nb = ui.button('Pick a nickname', { kind: 'primary', small: true });
      nb.addEventListener('click', function () { askNickname().then(function (ok) { if (ok) { ui.clear(R.body); R.body.appendChild(R.line); R.line.textContent = 'Posting…'; fillResult(R, sc); } }); });
      R.body.appendChild(h('div.pl-summary-actions', nb));
      return Promise.resolve(null);
    }
    var st0 = statusOf(sc.name);
    if (!p.postResults || (st0 && st0.state === 'kept')) {
      return preview(keptWords(p), false).then(function () { R.body.appendChild(h('div.pl-summary-actions', boardsButton(sc.kind))); });
    }
    R.line.textContent = 'Posting…';
    return flush().then(function () {
      var st = statusOf(sc.name);
      var state = st ? st.state : 'none', res = st && st.res;
      if (state === 'posted') {
        return readBoard(sc.kind, sc.key).then(function (b) {
          var me = b.ok && b.data.me, place = me ? EO().placeLine(sc.kind, me, b.data.total) : null;
          R.line.textContent = (sc.best ? sc.bestWords + ' ' : '') + (place || (me && me.shown === false ? hiddenWords(me.status) : 'Posted to the board.'));
          if (b.ok) { var tl = topList(b.data, sc.kind); if (tl) R.body.appendChild(tl); }
          R.body.appendChild(h('div.pl-summary-actions', boardsButton(sc.kind)));
        });
      }
      if (state === 'old-version') {
        R.line.textContent = 'This result was played on an older version of Parallax, so it cannot join the board. Reload Parallax to update it; your next one counts.';
        var rl = ui.button('Reload Parallax', { kind: 'secondary', small: true });
        rl.addEventListener('click', function () { try { win.location.reload(); } catch (e) { /* no reload */ } });
        R.body.appendChild(h('div.pl-summary-actions', rl));
        return null;
      }
      if (state === 'other-device') { R.line.textContent = 'Part of this attempt was answered on another device, so this device cannot post it.'; return null; }
      if (state === 'account-hidden') { R.line.textContent = 'Your account is hidden after a report, so results are not posted.'; return null; }
      if (state === 'refused') { R.line.textContent = 'The board did not take this result: ' + ((res && res.message) || 'its date has passed') + ''; return null; }
      if (state === 'queued') {
        R.line.textContent = 'Not posted yet: ' + ((res && res.message) || net.MSG.network) + ' It goes out later, while ' + (sc.kind === 'daily' ? 'this Daily' : 'this week’s Climb') + ' is open.';
        var again = ui.button('Try again', { kind: 'secondary', small: true });
        again.addEventListener('click', function () { ui.clear(R.body); R.body.appendChild(R.line); fillResult(R, sc); });
        R.body.appendChild(h('div.pl-summary-actions', again));
        return null;
      }
      R.line.textContent = 'This result is not posted.';
      return null;
    });
  }
  // A result that ended while "Post my results" was off (M5): one line on its result screen.
  function keptWords(p) {
    return p && p.postResults ? 'Posting was off when this ended, so this result stayed on this device.' : 'Posting is off in Settings, so this result stayed on this device.';
  }
  function hiddenWords(status) {
    return status === 'flagged' ? 'Posted, but the automatic check flagged it, so it is off the board.' :
      status === 'hidden' ? 'Posted, but an admin hid it.' : status === 'posting-off' ? 'Posted; posting is off in Settings, so it is off the board.' :
      status === 'account-hidden' ? 'Your account is hidden after a report.' : status === 'old-version' ? 'It was played on an older version, so it is off the board. Reload Parallax to update.' : 'Posted.';
  }

  function result(o) {
    if (!ON || !o || !o.host) return null;
    var R = null, sc = null;
    try {
      if (o.kind === 'daily') {
        var d = o.res && o.res.daily;
        if (!d || d.partial || !d.scored || d.archive || !d.ramp && !isNum(d.right)) return null;
        if (!signedIn() && !offers()) return null; // signed out with "Don't ask again": no panel and no request
        sc = { kind: 'daily', key: d.day, name: 'daily:' + d.day, score: isNum(d.points) ? d.points : d.right, misses: 0, extra: { right: d.right, n: d.n },
          best: dailyBest(d), bestWords: 'Your best Daily yet.' };
        R = resultPanel('Daily #' + d.number);
      } else if (o.kind === 'climb') {
        var c = o.res && o.res.climb;
        if (!c || c.practice || c.partial || !c.scored) return null;
        if (!signedIn() && !offers()) return null;
        var top = isNum(c.weekBest) && c.weekBest > c.height ? c.weekBest : c.height;
        sc = { kind: 'climb', key: c.week, name: 'climb:' + c.week + ':' + c.attempt, score: top, misses: top === c.height ? c.misses : (top >= c.rungs ? 0 : c.spare + 1),
          extra: null, best: !!(c.newPb || c.summit), bestWords: c.summit ? 'The summit.' : 'Your highest Climb yet.' };
        R = resultPanel('Climb #' + c.number);
      } else if (o.kind === 'challenge') return PX.ui.boards && PX.ui.boards.summary ? PX.ui.boards.summary(o) : null;
    } catch (e) { log('result panel', e); return null; }
    if (!R) return null;
    var after = o.after && o.after.parentNode === o.host ? o.after : null;
    o.host.insertBefore(R.el, after ? after.nextSibling : null);
    fillResult(R, sc).then(null, function (e) { log('result', e); R.line.textContent = 'Parallax Online could not be reached just now.'; });
    return R.el;
  }

  /* ---------- Settings: "Parallax Online" (after Sharing and privacy) ---------- */

  function setSwitch(key, on, input) {
    var p = player(), body = {};
    if (!p) return;
    body[key] = !!on;
    api('PATCH', '/me', body, { quiet: true }).then(function (res) {
      if (res.ok && res.data && res.data.player) {
        if (key !== 'postResults') setConsent(key, on); // turned on (or off) on this device: the consent behind it
        if (key === 'publicProfile' && !on && O()) O().clamp = null; // the stats are deleted, and the line with them
        setPlayer(res.data.player);
        if (key === 'publicProfile' && on) snapshotSoon(true);
        if (key === 'donate' && on) donateSoon(true);
        if (key === 'postResults' && on) flush(); // results that ended while it was on and still wait
        // the switch says On or Off and its line says what that means (as every Settings switch): no toast
      } else {
        if (input) { // back as it was, without a change event (that would send the request again)
          input.checked = !on;
          var st = input.parentNode && input.parentNode.querySelector('.px-switch-state');
          if (st) st.textContent = input.checked ? 'On' : 'Off';
        }
        ui.toast(res.message || net.MSG.network, { kind: 'warn' });
      }
    });
  }
  function exportMine() {
    return api('GET', '/me/export').then(function (res) {
      if (!res.ok) { ui.toast(res.message, { kind: 'warn' }); return; }
      PX.ui.app.exportDialog({ title: 'Your Parallax Online data', intro: 'Everything the server stores about your account, as one file (times are UTC milliseconds).',
        text: JSON.stringify(res.data, null, 1), filename: 'parallax-online-' + EO().dates.utcDay(now()) + '.json', type: 'application/json', invite: false });
    });
  }
  function deleteMine() {
    return ui.confirm('This deletes your nickname, results, profile stats, challenges, reports and any data donation on the server, at once and for good. Your progress on this device stays as it is.',
      { title: 'Delete your online account?', ok: 'Delete my online account', cancel: 'Keep it', danger: true }).then(function (yes) {
      if (!yes) return false;
      return api('DELETE', '/me', undefined, { quiet: true }).then(function (res) {
        if (!res.ok) { ui.toast(res.message, { kind: 'warn' }); return false; }
        var o = O();
        o.queue = []; o.daily = {}; o.climb = {}; o.chal = {}; o.play = null; o.snap = null; o.gift = null; o.consent = null; o.sent = {};
        endSession('deleted');
        ui.toast('Your online account and everything stored with it are deleted. Your progress here stays.', { kind: 'ok', ms: 7000 });
        return true;
      });
    });
  }
  // Ends the session on the server, then here. When the call does not get through, the token stays only in the
  // sign-out slot (online.bye), for one more try at the next online moment (RV-online-1.4 L5).
  function logoutCall(token) {
    return net.request('POST', '/auth/logout', { body: {}, token: token, quiet: true }).then(function (res) {
      var reached = res.ok || res.status > 0;
      if (!reached) { var o = O(); if (o) { o.bye = token; save(); } }
      return reached;
    });
  }
  function signOut() {
    var o = O(), token = o && o.token;
    if (!token) return Promise.resolve(false);
    return logoutCall(token).then(function (reached) {
      endSession('out');
      ui.toast(reached ? 'Signed out of Parallax Online. Your progress here stays.' : 'Signed out on this device. The server hears it the next time you are online; your progress here stays.', { kind: 'ok', ms: reached ? undefined : 7000 });
      return true;
    });
  }
  // From a file, the single file or a preview: the website's address as text (a new tab can be blocked here) with Copy.
  function websiteLine(cls) {
    var a = h('a', { href: net.SITE, target: '_blank', rel: 'noopener' }, 'the website');
    var status = h('span.on-site-status', { role: 'status', 'aria-live': 'polite' });
    var copy = ui.button('Copy', { kind: 'secondary', small: true, ariaLabel: 'Copy the website’s address' });
    copy.addEventListener('click', function () {
      ui.copyText(net.SITE).then(function (ok) { status.textContent = ok ? 'Copied ' + net.SITE : 'Copying is blocked here. The address is ' + net.SITE; });
    });
    return h('div', { class: ['on-website', cls], 'data-online': 'website' },
      h('p', 'Parallax Online (boards, profiles and challenges) works on ', a, ': open Parallax there to sign in.'),
      h('div.on-site-row', h('span.on-site', net.SITE), copy, status));
  }
  function settingsBody(box) {
    var p = player(), o = O();
    var focusKey = null;
    try { var a = doc.activeElement, s = a && a.closest && a.closest('[data-setting], [data-online]'); if (s && box.contains(s)) focusKey = s.getAttribute('data-setting') || s.getAttribute('data-online'); } catch (e) { focusKey = null; }
    ui.clear(box);
    var privacyBtn = ui.button('Privacy notice', { kind: 'ghost', small: true });
    privacyBtn.setAttribute('data-online', 'privacy');
    privacyBtn.addEventListener('click', privacy);
    if (!p) {
      box.appendChild(h('p', 'An extra you can switch on: sign in with Discord to post your Daily and Climb results to the boards, show a profile and challenge friends with a link. Parallax works the same without it, and nothing about you is sent while you are signed out.'));
      box.appendChild(h('div.px-data-row.on-actions', signInButton('Sign in with Discord', 'settings', 'primary'), ui.button('See the boards', { kind: 'secondary', go: 'online' }), privacyBtn));
      var nq = queueOf().length;
      if (nq) box.appendChild(h('p.px-meta', nq === 1 ? 'One result waits on this device; signed in, it is posted while its Daily or Climb is still open.' :
        nq + ' results wait on this device; signed in, they are posted while their Daily or Climb is still open.'));
      box.appendChild(K().toggle({ key: 'onlineOffers', label: 'Invitations to Parallax Online', checked: offers(),
        hint: 'A card on Today once and a line on Daily and Climb results. Off: they never ask; this section stays.',
        onChange: function (on) { setAsk({ off: !on }); emit('offers'); } }));
    } else {
      var who = h('p.px-status.on-who', { 'data-online': 'who' }, p.nickname ? h('span', 'Signed in as ', h('b', p.nickname)) : h('span', 'Signed in: pick a nickname to post results.'));
      var nick = ui.button(p.nickname ? 'Change nickname' : 'Pick a nickname', { kind: p.nickname ? 'ghost' : 'primary', small: true });
      nick.setAttribute('data-online', 'nickname');
      nick.addEventListener('click', function () { askNickname().then(function (ok) { if (ok) flush(); }); });
      box.appendChild(h('div.on-who-row', who, nick));
      [['postResults', 'Post my results', POST_HINT],
        ['publicProfile', 'Public profile', 'Others who tap your nickname see your recent Daily results and best Climb, and your levels by ability with their ranges, achievements, Atlas tiles, weeks at your goal and Daily days (sent once a day from a device where you switched this on). Never Spatial Check results. Off: only your nickname shows, and the stats are deleted from the server.'],
        ['donate', 'Share my training data', 'Once a week, your community export (as the Lab makes it, with no device details and no nickname; at most 512 KB, the newest answers first) helps refit how hard each exercise’s steps are; it goes from a device where you switched this on. Off: the copy on the server is deleted.'],
      ].forEach(function (x) {
        // the sharing switches show what this device does: on for the account and switched on here
        var mine = x[0] === 'postResults' ? !!p.postResults : shareOn(x[0]);
        var elsewhere = x[0] !== 'postResults' && p[x[0]] === true && !mine;
        var t = K().toggle({ key: 'online-' + x[0], label: x[1], checked: mine, hint: x[2] + (elsewhere ? ' ' + ELSEWHERE : ''), onChange: function (on) { setSwitch(x[0], on, t.querySelector('input')); } });
        if (elsewhere) t.setAttribute('data-elsewhere', '1');
        box.appendChild(t);
        if (x[0] === 'publicProfile' && mine && o.clamp && o.clamp.list.length) {
          box.appendChild(h('p.px-meta.on-clamped', { 'data-online': 'clamped' }, EO().clampLine(o.clamp.list)));
        }
      });
      if (o.queue.length && p.postResults) {
        var post = ui.button('Post now', { kind: 'secondary', small: true });
        post.addEventListener('click', function () { flush().then(function () { settingsBody(box); }); });
        box.appendChild(h('div.px-data-row', h('span.px-meta', (o.queue.length === 1 ? 'One result waits' : o.queue.length + ' results wait') + ' to be posted.'), post));
      }
      var ex = ui.button('Export my data', { kind: 'ghost', small: true }), out = ui.button('Sign out', { kind: 'ghost', small: true });
      var del = ui.button('Delete my online account', { kind: 'danger', small: true });
      ex.setAttribute('data-online', 'export'); out.setAttribute('data-online', 'signout'); del.setAttribute('data-online', 'delete');
      ex.addEventListener('click', exportMine); out.addEventListener('click', signOut); del.addEventListener('click', deleteMine);
      box.appendChild(h('div.px-data-row.on-actions', ui.button('Boards', { kind: 'secondary', small: true, go: 'online' }), privacyBtn, ex, out));
      box.appendChild(h('div.px-data-row.on-actions', del));
    }
    if (focusKey) {
      var f = box.querySelector('[data-setting="' + focusKey + '"] input, [data-online="' + focusKey + '"]');
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* not focusable */ } }
    }
  }

  var Hk = PX.ui.hooks;
  if (Hk && typeof Hk.on === 'function') {
    Hk.on('settings:sections', function () {
      if (!ON && !LINE) return null;
      var p = K().panel({ title: 'Parallax Online', className: 'px-settings-section on-settings' });
      p.el.setAttribute('data-section', 'online');
      if (!ON) { p.body.appendChild(websiteLine()); return { el: p.el, after: 'privacy' }; }
      var box = h('div.on-settings-box');
      p.body.appendChild(box);
      K().live(box, ['online'], function () { settingsBody(box); });
      return { el: p.el, after: 'privacy' };
    }, { id: 'online.settings', order: 30 });
    Hk.on('today:slots', function (ctx) {
      if (!ON) return null;
      if (signedIn()) return { el: accountSlot(), after: 'daily', order: 42 };
      return EO().homeDue(ctx.rec, ctx.now, offers()) ? { el: homeCard(), after: 'daily', order: 42 } : null;
    }, { id: 'online.today', order: 42 });
  }

  /* ---------- events ---------- */

  if (ON) {
    bus.on('app:ready', function () { remember(); idleSoon(1500); });
    bus.on('route', function () { if (!inSession()) idleSoon(800); else win.clearTimeout(idleTimer); });
    bus.on('store:reload', function (e) {
      var why = e && e.reason, o = O();
      scratch = null;
      // the session belongs to this device, not to the progress file (a backup never holds the token)
      if ((why === 'import' || why === 'undo') && acct && !(o && o.token)) {
        o = ensureO();
        o.token = acct.token; o.player = acct.player; o.at = acct.at;
        if (!o.consent && acct.consent) o.consent = acct.consent;
        save();
      } else if (why === 'reset' && acct && !(o && o.token)) {
        // erasing everything ends this device's session too; a failed call is tried once more in this visit only (the
        // erased record keeps nothing of it)
        var old = acct.token;
        net.request('POST', '/auth/logout', { body: {}, token: old, quiet: true }).then(function (res) {
          if (!res.ok && !res.status) byeMem = old;
        });
      }
      remember();
      emit('reload');
    });
    try { win.addEventListener('online', function () { idleSoon(1500); }); } catch (e) { /* no event */ }
  }

  PX.ui.online = {
    on: ON, line: LINE, where: W,
    api: api, signedIn: signedIn, player: player, offers: offers, signIn: signIn, finishSignIn: finishSignIn, refresh: refresh,
    askNickname: askNickname, flush: flush, statusOf: statusOf, privacy: privacy, result: result, signOut: signOut, exportMine: exportMine, deleteMine: deleteMine,
    websiteLine: websiteLine, signInButton: signInButton, yieldToChimera: yieldToChimera, hiddenWords: hiddenWords, endSession: endSession, setPlayer: setPlayer,
    navShown: function () { return ON; }, state: O, PRIVACY: PRIVACY, POST_OFF: POST_OFF, keptWords: keptWords, shareOn: shareOn, setAsk: setAsk, ask: ask,
    _: { homeCard: homeCard, accountSlot: accountSlot, settingsBody: settingsBody, idleWork: idleWork, snapshotSoon: snapshotSoon, donateSoon: donateSoon, nickCheck: nickCheck,
      scratch: function () { return scratch; }, signInVisit: function () { return signInVisit; }, retryBye: retryBye },
  };
})(window.PX);
