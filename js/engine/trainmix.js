/* PX.engine.trainmix: "Your Train mix" (v1.3; docs/dev/v1.3/MIX.md). Pure: every call takes the record (and
   the time where it writes); nothing reads the clock, storage or the DOM.

   The setting settings.trainMix (registered by js/ui/trainmix.js; missing or null: nothing is switched off, and
   every choice deals exactly as before) is null or { off: [exId], forms: ['<exId>:<variant>'] }.
   - off: training exercises the player switched off. They stay out of every automatic choice (schedule.auto:
     Train, Today's plan, the beginner order, Path without a chosen exercise, the mode suggestions); explicit picks
     (the Library, Free play, a chosen Path, Section practice, pins, a practised check task) never ask, and the
     Daily, the Climb and the Spatial Check deal what they always deal.
   - The DAT-style formats (def.pat) are one more group, and their switches and the DAT-style focus
     (settings.patFocus; js/ui/overlap.js setFocus keeps its history entry) are one setting seen two ways: a
     format is on when the focus is on and the format is not in `off`; the focus on with every format in `off`
     counts as all on (the focus's own switch keeps working). Turning a format on turns the focus on and leaves
     the other formats as they were shown (off); turning the last one off turns the focus off.
   - forms: forms that Train deals by default and the player switched off (FORMS: Orient's 3D board, dealt by
     the bets `look` layer as a bet trial; Knots' rope through a ring, one of its trainVariants). A form switched
     off is never dealt automatically: not by a run (schedule's lruVariant), not by Train's or Path's filter
     (modes' autoFilter with the record), not by a plateau change (plateau's variants), not by the look layer
     (bets' pick hook), and a pick hook (order 89, Train and Path) holds the line whatever an earlier hook set (it
     runs just before dims.scoped, order 90, which stays the last: no switchable form has scoped cells); Free play
     still offers it.
   1.4 (docs/dev/v1.4/VARIETY.md): a definition may declare figure kinds, def.kinds = [{ id, label, of: { samediff,
   pick } }] (Rotate's bent tubes …): each kind is two variants out of trainVariants, one form here (token
   'rotate:tubes' switches both variants), and the pick hook 'trainmix.kinds' (order 87) deals them as a share of Train's
   items (config kinds: share 0.25 of the deck's target, easier and stretch items; only once the exercise has 60 rated
   answers with σ ≤ 0.45, the bar Speed opens at, so the cube form is learnt first; at the top with elite levels on,
   easier items only, since target and stretch items there are the elite band's) and of Free play's adaptive items
   (Free play keeps to the cube forms otherwise, whatever the switches). A kind item keeps every filter the hooks before
   it set: the filter is asked about the candidate's cube twin (same levels, the run's answer format). The row's
   params code names the kind's variant, so pooled exports see the kind of every trial.
   Guard: at least MIN (3) exercises stay on, counting what the DAT-style focus adds. A change that would leave
   fewer is refused (guard() names the switches it locks). Rest days and test pauses do not count against it:
   Train runs with what is left.
   Every change adds an event (kind 'mix', owner MIX: { off: [ids and form tokens switched off], on: [… switched
   on], n: exercises on after it, src: where the switch was }), so pooled exports can tell the periods apart (the
   board's above all: a player who switched it off left that bet trial).

     fix(v) → the stored value repaired (null, or { off, forms }), undefined when not a setting
     get(rec) → { off, forms } (copies, empty lists when none)      stored(rec) → a setting is in force
     on(rec, def | id) → bool        the exercise is in the player's mix (DAT-style formats: through the focus)
     inMix(rec, def) → bool          the same without the focus (schedule.auto checks it apart); true without a setting
     onIds(rec) → [ids], count(rec)  the training exercises on (code order), how many
     formOn(rec, exId, variant), formsOff(rec, def | id) → [variants], forms() → FORMS present in this build
     keep(rec, def, variants) → the variants automatic choices may use for this player: without the forms switched off
                                     and, since 1.4, without those the exercise has no setting to deal in (def.excludes:
                                     Spin's pick form, which only its elite levels deal, so it counts from the elite gate
                                     with the switch on). The same array when nothing is dropped; never empty
     guard(rec) → { n, min, locked: [ids whose switch would leave fewer than min], short: n < min }
     can(rec, ids, on) → bool        the change leaves at least MIN on (switching on always can)
     set(rec, ids, on, now, src) → { ok, n, focus (true | false when the focus changed, else null), on, off, event }
                                     or { ok: false, why: 'min' | 'none', n }      (writes; the caller saves)
     setForm(rec, exId, variant, on, now, src) → { ok, changed, event } | { ok: false, why: 'form' }
     focusEvent(rec, wasFocus, now, src) → the event of a focus switch made elsewhere (its formats on or off), or null
     MIN, FORMS */
