/* PX.engine.elite: elite levels (Parallax 1.4; docs/dev/v1.4/ELITE.md; research docs/research/v1.4/R-items.md §9).
   Pure like the rest of the engine: every call takes the record and `now`; randomness comes from PX.rng.

   An opt-in switch per exercise continues the ladder past level 100 with harder settings. An exercise declares its
   ladder in its definition (gen.js):
       elite: { base: { <dim key>: level index, … }, levels: [{ key, label, step, variants? }, …], show?, skip? }
   Level e (1 … n) keeps every setting of the levels below it and adds its own; an elite item starts from the
   ordinary dims at `base` (the hardest settings the ladder grows from); the dims not named there (Rotate's and
   Spin's angle) stay free. `variants` on a level restricts it and every level above it (Rotate's five options: the
   pick form only). The definition's own difficulty(params) and chance(params) read params.elite (an extraParam), so
   b(params) = b(the base combination) + the steps up to e, and every ordinary combination keeps its exact value.
   Elite candidates are only those above the ordinary maximum: every elite item sits past level 100. `skip(params)`
   (optional) names elite combinations the exercise never deals (Spin's four-option picks).

   Nothing changes for a player with the switch off: the ordinary pool, the ranges, levels 1–100, the Daily, the
   Climb, the Spatial Check, Section practice, Path, Speed and challenge codes never meet elite params. Trial rows of
   elite items log the code baseCode + count(def) × e, beyond the ordinary codes, so every reader that does not know
   elite levels skips them as it skips another version's rows (decode() reads them back; the pooled header
   'eliteCodes' says how).

     info(def) → { levels, base, n, count, cum } | null      the declared ladder, checked (null: no elite levels)
     available(def) / ids()                                 exercises with elite levels
     on(rec, def | id) → bool        state(rec, id) → { on, t, offered, later, never, n }
     shows(rec, def | id) → bool     the switch is on and config.elite.minAnswers rated elite answers exist (n): only then
                                     do the screens show the level past 100 (fix round 2: no unearned "100 + 7")
     sessionCounts(plan, def | id) → { items, rated }   elite items answered in a session (its log; voided ones never
                                     count) and those rated (Train's: Free play is never rated), for the summary's line
     set(rec, id, on, now, via) → { ok, changed, event }     (writes; the caller saves) via: page | offer | plateau | …
     offerDue(rec, def, lv, now) → bool   the shown level lv ({ level, lo }) is at the top (≥ offer.level, its low end
                                          ≥ offer.lo; in Hard mode offer.hard's), the switch is off, no Don't ask again,
                                          no Not now still running
     v1.4.2 (docs/dev/v1.4/HARD.md C, elite that shows up):
     gate(rec, style?) → number      the level from which elite items come by themselves: config.elite.gate, or gateHard in
                                     Hard mode, whose target already lies past level 100 there
     waiting(rec) → [id]             switched-on exercises that the last Train session did not hold, the longest rested
                                     first: one of them takes a slot of the next session (schedule.choose)
     held(rec) → bool                the last Train session held a switched-on exercise
     offerAt(rec) → { level, lo }    where the offer comes: config.elite.offer, or offerHard in Hard mode (plateau.js too)
     now(rec, def, opts) → { can, at, rated, lab, level, floor, minutes } | null   "Play elite now" (Train with { pin,
                                     count: 1, elite: true }): can: the switch is on and the level is at floor (config.elite
                                     .now: 60, or where the easiest elite item is still 0.30 above guessing) or more; at: the level is at the gate; rated: the exercise has a rating at all; lab: a
                                     phase of the Lab's self-experiment leaves the exercise out (opts.now)
     offerSeen(rec, id, now, lv) / offerAnswer(rec, id, 'later' | 'never', now)    (write; the caller saves)
     candidates(def) → elite pool entries  { params (with elite), key, code, b, g, lv, tags, vtag, v, e, base, i }
     extend(def, entry) → a pool entry select.pick takes as opts.pool: the entry's candidates (ordinary, or the
                          person pool of E.dims.pool) and the elite ones (with the person offsets of their base levels)
     byKey(def, key), decode(def, code) → params | null, encode(def, params), rowParams(def, row, version)
     levelOf(def, b) → the level on the same scale, not clamped at 100 (at most the hardest elite item's)
     topLevel(def), settingsAt(def, b) → settings for an elite level (the shape of est.settingsAt's: one entry that
                          says which elite settings and what is new there), names(def, e), label(def, L) (plain words),
                          settingsWords(def, e)
     fmt(level) → '100 + 12' past 100, else the number as text
   Hook: pick (v1.4.2: in a "Play elite now" session, plan.eliteNow, target and stretch items are elite ones from the
   first, but for a share at the player's own level: config.elite.now.ordinary at the gate, .below under it).
   Hook: pick (order 88: after the hooks that set an item's kind and filters, before Your Train mix's forms (89) and
   dims.scoped (90, the last), whose filters hold for elite candidates too, as earlier ones do): in Train and
   Free play's adaptive items, with the switch on and the rating's level at config.elite.gate or more, the pool
   gains the elite candidates; warm-up, easier, closing and fluency items stay ordinary, and a target item stays
   ordinary with probability config.elite.ordinaryShare, so about one item in three at the top is an ordinary
   top-band item (R-items §9.0 rule 4).
   Hook: answer (order 40): a rated answer on an elite item counts in rec.elite[id].n.
   Record: rec.elite = { <exId>: { on: 0 | 1, t, offered?, later?, never?, n? } } (times in ms; n rated elite answers),
   an engine field (E.field: the repair; E.pooled: the community export carries it) with its own two-tab merge; events
   'elite' { on, via, offer, level }. */
