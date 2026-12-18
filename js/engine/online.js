/* PX.engine.online: the pure part of Parallax Online (v1.4; docs/dev/v1.4/ONLINE.md "App", requests.md items 1–4, 11).
   No DOM, no timers, no network: js/ui/online.js and js/ui/boards.js do the talking. Node-tested
   (tests/node/online-ui.test.mjs).

   The record field `online` (registered by js/ui/online.js everywhere, but absent from the record until the player
   starts a sign-in, so a record that never went online is exactly 1.3's; a secret field, never in a backup, the
   community export or the playtest report):
     { v: 1, at (the account's last change, for the two-tab merge), token, player: { id, nickname, publicProfile,
       postResults, donate, admin } | null, ret (a route to open after sign-in) | null,
       pending (the sign-in this device started: { nonce: 64 hex, t }, good for 10 minutes; RV-online-1.4 H1) | null,
       consent (the sharing switches turned on on this device, for one player: { pid, publicProfile, donate }) | null,
       bye (a session token whose sign-out call failed: tried once more at the next online moment) | null,
       daily: { <day>: { ep, r: { <seed>: response }, ok: { <seed>: 0 | 1 } } },
       climb: { <Monday>: { <A|B|C>: [[rung, misses before, response, ok], …] } }, play (the online challenge opened
       last: { id, seed, n, at, done (its result is taken) }) | null, chal: { <id>: { r, ok, at } }, queue: [result],
       sent: { <name>: mark },
       snap (UTC day of the last profile snapshot) | null, gift (UTC Monday of the last data donation) | null,
       clamp (the counts the last snapshot's answer held back: { day, list: [{ field, sent, shown, why }] }) | null }
   The record field `onlineAsk` (the invitations' answers a player gave, kept in backups; absent until one is given):
     { at, off: true (Don't ask again) | absent, home: 'later' | 'signin' (the Home card's answer) | absent }
   A result in the queue: { kind: 'daily' | 'climb' | 'challenge', key (the date, the Monday or the challenge id),
   attempt ('' or A–C), score, misses, detail (requests.md item 1), app (PX.version), at }. Its name: kind:key[:attempt].
   A result that ends while its player is signed in with "Post my results" off is never queued: it is marked 'kept'
   (it stays on this device).

     blank() / fix(x)                        the field's default and its repair; fixAsk(x) / mergeAsk(a, b): onlineAsk's
     pendingOk(pending, now)                 a sign-in started here less than 10 minutes ago
     clampLine(list) → words                 a snapshot's held-back counts in one line (POST /me/snapshot `clamped`)
     capture(plan, rec, step, result, out, now, O)   the answer hook (E.modes.hook 'answer'): keeps the raw response of
                                             a scored Daily item, a scored Climb step and an online challenge item; queues
                                             the result when the attempt or run ends (in O, by default rec.online; a
                                             signed-out player's answers go to a block kept in memory)
     dailyResult(O, D, version, now) / climbResult(O, K, can, version, now) / challengeResult(O, version, now)
                                             the result to post, or { error } when the kept answers do not add up
     prune(O, now)                           drops what can no longer be posted (requests.md: key windows)
     rankOf(hist, score, misses) → { rank, better, same }   as the server (server/src/rank.js)
     ordinal(n), boardLine(kind, board, score, misses, extra) → words   "34 played today; your 28 points would share 12th"
     snapshot(rec, now) → the profile's whitelisted stats       trim(pooled, max) → { data, kept, total } | null
     homeDue(rec, now, offers), merge(theirs, mine, info) (undefined when neither side has a block)
   Code under the MIT licence; built by the Chimera community (https://discord.gg/chmr). */
