/* PX.ui.trainmix: "Your Train mix" (v1.3; docs/dev/v1.3/MIX.md): the Settings section and the switch on each
   exercise's Library page. The rules and the writes are js/engine/trainmix.js (PX.engine.trainmix); this file
   draws them, saves, and keeps the screen in step.

     settings:sections (id trainmix.settings, order 42: after Training's neighbours, Measurement week and the
                     Spatial Check, right before DAT-style formats)  "Your Train mix": how many exercises are
                     on and "Choose exercises", which opens the list: every training exercise grouped by its main
                     ability (Progress's groups and names: PX.ui.progress.ABILITY, NOT_GV), then the DAT-style
                     formats; each group says "N of M on" and, with two or more exercises, has All on and All off;
                     each switch carries the exercise's Library card line; Orient's 3D board, Knots' rope through
                     a ring and Rotate's figure kinds (1.4) sit under their exercise. Route settings?section=trainmix
                     opens it at the list.
     pageSwitch(def) → the exercise page's "In your Train mix" block (library.js puts it in the Practise panel)
     tagOf(def, rec) → the Library's tag for an exercise the player switched off ({ text, kind }), or null
     groups()        the list's groups: [{ id, name, code, defs, gv, pat }]
   The guard (at least E.trainmix.MIN exercises on, counting the DAT-style focus): a switch that would leave fewer
   is disabled and says "Locked", an All off that would is marked disabled, and one line under the summary says why
   and points to Free play and Path; a tap on a locked control says it again (a toast), as does the change that
   locks them. On the exercise page the line sits under its switch.
   Setting `trainMix` (json, default null, repaired by E.trainmix.fix): in backups, never in the community export
   (no setting is). Every change is a 'mix' event; a DAT-style focus switch made elsewhere (Settings' DAT-style
   formats, the Library's DAT-style group) is logged here as one too (bus 'settings', key patFocus). */