(function (PX) {
  'use strict';

  var isArray = Array.isArray, hasOwn = Object.prototype.hasOwnProperty;
  var E = PX.engine;
  var MIN = 3;
  var EMPTY = [];
  var ID_RE = /^[a-z][a-z0-9-]{0,39}$/;
  // The forms Train deals by default that a player may switch off (MIX.md item 3). bet: the add-on layer that deals it.
  // kind: a figure kind (1.4): the token's variant is the kind's id and its same-or-mirror variant; the form is both
  // of the kind's variants (def.kinds).
  var FORMS = [{ ex: 'orient', variant: 'scene', bet: 'look' }, { ex: 'knots', variant: 'ring', bet: null },
    { ex: 'rotate', variant: 'tubes', bet: null, kind: true }, { ex: 'rotate', variant: 'branched', bet: null, kind: true },
    { ex: 'rotate', variant: 'balls', bet: null, kind: true }];
  var FORM_TOKENS = FORMS.map(function (f) { return f.ex + ':' + f.variant; });

  function isObj(x) { return !!x && typeof x === 'object' && !isArray(x); }
  function uniq(list) { var out = []; list.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); return out; }
  function add(list, x) { if (list.indexOf(x) < 0) list.push(x); }
  function drop(list, x) { var i = list.indexOf(x); if (i >= 0) list.splice(i, 1); }
  function trainDefs() { return PX.ex && typeof PX.ex.list === 'function' ? PX.ex.list('train') : []; }
  function defOf(x) { var d = typeof x === 'string' ? (PX.ex && PX.ex.get ? PX.ex.get(x) : null) : x; return d && d.role === 'train' ? d : null; }
  function patIds() { return trainDefs().filter(function (d) { return d.pat === true; }).map(function (d) { return d.id; }); }
  function focusOf(rec) { return !!(rec && isObj(rec.settings) && rec.settings.patFocus === true); }

  /* ---------- the stored value ---------- */

  // The store's repair (store.setting's fix): exercise ids as they are (a newer build's ids survive a round trip),
  // forms only those FORMS lists; empty lists are no setting (null).
  function fix(v) {
    if (v === null || v === undefined) return null;
    if (!isObj(v)) return undefined;
    var off = isArray(v.off) ? uniq(v.off.filter(function (x) { return typeof x === 'string' && ID_RE.test(x); })).slice(0, 64) : [];
    var forms = isArray(v.forms) ? uniq(v.forms.filter(function (x) { return typeof x === 'string' && FORM_TOKENS.indexOf(x) >= 0; })) : [];
    return off.length || forms.length ? { off: off, forms: forms } : null;
  }
  function raw(rec) { var s = rec && isObj(rec.settings) ? rec.settings.trainMix : null; return isObj(s) ? s : null; }
  function offList(rec) { var s = raw(rec); return s && isArray(s.off) ? s.off : EMPTY; }
  function formList(rec) { var s = raw(rec); return s && isArray(s.forms) ? s.forms : EMPTY; }
  function get(rec) { return { off: offList(rec).slice(), forms: formList(rec).slice() }; }
  function stored(rec) { return offList(rec).length > 0 || formList(rec).length > 0; }
  // Lists in code order (ids this build does not know keep their place at the end); both empty: null.
  function pack(off, forms) {
    var ids = trainDefs().map(function (d) { return d.id; });
    var o = ids.filter(function (id) { return off.indexOf(id) >= 0; }).concat(off.filter(function (id) { return ids.indexOf(id) < 0; }));
    var f = FORM_TOKENS.filter(function (t) { return forms.indexOf(t) >= 0; });
    return o.length || f.length ? { off: o, forms: f } : null;
  }
  function settings(rec) { if (!isObj(rec.settings)) rec.settings = {}; return rec.settings; }

  /* ---------- reading ---------- */

  function allIn(list, ids) { return ids.length > 0 && ids.every(function (id) { return list.indexOf(id) >= 0; }); }
  // In the mix apart from the focus (schedule.auto asks the focus itself): not switched off, or a DAT-style format
  // while every format is switched off (the focus's own switch then counts as all on).
  function inMix(rec, def) {
    var s = raw(rec);
    if (!s || !def) return true;
    var off = isArray(s.off) ? s.off : EMPTY;
    if (off.indexOf(def.id) < 0) return true;
    return def.pat === true && allIn(off, patIds());
  }
  function on(rec, def) {
    var d = defOf(def);
    if (!d) return false;
    if (d.pat === true && !focusOf(rec)) return false;
    return inMix(rec, d);
  }
  function onIds(rec) { return trainDefs().filter(function (d) { return on(rec, d); }).map(function (d) { return d.id; }); }
  function count(rec) { return onIds(rec).length; }

  function forms() {
    return FORMS.filter(function (f) { var d = defOf(f.ex); return !!d && isArray(d.variants) && d.variants.indexOf(f.variant) >= 0; })
      .map(function (f) { return f.kind ? { ex: f.ex, variant: f.variant, bet: f.bet, kind: true } : { ex: f.ex, variant: f.variant, bet: f.bet }; });
  }
  // A figure kind of a definition by id (def.kinds), or null.
  function kindOfDef(def, id) {
    var ks = def && isArray(def.kinds) ? def.kinds : EMPTY;
    for (var i = 0; i < ks.length; i++) if (ks[i] && ks[i].id === id) return ks[i];
    return null;
  }
  // The variants a form token's variant stands for: a figure kind's two, else itself.
  function formVariants(exId, variant) {
    var f = formOf(exId, variant), k = f && f.kind ? kindOfDef(defOf(exId), variant) : null;
    return k && k.of ? [k.of.samediff, k.of.pick] : [variant];
  }
  function formOf(exId, variant) { for (var i = 0; i < FORMS.length; i++) if (FORMS[i].ex === exId && FORMS[i].variant === variant) return FORMS[i]; return null; }
  function formsOff(rec, def) {
    var f = formList(rec);
    if (!f.length) return EMPTY;
    var id = typeof def === 'string' ? def : def && def.id, out = [];
    f.forEach(function (t) {
      if (FORM_TOKENS.indexOf(t) < 0) return;
      var i = t.indexOf(':');
      if (t.slice(0, i) === id) formVariants(id, t.slice(i + 1)).forEach(function (v) { out.push(v); });
    });
    return out;
  }
  function formOn(rec, exId, variant) { return formsOff(rec, exId).indexOf(variant) < 0; }
  // 1.4 (DECISIONS 21 Dec): the forms no ordinary setting deals (PX.ex.dealtVariants leaves them out) that the elite levels
  // do: { variant: true }, or null when every form has an ordinary one (every exercise but Spin). Kept per definition, as
  // item choice asks on every item; the player's elite switch is read live, in keep().
  var ELITE_ONLY = typeof WeakMap === 'function' ? new WeakMap() : null;
  function eliteOnly(def) {
    if (!def.excludes || PX.ex.dealtVariants(def) === def.variants) return null;
    var hit = ELITE_ONLY ? ELITE_ONLY.get(def) : undefined;
    if (hit) return hit;
    var out = {}, ord = PX.ex.dealtVariants(def);
    if (E.elite && E.elite.available(def)) E.elite.candidates(def).forEach(function (c) { if (ord.indexOf(c.params.variant) < 0) out[c.params.variant] = true; });
    if (ELITE_ONLY) ELITE_ONLY.set(def, out);
    return out;
  }
  // Elite settings join this player's items: the switch is on and the rating has reached the gate (elite.js pickHook).
  function eliteJoins(rec, def) {
    return !!E.elite && E.elite.on(rec, def) && E.elite.exactLevel(def, E.est.get(rec, def)) >= E.elite.gate(rec);
  }
  function keep(rec, def, vs) {
    if (!isArray(vs) || !vs.length) return vs;
    var off = formsOff(rec, def), el = eliteOnly(def), ord = el ? PX.ex.dealtVariants(def) : null, joins = null;
    if (!off.length && !el) return vs;
    var k = vs.filter(function (v) {
      if (off.indexOf(v) >= 0) return false;
      if (!el || ord.indexOf(v) >= 0) return true;
      if (!el[v]) return false;
      if (joins === null) joins = eliteJoins(rec, def);
      return joins;
    });
    return k.length && k.length < vs.length ? k : vs;
  }

  /* ---------- the guard ---------- */

  function guard(rec) {
    var ids = onIds(rec), n = ids.length;
    return { n: n, min: MIN, locked: n <= MIN ? ids : [], short: n < MIN };
  }
  // The stored lists and the focus after switching ids on or off (nothing written).
  function next(rec, ids, val) {
    var off = offList(rec).slice(), focus = focusOf(rec), pats = patIds();
    var pi = ids.filter(function (id) { return pats.indexOf(id) >= 0; });
    ids.forEach(function (id) { if (pats.indexOf(id) < 0) { if (val) drop(off, id); else add(off, id); } });
    if (pi.length) {
      if (focus && allIn(off, pats)) pats.forEach(function (id) { drop(off, id); }); // the focus alone: all formats on
      if (val) {
        if (!focus) { pats.forEach(function (id) { add(off, id); }); focus = true; } // the others stay as shown: off
        pi.forEach(function (id) { drop(off, id); });
      } else if (focus) {
        pi.forEach(function (id) { add(off, id); });
        if (allIn(off, pats)) focus = false; // the last format off: the focus goes off
      }
    }
    return { off: off, focus: focus };
  }
  function trialRec(rec, nx) {
    var s = {};
    for (var k in rec.settings) if (hasOwn.call(rec.settings, k)) s[k] = rec.settings[k];
    s.trainMix = pack(nx.off, formList(rec));
    s.patFocus = nx.focus;
    return { settings: s };
  }
  function cleanIds(ids) { return uniq((isArray(ids) ? ids : [ids]).filter(function (id) { return !!defOf(id); })); }
  function can(rec, ids, val) {
    ids = cleanIds(ids);
    if (!ids.length || val) return true;
    return count(trialRec(rec, next(rec, ids, false))) >= MIN;
  }

  /* ---------- writing ---------- */

  // The focus with its history entry: js/ui/overlap.js setFocus when loaded, else the same two writes.
  function setFocus(rec, val, now) {
    var O = PX.ui && PX.ui.overlap;
    if (O && typeof O.setFocus === 'function') { O.setFocus(rec, val, now); return; }
    var s = settings(rec), was = s.patFocus === true;
    s.patFocus = !!val;
    if (was === !!val) return;
    if (!isObj(rec.hygiene)) rec.hygiene = { tests: [], focus: [] };
    if (!isArray(rec.hygiene.focus)) rec.hygiene.focus = [];
    var f = rec.hygiene.focus;
    f.push([Math.floor(now / 1000), val ? 1 : 0]);
    if (f.length > 500) f.splice(0, f.length - 500);
  }
  function token(src) { return typeof src === 'string' && /^[a-z][a-z0-9-]{0,23}$/.test(src) ? src : 'settings'; }
  function log(rec, offL, onL, n, now, src) {
    if (!E.events || (!offL.length && !onL.length)) return null;
    var ids = offL.concat(onL), one = ids.length === 1 ? String(ids[0]).split(':')[0] : null;
    return E.events.add(rec, 'mix', one, { off: offL.slice(0, 20), on: onL.slice(0, 20), n: n, src: token(src) }, now);
  }

  function set(rec, ids, val, now, src) {
    ids = cleanIds(ids);
    val = !!val;
    if (!ids.length) return { ok: false, why: 'none', n: count(rec) };
    var nx = next(rec, ids, val), before = onIds(rec);
    if (!val && count(trialRec(rec, nx)) < MIN) return { ok: false, why: 'min', n: before.length };
    settings(rec).trainMix = pack(nx.off, formList(rec));
    var was = focusOf(rec);
    if (nx.focus !== was) setFocus(rec, nx.focus, now);
    var after = onIds(rec);
    var offL = before.filter(function (id) { return after.indexOf(id) < 0; }), onL = after.filter(function (id) { return before.indexOf(id) < 0; });
    return { ok: true, n: after.length, focus: nx.focus !== was ? nx.focus : null, on: onL, off: offL, event: log(rec, offL, onL, after.length, now, src) };
  }

  function setForm(rec, exId, variant, val, now, src) {
    if (!formOf(exId, variant)) return { ok: false, why: 'form' };
    var t = exId + ':' + variant, list = formList(rec).slice(), isOn = list.indexOf(t) < 0;
    if (isOn === !!val) return { ok: true, changed: false, event: null };
    if (val) drop(list, t); else add(list, t);
    settings(rec).trainMix = pack(offList(rec), list);
    return { ok: true, changed: true, event: log(rec, val ? [] : [t], val ? [t] : [], count(rec), now, src) };
  }

  // A focus switch made elsewhere (Settings' DAT-style formats, the Library's DAT-style group): the formats it
  // turned on or off, as a mix event. wasFocus: the focus before the switch.
  function focusEvent(rec, wasFocus, now, src) {
    var isFocus = focusOf(rec);
    if (!!wasFocus === isFocus) return null;
    var shown = onIds({ settings: Object.assign({}, rec.settings, { patFocus: true }) }).filter(function (id) { var d = defOf(id); return d && d.pat === true; });
    return log(rec, isFocus ? [] : shown, isFocus ? shown : [], count(rec), now, src || 'focus');
  }

  /* ---------- the engine's hooks ---------- */

  // A pick hook after every hook that sets a variant filter (order 89: dims.pick 10, plateau.pick 20, bets.pick 30;
  // dims.scoped, 90, stays the last and never acts on Knots or Orient; Train and Path, never Free play): an item
  // filter that would deal a form the player switched off loses it; when nothing else passes, the exercise's Train
  // variants without those forms.
  function poolOf(o, def) {
    var all = E.model.pool(def);
    return o && o.pool && isArray(o.pool.list) && o.pool.list.length === all.length ? o.pool.list : all;
  }
  function pickHook(plan, rec, def, o, ctx) {
    if (!plan || (plan.mode !== 'train' && plan.mode !== 'path') || !def || !isArray(def.variants) || !o) return null;
    var off = formsOff(rec, def);
    if (!off.length) return null;
    var f = o.filter, notOff = function (c) { return off.indexOf(c.params.variant) < 0; };
    // v1.4.2: the elite candidates too (a longer pool than the exercise's own): "Play elite now" filters for them alone, and
    // looking only through the ordinary ones found nothing and dropped its filter
    var both = f ? function (c) { return notOff(c) && f(c); } : notOff;
    var list = o.pool && o.pool.elite === true && isArray(o.pool.list) ? o.pool.list : poolOf(o, def);
    for (var i = 0; i < list.length; i++) if (both(list[i])) { o.filter = both; return null; }
    var af = E.modes && E.modes._ && E.modes._.autoFilter ? E.modes._.autoFilter(def, null, rec) : null;
    o.filter = af || notOff;
    void ctx;
    return null;
  }
  if (E.modes && typeof E.modes.hook === 'function') E.modes.hook('pick', pickHook, { id: 'trainmix.forms', order: 89 });

  /* ---------- 1.4: figure kinds dealt as a share (docs/dev/v1.4/VARIETY.md) ---------- */

  E.defaults('kinds', {
    share: 0.25,                          // of the items below: one in four (R-items §9.4; logged, refitted from pooled data)
    kinds: ['target', 'easy', 'stretch'], // the deck's items (never the warm-ups, the closing item, fluency or rechecks)
    after: 60, sd: 0.45,                  // rated answers and σ of the exercise first: the cube form is learnt (R-items §2.2)
  });
  function kindsCfg() { return E.config.kinds; }
  // The cube twin of a candidate: the same levels in the base variant `base`, from the pool list in code order.
  function twinOf(def, list, c, base) {
    var vs = def.variants, per = list.length / vs.length, vi = vs.indexOf(base);
    if (vi < 0 || per !== Math.floor(per)) return null;
    var t = list[(c.code % per) + vi * per];
    return t && t.code === (c.code % per) + vi * per ? t : null;
  }
  function kindsHook(plan, rec, def, o, ctx) {
    if (!plan || !def || !o || !isArray(def.kinds) || !def.kinds.length || (plan.mode !== 'train' && plan.mode !== 'free')) return null;
    var free = plan.mode === 'free', K = kindsCfg(), kind = ctx && typeof ctx.kind === 'string' ? ctx.kind : 'target';
    var kv = {};
    def.kinds.forEach(function (k) { if (k && k.of) { kv[k.of.samediff] = { k: k, base: 'samediff' }; kv[k.of.pick] = { k: k, base: 'pick' }; } });
    // the rating as answers left it (no drift for idle days: a break does not take the kinds away again)
    var st = E.est.get(rec, def, { display: plan.display });
    var ready = !!st && st.n >= K.after && st.sd <= K.sd;
    var on = ready ? def.kinds.filter(function (k) { return free || formOn(rec, def.id, k.id); }) : EMPTY;
    // at the top with elite levels on (js/engine/elite.js deals there from order 88), target and stretch items stay the
    // elite band's: a kind has no elite items yet, so only easier items may be kinds
    // (v1.4.2: from the gate of the session's style, and through a whole "Play elite now" session)
    var top = ready && E.elite && E.elite.on(rec, def) && (plan.eliteNow === def.id || E.elite.exactLevel(def, st) >= E.elite.gate(rec, plan.style));
    var deal = on.length > 0 && (top ? kind === 'easy' : K.kinds.indexOf(kind) >= 0) && E.select.rng(rec, 'kinds:' + plan.id + ':' + plan.pos).chance(K.share);
    var prev = o.filter || null;
    if (!deal) {
      // adaptive Free play deals every variant otherwise: it keeps to the cube forms, as Train does
      if (free) o.filter = function (c) { return !kv[c.params.variant] && (!prev || prev(c)); };
      return null;
    }
    var k = on.length > 1 ? on[E.select.rng(rec, 'kinds:which:' + plan.id + ':' + plan.pos).int(0, on.length - 1)] : on[0];
    var list = poolOf(o, def);
    o.filter = function (c) {
      var x = kv[c.params.variant];
      if (!x || x.k !== k) return false;
      if (!prev) return true;
      var tw = twinOf(def, list, c, x.base);
      return !!tw && prev(tw);
    };
    void ctx;
    return null;
  }
  if (E.modes && typeof E.modes.hook === 'function') E.modes.hook('pick', kindsHook, { id: 'trainmix.kinds', order: 87 });
  if (E.events && typeof E.events.define === 'function') E.events.define('mix', { owner: 'MIX', fields: { off: 'list', on: 'list', n: 'int', src: 'token' } });

  E.trainmix = {
    MIN: MIN, FORMS: FORMS.map(function (f) { return f.kind ? { ex: f.ex, variant: f.variant, bet: f.bet, kind: true } : { ex: f.ex, variant: f.variant, bet: f.bet }; }),
    fix: fix, get: get, stored: stored, on: on, inMix: inMix, onIds: onIds, count: count,
    forms: forms, formOn: formOn, formsOff: formsOff, keep: keep, guard: guard, can: can,
    set: set, setForm: setForm, focusEvent: focusEvent,
    formVariants: formVariants,
    _: { next: next, pack: pack, pickHook: pickHook, patIds: patIds, kindsHook: kindsHook, twinOf: twinOf },
  };
})(window.PX);
