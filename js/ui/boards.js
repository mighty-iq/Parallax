/* PX.ui.boards: the screens of Parallax Online (v1.4; docs/dev/v1.4/ONLINE.md "App"): the Boards screen (route
   'online': the Daily, the weekly Climb, most improved and the community goal; also where a sign-in comes back), the
   profile sheet (a tap on a nickname) with Report, online challenge links (route 'c/<id>'), the online link in the
   "Challenge a friend" sheet, an online challenge's panel on the session summary, and the admin's list of reports.
   Boards follow the 1.2 game-layer research (G1 "Leaderboards and social comparison"): the top three, the player's
   own neighbourhood and the total; equal scores share a rank; speed is never ranked.
     summary(o)            the online challenge's panel on its session summary (js/ui/online.js result)
     challengeSheet(close, ch)   the online link block in the challenge share sheet (js/ui/share.js)
     profile(id, opts)     the profile sheet: opts { rid (a result to report too), kind }
   Code under the MIT licence; built by the Chimera community (https://discord.gg/chmr). */
(function (PX) {
  'use strict';

  var win = window;
  var ui = PX.ui, h = ui.h;
  var store = PX.core.store, router = PX.core.router, net = PX.core.net;

  function OL() { return PX.ui.online; }
  function E() { return PX.engine; }
  function EO() { return PX.engine.online; }
  function K() { return PX.ui.kit; }
  function now() { return Date.now(); }
  function save() { try { store.save(); } catch (e) { /* the next save writes it */ } }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function log(m, e) { if (win.console) console.error('PX.ui.boards: ' + m, e || ''); }
  function fmtDay(key) { try { return PX.util.fmtDate(new Date(key + 'T12:00:00').getTime(), 'long'); } catch (e) { return key; } }
  function fmtWhen(ms) { try { return PX.util.fmtDate(ms, 'long'); } catch (e) { return new Date(ms).toISOString().slice(0, 10); } }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  var ABILITY = { Vz: 'Visualization', SR: 'Speeded rotation', CS: 'Closure speed', CF: 'Flexibility of closure', MV: 'Visual memory', SS: 'Spatial scanning',
    PI: 'Serial integration', LE: 'Length estimation', IL: 'Perceptual illusions', PN: 'Perceptual alternations', IM: 'Imagery', AT: 'Attentional tracking',
    WM: 'Working memory', PT: 'Perspective taking', NAV: 'Navigation', MA: 'Mental animation' };
  // short labels, so the four fit one row on a 360 px phone; each board's heading says it in full
  var TABS = [{ value: 'daily', label: 'Daily' }, { value: 'climb', label: 'Climb' }, { value: 'improved', label: 'Improved' }, { value: 'goal', label: 'Goal' }];

  function errorLine(res, retry) {
    var p = h('div.on-error', { role: 'alert' }, h('p', res && res.message ? res.message : net.MSG.network));
    if (retry) { var b = ui.button('Try again', { kind: 'secondary', small: true }); b.addEventListener('click', retry); p.appendChild(b); }
    return p;
  }
  function nickButton(e, kind) {
    var b = h('button.on-nick-btn', { type: 'button', 'data-player': e.id || '' }, e.nickname || '—');
    b.setAttribute('aria-label', (e.nickname || 'A player') + ': open the profile');
    b.addEventListener('click', function () { profile(e.id, { rid: e.rid || null, kind: kind, nickname: e.nickname }); });
    return b;
  }

  /* ---------- the boards ---------- */

  function scoreCell(kind, e, n) {
    var sp = EO().scoreParts(kind, e.score, isObj(e.extra) ? (isNum(n) ? Object.assign({ n: n }, e.extra) : e.extra) : { n: n });
    return h('span.on-score', h('span.px-num', sp[0]), sp[1] ? h('span.px-meta.on-extra', sp[1]) : null);
  }
  // A result the automatic check has not re-scored yet (the API's `checked: false`; RV-online-1.4 L8): a word, not a colour.
  function checkingMark(e) { return e && e.checked === false ? h('span.px-meta.on-checking', { 'data-online': 'checking' }, 'checking') : null; }
  function entryRow(e, kind, meId) {
    var mine = !!meId && e.id === meId;
    return h('li', { class: ['on-row', mine ? 'is-me' : null], 'data-rank': String(e.rank) },
      h('span.px-num.on-rank', String(e.rank)),
      h('span.on-who-cell', nickButton(e, kind), mine ? h('span.on-you', ' (you)') : null, checkingMark(e)),
      scoreCell(kind, e));
  }
  function anyChecking(list) { return (list || []).some(function (e) { return e && e.checked === false; }); }
  var CHECKING_LINE = 'A result marked “checking” has not been re-scored yet (that runs within about an hour).';
  function entriesList(board, kind) {
    var me = OL().player(), meId = me ? me.id : null;
    var top = board.top || [], near = board.near || [], seen = {}, rows = [];
    top.forEach(function (e) { seen[e.id] = 1; rows.push(entryRow(e, kind, meId)); });
    var rest = near.filter(function (e) { return !seen[e.id]; });
    if (rest.length && rest.length === near.length) rows.push(h('li.on-gap', { 'aria-hidden': 'true' }, '⋯'));
    rest.forEach(function (e) { rows.push(entryRow(e, kind, meId)); });
    return h('ol.on-list', { 'aria-label': kind === 'climb' ? 'The Climb board' : 'The Daily board' }, rows);
  }
  function meLine(board, kind) {
    if (!OL().signedIn()) return null;
    var me = board.me;
    var t = me && me.shown ? EO().placeLine(kind, me, board.total) : me ? OL().hiddenWords(me.status) :
      kind === 'climb' ? 'Your Climb runs post when they end.' : 'Your Daily posts when you finish it.';
    return h('p.on-me-line', { 'data-online': 'me' }, t);
  }
  function scoreBoard(view, kind) {
    var t = now(), key = kind === 'daily' ? E().daily.day(t) : E().climb.week(t);
    var num = kind === 'daily' ? E().daily.number(key) : E().climb.number(key);
    view.appendChild(h('h2.on-board-title', kind === 'daily' ? 'Daily #' + num + ' · ' + fmtDay(key) : 'Weekly Climb #' + num + ' · week of ' + fmtDay(key)));
    var box = h('div.on-board-box', h('p.px-meta', 'Loading the board…'));
    view.appendChild(box);
    function load() {
      ui.clear(box).appendChild(h('p.px-meta', 'Loading the board…'));
      return OL().api('GET', '/boards/' + kind + '/' + key).then(function (res) {
        ui.clear(box);
        if (!res.ok) { box.appendChild(errorLine(res, load)); return; }
        var b = res.data;
        box.appendChild(h('p.on-total', { 'data-total': String(b.total) }, b.total ? (kind === 'daily' ? plural(b.total, 'player', 'players') + ' posted today’s Daily.' : plural(b.total, 'climber', 'climbers') + ' this week.') :
          kind === 'daily' ? 'Nobody has posted today’s Daily yet: finish it to be the first.' : 'Nobody has posted this week’s Climb yet.'));
        if (b.total) box.appendChild(entriesList(b, kind));
        var ml = meLine(b, kind);
        if (ml) box.appendChild(ml);
        box.appendChild(h('p.px-meta.on-rules', (kind === 'daily' ? 'Ranked by points: item 1 is worth 1, item 8 is worth 8. Equal scores share a rank; speed is never ranked. Every result is re-scored automatically, and one that does not match its answers leaves the board.' :
          'Ranked by height, then fewer misses; your best run of the week counts; a rung your device skipped counts as a miss. Equal results share a rank; speed is never ranked.') +
          (anyChecking((b.top || []).concat(b.near || [])) ? ' ' + CHECKING_LINE : '')));
      });
    }
    return load();
  }
  // Most improved (RV-online-1.4 M4: from checked Daily results only, the Worker's rule 'daily-points-2w'): the rise in
  // mean Daily points, the last two weeks against the two before.
  function improvedBoard(view) {
    view.appendChild(h('h2.on-board-title', 'Most improved'));
    var about = h('p.px-meta', 'The largest rise in mean Daily points: the last two weeks against the two weeks before.');
    view.appendChild(about);
    var box = h('div.on-board-box', h('p.px-meta', 'Loading…'));
    view.appendChild(box);
    return OL().api('GET', '/boards/improved').then(function (res) {
      ui.clear(box);
      if (!res.ok) { box.appendChild(errorLine(res)); return; }
      var d = res.data, rows = d.top || [], min = isNum(d.minPlays) ? d.minPlays : 3;
      about.textContent = 'The largest rise in mean Daily points: the last two weeks against the two weeks before, counting only Dailies the automatic check has re-scored (at least ' +
        min + ' in each half). Everyone plays the same Daily items, so it measures change against your own start, not who is strongest.';
      if (!rows.length) { box.appendChild(h('p', 'Nobody qualifies yet: it takes at least ' + plural(min, 'checked Daily', 'checked Dailies') + ' in each two-week half.')); return; }
      var me = OL().player();
      box.appendChild(h('ol.on-list', { 'aria-label': 'Most improved' }, rows.map(function (e) {
        var main = '+' + (Math.round(e.rise * 10) / 10) + ' points', extra = (isNum(e.before) && isNum(e.after) ? e.before + ' → ' + e.after : '') + (isNum(e.plays) ? (isNum(e.after) ? ' · ' : '') + plural(e.plays, 'Daily', 'Dailies') : '');
        return h('li', { class: ['on-row', me && me.id === e.id ? 'is-me' : null] }, h('span.px-num.on-rank', String(e.rank)), h('span.on-who-cell', nickButton(e, 'improved')),
          h('span.on-score', h('span.px-num', main), extra ? h('span.px-meta.on-extra', extra) : null));
      })));
    });
  }
  function goalBoard(view) {
    var wk = E().climb.week(now());
    view.appendChild(h('h2.on-board-title', 'Community goal · week of ' + fmtDay(wk)));
    var box = h('div.on-board-box', h('p.px-meta', 'Loading…'));
    view.appendChild(box);
    return OL().api('GET', '/community/' + wk).then(function (res) {
      ui.clear(box);
      if (!res.ok) { box.appendChild(errorLine(res)); return; }
      var c = res.data, g = c.goal || {};
      function bar(label, v, max, unit) {
        var b = ui.bar(Math.min(v, max), max, { label: label });
        return h('div.on-goal', h('p.on-goal-label', h('b', label), ' ', h('span.px-num', v + ' of ' + max + ' ' + unit)), b);
      }
      box.appendChild(h('p', 'Everyone’s posted Climbs and Dailies add up to one goal for the week, set from last week’s total. ' + plural(c.players || 0, 'player has', 'players have') + ' joined in so far.'));
      box.appendChild(bar('Metres climbed', c.climbMetres || 0, g.metres || 1, 'm'));
      box.appendChild(bar('Daily plays', c.dailyPlays || 0, g.plays || 1, ''));
      box.appendChild(h('p.on-goal-done', g.reached ? 'Goal reached this week: well climbed, everyone.' : 'One cleared rung is one metre.'));
      if (c.last) box.appendChild(h('p.px-meta', 'Last week: ' + (c.last.climbMetres || 0) + ' m climbed, ' + plural(c.last.dailyPlays || 0, 'Daily play', 'Daily plays') + '.'));
    });
  }

  /* ---------- profiles and reports ---------- */

  function report(kind, id, what) {
    var ta = h('textarea.px-input.on-report-text', { id: 'on-report', rows: '3', maxlength: '200', 'aria-describedby': 'on-report-hint on-report-msg' });
    var msg = h('p.on-msg', { id: 'on-report-msg', role: 'alert' });
    function send(close) {
      var reason = String(ta.value || '').replace(/\s+/g, ' ').trim();
      if (reason.length < 1 || reason.length > 200) { msg.textContent = 'Say in 1 to 200 characters what is wrong.'; ta.focus(); return; }
      msg.textContent = 'Sending…';
      OL().api('POST', '/reports', { kind: kind, id: id, reason: reason }).then(function (res) {
        if (!res.ok) { msg.textContent = res.message; return; }
        close('sent');
        ui.toast('Thank you: an admin will look at it.', { kind: 'ok' });
      });
    }
    var close = ui.modal({ title: 'Report ' + what, className: 'on-sheet on-report', body: [
      h('label.px-setting-label', { for: 'on-report' }, 'What is wrong?'), ta,
      h('p.px-field-hint', { id: 'on-report-hint' }, 'An admin reads reports and can hide a nickname or a result for everyone. Please put no personal details here.'), msg],
    actions: [{ label: 'Cancel', kind: 'secondary', value: 'cancel' }, { label: 'Send report', kind: 'primary', onClick: function (cl) { send(cl); return false; } }] });
    win.setTimeout(function () { try { ta.focus(); } catch (e) { /* not yet */ } }, 30);
    return close;
  }

  function profileBody(d, nick) {
    var out = [];
    if (!d.public) { out.push(h('p', nick + ' keeps their profile private: only the nickname shows.')); return out; }
    var s = d.snapshot && d.snapshot.data;
    if (s && isObj(s.abilities) && Object.keys(s.abilities).length) {
      out.push(h('h3.on-privacy-h', 'Levels by ability'));
      out.push(h('ul.on-abilities', Object.keys(s.abilities).map(function (code) {
        var a = s.abilities[code];
        return h('li', h('span.on-ab-code.px-num', code), h('span.on-ab-name', ABILITY[code] || code), h('span.px-num.on-ab-level', String(a.level)), h('span.px-num.px-meta', PX.ui.play && PX.ui.play.rangeText ? PX.ui.play.rangeText(a.lo, a.hi) : a.lo + '–' + a.hi)); // a range only when it has width
      })));
    } else out.push(h('p.px-meta', 'No levels shared yet.'));
    if (s) {
      var bits = [];
      if (Array.isArray(s.achievements)) bits.push(plural(s.achievements.length, 'achievement', 'achievements'));
      if (isNum(s.atlas)) bits.push(plural(s.atlas, 'Atlas tile', 'Atlas tiles'));
      if (isNum(s.weeksAtGoal)) bits.push(plural(s.weeksAtGoal, 'week', 'weeks') + ' at the weekly goal');
      if (isNum(s.dailyDays)) bits.push(plural(s.dailyDays, 'Daily', 'Dailies') + ' played');
      if (bits.length) out.push(h('p.on-stats', bits.join(' · ')));
    }
    // the best Climb from posted results ({ height, misses, checked }; a number from a Worker before 18 Dec)
    var cb = d.climbBest, cbh = isNum(cb) ? cb : isObj(cb) && isNum(cb.height) ? cb.height : null;
    if (cbh !== null) out.push(h('p', 'Best Climb this account posted: height ' + cbh + (isObj(cb) && cb.checked === false ? ' (checking)' : '') + '.'));
    if (Array.isArray(d.daily) && d.daily.length) {
      out.push(h('h3.on-privacy-h', 'Recent Dailies'));
      out.push(h('ul.on-recent', d.daily.slice(0, 7).map(function (x) {
        return h('li', h('span.px-num', x.key), ' ', EO().scoreWords('daily', x.score, x.extra), x.checked === false ? h('span.px-meta', ' · checking') : null);
      })));
    }
    if (d.snapshot && d.snapshot.day) out.push(h('p.px-meta', 'Stats as of ' + fmtDay(d.snapshot.day) + ', as the player’s own app reports them (posted results are re-scored; these stats are not). Levels carry ranges; they are not norms or scores of anyone’s ability.'));
    return out;
  }
  function profile(id, opts) {
    opts = opts || {};
    var body = h('div.on-profile', h('p.px-meta', 'Loading the profile…'));
    var me = OL().player(), mine = !!me && me.id === id;
    var acts = [{ label: 'Done', kind: 'secondary', value: 'done' }];
    if (OL().signedIn() && !mine && id) {
      acts.unshift({ label: 'Report nickname', kind: 'ghost', onClick: function (cl) { cl('report'); report('player', id, opts.nickname || 'this nickname'); return false; } });
      if (opts.rid) acts.unshift({ label: 'Report this result', kind: 'ghost', onClick: function (cl) { cl('report'); report('result', opts.rid, 'this result'); return false; } });
    }
    var close = ui.modal({ title: opts.nickname || 'Profile', className: 'on-sheet on-profile-sheet', body: body, actions: acts });
    OL().api('GET', '/players/' + encodeURIComponent(id)).then(function (res) {
      ui.clear(body);
      if (!res.ok) { body.appendChild(errorLine(res)); return; }
      profileBody(res.data, res.data.nickname || opts.nickname || 'This player').forEach(function (x) { body.appendChild(x); });
      if (mine) body.appendChild(h('p.px-meta', 'This is you. Settings → Parallax Online decides what others see.'));
    });
    return close;
  }

  /* ---------- online challenges: the link page, the share sheet's link, the summary panel ---------- */

  function chUrl(id) { return net.where().app.replace(/index\.html$/, '') + '#/c/' + id; }
  function chText(def, n, id) {
    return 'Parallax challenge: the same ' + n + ' ' + (def ? def.short : '') + ' items for everyone, results side by side: ' + chUrl(id) + '\n' + (PX.ui.share ? PX.ui.share.CHIMERA_LINE : '');
  }
  function resultsList(c) {
    var rows = c.results || [], meId = OL().player() ? OL().player().id : null;
    if (!rows.length) return h('p.px-meta', 'No results yet.');
    var list = h('ol.on-list', { 'aria-label': 'Challenge results' }, rows.map(function (e) {
      return h('li', { class: ['on-row', meId && e.id === meId ? 'is-me' : null] }, h('span.px-num.on-rank', String(e.rank)), h('span.on-who-cell', nickButton(e, 'challenge'), meId && e.id === meId ? h('span.on-you', ' (you)') : null, checkingMark(e)),
        scoreCell('challenge', e, c.spec ? c.spec.n : null));
    }));
    return anyChecking(rows) ? h('div', list, h('p.px-meta.on-rules', CHECKING_LINE)) : list;
  }
  function startChallenge(c, dec) {
    var o = OL().state();
    if (!o) return;
    o.play = { id: c.id, seed: c.spec.seed >>> 0, n: c.spec.n, at: now(), done: false };
    save();
    var r = PX.ui.share.challenge.route(dec);
    r.online = c.id;
    router.go('play', r, { force: true });
  }
  function challengeScreen(host, route) {
    var id = route.arg, ON = OL() && OL().on;
    host.appendChild(h('div.px-screen-head', h('p.px-screen-meta', 'Parallax Online'), h('h1', 'Online challenge')));
    if (!ON) { host.appendChild(OL() && OL().line ? OL().websiteLine() : h('p', net.MSG.off)); return; }
    var box = h('div.on-challenge', { 'data-online': 'challenge' }, h('p.px-meta', 'Loading the challenge…'));
    host.appendChild(box);
    function load() {
      return OL().api('GET', '/challenges/' + encodeURIComponent(id)).then(function (res) {
        ui.clear(box);
        if (!res.ok) { box.appendChild(errorLine(res, res.status === 404 ? null : load)); box.appendChild(h('div.pl-summary-actions', ui.button('Boards', { kind: 'secondary', go: 'online' }))); return; }
        var c = res.data, dec = PX.ui.share ? PX.ui.share.challenge.decode(c.spec && c.spec.code) : { ok: false, error: '' }, def = dec.ok ? dec.def : PX.ex.get(c.spec && c.spec.exId);
        var lines = [h('p.px-lead', 'The same ' + c.spec.n + ' ' + (def ? def.short : '') + ' items for everyone who plays this link; results show side by side.')];
        if (dec.ok && PX.ui.exinfo && PX.ui.exinfo.paramsText) lines.push(h('p.px-meta', 'Settings: ' + PX.ui.exinfo.paramsText(dec.def, dec.params) + '.'));
        lines.push(h('p.px-meta', (c.by ? 'Made by ' + c.by.nickname + ' · ' : '') + (c.open ? 'open until ' + fmtWhen(c.expires) : 'ended on ' + fmtWhen(c.expires) + '; its results stay for a while')));
        lines.forEach(function (x) { box.appendChild(x); });
        var p = K().panel({ title: 'Results', className: 'on-panel', aside: plural((c.results || []).length, 'player', 'players') });
        p.body.appendChild(resultsList(c));
        box.appendChild(p.el);
        var acts = h('div.pl-summary-actions');
        if (!dec.ok) box.appendChild(h('p', dec.error || 'This challenge cannot be played on this version of Parallax.'));
        else if (c.me) box.appendChild(h('p.on-me-line', 'Your result: ' + c.me.score + ' of ' + c.spec.n + '.'));
        else if (c.open && OL().signedIn()) {
          var play = ui.button('Play the ' + c.spec.n + ' items', { kind: 'primary' });
          play.setAttribute('data-online', 'play');
          play.addEventListener('click', function () { startChallenge(c, dec); });
          acts.appendChild(play);
          if (!OL().player().postResults) box.appendChild(h('p.px-meta', { 'data-online': 'posting-off' }, 'Posting is off in Settings, so your result will stay on this device.'));
        } else if (c.open) {
          acts.appendChild(OL().signInButton('Sign in to play and post', 'c/' + c.id, 'primary'));
          var plain = ui.button('Play without posting', { kind: 'secondary' });
          plain.addEventListener('click', function () { PX.ui.share.challenge.play(c.spec.code); });
          acts.appendChild(plain);
        }
        acts.appendChild(ui.button('Boards', { kind: 'ghost', go: 'online' }));
        box.appendChild(acts);
        var sp = K().panel({ title: 'Share the link', className: 'on-panel' });
        sp.body.appendChild(K().copyField(chText(def, c.spec.n, c.id), { rows: 3, label: 'Copy', ariaLabel: 'The challenge link and its text' }));
        box.appendChild(sp.el);
      });
    }
    load();
  }

  // The "Challenge a friend" sheet (js/ui/share.js): signed in with a nickname, the code can become a link.
  function challengeSheet(close, ch) {
    if (!OL() || !OL().on || !close || !close.el || !ch || !ch.code) return null;
    var p = OL().player();
    if (!p || !p.nickname) return null;
    var body = close.el.querySelector('.px-modal-body') || close.el;
    var out = h('p.on-msg', { role: 'status', 'aria-live': 'polite' });
    var make = ui.button('Make an online link', { kind: 'secondary' });
    make.setAttribute('data-online', 'make-link');
    var box = h('div.on-chlink', { 'data-online': 'challenge-link' }, h('p.px-setting-label', 'Parallax Online'),
      h('p', 'Or make it a link: a page where everyone’s results on these items show side by side, open for 14 days.'), h('div.px-data-row', make), out);
    make.addEventListener('click', function () {
      make.disabled = true;
      out.textContent = 'Making the link…';
      OL().api('POST', '/challenges', { spec: { code: ch.code, exId: ch.exId, params: ch.params, seed: ch.seed >>> 0, n: ch.n } }).then(function (res) {
        if (!res.ok) { make.disabled = false; out.textContent = res.message; return; }
        out.textContent = '';
        var def = PX.ex.get(ch.exId), open = ui.button('Open it and play', { kind: 'primary', small: true });
        open.addEventListener('click', function () { close('link'); router.go('c/' + res.data.id); });
        box.replaceChild(h('div.on-chlink-done', K().copyField(chText(def, ch.n, res.data.id), { rows: 3, label: 'Copy', ariaLabel: 'The challenge link and its text' }), h('div.px-data-row', open)), make.parentNode);
      });
    });
    body.appendChild(box);
    return box;
  }

  // On the session summary of a challenge (js/ui/play.js → PX.ui.online.result): when its code is the online challenge
  // opened last (the player's own route params give way to the code's, so the record says which link it came from),
  // post the result once, then show everyone's side by side. A plain code challenge gets nothing here.
  function summary(o) {
    var st = OL().state(), dec = PX.ui.share && typeof o.code === 'string' ? PX.ui.share.challenge.decode(o.code) : null;
    if (!st || !st.play || !dec || !dec.ok || (dec.seed >>> 0) !== st.play.seed || dec.n !== st.play.n) return null;
    var id = st.play.id, name = 'challenge:' + id, pl = OL().player();
    if (!st.play.done) {
      // "Post my results" off: nothing is posted, challenge results included; the result stays on this device (M5)
      if (pl && !pl.postResults) { if (!st.sent[name]) EO().markSent(st, name, { at: now(), status: 'kept' }); }
      else EO().enqueue(st, EO().challengeResult(st, PX.version, now()));
      st.play.done = true;
      save();
    }
    var p = K().panel({ title: 'Online challenge', className: 'pl-panel on-result' });
    p.el.setAttribute('data-online', 'challenge-result');
    var line = h('p.on-result-line', { role: 'status', 'aria-live': 'polite' }, 'Posting your result…');
    p.body.appendChild(line);
    var after = o.after && o.after.parentNode === o.host ? o.after : null;
    o.host.insertBefore(p.el, after ? after.nextSibling : null);
    var open = ui.button('Open the challenge', { kind: 'secondary', small: true, go: 'c/' + id });
    function show(c, lead) {
      line.textContent = lead ? lead + ' Everyone so far:' : c && c.me ? 'Posted: ' + c.me.score + ' of ' + c.spec.n + '. Everyone so far:' : 'Everyone so far:';
      if (c) p.body.appendChild(resultsList(c));
      p.body.appendChild(h('div.pl-summary-actions', open));
    }
    if (!OL().signedIn()) {
      line.textContent = 'Sign in with Discord to post your result beside the others’.';
      p.body.appendChild(h('div.pl-summary-actions', OL().signInButton('Sign in to post it', 'c/' + id, 'primary'), open));
      return p.el;
    }
    var kept = st.sent[name] && st.sent[name].status === 'kept';
    if (kept) {
      line.textContent = OL().keptWords(pl);
      OL().api('GET', '/challenges/' + encodeURIComponent(id)).then(function (g) { show(g.ok ? g.data : null, OL().keptWords(OL().player())); })
        .then(null, function (e) { log('challenge results', e); });
      return p.el;
    }
    OL().flush().then(function () {
      var s = OL().statusOf(name), res = s && s.res;
      if (res && res.ok && res.data) { show(res.data); return null; }
      return OL().api('GET', '/challenges/' + encodeURIComponent(id)).then(function (g) {
        if (s && s.state === 'queued') { line.textContent = 'Not posted yet: ' + ((res && res.message) || net.MSG.network); p.body.appendChild(h('div.pl-summary-actions', open)); return; }
        if (s && s.state === 'refused') { line.textContent = (res && res.message) || 'This challenge did not take the result.'; p.body.appendChild(h('div.pl-summary-actions', open)); return; }
        show(g.ok ? g.data : null);
      });
    }).then(null, function (e) { log('challenge result', e); line.textContent = net.MSG.network; });
    return p.el;
  }

  /* ---------- the admin's reports (only for an admin: the flag is set by a workflow run, never in the app) ---------- */

  function adminPanel(box) {
    var p = K().panel({ title: 'Reports (admin)', className: 'on-panel on-admin' });
    p.el.setAttribute('data-online', 'admin');
    var list = h('div.on-admin-list');
    var load = ui.button('Load open reports', { kind: 'secondary', small: true });
    p.body.appendChild(h('p.px-meta', 'Hide a nickname (with its results and profile) or one result for everyone; showing it again undoes that. Each hide closes the reports about it.'));
    p.body.appendChild(load);
    p.body.appendChild(list);
    function draw() {
      ui.clear(list).appendChild(h('p.px-meta', 'Loading…'));
      OL().api('GET', '/admin/reports').then(function (res) {
        ui.clear(list);
        if (!res.ok) { list.appendChild(errorLine(res)); return; }
        var rows = res.data.reports || [];
        if (!rows.length) { list.appendChild(h('p', 'No open reports.')); return; }
        rows.forEach(function (r) {
          var a = r.about || {}, hidden = !!a.hidden;
          var what = r.kind === 'player' ? 'Nickname “' + (a.nickname || '?') + '”' : 'Result: ' + (a.kind || '') + ' ' + (a.key || '') + (a.attempt ? ' ' + a.attempt : '') + ', score ' + a.score + (a.player ? ' by ' + a.player.nickname : '') + (a.status ? ' (' + a.status + ')' : '');
          var b = ui.button(hidden ? 'Show again' : 'Hide', { kind: hidden ? 'secondary' : 'danger', small: true });
          b.addEventListener('click', function () {
            b.disabled = true;
            OL().api('POST', '/admin/hide', { kind: r.kind, id: r.target, hidden: !hidden }).then(function (x) {
              if (!x.ok) { b.disabled = false; ui.toast(x.message, { kind: 'warn' }); return; }
              ui.toast(hidden ? 'Shown again.' : 'Hidden for everyone.', { kind: 'ok' });
              draw();
            });
          });
          list.appendChild(h('div.on-admin-row', h('p', h('b', what), ' · ' + plural(r.n, 'report', 'reports')), h('p.px-meta', r.reasons.slice(0, 3).join(' | ')), b));
        });
      });
    }
    load.addEventListener('click', draw);
    box.appendChild(p.el);
  }

  /* ---------- the screen (route 'online'; a sign-in comes back here) ---------- */

  function account(acct, tab) {
    ui.clear(acct);
    var p = OL().player();
    if (p) {
      var who = p.nickname ? h('span', 'Signed in as ', h('b', p.nickname)) : h('span', 'Signed in: pick a nickname to post your results.');
      var row = h('div.on-acct-row', h('p.on-acct-text', who), ui.button('Settings', { kind: 'ghost', small: true, go: 'settings' }));
      if (!p.nickname) {
        var nb = ui.button('Pick a nickname', { kind: 'primary', small: true });
        nb.addEventListener('click', function () { OL().askNickname().then(function (ok) { if (ok) OL().flush(); }); });
        row.insertBefore(nb, row.lastChild);
      }
      acct.appendChild(row);
    } else {
      acct.appendChild(h('div.on-acct-row', h('p.on-acct-text', 'Reading as a guest. Sign in with Discord to post your results, show a profile and challenge friends.'),
        OL().signInButton('Sign in with Discord', 'online?tab=' + tab, 'primary')));
      var pv = ui.button('Privacy notice', { kind: 'ghost', small: true });
      pv.addEventListener('click', OL().privacy);
      acct.appendChild(h('p.px-meta.on-acct-note', 'Optional: Parallax works the same without it. ', pv));
    }
  }

  function afterSignIn(acct, msg, tab) {
    var o = OL().state(), ret = o && o.ret ? o.ret.route : null;
    if (o) { o.ret = null; save(); }
    var p = OL().player();
    var first = p && !p.nickname ? OL().askNickname() : Promise.resolve(true);
    return first.then(function () { return OL().flush(); }).then(function () {
      ui.toast('Signed in to Parallax Online' + (OL().player() && OL().player().nickname ? ' as ' + OL().player().nickname : '') + '.', { kind: 'ok' });
      if (ret && ret !== 'online' && !/^online\?/.test(ret)) router.go(ret, null, { force: true });
      else router.go('online', { tab: ret && /tab=(\w+)/.test(ret) ? /tab=(\w+)/.exec(ret)[1] : tab }, { force: true });
    });
  }

  function render(host, route) {
    var params = route.params || {}, ON = OL() && OL().on;
    host.appendChild(h('div.px-screen-head', h('p.px-screen-meta', 'Optional · signed in or as a guest'), h('h1', 'Parallax Online'),
      h('p.px-lead', 'Boards for the Daily and the weekly Climb, where everyone plays the same items. Equal scores share a rank; speed is never ranked.')));
    if (!ON) { host.appendChild(OL() && OL().line ? OL().websiteLine() : h('p', net.MSG.off)); return null; }
    var tab = TABS.some(function (t) { return t.value === params.tab; }) ? params.tab : 'daily';
    var acct = h('div.on-acct', { 'data-online': 'account' });
    var msg = h('div.on-signin-msg', { role: 'status', 'aria-live': 'polite' });
    var view = h('div.on-board', { 'data-board': tab });
    host.appendChild(acct);
    host.appendChild(msg);
    function show(t) {
      tab = t;
      view.setAttribute('data-board', t);
      ui.clear(view);
      var p = t === 'daily' || t === 'climb' ? scoreBoard(view, t) : t === 'improved' ? improvedBoard(view) : goalBoard(view);
      Promise.resolve(p).then(null, function (e) { log('board', e); });
    }
    host.appendChild(K().segmented({ key: 'on-tab', legend: 'Board', value: tab, options: TABS, onChange: show }));
    host.appendChild(view);
    var adminBox = h('div.on-admin-box');
    host.appendChild(adminBox);
    var live = K().live(acct, ['online'], function () {
      account(acct, tab);
      ui.clear(adminBox);
      if (OL().player() && OL().player().admin) adminPanel(adminBox);
    });
    void live;
    if (params.login || params.error) {
      msg.textContent = params.login ? 'Signing you in…' : '';
      OL().finishSignIn(params).then(function (r) {
        if (r.ok) { msg.textContent = ''; return afterSignIn(acct, msg, tab); }
        msg.textContent = r.message || '';
        if (r.message) msg.setAttribute('role', 'alert');
        return null;
      }).then(null, function (e) { log('sign-in', e); msg.textContent = net.MSG.network; });
    }
    show(tab);
    return null;
  }

  PX.ui.screens = PX.ui.screens || {};
  PX.ui.screens.online = { title: 'Parallax Online', render: render };
  PX.ui.screens.c = { title: 'Online challenge', render: challengeScreen };
  PX.ui.boards = { summary: summary, challengeSheet: challengeSheet, profile: profile, report: report, _: { entriesList: entriesList, profileBody: profileBody, chText: chText } };
})(window.PX);