(function (PX) {
  'use strict';

  var isArray = Array.isArray, isFin = isFinite, hasOwn = Object.prototype.hasOwnProperty;
  var E = PX.engine;
  var DAY = 86400000;
  var MAX_QUEUE = 12, MAX_SENT = 40, MAX_CHAL = 10;
  var PENDING_MS = 10 * 60000; // a sign-in started on this device: as long as the Worker keeps its state
  var DAY_RE = /^\d{4}-\d{2}-\d{2}$/, ID_RE = /^[0-9a-z]{1,40}$/, TOKEN_RE = /^[A-Za-z0-9_-]{20,200}$/, NONCE_RE = /^[0-9a-f]{64}$/;

  function isNum(x) { return typeof x === 'number' && isFin(x); }
  function isObj(x) { return !!x && typeof x === 'object' && !isArray(x); }
  function cp(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

  // A response in the shapes the server takes (server/src/validate.js responseOk): null, a boolean, a number, a list
  // of up to 32 numbers or booleans, or a small point { x, y } / { x, z }. Anything else is kept as null.
  function responseOk(r) {
    var num = function (x) { return typeof x === 'number' && isFin(x) && Math.abs(x) <= 1e6; };
    if (r === null || typeof r === 'boolean' || num(r)) return true;
    if (isArray(r)) return r.length <= 32 && r.every(function (x) { return typeof x === 'boolean' || num(x); });
    if (isObj(r)) {
      var k = Object.keys(r);
      return k.length >= 1 && k.length <= 4 && k.every(function (n) { return /^[a-z]{1,8}$/.test(n) && num(r[n]); });
    }
    return false;
  }
  function clean(r) { return r === undefined || !responseOk(r) ? null : cp(r); }

  /* ---------- the record field ---------- */

  function blank() {
    return { v: 1, at: 0, token: null, player: null, ret: null, pending: null, consent: null, bye: null,
      daily: {}, climb: {}, play: null, chal: {}, queue: [], sent: {}, snap: null, gift: null, clamp: null };
  }
  function fixPending(x) { return isObj(x) && typeof x.nonce === 'string' && NONCE_RE.test(x.nonce) && isNum(x.t) ? { nonce: x.nonce, t: x.t } : null; }
  function pendingOk(p, now) { p = fixPending(p); return !!p && isNum(now) && p.t <= now + 60000 && now - p.t <= PENDING_MS; }
  function fixConsent(x) {
    return isObj(x) && typeof x.pid === 'string' && ID_RE.test(x.pid) ? { pid: x.pid, publicProfile: x.publicProfile === true, donate: x.donate === true } : null;
  }
  function fixPlayer(p) {
    if (!isObj(p) || typeof p.id !== 'string' || !ID_RE.test(p.id)) return null;
    return { id: p.id, nickname: typeof p.nickname === 'string' && p.nickname.length <= 40 ? p.nickname : null, publicProfile: p.publicProfile === true,
      postResults: p.postResults !== false, donate: p.donate === true, admin: p.admin === true };
  }
  function fixMap(m, keyRe, fn) {
    var out = {};
    if (!isObj(m)) return out;
    Object.keys(m).forEach(function (k) { if (keyRe.test(k)) { var v = fn(m[k]); if (v !== undefined) out[k] = v; } });
    return out;
  }
  function fixAnswers(x) {
    if (!isObj(x)) return undefined;
    return { r: fixMap(x.r, /^\d{1,10}$/, function (v) { return clean(v); }), ok: fixMap(x.ok, /^\d{1,10}$/, function (v) { return v === 1 ? 1 : v === 0 ? 0 : undefined; }) };
  }
  function fixResult(q) {
    if (!isObj(q) || ['daily', 'climb', 'challenge'].indexOf(q.kind) < 0 || typeof q.key !== 'string' || !isNum(q.score) || !isObj(q.detail)) return undefined;
    return { kind: q.kind, key: q.key, attempt: typeof q.attempt === 'string' ? q.attempt : '', score: q.score, misses: isNum(q.misses) ? q.misses : 0,
      detail: cp(q.detail), app: typeof q.app === 'string' ? q.app : null, at: isNum(q.at) ? q.at : 0 };
  }
  function fix(x) {
    var o = blank();
    if (!isObj(x)) return o;
    o.at = isNum(x.at) ? x.at : 0;
    o.token = typeof x.token === 'string' && TOKEN_RE.test(x.token) ? x.token : null;
    o.player = o.token ? fixPlayer(x.player) : null;
    if (!o.player) o.token = null;
    o.ret = isObj(x.ret) && typeof x.ret.route === 'string' && x.ret.route.length <= 200 && isNum(x.ret.at) ? { route: x.ret.route, at: x.ret.at } : null;
    o.pending = fixPending(x.pending);
    o.consent = fixConsent(x.consent);
    o.bye = typeof x.bye === 'string' && TOKEN_RE.test(x.bye) ? x.bye : null;
    o.daily = fixMap(x.daily, DAY_RE, function (d) { var a = fixAnswers(d); if (a) a.ep = isNum(d.ep) ? d.ep : 0; return a; });
    o.climb = fixMap(x.climb, DAY_RE, function (w) {
      return fixMap(w, /^[ABC]$/, function (list) {
        if (!isArray(list)) return undefined;
        return list.filter(function (s) { return isArray(s) && s.length === 4 && isNum(s[0]) && isNum(s[1]) && (s[3] === 0 || s[3] === 1); })
          .slice(0, 40).map(function (s) { return [s[0], s[1], clean(s[2]), s[3]]; });
      });
    });
    o.play = isObj(x.play) && typeof x.play.id === 'string' && ID_RE.test(x.play.id) && isNum(x.play.seed) && isNum(x.play.n) ? { id: x.play.id, seed: x.play.seed >>> 0, n: x.play.n, at: isNum(x.play.at) ? x.play.at : 0, done: x.play.done === true } : null;
    o.chal = fixMap(x.chal, ID_RE, function (c) { var a = fixAnswers(c); if (a) a.at = isNum(c.at) ? c.at : 0; return a; });
    o.queue = (isArray(x.queue) ? x.queue : []).map(fixResult).filter(Boolean).slice(-MAX_QUEUE);
    o.sent = fixMap(x.sent, /^[a-z]+:[0-9a-z-]{1,40}(?::[ABC])?$/, function (m) { return isObj(m) ? cp(m) : undefined; });
    o.snap = typeof x.snap === 'string' && DAY_RE.test(x.snap) ? x.snap : null;
    o.gift = typeof x.gift === 'string' && DAY_RE.test(x.gift) ? x.gift : null;
    o.clamp = fixClamp(x.clamp);
    return o;
  }

  // The counts a snapshot's answer held back (server/src/validate.js snapshot: `clamped`), as the app shows them.
  var CLAMP_FIELDS = ['dailyDays', 'weeksAtGoal', 'atlas', 'climbBest'];
  function fixClampList(list) {
    return (isArray(list) ? list : []).filter(function (c) {
      return isObj(c) && CLAMP_FIELDS.indexOf(c.field) >= 0 && isNum(c.sent) && isNum(c.shown) && (c.why === 'growth' || c.why === 'limit');
    }).slice(0, CLAMP_FIELDS.length).map(function (c) { return { field: c.field, sent: c.sent, shown: c.shown, why: c.why }; });
  }
  function fixClamp(x) {
    if (!isObj(x) || typeof x.day !== 'string' || !DAY_RE.test(x.day)) return null;
    var list = fixClampList(x.list);
    return list.length ? { day: x.day, list: list } : null;
  }
  function countWords(field, n) {
    if (field === 'climbBest') return 'a best Climb of height ' + n;
    var w = { dailyDays: ['Daily day', 'Daily days'], weeksAtGoal: ['week at your goal', 'weeks at your goal'], atlas: ['Atlas tile', 'Atlas tiles'] }[field];
    return n + ' ' + (n === 1 ? w[0] : w[1]);
  }
  function andList(xs) { return xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]; }
  // "Your profile shows 26 Daily days for now (your record: 40); after a merge or an imported backup it catches up as
  // days pass." ('limit': "…; that is the most Parallax can count by now.")
  function clampLine(list) {
    list = fixClampList(list);
    if (!list.length) return '';
    var many = list.length > 1, growth = list.some(function (c) { return c.why === 'growth'; });
    var shown = list.map(function (c) { return countWords(c.field, c.shown); });
    var sent = list.map(function (c) { return c.field === 'climbBest' ? 'height ' + c.sent : String(c.sent); });
    return 'Your profile shows ' + andList(shown) + ' for now (your record: ' + andList(sent) + '); ' +
      (growth ? 'after a merge or an imported backup ' + (many ? 'they catch' : 'it catches') + ' up as days pass.' : (many ? 'those are' : 'that is') + ' the most Parallax can count by now.');
  }

  // onlineAsk: only the answers given (undefined when none is left, so the field leaves the record)
  function fixAsk(x) {
    if (!isObj(x)) return undefined;
    var out = { at: isNum(x.at) ? x.at : 0 };
    if (x.off === true) out.off = true;
    if (x.home === 'later' || x.home === 'signin') out.home = x.home;
    return out.off || out.home ? out : undefined;
  }
  // two tabs: an answer given in either is kept; with an answer on both sides, the later one
  function mergeAsk(theirs, mine) {
    var a = fixAsk(theirs), b = fixAsk(mine);
    if (!a || !b) return a || b;
    return b.at >= a.at ? b : a;
  }

  /* ---------- dates (the server's windows: server/src/validate.js) ---------- */

  function dayNum(key) { var p = key.split('-').map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / DAY); }
  function keyOf(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function utcDay(now) { return new Date(now).toISOString().slice(0, 10); }
  function mondayOf(key) { var n = dayNum(key); return keyOf(n - ((n + 3) % 7)); }
  function dailyOpen(key, now) { var d = dayNum(key) - dayNum(utcDay(now)); return d >= -1 && d <= 1; }
  function climbOpen(week, now) { var t = dayNum(utcDay(now)); return [t - 1, t, t + 1].some(function (n) { return mondayOf(keyOf(n)) === week; }); }

  /* ---------- capturing (the answer hook) ---------- */

  function nameOf(q) { return q.kind + ':' + q.key + (q.attempt ? ':' + q.attempt : ''); }
  function queued(O, name) { return O.queue.some(function (q) { return nameOf(q) === name; }); }
  function enqueue(O, q) {
    if (!q || q.error) return false;
    var name = nameOf(q);
    if (queued(O, name) || hasOwn.call(O.sent, name)) return false;
    O.queue.push(q);
    while (O.queue.length > MAX_QUEUE) O.queue.shift();
    return true;
  }
  function markSent(O, name, mark) {
    O.sent[name] = mark;
    var keys = Object.keys(O.sent);
    if (keys.length > MAX_SENT) keys.sort(function (a, b) { return (O.sent[a].at || 0) - (O.sent[b].at || 0); }).slice(0, keys.length - MAX_SENT).forEach(function (k) { delete O.sent[k]; });
  }
  function version() { return typeof PX.version === 'string' ? PX.version : null; }

  // The Daily's result from the kept answers: every dealt item in the date's order, r null where not answered.
  function dailyResult(O, D, app, now) {
    var c = O.daily[D.day];
    if (!c) return { error: 'none' };
    var right = 0, answered = 0;
    var items = D.items.map(function (it) {
      var s = String(it.seed), has = hasOwn.call(c.ok, s);
      if (has) { answered += 1; if (c.ok[s] === 1) right += 1; }
      return { s: it.seed, r: has && hasOwn.call(c.r, s) ? c.r[s] : null };
    });
    // the kept answers must add up to the attempt (a part answered on another device has none here)
    if (right !== D.right || answered !== D.n) return { error: 'other-device' };
    return { kind: 'daily', key: D.day, attempt: '', score: D.ramp ? D.points : D.right, misses: 0, detail: { ep: D.ep, items: items, right: D.right }, app: app, at: now };
  }
  function climbResult(O, K, can, app, now) {
    var w = O.climb[K.week], list = w && w[K.attempt];
    if (!list) return { error: 'none' };
    if (list.length !== K.height + K.misses || list.filter(function (s) { return s[3] === 1; }).length !== K.height) return { error: 'other-device' };
    var cannot = [];
    try { E.daily.poolFor(K.week).forEach(function (d) { if (can && !can(d)) cannot.push(d.id); }); } catch (e) { cannot = []; }
    return { kind: 'climb', key: K.week, attempt: K.attempt, score: K.height, misses: K.misses, app: app, at: now,
      detail: { attempt: K.attempt, misses: K.misses, steps: list.map(function (s) { return { rung: s[0], m: s[1], r: s[2] }; }),
        skipped: (K.skipped || []).slice().sort(function (a, b) { return a - b; }), cannot: cannot.sort() } };
  }
  function challengeSeeds(seed, n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(E.select.sharedSeed(PX.rng.hash('px-challenge', seed >>> 0, i)));
    return out;
  }
  function challengeResult(O, app, now) {
    var P = O.play, c = P && O.chal[P.id];
    if (!c) return { error: 'none' };
    var items = [], score = 0;
    challengeSeeds(P.seed, P.n).forEach(function (s) {
      var k = String(s);
      if (!hasOwn.call(c.ok, k)) return;
      items.push({ s: s, r: hasOwn.call(c.r, k) ? c.r[k] : null });
      if (c.ok[k] === 1) score += 1;
    });
    if (!items.length) return { error: 'none' };
    return { kind: 'challenge', key: P.id, attempt: '', score: score, misses: 0, detail: { items: items }, app: app, at: now };
  }

  // An ended attempt goes into the queue, or is marked when its kept answers do not add up (answered partly elsewhere),
  // or when its player is signed in with "Post my results" off (it stays on this device: 'kept').
  function postingOff(O) { return !!(O.token && O.player && O.player.postResults === false); }
  function settle(O, q, name, now) {
    if (q && q.error === 'other-device') { if (!hasOwn.call(O.sent, name)) markSent(O, name, { at: now, status: 'other-device' }); return false; }
    if (q && !q.error && postingOff(O)) { if (!hasOwn.call(O.sent, name) && !queued(O, name)) markSent(O, name, { at: now, status: 'kept' }); return false; }
    return enqueue(O, q);
  }

  function capture(plan, rec, step, result, out, now, target) {
    var O = target !== undefined ? target : rec && rec.online;
    if (!isObj(O) || !plan || !step || !out) return;
    var oc = out.outcome, counted = oc === 0 || oc === 1;
    var r = result && result.timeout ? null : clean(result ? result.response : null);
    if (!isNum(now)) now = isNum(plan.lastAt) ? plan.lastAt : 0;
    if (plan.mode === 'daily' && isObj(plan.daily) && step.daily) {
      var D = plan.daily;
      if (!D.scored || D.archive) return;
      if (counted) {
        var c = O.daily[D.day] || (O.daily[D.day] = { ep: D.ep, r: {}, ok: {} });
        c.ep = D.ep; c.r[String(step.seed)] = r; c.ok[String(step.seed)] = oc;
        // only the newest two dates are kept (a Daily can be posted the day after at most)
        Object.keys(O.daily).sort().slice(0, -2).forEach(function (k) { delete O.daily[k]; });
      }
      if (D.n && E.daily.over(plan)) settle(O, dailyResult(O, D, version(), now), 'daily:' + D.day, now);
      return;
    }
    if (plan.mode === 'climb' && isObj(plan.climb) && step.climb) {
      var K = plan.climb;
      if (!K.scored || !/^[ABC]$/.test(K.attempt)) return;
      if (counted) {
        var w = O.climb[K.week] || (O.climb[K.week] = {}), list = w[K.attempt] || (w[K.attempt] = []);
        list.push([step.climb.rung, step.climb.misses, r, oc]);
        Object.keys(O.climb).sort().slice(0, -2).forEach(function (k) { delete O.climb[k]; });
      }
      if (E.climb.over(plan) && (K.answered || (K.skipped && K.skipped.length))) settle(O, climbResult(O, K, plan.can, version(), now), 'climb:' + K.week + ':' + K.attempt, now);
      return;
    }
    if (plan.mode === 'free' && isObj(O.play) && !O.play.done && counted) { // the online challenge being played, until its result is taken
      var P = O.play, k = String(step.seed);
      if (challengeSeeds(P.seed, P.n).indexOf(step.seed) < 0) return;
      var ch = O.chal[P.id] || (O.chal[P.id] = { r: {}, ok: {}, at: now });
      ch.r[k] = r; ch.ok[k] = oc; ch.at = now;
      var ids = Object.keys(O.chal);
      if (ids.length > MAX_CHAL) ids.sort(function (a, b) { return O.chal[a].at - O.chal[b].at; }).slice(0, ids.length - MAX_CHAL).forEach(function (id) { delete O.chal[id]; });
    }
  }

  // Drops queued results the server would refuse for their date, and kept answers nobody can post any more.
  function prune(O, now) {
    O.queue = O.queue.filter(function (q) {
      if (q.kind === 'daily') return dailyOpen(q.key, now);
      if (q.kind === 'climb') return climbOpen(q.key, now);
      return now - (q.at || 0) < 15 * DAY;
    });
    Object.keys(O.daily).forEach(function (k) { if (dayNum(k) < dayNum(utcDay(now)) - 2) delete O.daily[k]; });
    Object.keys(O.climb).forEach(function (k) { if (dayNum(k) < dayNum(utcDay(now)) - 15) delete O.climb[k]; });
    Object.keys(O.chal).forEach(function (k) { if (now - (O.chal[k].at || 0) > 15 * DAY) delete O.chal[k]; });
    if (O.ret && now - O.ret.at > DAY) O.ret = null;
    if (O.pending && (now - O.pending.t > DAY || O.pending.t > now + DAY)) O.pending = null; // long stale: gone
  }

  /* ---------- ranks and words ---------- */

  // As server/src/rank.js: higher score first, then fewer misses; equal scores share a rank (no speed tie-break).
  function cmp(a, b) { return (b.score - a.score) || ((a.misses || 0) - (b.misses || 0)); }
  function rankOf(hist, score, misses) {
    var better = 0, same = 0, me = { score: score, misses: misses || 0 };
    (isArray(hist) ? hist : []).forEach(function (h) {
      if (!isObj(h) || !isNum(h.score) || !isNum(h.n)) return;
      var c = cmp(h, me);
      if (c < 0) better += h.n; else if (c === 0) same += h.n;
    });
    return { rank: better + 1, better: better, same: same };
  }
  function ordinal(n) {
    n = Math.round(n);
    var t = n % 100, u = n % 10;
    return n + (t >= 11 && t <= 13 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th');
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function scoreWords(kind, score, extra) {
    if (kind === 'climb') return 'height ' + score;
    if (kind === 'daily') return plural(score, 'point', 'points') + (isObj(extra) && isNum(extra.right) && isNum(extra.n) ? ' (' + extra.right + ' of ' + extra.n + ' right)' : '');
    return score + (isObj(extra) && isNum(extra.n) ? ' of ' + extra.n : '');
  }
  // A board row's score in two short parts (a 360 px phone keeps room for the nickname): [main, detail].
  function scoreParts(kind, score, extra) {
    var x = isObj(extra) ? extra : {};
    if (kind === 'climb') return ['height ' + score, (x.attempt ? 'attempt ' + x.attempt : '') + (isNum(x.misses) ? (x.attempt ? ' · ' : '') + plural(x.misses, 'miss', 'misses') : '')];
    if (kind === 'daily') return [plural(score, 'point', 'points'), isNum(x.right) && isNum(x.n) ? x.right + ' of ' + x.n + ' right' : ''];
    return [score + (isNum(x.n) ? ' of ' + x.n : ''), ''];
  }
  // What a score not posted yet would rank on a board ({ total, scores }): "34 played today; your 28 points (6 of 8
  // right) would share 12th." The total counts the others; the new score would be one more.
  function boardLine(kind, board, score, misses, extra) {
    var total = board && isNum(board.total) ? board.total : 0;
    var who = kind === 'climb' ? (total === 1 ? ' climber this week' : ' climbers this week') : ' played today';
    var mine = 'your ' + scoreWords(kind, score, extra);
    if (!total) return kind === 'climb' ? 'Nobody has posted this week’s Climb yet: ' + mine + ' would be the first.' : 'Nobody has posted today’s Daily yet: ' + mine + ' would be the first.';
    var r = rankOf(board.scores, score, misses);
    return total + who + '; ' + mine + ' would ' + (r.same ? 'share ' : 'be ') + ordinal(r.rank) + '.';
  }
  // A posted result's place ({ rank, shared } as the board's `me`): "You share 12th of 34 today."
  function placeLine(kind, me, total) {
    if (!isObj(me) || !me.shown) return null;
    var when = kind === 'climb' ? ' this week' : kind === 'daily' ? ' today' : '';
    return 'You ' + (me.shared ? 'share ' : 'are ') + ordinal(me.rank) + ' of ' + total + when + '.';
  }

  /* ---------- the profile snapshot (server/src/validate.js snapshot: whitelisted fields only) ---------- */

  // Levels by ability with their ranges, as Progress shows them (each exercise's primary ability weighs 1, the others
  // 0.5), achievements (ids), Atlas tiles handled, weeks at the weekly goal, Daily days, the best Climb height. Never a
  // Spatial Check number (rule 10).
  function snapshot(rec, now) {
    var out = {};
    try {
      var acc = {};
      E.stats.overview(rec, now).forEach(function (x) {
        if (!(x.n > 0) || !isNum(x.level)) return;
        x.abilities.forEach(function (a, i) {
          var w = i === 0 ? 1 : 0.5, o = acc[a] || (acc[a] = { w: 0, l: 0, lo: 0, hi: 0 });
          o.w += w; o.l += w * x.level; o.lo += w * x.lo; o.hi += w * x.hi;
        });
      });
      var ab = {};
      Object.keys(acc).forEach(function (a) {
        if (a === 'VB') return;
        var o = acc[a], lv = Math.round(o.l / o.w), lo = Math.min(lv, Math.round(o.lo / o.w)), hi = Math.max(lv, Math.round(o.hi / o.w));
        ab[a] = { level: lv, lo: lo, hi: hi };
      });
      if (Object.keys(ab).length) out.abilities = ab;
    } catch (e) { /* no levels yet */ }
    if (isObj(rec.achievements)) out.achievements = Object.keys(rec.achievements).filter(function (k) { return /^[A-Za-z0-9][A-Za-z0-9._:-]{0,47}$/.test(k); }).sort().slice(0, 300);
    try {
      var tiles = 0;
      PX.ex.list('train').forEach(function (d) { var a = E.game.atlas(rec, d); if (a && isNum(a.handled)) tiles += a.handled; });
      out.atlas = tiles;
    } catch (e) { /* no atlas */ }
    try { var st = E.streak.status(rec, now); out.weeksAtGoal = (st.weeks || []).filter(function (w) { return w.met === true; }).length; } catch (e) { /* none */ }
    try { var h = E.daily.history(rec); out.dailyDays = isNum(h.played) ? h.played : 0; } catch (e) { /* none */ }
    try { var pb = rec.game && rec.game.climb && rec.game.climb.pb; out.climbBest = isObj(pb) && isNum(pb.h) ? Math.max(0, Math.min(20, Math.round(pb.h))) : 0; } catch (e) { /* none */ }
    return out;
  }

  /* ---------- the data donation (the community export, at most `max` bytes: the newest trials first) ---------- */

  function bytes(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1; else if (c < 0x800) n += 2; else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; } else n += 3;
    }
    return n;
  }
  function trim(pooled, max) {
    if (!isObj(pooled)) return null;
    var data = cp(pooled);
    delete data.nickname; delete data.device; // never sent (the server drops them too)
    var rows = isArray(data.trials) ? data.trials : [], total = rows.length;
    data.trials = [];
    var base = bytes(JSON.stringify({ data: data })) + 40; // the wrapper, the "donated" note
    if (base > max) return null;
    var room = max - base, kept = 0;
    for (var i = rows.length - 1; i >= 0; i--) {
      var b = bytes(JSON.stringify(rows[i])) + 1;
      if (b > room) break;
      room -= b; kept += 1;
    }
    data.trials = rows.slice(rows.length - kept);
    if (kept < total) data.donated = { trials: kept, of: total };
    return { data: data, kept: kept, total: total };
  }

  /* ---------- invitations ---------- */

  // The Home card: once, to a signed-out player who has trained at least once, while invitations are on (a player
  // who never answered an invitation has no onlineAsk, and one who never signed in no online block).
  function homeDue(rec, now, offers) {
    if (!rec || offers === false) return false;
    var O = rec.online, A = fixAsk(rec.onlineAsk);
    if ((isObj(O) && O.token) || (A && (A.home || A.off))) return false;
    return (isArray(rec.sessions) ? rec.sessions : []).some(function (s) { return isObj(s) && s.mode !== 'check' && (s.trials || 0) > 0; });
  }

  /* ---------- two tabs (E.merge.register('online', merge)) ---------- */

  function merge(theirs, mine, info) {
    if (!isObj(theirs) && !isObj(mine)) return undefined; // neither tab went online: no block
    var a = fix(theirs), b = fix(mine), newer = info && info.newer === 'mine' ? b : a, older = newer === a ? b : a;
    if (!isObj(theirs)) { newer = b; older = a; } else if (!isObj(mine)) { newer = a; older = b; }
    var acc = a.at === b.at ? newer : a.at > b.at ? a : b; // the account (token, player) from its latest change
    var out = fix(newer);
    out.at = acc.at; out.token = acc.token; out.player = acc.player;
    // the sign-in started last, the consent given for the merged player, a sign-out still to finish from either tab
    out.pending = a.pending && b.pending ? (a.pending.t >= b.pending.t ? a.pending : b.pending) : a.pending || b.pending;
    var cs = [acc.consent, newer.consent, older.consent].filter(function (c) { return c && out.player && c.pid === out.player.id; });
    out.consent = cs.length ? cs[0] : acc.consent || newer.consent || older.consent;
    out.bye = newer.bye || older.bye;
    if (out.bye && out.bye === out.token) out.bye = null;
    out.clamp = a.clamp && b.clamp ? (a.clamp.day >= b.clamp.day ? a.clamp : b.clamp) : newer.clamp || older.clamp;
    ['daily', 'chal'].forEach(function (k) {
      Object.keys(older[k]).forEach(function (id) {
        var x = out[k][id], y = older[k][id];
        if (!x) { out[k][id] = y; return; }
        Object.keys(y.ok).forEach(function (s) { if (!hasOwn.call(x.ok, s)) { x.ok[s] = y.ok[s]; x.r[s] = hasOwn.call(y.r, s) ? y.r[s] : null; } });
      });
    });
    Object.keys(older.climb).forEach(function (wk) {
      var x = out.climb[wk] || (out.climb[wk] = {});
      Object.keys(older.climb[wk]).forEach(function (at) { if (!x[at] || older.climb[wk][at].length > x[at].length) x[at] = older.climb[wk][at]; });
    });
    Object.keys(older.sent).forEach(function (n) { if (!hasOwn.call(out.sent, n)) out.sent[n] = older.sent[n]; });
    older.queue.forEach(function (q) { var n = nameOf(q); if (!hasOwn.call(out.sent, n) && !queued(out, n)) out.queue.push(q); });
    out.queue = out.queue.filter(function (q) { return !hasOwn.call(out.sent, nameOf(q)); }).slice(-MAX_QUEUE);
    return out;
  }

  E.online = {
    blank: blank, fix: fix, fixAsk: fixAsk, mergeAsk: mergeAsk, pendingOk: pendingOk, PENDING_MS: PENDING_MS, clampLine: clampLine, fixClamp: fixClamp, responseOk: responseOk, capture: capture, prune: prune,
    dailyResult: dailyResult, climbResult: climbResult, challengeResult: challengeResult, challengeSeeds: challengeSeeds,
    enqueue: enqueue, nameOf: nameOf, markSent: markSent,
    rankOf: rankOf, ordinal: ordinal, boardLine: boardLine, placeLine: placeLine, scoreWords: scoreWords, scoreParts: scoreParts,
    snapshot: snapshot, trim: trim, bytes: bytes, homeDue: homeDue, merge: merge,
    dates: { utcDay: utcDay, mondayOf: mondayOf, dailyOpen: dailyOpen, climbOpen: climbOpen },
  };
})(window.PX);