(function (PX) {
  'use strict';

  var ui = PX.ui, h = ui.h;
  var hasOwn = Object.prototype.hasOwnProperty;
  var doc = window.document;
  var seq = 0;

  function M() { return PX.engine.trainmix; }
  function store() { return PX.core.store; }
  function rec() { return store().state; }
  function log(what, e) { if (window.console) console.error('PX.ui.trainmix: ' + what, e); }

  try { store().setting('trainMix', { def: null, type: 'json', fix: function (v) { return M().fix(v); } }); } catch (e) { log('the trainMix setting', e); }

  /* ---------- names and groups ---------- */

  function nameOf(def) { return def.short || def.name; }
  function blurbOf(def) {
    var X = PX.ui.exinfo, e = null;
    try { e = X && X.entry ? X.entry(def.id) : null; } catch (err) { e = null; }
    return e && e.blurb ? e.blurb : '';
  }
  function progress() { return PX.ui.progress || {}; }
  // Progress's groups: each exercise under its main ability, Gv abilities first in Progress's order, then the
  // others ("Also trained, not among the CHC Gv narrow abilities"); the DAT-style formats last, as in the Library.
  function groups() {
    var names = progress().ABILITY || {}, notGv = progress().NOT_GV || {}, order = Object.keys(names), by = {}, codes = [], pat = [];
    PX.ex.list('train').forEach(function (d) {
      if (d.pat === true) { pat.push(d); return; }
      var a = d.abilities && d.abilities[0] ? d.abilities[0] : '–';
      if (!hasOwn.call(by, a)) { by[a] = []; codes.push(a); }
      by[a].push(d);
    });
    function rank(a) { var i = order.indexOf(a); return (notGv[a] ? 100 : 0) + (i < 0 ? 50 : i); }
    codes.sort(function (a, b) { return rank(a) - rank(b); });
    var out = codes.map(function (a) { return { id: a, name: names[a] || a, code: a, defs: by[a], gv: !notGv[a], pat: false }; });
    if (pat.length) out.push({ id: 'pat', name: 'DAT-style formats', code: null, defs: pat, gv: true, pat: true });
    return out;
  }

  function shareWords() {
    var s = null;
    try { s = PX.engine.config.bets.lookShare; } catch (e) { s = null; }
    return typeof s === 'number' && s > 0 ? 'about ' + Math.round(s * 10) + ' in 10' : 'some';
  }
  // The forms' words (MIX.md item 3: the board's says that it is a bet trial and what switching it off does)
  function formText(f) {
    if (f.ex === 'orient' && f.variant === 'scene') {
      return { label: '3D board', hint: 'A bet trial: while it runs for you, ' + shareWords() + ' Orient items in Train and Path come on the 3D board, so pooled exports can compare those periods with the others. Off, the board stops coming up there and you leave that comparison; the switch is logged. Free play and the board’s own Watch, Try, Go still have it.' };
    }
    if (f.ex === 'knots' && f.variant === 'ring') return { label: 'Rope through a ring', hint: 'One of the forms Train deals in Knots. Off, it comes up only in Free play.' };
    if (f.kind) { // 1.4: a figure kind (def.kinds), dealt as a share once the exercise is familiar (js/engine/trainmix.js)
      var d = PX.ex.get(f.ex), k = d && Array.isArray(d.kinds) ? d.kinds.filter(function (x) { return x.id === f.variant; })[0] : null;
      var nm = k ? k.label : f.variant, C = null;
      try { C = PX.engine.config.kinds; } catch (e) { C = null; }
      var share = C && typeof C.share === 'number' && C.share > 0 ? 'about one item in ' + Math.round(1 / C.share) : 'some items';
      var after = C && typeof C.after === 'number' ? C.after : 60;
      return { label: nm.charAt(0).toUpperCase() + nm.slice(1), hint: 'A kind of figure Train deals in ' + (d ? d.short : f.ex) + ': ' + share + ', once ' + after + ' answers there show the block figures are familiar. Off, it comes up only in Free play and its own Watch, Try, Go.' };
    }
    var X = PX.ui.exinfo, v = X && X.variantName ? X.variantName(PX.ex.get(f.ex), f.variant) : f.variant;
    return { label: v.charAt(0).toUpperCase() + v.slice(1), hint: 'Off, this form comes up only in Free play.' };
  }
  function formsOf(def) { return M().forms().filter(function (f) { return f.ex === def.id; }); }

  /* ---------- writing ---------- */

  function saved(key) {
    try { store().save(); } catch (e) { log('save', e); }
    try { PX.bus.emit('settings', { key: key || 'trainMix', value: rec().settings.trainMix || null }); } catch (e) { log('the settings event', e); }
  }
  // The DAT-style focus switches drawn elsewhere follow a change the mix made (Settings' DAT-style formats; the
  // Library's group head): checked and their state word.
  function syncFocusSwitches() {
    var on = rec().settings.patFocus === true;
    Array.prototype.forEach.call(doc.querySelectorAll('[data-setting="patFocus"] input[type="checkbox"]'), function (inp) {
      inp.checked = on;
      var st = inp.parentNode && inp.parentNode.querySelector('.px-switch-state');
      if (st) st.textContent = on ? 'On' : 'Off';
    });
  }
  function apply(ids, on, src) {
    var r = M().set(rec(), ids, on, Date.now(), src);
    if (r.ok) {
      saved();
      if (r.focus !== null) syncFocusSwitches();
    }
    return r;
  }
  function applyForm(exId, variant, on, src) {
    var r = M().setForm(rec(), exId, variant, on, Date.now(), src);
    if (r.ok && r.changed) saved();
    return r;
  }

  // A focus switch made elsewhere: its formats turned on or off, as a mix event (was: the focus before it).
  PX.bus.on('settings', function (e) {
    if (!e || e.key !== 'patFocus') return;
    try { if (M().focusEvent(rec(), !e.value, Date.now(), 'focus')) store().save(); } catch (err) { log('the focus event', err); }
  });

  /* ---------- pieces ---------- */

  // A switch like PX.ui.kit.toggle's, which can be disabled and set again from the record.
  function switchEl(o) {
    var id = 'px-mix-' + (o.key || 'x') + '-' + (++seq), hintId = o.hint ? id + '-hint' : null;
    var input = h('input', { type: 'checkbox', role: 'switch', id: id });
    var state = h('span.px-switch-state', { 'aria-hidden': 'true' });
    var label = h('label.px-switch', { for: id }, input, h('span.px-switch-track', { 'aria-hidden': 'true' }), h('span.px-switch-label', o.label), state);
    var el = h('div', { class: ['px-setting', 'px-mix-row', o.className || null], 'data-setting': o.key || null }, label,
      o.hint ? h('p.px-field-hint', { id: hintId }, o.hint) : null);
    if (o.attrs) for (var k in o.attrs) if (hasOwn.call(o.attrs, k)) el.setAttribute(k, o.attrs[k]);
    function set(checked, disabled, why) {
      input.checked = !!checked;
      input.disabled = !!disabled;
      state.textContent = disabled ? 'Locked' : checked ? 'On' : 'Off';
      label.classList.toggle('is-locked', !!disabled);
      var d = [hintId, disabled && why ? why : null].filter(Boolean).join(' ');
      if (d) input.setAttribute('aria-describedby', d); else input.removeAttribute('aria-describedby');
    }
    input.addEventListener('change', function () { o.onChange(input.checked); });
    // a locked switch takes no change; a tap on it says why
    label.addEventListener('click', function () { if (input.disabled && o.onLocked) o.onLocked(); });
    return { el: el, input: input, set: set };
  }

  var GUARD_SETTINGS = 'At least three exercises stay in your Train mix, so the last three are locked. To train one exercise alone, use Free play or Path on its page in the Library.';
  function guardPage(def) { return 'At least three exercises stay in your Train mix. To train ' + nameOf(def) + ' alone, use Free play or Path above.'; }
  function guardLine(text) { return h('p.px-meta.px-mix-guard', { id: 'px-mix-guard-' + (++seq), hidden: true }, text); }
  function locked() { ui.toast(GUARD_SETTINGS, { kind: 'info' }); }

  /* ---------- the Settings section ---------- */

  // [bold part, the rest]
  function summaryText(r) {
    var all = PX.ex.list('train'), n = M().count(r), pats = all.filter(function (d) { return d.pat === true; }).length;
    var head = n + ' of ' + all.length + ' exercises on.';
    if (!M().stored(r) && r.settings.patFocus !== true && pats) return [head, ' The ' + pats + ' DAT-style formats are opt-in: they join when you turn one on.'];
    return [head, ''];
  }

  function section(ctx) {
    var K = PX.ui.kit, linked = false;
    try { linked = PX.core.router.current().params.section === 'trainmix'; } catch (e) { linked = false; }
    var p = K.panel({ title: 'Your Train mix', className: 'px-settings-section px-mix' });
    p.el.setAttribute('data-section', 'trainmix');
    p.body.appendChild(h('p.px-field-hint.px-mix-intro', 'Choose which exercises Train and Today’s plan may deal. An exercise you switch off stays in the Library, Free play and Path; the Daily Challenge and the Climb stay the same for everyone.'));
    var summary = h('p.px-mix-summary', { role: 'status', 'aria-live': 'polite', 'data-mix': 'summary' });
    var list = h('div.px-mix-list', { id: 'px-mix-list-' + (++seq), hidden: !linked });
    var openBtn = ui.button(linked ? 'Hide the list' : 'Choose exercises', { kind: 'secondary', small: true });
    openBtn.setAttribute('data-mix', 'open');
    openBtn.setAttribute('aria-expanded', linked ? 'true' : 'false');
    openBtn.setAttribute('aria-controls', list.id);
    openBtn.addEventListener('click', function () {
      list.hidden = !list.hidden;
      openBtn.setAttribute('aria-expanded', list.hidden ? 'false' : 'true');
      openBtn.firstChild.textContent = list.hidden ? 'Choose exercises' : 'Hide the list';
    });
    var guard = guardLine(GUARD_SETTINGS);
    p.body.appendChild(h('div.px-setting.px-mix-head', summary, guard, h('div.px-data-row', openBtn)));
    p.body.appendChild(list);

    var rows = [], heads = [], notGvShown = false, wasLocked = null;
    groups().forEach(function (g) {
      if (!g.gv && !notGvShown) { notGvShown = true; list.appendChild(h('p.px-meta.px-mix-other', 'Also trained:')); }
      var countEl = h('span.px-mix-count.px-num', { 'data-mix': 'count' });
      var allOn = null, allOff = null;
      if (g.defs.length > 1) {
        allOn = ui.button('All on', { kind: 'ghost', small: true, ariaLabel: g.name + ': all on', onClick: function () { group(g, true, allOn); } });
        // marked disabled (aria-disabled) when it would leave fewer than three, so that a tap can say why
        allOff = ui.button('All off', { kind: 'ghost', small: true, ariaLabel: g.name + ': all off', onClick: function () {
          if (allOff.getAttribute('aria-disabled') === 'true') { locked(); return; }
          group(g, false, allOff);
        } });
        allOn.setAttribute('data-mix-all', 'on');
        allOff.setAttribute('data-mix-all', 'off');
      }
      var gid = 'px-mix-g-' + g.id + '-' + (++seq);
      var box = h('section.px-mix-group', { 'data-mix-group': g.id, 'aria-labelledby': gid },
        h('div.px-mix-group-head',
          h('h3.px-mix-group-name', { id: gid }, g.name, g.code ? h('span.px-spec-code.px-mix-code', ' ' + g.code) : null),
          countEl,
          allOn || allOff ? h('div.px-mix-all', allOn, allOff) : null),
        g.pat ? h('p.px-meta.px-mix-note', 'Opt-in, and one setting with the DAT-style focus: turning a format on turns the focus on, and turning the last one off turns it off.') : null);
      var head = { g: g, count: countEl, allOn: allOn, allOff: allOff, rows: [] };
      heads.push(head);
      g.defs.forEach(function (def) {
        var sw = switchEl({ key: 'trainmix-' + def.id, label: nameOf(def), hint: blurbOf(def), attrs: { 'data-mix-ex': def.id },
          onChange: function (on) { one(def, on, sw); }, onLocked: locked });
        var row = { def: def, sw: sw, head: head, forms: [] };
        box.appendChild(sw.el);
        formsOf(def).forEach(function (f) {
          var t = formText(f);
          var fs = switchEl({ key: 'trainmix-' + f.ex + '-' + f.variant, label: t.label, hint: t.hint, className: 'px-mix-form', attrs: { 'data-mix-form': f.ex + ':' + f.variant },
            onChange: function (on) { applyForm(f.ex, f.variant, on, 'settings'); update(); } });
          box.appendChild(fs.el);
          row.forms.push({ f: f, sw: fs });
        });
        head.rows.push(row);
        rows.push(row);
      });
      if (g.pat) {
        var O = PX.ui.overlap;
        if (O && O.ADA) box.appendChild(h('p.px-meta.px-overlap-legal', O.ADA));
      }
      list.appendChild(box);
    });

    // Every control from the record: states, counts, the guard. → whether anything is locked.
    function update() {
      var r = rec(), M_ = M(), gd = M_.guard(r), lockedAny = false, sm = summaryText(r);
      if (summary.textContent !== sm[0] + sm[1]) { // the live region speaks a change, not every redraw
        ui.clear(summary);
        summary.appendChild(h('b', sm[0]));
        if (sm[1]) summary.appendChild(doc.createTextNode(sm[1]));
      }
      heads.forEach(function (hd) {
        var ids = hd.g.defs.map(function (d) { return d.id; }), n = ids.filter(function (id) { return M_.on(r, id); }).length;
        hd.count.textContent = n + ' of ' + ids.length + ' on';
        hd.rows.forEach(function (row) {
          var isOn = M_.on(r, row.def), lk = isOn && gd.locked.indexOf(row.def.id) >= 0;
          if (lk) lockedAny = true;
          row.sw.set(isOn, lk, guard.id);
          row.forms.forEach(function (x) { x.sw.set(M_.formOn(r, x.f.ex, x.f.variant), false); });
        });
        if (hd.allOn) hd.allOn.disabled = n === ids.length;
        if (hd.allOff) {
          var held = n > 0 && !M_.can(r, ids, false);
          hd.allOff.disabled = n === 0;
          if (held) { lockedAny = true; hd.allOff.setAttribute('aria-disabled', 'true'); hd.allOff.setAttribute('aria-describedby', guard.id); }
          else { hd.allOff.removeAttribute('aria-disabled'); hd.allOff.removeAttribute('aria-describedby'); }
        }
      });
      guard.hidden = !lockedAny;
      return lockedAny;
    }
    // After the player's own change: the guard that just locked says so once.
    function after() {
      var lk = update();
      if (lk && wasLocked === false) locked();
      wasLocked = lk;
    }
    function one(def, on, sw) {
      var res = apply([def.id], on, 'settings');
      after();
      if (!res.ok) try { sw.input.focus(); } catch (e) { /* ignore */ }
    }
    function group(g, on, btn) {
      apply(g.defs.map(function (d) { return d.id; }), on, 'settings');
      after();
      // a button that became disabled cannot keep the focus: the group's first switch takes it
      if (btn && btn.disabled) {
        var first = rows.filter(function (row) { return row.head.g === g; })[0];
        if (first) try { first.sw.input.focus(); } catch (e) { /* ignore */ }
      }
    }
    wasLocked = update();
    // A change made elsewhere (the DAT-style focus switch below, another tab, an import) redraws the states.
    var offs = ['settings', 'store:reload'].map(function (evt) {
      return PX.bus.on(evt, function (e) {
        if (!doc.contains(p.el)) { offs.forEach(function (off) { if (typeof off === 'function') off(); }); return; }
        if (evt === 'settings' && e && e.key === 'trainMix') return; // this section's own change: drawn already
        wasLocked = update();
      });
    });
    if (linked) {
      window.setTimeout(function () {
        if (!doc.contains(p.el)) return;
        var hd = p.el.querySelector('.px-panel-title');
        if (hd) { hd.setAttribute('tabindex', '-1'); try { hd.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
        try { p.el.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ }
      }, 0);
    }
    void ctx;
    return p.el;
  }

  // after the Spatial Check's section (js/ui/measure.js, which keeps Measurement week right after Training), so the
  // mix sits just above DAT-style formats, the other view of its DAT-style group
  PX.ui.hooks.on('settings:sections', function (ctx) {
    return { el: section(ctx), after: 'measureoffers' };
  }, { id: 'trainmix.settings', order: 42 });

  /* ---------- the exercise page ---------- */

  function pageText(def) {
    if (def.pat === true) return 'On: Train and Today’s plan may deal ' + nameOf(def) + '. Turning a DAT-style format on turns the DAT-style focus on; turning the last one off turns it off.';
    return 'On: Train and Today’s plan may deal ' + nameOf(def) + '. Off: it stays here, with Free play and Path.';
  }
  function pageSwitch(def) {
    if (!def || def.role !== 'train' || !M()) return null;
    var guard = guardLine(guardPage(def));
    var sw = switchEl({ key: 'trainmix-page', label: 'In your Train mix', hint: pageText(def), attrs: { 'data-mix-page': def.id },
      onChange: function (on) {
        var res = apply([def.id], on, 'library');
        if (res.ok) redraw('[data-mix-page] input'); else update();
      } });
    var formEls = formsOf(def).map(function (f) {
      var t = formText(f);
      var fs = switchEl({ key: 'trainmix-page-' + f.variant, label: t.label + ' in Train', hint: t.hint, className: 'px-mix-form', attrs: { 'data-mix-form': f.ex + ':' + f.variant },
        onChange: function (on) { applyForm(f.ex, f.variant, on, 'library'); update(); } });
      return { f: f, sw: fs };
    });
    var all = ui.button('Your Train mix in Settings', { kind: 'ghost', small: true, go: 'settings?section=trainmix' });
    all.setAttribute('data-mix', 'settings');
    function update() {
      var r = rec(), isOn = M().on(r, def), locked = isOn && M().guard(r).locked.indexOf(def.id) >= 0;
      sw.set(isOn, locked, guard.id);
      guard.hidden = !locked;
      formEls.forEach(function (x) { x.sw.set(M().formOn(r, x.f.ex, x.f.variant), false); });
    }
    update();
    return h('div.px-mix-page', { 'data-mix': 'page' }, sw.el, guard, formEls.map(function (x) { return x.sw.el; }), h('div.px-data-row', all));
  }
  // The page again (its tags and the switch follow the record), the focus back on the switch.
  function redraw(sel) {
    try { PX.ui.app.rerender(); } catch (e) { log('redraw', e); return; }
    var el = doc.querySelector(sel);
    if (el) try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  // The Library's tag for an exercise the player switched off (a DAT-style format only while the focus is on:
  // with it off, the group's head already says they are opt-in).
  function tagOf(def, r) {
    r = r || rec();
    if (!def || def.role !== 'train' || !M() || !M().stored(r) || M().on(r, def)) return null;
    if (def.pat === true && r.settings.patFocus !== true) return null;
    return { text: 'not in your Train mix', kind: null };
  }

  PX.ui.trainmix = { pageSwitch: pageSwitch, tagOf: tagOf, groups: groups, _: { formText: formText, summaryText: summaryText } };
})(window.PX);