(function (PX) {
  'use strict';

  var isArray = Array.isArray, isFin = isFinite, hasOwn = Object.prototype.hasOwnProperty;
  var E = PX.engine;
  var C = E.config;
  var M = E.model;
  var DAY = 86400000;
  var ID_RE = /^[a-z][a-z0-9-]{0,39}$/;
  var KEY_RE = /^[A-Za-z][A-Za-z0-9_]{0,31}$/;

  E.defaults('elite', {
    gate: 95,                                     // elite candidates join once the rating's level reaches this
    offer: { level: 95, lo: 90, laterDays: 28 },  // the offer: level ≥ 95 with the range's low end ≥ 90; Not now: 4 weeks
    ordinaryShare: 0.3,                           // a target item stays an ordinary top-band item this often
    minAnswers: 10,                               // the level shows past 100 once this many rated elite answers exist
    // v1.4.2 (HARD.md C): the gate and the offer in Hard mode; what the switch adds to the exercise's score in Train
    // (bandit.js: a due review's worth); "Play elite now": from this level, minutes, and the share of its target items
    // at the player's own level, at the gate and below it (R-items §6.2: hard items mixed with ones near the target)
    gateHard: 80,
    offerHard: { level: 80, lo: 75 },
    score: 1,
    now: { floor: 60, least: 0.3, minutes: 10, ordinary: 0.15, below: 0.5 },
    modes: ['train', 'free'],                     // Free play: its adaptive items only (fixed settings never meet the hook)
    ordinary: ['warmup', 'easy', 'last', 'fluency', 'recheck', 'fixed', 'timed', 'set', 'probe', 'daily', 'climb', 'threshold'],
  });
  function cfg() { return C.elite; }

  function isNum(x) { return typeof x === 'number' && isFin(x); }
  function isObj(x) { return !!x && typeof x === 'object' && !isArray(x); }
  function defOf(x) { return typeof x === 'string' ? (PX.ex && PX.ex.get ? PX.ex.get(x) : null) : x; }
  var weak = typeof WeakMap === 'function';

  /* ---------- the declared ladder ---------- */

  var infoCache = weak ? new WeakMap() : null;
  // The definition's elite block, checked once: null when it has none or it is malformed (a malformed block is
  // reported by tests/node/elite.test.mjs, never by a throw at play time).
  function info(def) {
    if (!def || !isObj(def.elite)) return null;
    var hit = infoCache && infoCache.get(def);
    if (hit !== undefined) return hit;
    var out = check(def);
    if (infoCache) infoCache.set(def, out);
    return out;
  }
  function problem(def) {
    var el = def && def.elite;
    if (!isObj(el)) return 'no elite block';
    if (!isArray(el.levels) || el.levels.length < 1 || el.levels.length > 9) return 'levels must list 1 to 9 levels';
    if ((def.extraParams || []).indexOf('elite') < 0) return 'the definition must list "elite" in extraParams';
    if (!isObj(el.base)) return 'base must name the dims the ladder grows from';
    for (var k in el.base) {
      if (!hasOwn.call(el.base, k)) continue;
      var dim = def.dims.filter(function (d) { return d.key === k; })[0];
      if (!dim || !Number.isInteger(el.base[k]) || el.base[k] < 0 || el.base[k] >= dim.levels.length) return 'base.' + k + ' is not a level of a dim';
    }
    var seen = {};
    for (var i = 0; i < el.levels.length; i++) {
      var L = el.levels[i];
      if (!isObj(L) || typeof L.key !== 'string' || !KEY_RE.test(L.key) || seen[L.key]) return 'level ' + (i + 1) + ' needs a unique key';
      seen[L.key] = true;
      if (typeof L.label !== 'string' || !L.label) return 'level ' + (i + 1) + ' needs a label';
      if (!(isNum(L.step) && L.step > 0)) return 'level ' + (i + 1) + ' needs a positive step';
      if (L.variants !== undefined && (!isArray(L.variants) || !def.variants || !L.variants.length || L.variants.some(function (v) { return def.variants.indexOf(v) < 0; }))) return 'level ' + (i + 1) + ': variants must list variants of the exercise';
    }
    if (el.skip !== undefined && typeof el.skip !== 'function') return 'skip must be a function of the params';
    return null;
  }
  function check(def) {
    if (problem(def)) return null;
    var el = def.elite, cum = [0], variants = [null], allowed = def.variants ? def.variants.slice() : null;
    el.levels.forEach(function (L, i) {
      cum.push(cum[i] + L.step);
      if (allowed && L.variants) allowed = allowed.filter(function (v) { return L.variants.indexOf(v) >= 0; });
      variants.push(allowed ? allowed.slice() : null);
    });
    return {
      levels: el.levels.map(function (L) { return { key: L.key, label: L.label, step: L.step, variants: L.variants ? L.variants.slice() : null }; }),
      base: Object.assign({}, el.base), n: el.levels.length, count: PX.ex.count(def), cum: cum, variants: variants,
    };
  }
  function available(def) { return !!info(defOf(def)); }
  function ids() { return PX.ex && PX.ex.list ? PX.ex.list('train').filter(available).map(function (d) { return d.id; }) : []; }
  // The elite level of params (0: an ordinary combination).
  function levelIn(params) { var e = params ? params.elite : 0; return Number.isInteger(e) && e > 0 ? e : 0; }

  /* ---------- candidates and the extended pool ---------- */

  var candCache = weak ? new WeakMap() : null;
  function cands(def) {
    var hit = candCache && candCache.get(def);
    if (hit) return hit;
    var I = info(def), out = { list: [], byKey: Object.create(null), byCode: Object.create(null), top: null };
    if (I) {
      var max = M.range(def).max, base = M.pool(def), n0 = base.length;
      for (var e = 1; e <= I.n; e++) {
        var vs = I.variants[e];
        base.forEach(function (c) {
          for (var k in I.base) if (hasOwn.call(I.base, k) && c.params[k] !== I.base[k]) return;
          if (vs && vs.indexOf(c.params.variant) < 0) return;
          var p = M.copyParams(c.params);
          p.elite = e;
          // def.elite.skip(params): an elite combination the exercise does not deal (fix round 2: Spin's four-option
          // picks, where no posing kept "the two least like the reference" within chance + 10)
          if (typeof def.elite.skip === 'function' && def.elite.skip(p)) return;
          var b = def.difficulty(p), g = def.chance(p);
          if (!(isNum(b) && b > max + 1e-9) || !isNum(g)) return;
          var x = { params: p, key: PX.ex.paramsKey(p), code: c.code + I.count * e, b: b, g: g, lv: c.lv, tags: c.tags, vtag: c.vtag, v: c.v, e: e, base: c.code, i: n0 + out.list.length };
          out.list.push(x);
          out.byKey[x.key] = x;
          out.byCode[x.code] = x;
          if (!out.top || b > out.top.b) out.top = x;
        });
      }
    }
    if (candCache) candCache.set(def, out);
    return out;
  }
  function candidates(def) { return cands(def).list; }
  function byKey(def, key) { return info(def) && typeof key === 'string' ? cands(def).byKey[key] || null : null; }

  // The groups model.pool builds: candidates of one guessing rate, sorted by b (ties by code).
  function grouped(list) {
    var byG = {}, groups = [];
    list.forEach(function (c) { var k = String(c.g); (byG[k] || (byG[k] = { g: c.g, list: [] })).list.push(c); });
    Object.keys(byG).sort().forEach(function (k) {
      var grp = byG[k];
      grp.list.sort(function (a, b) { return a.b - b.b || a.code - b.code; });
      grp.bs = grp.list.map(function (c) { return c.b; });
      groups.push(grp);
    });
    return groups;
  }
  var extCache = weak ? new WeakMap() : null;
  function extend(def, entry) {
    entry = entry && isArray(entry.list) ? entry : M.poolEntry(def);
    var hit = extCache && extCache.get(entry);
    if (hit) return hit;
    var el = candidates(def), list = entry.list.slice(), o = entry.person && isArray(entry.o) ? entry.o : null, cs = o && isArray(entry.c) ? entry.c : null;
    el.forEach(function (c) {
      var off = 0;
      if (o) for (var d = 0; d < o.length; d++) if (o[d]) off += o[d] * (c.lv[d] - (cs && isNum(cs[d]) ? cs[d] : 0));
      list.push({ params: c.params, key: c.key, code: c.code, b: c.b + off, b0: c.b, g: c.g, lv: c.lv, tags: c.tags, vtag: c.vtag, v: c.v, e: c.e, base: c.base, i: list.length });
    });
    var out = { def: def, list: list, byKey: Object.create(null), refChance: entry.refChance, groups: grouped(list), elite: true, person: !!entry.person, o: entry.o, c: entry.c };
    list.forEach(function (c) { out.byKey[c.key] = c; });
    if (extCache) extCache.set(entry, out);
    return out;
  }

  /* ---------- codes ---------- */

  function decode(def, code) {
    var I = info(def);
    if (!Number.isInteger(code) || code < 0) return null;
    if (!I || code < I.count) { try { return PX.ex.decodeParams(def, code); } catch (e) { return null; } }
    var e = Math.floor(code / I.count);
    if (e > I.n) return null;
    var p;
    try { p = PX.ex.decodeParams(def, code % I.count); } catch (x) { return null; }
    p.elite = e;
    return p;
  }
  function encode(def, params) {
    var I = info(def), e = levelIn(params), base = PX.ex.paramsCode(def, params);
    return I && e > 0 && e <= I.n ? base + I.count * e : base;
  }
  function rowParams(def, row, version) {
    if (!def || !isArray(row) || (version || 1) !== (def.version || 1)) return null;
    return decode(def, row[E.log.COL.code]);
  }

  /* ---------- levels past 100 ---------- */

  function topB(def) { var t = cands(def).top; return t ? t.b : M.range(def).max; }
  // The level of difficulty b on the exercise's own scale (level 1 its easiest item, level 100 its hardest ordinary
  // one), not clamped at 100: at most the level of the hardest elite item.
  function levelOf(def, b) {
    var r = M.range(def), span = r.max - r.min;
    if (!(span > 1e-9) || !isNum(b)) return 1;
    var x = (b - r.min) / span, top = (topB(def) - r.min) / span;
    return 1 + 99 * (x < 0 ? 0 : x > top ? top : x);
  }
  function topLevel(def) { return Math.round(levelOf(def, topB(def))); }
  function fmt(level) {
    if (!isNum(level)) return '–';
    var n = Math.round(level);
    return n > 100 ? '100 + ' + (n - 100) : String(n);
  }
  // Plain words for ladder labels an exercise has not reworded yet (fix round 2: a fresh player read "equal end arms"
  // and "the copies among five" as jargon). Keyed exercise id + '.' + level key; names(), settingsAt() and the screens
  // use them. An entry goes once the exercise's own label says the same (requests.md: Rotate's and Form's gen.js).
  var PLAIN = { // (Rotate's labels are plain words in its gen.js since Rotate version 2)
    'form.chain3': 'shaded marks 3 folds apart', 'form.chain4': 'shaded marks 4 folds apart', 'form.chain5': 'shaded marks 5 folds apart',
    'form.faces': 'prisms with more faces, some with notches or steps', 'form.compound': 'solids made of two parts',
  };
  function label(def, L) {
    var k = def && L ? def.id + '.' + L.key : '';
    return hasOwn.call(PLAIN, k) ? PLAIN[k] : L ? L.label : '';
  }
  function names(def, e) {
    var I = info(def);
    return I ? I.levels.slice(0, Math.max(0, Math.min(I.n, e))).map(function (L) { return label(def, L); }) : [];
  }
  // Settings for display at difficulty b past the ordinary top (fix round 2): the elite step a player at b works in,
  // that is the lowest elite level whose hardest item is at or above b (less 0.05 logits), else the top one; of its
  // candidates the closest to b. This grows with b (each level's hardest item lies above the level before's). The
  // shape of est.settingsAt's result: { params, b, dims, elite: { e, names } }, where dims holds one entry that says
  // what is new there in plain words, { key: 'elite', label: 'Elite settings', index: e, of: n + 1, value: e,
  // text: 'elite settings 1 to 2 of 5, the newest: 14 cubes' }, and no dim values: the free dims (Rotate's and Spin's
  // angle) sit lower there than at the top of 1–100 and read as a step down (a fresh player's "Handles angle 120°"
  // after 180°), and "elite level 4 of 5" beside "100 + 4" would read as two numberings of one level.
  function settingsAt(def, b) {
    var list = candidates(def), I = info(def);
    if (!list.length || !isNum(b) || !I) return null;
    var hardest = [];
    list.forEach(function (c) { if (!(hardest[c.e] >= c.b)) hardest[c.e] = c.b; });
    var e = 0;
    for (var k = 1; k <= I.n && !e; k++) if (isNum(hardest[k]) && hardest[k] >= b - 0.05) e = k;
    if (!e) for (k = I.n; k >= 1 && !e; k--) if (isNum(hardest[k])) e = k;
    var pick = null;
    list.forEach(function (c) { if (c.e === e && (!pick || Math.abs(c.b - b) < Math.abs(pick.b - b))) pick = c; });
    if (!pick) return null;
    var dims = [{ key: 'elite', label: 'Elite settings', index: e, of: I.n + 1, value: e, text: settingsWords(def, e) }];
    return { params: M.copyParams(pick.params), b: pick.b, dims: dims, elite: { e: e, names: names(def, e) } };
  }
  // 'the first of 5 elite settings: turns about axes tilted two ways', 'elite settings 1 to 3 of 5, the newest: 16 cubes'
  function settingsWords(def, e) {
    var I = info(def);
    if (!I || !(e >= 1 && e <= I.n)) return '';
    var L = label(def, I.levels[e - 1]);
    return e === 1 ? 'the first of ' + I.n + ' elite settings: ' + L : 'elite settings 1 to ' + e + ' of ' + I.n + ', the newest: ' + L;
  }

  /* ---------- the record ---------- */

  function box(rec) { if (!isObj(rec.elite)) rec.elite = {}; return rec.elite; }
  function entry(rec, id) { var b = rec && isObj(rec.elite) ? rec.elite[id] : null; return isObj(b) ? b : null; }
  function state(rec, id) {
    var x = entry(rec, typeof id === 'string' ? id : id && id.id);
    return { on: !!(x && x.on === 1), t: x && isNum(x.t) ? x.t : null, offered: x && isNum(x.offered) ? x.offered : null,
      later: x && isNum(x.later) ? x.later : null, never: !!(x && x.never === 1), n: x && count(x.n) ? x.n : 0 };
  }
  function count(v) { return typeof v === 'number' && v % 1 === 0 && v >= 0 && v < 1e9; }
  // The screens show the level past 100 only with the switch on and enough rated elite answers to stand on: before
  // them the rating's level past 100 comes from ordinary items alone (fix round 2, from the fresh player F1).
  function shows(rec, def) {
    var d = defOf(def);
    if (!on(rec, d)) return false;
    var m = cfg().minAnswers;
    return state(rec, d.id).n >= (isNum(m) ? m : 0);
  }
  // A session's elite items, from its log (plan.log rows carry the item's code: elite codes start at the ordinary
  // count): answered ones (outcome 0 or 1; voided never count), and those rated, which only Train's are (Free play is
  // never rated, and no other mode deals elite items). Fix round 3: the summary says how many there were.
  function sessionCounts(plan, def) {
    var d = defOf(def), I = d ? info(d) : null, out = { items: 0, rated: 0 };
    if (!I || !plan || !isArray(plan.log)) return out;
    var rated = plan.mode === 'train';
    plan.log.forEach(function (x) {
      if (!x || x.exId !== d.id || !isNum(x.code) || x.code < I.count || (x.oc !== 0 && x.oc !== 1)) return;
      out.items += 1;
      if (rated && x.kind !== 'fluency' && x.kind !== 'set') out.rated += 1;
    });
    return out;
  }
  // A rated answer on an elite item (step.params.elite) adds to n; voided, unrated and fluency answers never do.
  function countHook(plan, rec, step, result, out) {
    if (!out || out.rated !== true || !step || !step.params || !(step.params.elite >= 1) || !rec) return null;
    var d = defOf(step.exId);
    if (!d || !available(d)) return null;
    var s = slot(rec, d.id);
    s.n = (count(s.n) ? s.n : 0) + 1;
    return null;
  }
  function on(rec, def) {
    var d = defOf(def);
    return !!d && available(d) && state(rec, d.id).on;
  }
  function slot(rec, id) { var b = box(rec); if (!isObj(b[id])) b[id] = { on: 0, t: null }; return b[id]; }
  function token(x, d) { return typeof x === 'string' && /^[a-z][a-z0-9-]{0,23}$/.test(x) ? x : d; }
  function log(rec, id, data, now) { return E.events && typeof E.events.add === 'function' ? E.events.add(rec, 'elite', id, data, now) : null; }

  function set(rec, id, val, now, via) {
    var d = defOf(id);
    if (!d || !available(d)) return { ok: false, why: 'none' };
    val = !!val;
    var s = slot(rec, d.id), was = s.on === 1;
    if (was === val) return { ok: true, changed: false, event: null };
    s.on = val ? 1 : 0;
    s.t = Math.round(now);
    return { ok: true, changed: true, event: log(rec, d.id, { on: val, via: token(via, 'page') }, now) };
  }

  function offerDue(rec, def, lv, now) {
    var d = defOf(def), O = cfg().offer;
    if (!d || !available(d) || !lv || !isNum(lv.level) || !isNum(lv.lo)) return false;
    var s = state(rec, d.id);
    if (s.on || s.never || (s.later !== null && isNum(now) && now < s.later)) return false;
    O = offerAt(rec);
    return lv.level >= O.level && lv.lo >= O.lo;
  }
  function offerAt(rec) { return hard(rec) && isObj(cfg().offerHard) ? cfg().offerHard : cfg().offer; }
  // The offer was shown: the first time is kept, and it comes back no sooner than Not now would bring it.
  function offerSeen(rec, id, now, lv) {
    var s = slot(rec, id);
    if (!isNum(s.offered)) s.offered = Math.round(now);
    s.later = Math.round(now + cfg().offer.laterDays * DAY);
    return log(rec, id, { offer: 'shown', level: lv && isNum(lv.level) ? Math.round(lv.level) : undefined }, now);
  }
  function offerAnswer(rec, id, answer, now) {
    var s = slot(rec, id);
    if (answer === 'never') s.never = 1;
    else if (answer === 'later') s.later = Math.round(now + cfg().offer.laterDays * DAY);
    else return null;
    return log(rec, id, { offer: answer }, now);
  }

  // The store's repair: entries of exercise ids with on 0 or 1 and times; anything else dropped.
  function fixTime(v) { return isNum(v) && v >= 0 && v < 8.64e15 ? Math.round(v) : undefined; }
  function fix(v) {
    if (!isObj(v)) return undefined;
    var out = {};
    Object.keys(v).sort().forEach(function (id) {
      var x = v[id];
      if (!ID_RE.test(id) || !isObj(x)) return;
      var o = { on: x.on === 1 || x.on === true ? 1 : 0, t: fixTime(x.t) === undefined ? null : fixTime(x.t) };
      ['offered', 'later'].forEach(function (k) { if (fixTime(x[k]) !== undefined) o[k] = fixTime(x[k]); });
      if (x.never === 1 || x.never === true) o.never = 1;
      if (count(x.n) && x.n > 0) o.n = x.n;
      out[id] = o;
    });
    return out;
  }
  // Two tabs: per exercise the switch of the later change; the first offer; the later Not now; Don't ask again from either.
  function merge(theirs, mine) {
    var a = fix(theirs) || {}, b = fix(mine) || {}, out = {};
    Object.keys(a).concat(Object.keys(b)).forEach(function (id) {
      if (hasOwn.call(out, id)) return;
      var x = a[id], y = b[id];
      if (!x || !y) { out[id] = x || y; return; }
      var w = (y.t || 0) >= (x.t || 0) ? y : x, o = { on: w.on, t: w.t };
      var off = [x.offered, y.offered].filter(isNum), lat = [x.later, y.later].filter(isNum);
      if (off.length) o.offered = Math.min.apply(null, off);
      if (lat.length) o.later = Math.max.apply(null, lat);
      if (x.never === 1 || y.never === 1) o.never = 1;
      var ns = [x.n, y.n].filter(count);
      if (ns.length) o.n = Math.max.apply(null, ns); // each tab counted its own answers on top of what they share
      out[id] = o;
    });
    return fix(out);
  }

  /* ---------- the pick hook ---------- */

  function exactLevel(def, st) { return st && isNum(st.mu) ? levelOf(def, E.est.bRef(def, st.mu)) : 0; }

  /* ---------- elite that shows up (v1.4.2; docs/dev/v1.4/HARD.md C) ---------- */

  function hard(rec, style) { return M.isHard(typeof style === 'string' ? style : E.schedule.style(rec)); }
  function gate(rec, style) { var F = cfg(); return hard(rec, style) && isNum(F.gateHard) ? F.gateHard : F.gate; }

  // The exercises of the last Train session, or null without one.
  function lastExs(rec) {
    var L = rec && isArray(rec.sessions) ? rec.sessions : [];
    for (var i = L.length - 1; i >= 0; i--) if (isObj(L[i]) && L[i].mode === 'train') return isArray(L[i].exs) ? L[i].exs : [];
    return null;
  }
  // Did the last Train session hold an exercise whose elite switch is on?
  function held(rec) { return (lastExs(rec) || []).some(function (id) { return on(rec, id); }); }
  function waiting(rec) {
    if (!rec || !isObj(rec.elite)) return [];
    var last = lastExs(rec) || [];
    return ids().filter(function (id) { return on(rec, id) && last.indexOf(id) < 0; }).map(function (id) {
      var t = E.schedule.totals(rec, defOf(id)).last;
      return { id: id, last: isNum(t) ? t : -Infinity };
    }).sort(function (a, b) { return a.last - b.last || (a.id < b.id ? -1 : 1); }).map(function (x) { return x.id; });
  }

  // The level "Play elite now" opens at: config.elite.now.floor, or where the easiest elite setting is predicted right
  // now.least above guessing, if that is later (Form's range is wider than Rotate's and Spin's: level 60 lies further from
  // its top).
  function floorOf(def) {
    var N = cfg().now, L = cands(def).list, e = null, g = M.refChance(def), i;
    for (i = 0; i < L.length; i++) if (!e || L[i].b < e.b) e = L[i];
    if (!e || !isNum(N.least)) return N.floor;
    var up = 0 - M.bAt(0, M.target(g, E.config.levelRef), g); // from the difficulty a level stands for to the ability
    for (var lv = N.floor; lv < 100; lv++) {
      if ((M.p(E.est.bOfLevel(def, lv) + up, e.b, e.g) - e.g) / (1 - e.g) >= N.least) return lv;
    }
    return 100;
  }

  function now(rec, def, opts) {
    var d = defOf(def), N = cfg().now;
    if (!d || !available(d) || !isObj(N)) return null;
    var st = E.est.get(rec, d, opts || {}), lv = Math.round(exactLevel(d, st)), rated = st.n > 0; // the level as the page shows it
    var lab = E.lab && E.lab.allowed && opts && isNum(opts.now) ? E.lab.allowed(rec, opts.now) : null; // a Lab phase that leaves it out
    var out = isArray(lab) && lab.length > 0 && lab.indexOf(d.id) < 0;
    var fl = floorOf(d);
    return { can: rated && on(rec, d) && lv >= fl && !out, at: rated && lv >= gate(rec), rated: rated, lab: out, level: lv, floor: fl, minutes: N.minutes };
  }
  // The share of a "Play elite now" session's target items that stay at the player's own level, set at its start (the
  // rating moves during it, and the page says beforehand which one it is).
  function nowShare(rec, def, plan) {
    var d = defOf(def), N = cfg().now, st = E.est.get(rec, d, { display: plan.display });
    return Math.round(exactLevel(d, st)) >= gate(rec, plan.style) ? N.ordinary : N.below;
  }
  // The pick hook's part of that session: elite candidates only, but for that share.
  function nowHook(plan, rec, def, o, kind) {
    var r = PX.rng(PX.rng.hash('px-elite-now', String(plan.id || ''), isNum(plan.pos) ? plan.pos : 0, def.id));
    if (kind === 'target' && r.chance(isNum(plan.eliteShare) ? plan.eliteShare : cfg().now.below)) return null;
    var f0 = o.filter, only = function (c) { return c.e > 0 && (!f0 || f0(c)); }, all = M.pool(def);
    var ext = extend(def, o.pool && isArray(o.pool.list) && o.pool.list.length === all.length ? o.pool : M.poolEntry(def));
    o.pool = ext;
    o.weak = null; // flagged weak spots are settings of the ordinary pool
    o.filter = ext.list.some(only) ? only : function (c) { return c.e > 0; }; // a run's form without elite settings
    return null;
  }
  function pickHook(plan, rec, def, o, ctx) {
    var F = cfg();
    if (!plan || !o || !def || F.modes.indexOf(plan.mode) < 0 || !on(rec, def)) return null;
    var kind = typeof o.kind === 'string' ? o.kind : ctx && typeof ctx.kind === 'string' ? ctx.kind : 'target';
    if (F.ordinary.indexOf(kind) >= 0) return null;
    if (plan.eliteNow === def.id) return nowHook(plan, rec, def, o, kind);
    var st = ctx && ctx.st ? ctx.st : E.est.get(rec, def, { display: plan.display });
    if (!(exactLevel(def, st) >= gate(rec, plan.style))) return null;
    if (kind === 'target' && isNum(F.ordinaryShare) && F.ordinaryShare > 0) {
      var r = PX.rng(PX.rng.hash('px-elite', String(plan.id || ''), isNum(plan.pos) ? plan.pos : 0, def.id));
      if (r.chance(F.ordinaryShare)) return null;
    }
    var all = M.pool(def), base = o.pool && isArray(o.pool.list) && o.pool.list.length === all.length ? o.pool : M.poolEntry(def);
    o.pool = extend(def, base);
    return null;
  }

  /* ---------- registration ---------- */

  if (E.modes && typeof E.modes.hook === 'function') E.modes.hook('pick', pickHook, { id: 'elite.pick', order: 88 });
  if (E.modes && typeof E.modes.hook === 'function') E.modes.hook('answer', countHook, { id: 'elite.count', order: 40 });
  if (E.events && typeof E.events.define === 'function') E.events.define('elite', { owner: 'EL', fields: { on: 'bool', via: 'token', offer: 'token', level: 'int' } });
  if (E.merge && typeof E.merge.register === 'function') E.merge.register('elite', function (theirs, mine) { return merge(theirs, mine); });
  // an engine field like the others (js/ui/app.js registers E.fields() with the store at boot), and its pooled rule
  if (typeof E.field === 'function') E.field('elite', function () { return {}; }, function (v) { return fix(v); });
  if (typeof E.pooled === 'function') E.pooled('elite', function (v) { return fix(v) || {}; });
  var S0 = PX.core && PX.core.store;
  if (S0 && typeof S0.header === 'function') {
    // the pooled export's header: how an elite row's code reads (code = base code + count × e; e = 1 … n)
    try {
      S0.header('eliteCodes', function () {
        var out = {};
        ids().forEach(function (id) {
          var d = PX.ex.get(id), I = info(d);
          out[PX.ex.key(d)] = { count: I.count, levels: I.levels.map(function (L, i) { return { e: i + 1, key: L.key, step: L.step, variants: L.variants }; }), base: I.base };
        });
        return out;
      });
    } catch (e) { /* none */ }
  }

  E.elite = {
    info: info, problem: problem, available: available, ids: ids, levelIn: levelIn,
    on: on, shows: shows, sessionCounts: sessionCounts, state: state, set: set, offerDue: offerDue, offerSeen: offerSeen, offerAnswer: offerAnswer,
    candidates: candidates, extend: extend, byKey: byKey, codes: function (def) { return cands(def).byCode; },
    decode: decode, encode: encode, rowParams: rowParams,
    levelOf: levelOf, topLevel: topLevel, topB: topB, fmt: fmt, names: names, label: label, settingsAt: settingsAt, settingsWords: settingsWords, exactLevel: exactLevel,
    gate: gate, waiting: waiting, held: held, offerAt: offerAt, now: now, nowShare: nowShare,
    fix: fix, merge: merge,
    _: { pickHook: pickHook, countHook: countHook, check: check },
  };
})(window.PX);
