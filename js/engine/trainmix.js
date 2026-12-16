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
     keep(rec, def, variants) → the variants without the forms switched off (the same array when none is; never empty)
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
  var FORMS = [{ ex: 'orient', variant: 'scene', bet: 'look' }, { ex: 'knots', variant: 'ring', bet: null }];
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
      .map(function (f) { return { ex: f.ex, variant: f.variant, bet: f.bet }; });
  }
  function formOf(exId, variant) { for (var i = 0; i < FORMS.length; i++) if (FORMS[i].ex === exId && FORMS[i].variant === variant) return FORMS[i]; return null; }
  function formsOff(rec, def) {
    var f = formList(rec);
    if (!f.length) return EMPTY;
    var id = typeof def === 'string' ? def : def && def.id, out = [];
    f.forEach(function (t) {
      if (FORM_TOKENS.indexOf(t) < 0) return;
      var i = t.indexOf(':');
      if (t.slice(0, i) === id) out.push(t.slice(i + 1));
    });
    return out;
  }
  function formOn(rec, exId, variant) { return formsOff(rec, exId).indexOf(variant) < 0; }
  function keep(rec, def, vs) {
    if (!isArray(vs) || !vs.length) return vs;
    var off = formsOff(rec, def);
    if (!off.length) return vs;
    var k = vs.filter(function (v) { return off.indexOf(v) < 0; });
    return k.length ? k : vs;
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
    var both = f ? function (c) { return notOff(c) && f(c); } : notOff, list = poolOf(o, def);
    for (var i = 0; i < list.length; i++) if (both(list[i])) { o.filter = both; return null; }
    var af = E.modes && E.modes._ && E.modes._.autoFilter ? E.modes._.autoFilter(def, null, rec) : null;
    o.filter = af || notOff;
    void ctx;
    return null;
  }
  if (E.modes && typeof E.modes.hook === 'function') E.modes.hook('pick', pickHook, { id: 'trainmix.forms', order: 89 });
  if (E.events && typeof E.events.define === 'function') E.events.define('mix', { owner: 'MIX', fields: { off: 'list', on: 'list', n: 'int', src: 'token' } });

  E.trainmix = {
    MIN: MIN, FORMS: FORMS.map(function (f) { return { ex: f.ex, variant: f.variant, bet: f.bet }; }),
    fix: fix, get: get, stored: stored, on: on, inMix: inMix, onIds: onIds, count: count,
    forms: forms, formOn: formOn, formsOff: formsOff, keep: keep, guard: guard, can: can,
    set: set, setForm: setForm, focusEvent: focusEvent,
    _: { next: next, pack: pack, pickHook: pickHook, patIds: patIds },
  };
})(window.PX);
