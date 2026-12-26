/* PX.ui.screens.library and PX.ui.screens.exercise: the Library (PHASE-3 "Builder B", PLAN §3,
   §5–§8). Every training exercise from PX.ex.list('train') as a specimen card: code, name, ability
   codes, level 1–100 with its likely range and the real settings handled, Path stage, How to play
   (PX.ui.play.howTo / watch when the player is loaded, else a sheet from learn.js), Practise
   (Train with the exercise as focus, Path, Speed once open, Threshold where a protocol exists,
   Free play through the player's own setup screen), and the exercise page (route exercise/<id>) with strategy cards, the "where spatial
   thinking is used" card with its limitation line, and the off-screen challenge where present.
   Track is labelled attention practice; Homing and exercises flagged `experimental` (Reckon) are
   labelled experimental. An exercise whose view is not registered yet (or needs WebGL that is
   missing) says so instead of starting.
   v1.1 (B7): the DAT-style formats (def.pat) form their own group with the PAT focus switch, the
   Section practice entry (route 'section'), the where-used card with its limitation line and the
   ADA line (R3 §6, §8.0); an exercise page shows its "Also in tests" note (PX.ui.overlap, R4 §6.3).
   v1.3 (part 1, B1): the level bar is captioned (your level, its likely range) and the exercise page says how Path
   stages relate to it; the Spatial Check tasks (config measure.practise) have their own section, "Spatial Check
   tasks", with cards and pages (How to play, Practise). The first Practise tap on a task shows a warning before
   anything starts (practiseProbe): confirmed, it marks the task practised for good (PX.engine.assess.practise) and
   opens its practice (mode probe); declined, nothing is stored. Word Links stays check-only (DECISIONS 1 Dec).

   PX.ui.exinfo: helpers shared by the Library, Progress, Log and Lab (and share.js):
     defs()                       training definitions in code order
     entry(id)                    { id, def, code, name, kind, abilities, blurb, note }
     display()                    'small' | 'large' (the screen class Track and Homing rate per)
     level(rec, def, now)         { n, level, lo, hi, sd, settings (text), last } or { n: 0 }
     settingsText(def, settings)  'angle 120°, axis vertical, 10 cubes' from est.level().settings
     paramsText(def, params)      the same from level indices (variant included)
     variantName(def, v)          'same or mirror', 'pick two', …
     formName(def, v)             1.4: the same, but a form only the elite levels deal by what it asks there (Spin's pick
                                  form: 'pick every copy'); eliteOnly(def, v) says whether it is one
     unavailable(def)             null, 'coming soon', or why this device cannot run it
     explain(def, why)            the coming-soon / unavailable notice
     start(def, route)            router.go('play', route) unless unavailable (then explain)
     tags(def)                    [{ text, kind }]: attention practice, experimental
     modeName(mode)               'Train', 'Spatial Check', …
     pct(x), secs(ms), when(t)    formatting
     probes(), kindName(def, v), practiseProbe(def)   v1.3: the check tasks a player may practise, the names of a
                                  check task's kinds, the warning and the practice */
(function (PX) {
  'use strict';

  var ui = PX.ui;
  var h = ui.h;
  var U = PX.util;
  var hasOwn = Object.prototype.hasOwnProperty;

  var VARIANTS = {
    samediff: 'same or mirror', pick: 'pick two', opposite: 'opposite face', edges: 'meeting edges',
    cube: 'does it fold into a cube', toview: 'object to view', toobject: 'views to object', count: 'count blocks',
    forward: 'forward', backward: 'backward', still: 'still camera', orbit: 'orbiting camera',
    point: 'point home', 'return': 'walk back home',
    pull: 'pull the ends', untie: 'which crossing unties it', tie: 'which crossing ties it', link: 'linked or apart',
    ring: 'rope through a ring', rings: 'which ring holds the others', mirror: 'same knot or its mirror (experimental)', // Knots, v1.3 (P3-K)
    map: 'map from above', scene: '3D board', // Orient, v1.3 (P3-O)
    shape: 'which drawing the pen made', cross: 'how often the line crosses itself', where: 'where the pen stops', // Pen in mind, v1.3 (P3-I)
    quick: 'quick estimate, against a clock', exact: 'exact answer, no clock', // Central Point
    choose: 'choose from the options', mark: 'mark it yourself', draw: 'draw it yourself', // draw-the-answer (W2-bets)
    // Rotate's figure kinds, v1.4 (RK): the plain name is the same-or-mirror form, as the kind's own Watch, Try, Go teaches it
    tubes: 'bent tubes', 'tubes-pick': 'bent tubes, pick two', branched: 'branched blocks', 'branched-pick': 'branched blocks, pick two',
    balls: 'balls and sticks', 'balls-pick': 'balls and sticks, pick two',
  };
  // A few words after the name on cards and pages (R1 §8.1 d: Homing is the stage with landmarks).
  var NAME_TAIL = { homing: 'with landmarks', reckon: 'no landmarks', steer: 'to a flag' };
  // A tag for exercises new in this version, shown until the player has rated answers on it (the
  // Library lists them by code, so a new one can sit away from where a player looks).
  var NEW_IN = { centralpoint: '1.2', steer: '1.3', glimpse: '1.3', routes: '1.3', penmind: '1.3' };
  // 1.4 adds no exercise: the "New in" row names what is new inside them (to: an exercise's card; go: a route), and the
  // Boards where Parallax Online can run. Three short labels keep it to one line at 384 px (1.4.2: Hard mode in place of
  // 1.4.0's figures).
  var NEW_PARTS = { '1.4': [
    { id: 'hard', label: 'Hard mode', say: 'open Settings at How hard', go: 'settings?section=style' }, // 1.4.2
    { id: 'elite', label: 'Elite levels', say: 'open Rotate’s page, where the switch is under Your level', go: 'exercise/rotate' },
    { id: 'boards', label: 'Boards', say: 'open the Boards', go: 'online', when: function () { return !!(PX.core.net && PX.core.net.where().on); } },
  ] };
  // Notes under an experimental exercise's lead (B3's wording for Homing and Reckon).
  var EXPERIMENTAL = {
    // the middle sentence follows the per-cell tables in tests/node/{homing,reckon}.test.mjs: turns alone are right
    // less often with bigger turns, at tighter tolerances and on walks back (not simply on longer routes)
    homing: 'Homing is experimental: its item model is new and still being tested. It is the landmark-aided stage before Reckon: far landmarks correct dead-reckoning errors. On the easier routes the turns alone tell you much of the way home; distances matter more with bigger turns and at tighter tolerances. Each answer\'s angle error is logged, so pooled exports can refit its items.',
    // v1.2 (Reckon version 2): every route ends with a turn on the spot; at the legs level the same turns end in places
    // far apart (turn-only answers at most 50 %, gen.js LEG_CELLS); tighter tolerances and walks back leave turn-only
    // answers less (DECISIONS 19 Nov, W1-fixes)
    reckon: 'Reckon is experimental: dead reckoning with no landmarks or fixes of any kind, and every route ends with one more turn on the spot. On the easier routes the turns alone tell you much of the way home; at the legs level the same turns can end in places far apart, so every leg\'s length counts, and tighter tolerances and walks back make distances count more. Angle and distance errors are logged separately. Hard at first? Practise Homing, where landmarks help, then come back.',
    // v1.3 (P3-I; R3 §4.2: no study shows that practising imagery tasks changes imagery itself; §4.1: people solve
    // imagery tasks with counts too, and with no pictures in the mind's eye; the drawings keep the end, the box and the
    // length: tests/node/penmind.test.mjs)
    penmind: 'Pen in mind is experimental: it asks for something no other exercise here does, building a figure from moves you never see drawn and looking at it in your mind. No study has yet shown that practising imagery tasks changes imagery itself or carries over, so the pooled exports are how its learning curve gets tested. Some people see no pictures in the mind\'s eye and keep a count instead; that works here too, and the four drawings always share their end, their size and their length, so a count of where the pen went never picks one alone. Finding where the pen stops takes three moves fewer than the setting; the tutorial starts there, on four moves.',
    steer: 'Steer is experimental: a flag shows for one second, then you steer to where it stood across a plain of short-lived dots, under one fixed steering law whose top speed changes from item to item, so only the ground\'s flow tells you how far you have come. It has a rating of its own, apart from Reckon\'s: steering to a place you saw is a different task from finding your way back, and its errors tend to run the other way (past the target rather than short). The rings after each stop show your habit.',
  };
  var CARD_NOTE = { reckon: 'Hard at first? Practise Homing, where landmarks help, then come back.', steer: 'New: Reckon\'s steering, with a rating of its own.',
    // 1.4 (fresh-player run f1: the kinds were findable only inside How to play and Practise)
    rotate: 'New figures: bent tubes, branched blocks, balls and sticks. How to play has a tutorial for each.' };
  var MODES = { train: 'Train', path: 'Path', speed: 'Speed', threshold: 'Threshold', free: 'Free play', daily: 'Daily Challenge', check: 'Spatial Check', section: 'Section practice',
    probe: 'Check-task practice' }; // v1.3: practice on a Spatial Check task (mode probe)
  // Which situations each mode suits (gap M3; docs/research/v1.2/P1-plateaus-progress.md §5): the
  // practise sheet, the exercise page and the Lab say it in these words.
  var MODE_WHEN = {
    train: 'Right when you want the most progress per minute without choosing anything: mixed exercises at the edge of your level, with reviews spaced out.',
    path: 'Right when an exercise is new to you, or mixed practice feels like too much: one band at a time, with a clear finish line.',
    speed: 'Right when you answer an exercise accurately but slowly, or your test is timed: deadlines on items you already solve, with a separate timed level.',
    threshold: 'Right when you want one number to compare over months. It measures; it does not change your level.',
    free: 'Right when you want to explore a setting, replay a friend’s code or rehearse exactly what you will meet, without touching your level.',
  };
  var PROTOCOL_NAMES = {
    'track-standard': 'Track Standard 3D-MOT protocol',
    'track': 'Track speed at 70 % right',
    'span-length': 'Span length',
    'spin-deadline': 'Spin deadline',
  };

  function E() { return PX.engine; }
  function defs() { return PX.ex.list('train'); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }

  function entry(id) {
    var def = PX.ex.get(id), cat = null;
    try { cat = PX.ui.home && PX.ui.home.catalog ? PX.ui.home.catalog().filter(function (c) { return c.id === id; })[0] : null; } catch (e) { cat = null; }
    return {
      id: id, def: def, code: def ? def.code : (cat && cat.code) || '', name: def ? def.short : (cat && cat.name) || id,
      kind: (cat && cat.kind) || (def ? def.name : ''), abilities: def ? def.abilities.slice() : (cat && cat.abilities) || [],
      blurb: (cat && cat.blurb) || '', note: cat && cat.note,
    };
  }

  function display() {
    try { return E().est.displayClass(window.innerWidth, window.innerHeight); } catch (e) { return 'large'; }
  }

  function numText(v) {
    if (!isNum(v)) return String(v);
    return Math.round(v) === v ? String(v) : String(U.round(v, 2));
  }
  function valueText(dim, v) {
    var unit = dim.unit || '';
    return numText(v) + unit;
  }
  // 'angle 120°' / 'axis vertical' / '10 cubes': count-like dims read "<n> <label>", and a few
  // settings have their own phrasing.
  var COUNT_DIMS = /^(cubes|cells|spheres|targets|folds|punches|objects|extra lines|legs)$/i;
  var PHRASE = {
    'span.len': function (v) { return v + ' blocks'; },
    'span.turn': function (v) { return v ? 'board turned ' + v + '°' : 'no board turn'; },
    'slice.curved': function (v) { return v === 'yes' ? 'curved solid' : 'flat-sided solid'; },
    'fold.folds': function (v) { return v === 1 ? 'one fold' : v + ' folds'; },
    'fold.punches': function (v) { return v === 1 ? 'one punch' : v + ' punches'; },
    // O59: with fewer folds the generator caps the idle ones at folds − 1, so "up to"
    'fold.idle': function (v) { return v === 0 ? 'every fold matters' : 'up to ' + (v === 1 ? 'one fold that does not matter' : v + ' folds that do not matter'); },
    // Fold's and Hole Punch's fold types (all straight; a corner among straight ones; 45° only; both)
    'fold.type': function (v) { return FOLD_TYPE[v] || v + ' folds'; },
    'patfold.type': function (v) { return FOLD_TYPE[v] || v + ' folds'; },
    // Hole Punch: folds whose flap the punch misses (at most folds − 1 of them)
    // the starter level (note D2 §3.6): one fold, outside the test's format ('1 (starter)')
    'patfold.folds': function (v) { var n = parseInt(v, 10); return /starter/.test(String(v)) ? 'one fold (starter: outside the test’s format)' : n === 1 ? 'one fold' : n + ' folds'; },
    'patfold.idle': function (v) { return v === 0 ? 'every fold matters' : 'up to ' + (v === 1 ? 'one fold' : v + ' folds') + ' the punch misses'; },
    // Hole Punch version 3 (W1-band-B, PLAN milestone 8): whether a wrong sheet may show another hole count
    'patfold.sheets': function (v) { return /differ/.test(String(v)) ? 'wrong sheets may have other hole counts' : 'every sheet with the right number of holes'; },
    // Openings: the cuts dealt over the three faces, the outline that fits, the wrong openings
    'openings.features': function (v) { var n = String(v).split('+').reduce(function (a, x) { return a + (parseInt(x, 10) || 0); }, 0); return n === 1 ? 'one cut, on one face (starter)' : n === 2 ? 'two cuts, on two faces' : n === 3 ? 'one cut on each face' : n + ' cuts over the three faces'; },
    'openings.edges': function (v) { return v === 'chamfers' ? 'slanted cuts too' : 'right-angled cuts only'; },
    'openings.keyview': function (v) { return v === 'front, side or top' ? 'any of the three outlines fits' : 'mostly the ' + String(v).split(',')[0] + ' outline fits (sometimes the side)'; },
    'openings.pose': function (v) { return v === 'lying' ? 'solid shown lying on its side' : 'solid shown upright'; },
    'openings.foils': function (v) { return v === 'proportion' ? 'one wrong opening with the wrong proportions' : v === 'near fits' ? 'one wrong opening only a step too long or too short' : 'wrong openings differ in a cut'; },
    // Openings version 3 (W1-band-B, PLAN milestone 8): the openings against the face they fit
    'openings.turn': function (v) { return v === 'as seen' ? 'openings drawn as their face is seen' : v === 'turned' ? 'openings turned in quarter turns' : 'openings turned or flipped'; },
    // Missing View
    // version 3 (W1-band-B, PLAN milestone 8): the object is a cube stack ('cube stack, 4–7') or a solid block ('solid: slopes')
    'patviews.cubes': function (v) { var s = String(v), m = /^cube stack, (\S+)(.*)$/.exec(s); return m ? m[1] + ' cubes' + m[2] : 'a solid block with ' + s.replace(/^solid: /, ''); },
    'patviews.grid': function (v) { return /^small/.test(String(v)) ? 'small (a 3 × 3 grid, or one or two cuts)' : 'large (a 4 × 4 grid, or two or three cuts)'; },
    'patviews.missing': function (v) { return 'the ' + v + ' view to find'; },
    'patviews.foil': function (v) { return v === 'same outline' ? 'wrong drawings with the same outline' : v === 'solid or dotted' ? 'wrong drawings that differ in solid or dotted, or in one line' : 'wrong drawings with another outline or other lines'; },
    // Angles (size ranges from the generator)
    // the starter level (9°) ignores the size class: all near a right angle (note D2 §3.2)
    'angles.gap': function (v) { return 'closest two angles ' + v + '° apart' + (v === 9 ? ', all near a right angle' : ''); },
    'angles.size': function (v) {
      var d = PX.ex.get('angles'), r = d && d.lib && d.lib.RANGE ? d.lib.RANGE[v] : null, span = r ? ' (' + r[0] + '–' + r[1] + '°)' : '';
      return (v === 'right' ? 'angles near a right angle' : v + ' angles') + span;
    },
    'angles.resolve': function (v) { return v === 'extremes' ? 'the smallest and largest settle it' : 'the ' + (v === 'middle' ? 'middle' : 'closest') + ' two settle it'; },
    'angles.pose': function (v) { return v === 'aligned' ? 'one arm of each angle horizontal' : 'angles turned any way'; },
    // Painted Cubes
    'cubes.cubes': function (v) { return v + ' cubes'; },
    // the starter level (note D2 §3.4): one layer
    'cubes.height': function (v) { return v === 1 ? 'flat: one layer, no cube on another' : 'columns up to ' + v + ' cubes high'; },
    'cubes.asked': function (v) { return 'asked for cubes with ' + v + ' painted sides'; },
    // Form
    'form.solid': function (v) { return v === 'frusta and five-sided' ? 'cut-off pyramids and five-sided prisms' : String(v); },
    'form.marks': function (v) { return FORM_MARKS[v] || 'marks: ' + v; },
    'form.view': function (v) { return 'solids pictured ' + v; },
    'form.foil': function (v) { return v === 'close' ? 'wrong solids that differ only a little' : v === 'clear' ? 'wrong solids that differ clearly' : v === 'marks only' ? 'wrong solids differ only in their marks' : 'wrong solids differ in size or in marks'; },
    'views.view': function (v) { return v + ' view'; },
    'views.cubes': function (v) { return v + ' cubes'; }, // the starter level's value is a range ('3–4')
    // Central Point (EX-20): right within a share of the best total distance
    'centralpoint.band': function (v) { return 'right within ' + v + ' % of the best total'; },
    // Glimpse (EX-22, v1.3): the share of the outline kept, the glimpse, stray lines, turn and names
    'glimpse.kept': function (v) { return v + ' % of the outline kept'; },
    'glimpse.glimpse': function (v) { return v === 'until you answer' ? 'the picture stays until you answer' : 'the picture shows for ' + v; },
    'glimpse.clutter': function (v) { return v === 'none' ? 'no stray lines' : v + ' stray lines'; },
    'glimpse.turn': function (v) { return v === 'upright' ? 'upright' : 'turned ' + v; },
    'glimpse.options': function (v) { return 'names of ' + v; },
    // Routes (EX-23, v1.3): wires to follow (the starter band), then street maps by size and detour; near misses
    'routes.field': function (v) {
      var s = String(v), w = /^(\d) wires$/.exec(s), m = /^(\d) × \d blocks(?:, detour (\d)(\+)?)?$/.exec(s), N = { 3: 'three', 5: 'five' };
      if (w) return (N[w[1]] || w[1]) + ' wires to follow (starter)';
      if (!m) return s;
      return 'a ' + m[1] + ' × ' + m[1] + ' street map, ' + (m[2] ? 'a detour of ' + m[2] + ' blocks' + (m[3] ? ' or more' : '') : 'no detour');
    },
    // Pen in mind (EX-24, v1.3): an end-point item has three moves fewer than the setting (gen.js WHERE_LESS)
    'penmind.moves': function (v, params) { return (params && params.variant === 'where' ? v - 3 : v) + ' moves'; },
    'penmind.pace': function (v) { return 'a move every ' + v + ' s'; },
    'penmind.lattice': function (v) { return v + ' × ' + v + ' dots'; },
    'routes.traps': function (v) { return v === 'none' ? 'no near misses' : v === 'one' ? 'one near miss' : 'two near misses'; },
    'homing.route': function (v) { return String(v).replace(', ', ' with '); }, // '3 legs with small turns (30–60°)': no comma inside a list
    'homing.landmarks': function (v) { return v === 'none' ? 'no landmarks' : v === 'one' ? 'one landmark' : v + ' landmarks'; },
    'reckon.route': function (v) { return String(v).replace(', ', ' with '); },
    'reckon.flow': function (v) { return v === 'textured' || v === 'sparse' ? v + ' ground' : v + ' on the ground'; },
    'reckon.speed': function (v) { return v === 'steady' ? 'steady speed' : 'speed ' + String(v).replace(/^varied/, 'varies'); },
    'reckon.tolerance': function (v) { return 'right within ' + v; },
    'steer.ground': function (v) { return v + ' on the ground'; },
    'steer.tolerance': function (v) { return 'right ' + v; },
    'reckon.rung': function (v) { return v === 'none' ? 'no stops or curves' : v === 'curved legs' ? 'curved legs (turns made while walking)' : String(v).replace(/^a stop/, 'one stop') + ' on the way'; },
    // Reckon version 2's legs dim (PLAN milestone 8): whether the legs' lengths decide the answer
    'reckon.legs': function (v) { return v === 'the legs decide' ? 'the legs’ lengths decide the answer' : v === 'the turns tell a lot' ? 'the turns tell much of the way' : String(v); },
    'track.time': function (v) { return v + ' s of tracking'; },
    // v1.3 (P3-K): the rope level's label counts a pull rope's crossings; with the item's params the words follow its
    // variant (untie and tie start at 7 crossings; link, ring and three rings count otherwise): the counts from Knots'
    // own model where it has them, else the level's place
    'knots.rope': function (v, params) {
      var m = /^(\d+)( slide-over)?$/.exec(String(v)), vr = params && params.variant, r = params && params.rope;
      if (!m) return String(v);
      if (!vr || vr === 'pull') return m[1] + ' crossings' + (m[2] ? ' with a slide-over move' : '');
      var L = PX.ex.get('knots') && PX.ex.get('knots').lib, ok = L && typeof r === 'number' && r >= 0 && r < 10;
      if (ok && (vr === 'untie' || vr === 'tie') && L.switchN) return L.switchN(r) + ' crossings';
      if (ok && vr === 'link' && L.LINK_RUNGS) return L.LINK_RUNGS[r].n + ' crossings, ' + L.LINK_RUNGS[r].inter + ' between the loops';
      if (ok && vr === 'ring' && L.RING_RUNGS) return L.RING_RUNGS[r].n + ' crossings, ' + L.RING_RUNGS[r].inter + ' with the ring';
      if (ok && vr === 'rings' && L.RINGS_RUNGS) return 3 * L.RINGS_RUNGS[r].pair + ' crossings, ' + L.RINGS_RUNGS[r].pair + ' between each pair of rings';
      if (ok && vr === 'mirror' && L.MIRROR_RUNGS) { var M = L.MIRROR_RUNGS[r]; return 'a ' + M.q + '-crossing knot, ' + ['not bent', 'bent slightly', 'bent a little', 'bent more', 'bent most'][Math.min(4, Math.round(M.bend / 4))]; }
      return typeof r === 'number' ? 'rope level ' + (r + 1) + ' of 10' : m[1] + ' crossings';
    },
    'knots.spacing': function (v, params) {
      if (params && params.variant === 'mirror') return ['turned on the page', 'tipped up to 35°', 'tipped, and some seen from behind'][params.spacing] || v + ' spacing'; // v1.3 (P3-K)
      return v === 'open' ? 'strands far apart' : v === 'close' ? 'strands close together' : v === 'tight' ? 'strands tightly packed' : v + ' spacing';
    },
    // v1.3: the Spatial Check tasks a player may practise (their levels say what they handle)
    'otherway.level': function (v) { return v === 0 ? 'the simplest items of each kind' : v === 1 ? 'middle items of each kind' : 'the hardest items of each kind'; },
    'motiongraphs.level': function (v) { return v === 0 ? 'the simplest items of each kind' : v === 1 ? 'middle items of each kind' : 'the hardest items of each kind'; },
    'cubematch.rotation': function (v) { var m = /^(.+), (\d) (?:faces )?shared$/.exec(String(v)); return m ? (/^[aeiou]/.test(m[1]) ? 'an ' : 'a ') + m[1] + ' (' + m[2] + (m[2] === '1' ? ' face' : ' faces') + ' shared)' : String(v); },
    'cubematch.change': function (v) { return v === 'swapped symbols' ? 'wrong drawings with two symbols swapped' : 'wrong drawings with one symbol turned'; },
    'cubematch.glyphs': function (v) { return v === 'shapes' ? 'shape symbols' : v === 'letters' ? 'letter symbols' : 'symbols that look alike'; },
    'viewmatch.angle': function (v) { return 'the flag ' + v + ' round from your side'; },
    'viewmatch.foils': function (v) { return 'the nearest other view ' + v; },
    'patterns.size': function (v) { var m = /^(\S+) · (\d+)$/.exec(String(v)); return m ? 'a ' + m[1] + ' grid with ' + m[2] + ' filled squares' : String(v); },
    'patterns.regularity': function (v) { return v === 'shapes' ? 'squares in shapes' : v === 'clusters' ? 'squares in clusters' : 'scattered squares'; },
    'mechanisms.gears': function (v) { return v + ' axles on the route'; },
    'mechanisms.structure': function (v) { return v === 'chain' ? 'gears in a chain' : v === 'branches' ? 'branching gears' : v === 'belts' ? 'gears and belts' : 'loops of gears that may jam'; },
    'level.tilt': function (v) { return 'tilted ' + v; },
    'level.task': function (v) { return v === 'water line' ? 'the water surface' : 'the hanging string'; },
    'level.gap': function (v) { return 'the closest wrong line ' + v; },
    // Orient's 3D board (v1.3, P3-O): the camera's height; map items leave it out (def.ignores)
    'orient.view': function (v) { var m = /^(\d+)° up(, with a figure)?$/.exec(String(v)); return m ? 'board seen from ' + m[1] + '° above' + (m[2] ? ', with a figure' : '') : 'board seen from straight above, with a figure'; },
    // Rotate's figure kinds (v1.4, RK) keep the cube figures' levels (one rating) in their own words: a tube has no cubes
    // to count, a ball-and-stick figure counts balls (from 7 the sticks meet at the tetrahedral angle); branched blocks
    // and the cube forms keep "8 cubes" (null: the plain words)
    'rotate.cubes': function (v, params) {
      var d = PX.ex.get('rotate'), L = d && d.lib, k = L && L.kindOf && params ? L.kindOf(params.variant) : null;
      var i = params && isNum(params.cubes) ? params.cubes : L && L.CUBES ? L.CUBES.indexOf(v) : -1;
      if ((k !== 'tubes' && k !== 'balls') || !(i >= 0 && i < 4)) return null;
      if (k === 'tubes') return ['a short tube', 'a medium tube', 'a long tube', 'a very long tube'][i];
      return L.BALLS[i] + ' balls' + (L.ballLat(i) === 'diamond' ? ', sticks at wide angles' : '');
    },
  };
  var FOLD_TYPE = { half: 'straight folds only', corner: 'a corner folded in among straight folds', diagonal: 'diagonal folds only', mixed: 'diagonal and straight folds' };
  var FORM_MARKS = {
    'shaded and half': 'one shaded face and one half-shaded', 'two shaded and half': 'two shaded faces and one half-shaded',
    'shaded and two halves': 'one shaded face and two half-shaded',
    // Form version 3 (W1-band-B, PLAN milestone 8)
    'one shaded (starter)': 'one shaded face (starter)', 'plain': 'plain solids, no marks', 'shaded faces': 'two shaded faces',
    'shaded, apart in the pattern': 'two shaded faces that meet on the solid but lie apart in the pattern',
  };
  // params (v1.3, optional): the item's settings, for phrases whose words depend on another setting (Knots' rope level)
  function dimText(def, dim, v, params) {
    var f = def && PHRASE[def.id + '.' + dim.key], t = f ? f(v, params) : null;
    if (t !== null && t !== undefined) return t;
    var label = dim.label || dim.key, low = label.charAt(0).toLowerCase() + label.slice(1);
    return isNum(v) && !dim.unit && COUNT_DIMS.test(label) ? numText(v) + ' ' + low : low + ' ' + valueText(dim, v);
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  // The dims the exercise does not use at these settings (def.ignores, e.g. Angles' size class at its 9° level) are left
  // out, so the words name only what such an item shows (W3-bandA's request).
  function settingsText(def, settings) {
    if (!def || !settings || !settings.dims) return '';
    var skip = PX.ex.ignored ? PX.ex.ignored(def, settings.params) : [];
    return cap(settings.dims.filter(function (d) { return skip.indexOf(d.key) < 0; }).map(function (d) {
      if (typeof d.text === 'string' && d.text) return d.text; // 1.4: an elite setting that is no dim ('equal end arms')
      var dim = def.dims.filter(function (x) { return x.key === d.key; })[0] || d;
      return dimText(def, dim, d.value, settings.params);
    }).join(', '));
  }
  function variantName(def, v) { return v === undefined || v === null ? '' : hasOwn.call(VARIANTS, v) ? VARIANTS[v] : String(v); }
  // 1.4 (DECISIONS 21 Dec): a form no ordinary setting deals (PX.ex.dealtVariants leaves it out: Spin's pick form) comes up
  // on the elite levels only, where it asks for one, two or three copies among five options: its own name and goal there
  var ELITE_FORMS = { pick: 'pick every copy' };
  function eliteOnly(def, v) { var d = def && PX.ex.dealtVariants ? PX.ex.dealtVariants(def) : null; return !!d && typeof v === 'string' && def.variants.indexOf(v) >= 0 && d.indexOf(v) < 0; }
  function formName(def, v) { return eliteOnly(def, v) && hasOwn.call(ELITE_FORMS, v) ? ELITE_FORMS[v] : variantName(def, v); }
  function formGoal(def, L, v) {
    var g = L && L.goals ? L.goals : {};
    if (g[v] || !eliteOnly(def, v)) return g[v] || '';
    var k = Object.keys(g).filter(function (x) { return x.indexOf(v) === 0 && /^\d+$/.test(x.slice(v.length)); })[0]; // 'pick5'
    return k ? g[k] : '';
  }
  // a part labelled with its own form's name ("Bent tubes") needs no "(bent tubes)" after it
  function sameName(def, p) { return String(p.label || '').toLowerCase() === variantName(def, p.variant).toLowerCase(); }

  // v1.2 milestone 8 (CONTRACT-v1.2 W3; note D1 §6.0, §6.9 #2): the DAT-style levels against the documented format.
  // The words describe format features only: never the real test's difficulty, never a score forecast.
  var RANGE_NAMES = { below: 'below the test', test: 'test range', beyond: 'beyond the test' };
  var RANGE_NOTE = 'Below the test: starter levels and scaffolds. Test range: the features the official instructions show. ' +
    'Beyond the test: features they do not show. The tags describe the format, not the real test’s difficulty, and forecast no score.';
  function rangeName(t) { return hasOwn.call(RANGE_NAMES, t) ? RANGE_NAMES[t] : ''; }
  // The exercise page's block: per tagged dim its runs of levels, the tagged formats, the notes; null without a range.
  function rangeBlock(def) {
    var R = def && def.testRange;
    if (!R) return null;
    var rows = [];
    def.dims.forEach(function (d) {
      var tags = R.dims[d.key], runs = [];
      if (!tags) return;
      tags.forEach(function (t, i) { var r = runs[runs.length - 1]; if (r && r.t === t) r.to = i; else runs.push({ t: t, from: i, to: i }); });
      rows.push(h('div', { 'data-range-dim': d.key }, h('dt', d.label), h('dd', runs.map(function (r) {
        var a = valueText(d, d.levels[r.from]), b = valueText(d, d.levels[r.to]);
        return cap(rangeName(r.t)) + ': ' + (r.from === r.to ? a : r.to === r.from + 1 ? a + ', ' + b : a + ' to ' + b);
      }).join(' · '))));
    });
    var vt = def.variants ? def.variants.filter(function (v) { return hasOwn.call(R.variants, v); }) : [];
    if (vt.length) rows.push(h('div', { 'data-range-dim': 'variant' }, h('dt', 'Formats'), h('dd', vt.map(function (v) { return cap(variantName(def, v)) + ': ' + rangeName(R.variants[v]); }).join(' · '))));
    return [h('p.px-setting-label', 'Against the test format'), h('dl.px-facts.px-facts--dims.px-range', rows), h('p.px-meta', RANGE_NOTE)]
      .concat(Object.keys(R.notes).map(function (k) { return h('p.px-meta', { 'data-range-note': k }, R.notes[k]); }));
  }
  function paramsText(def, params) {
    if (!def || !params) return '';
    var skip = PX.ex.ignored ? PX.ex.ignored(def, params) : []; // v1.3: as settingsText, the dims these settings do not use
    var parts = def.dims.filter(function (d) { return skip.indexOf(d.key) < 0; }).map(function (d) { return dimText(def, d, d.levels[params[d.key] || 0], params); });
    if (def.variants && params.variant !== undefined) parts.push(variantName(def, params.variant));
    return cap(parts.join(', '));
  }

  // The rating shown on this screen (Track and Homing: this screen class). total counts the
  // answers of every screen class. starter: { toNext, needOf5 } while the shown level is 1 on an
  // exercise with starter items (CONTRACT-v1.2 C), else null.
  function level(rec, def, now) {
    var opts = { display: display() }, total = 0;
    try { total = E().schedule.totals(rec, def).n; } catch (e) { total = 0; }
    try {
      var st = E().est.get(rec, def, opts, now);
      if (!(st.n > 0)) return { n: 0, total: total };
      // 1.4: with the exercise's elite switch on, the level goes on past 100 and names the elite settings there
      var eon = !!E().elite && E().elite.shows(rec, def), lv = E().est.level(def, st, eon ? { elite: true } : undefined), sb = null;
      try { sb = def.starter && typeof E().est.starter === 'function' ? E().est.starter(def, st) : null; } catch (e2) { sb = null; }
      return { n: st.n, total: total, level: lv.level, lo: lv.lo, hi: lv.hi, sd: st.sd, last: st.last, settings: settingsText(def, lv.settings), params: lv.settings ? lv.settings.params : null, exact: lv.exact, starter: sb };
    } catch (e) { return { n: 0, total: total }; }
  }
  // fix round 3: a level's range only when it has width ('about 100' otherwise; PX.ui.play.rangeText and likelyWords)
  function rangeOf(lo, hi) { var P = PX.ui.play; return P && P.rangeText ? P.rangeText(lo, hi) : lo + '–' + hi; }
  function likelyOf(lo, hi) { var P = PX.ui.play; return P && P.likelyWords ? P.likelyWords(lo, hi) : 'likely between ' + lo + ' and ' + hi; }
  // '12', or past 100 (1.4, the elite levels) '100 + 12': the player's number on every screen
  function levelNum(n) {
    var P = PX.ui.play;
    if (P && typeof P.levelNum === 'function') return P.levelNum(n);
    return isNum(n) ? String(Math.round(n)) : '–';
  }
  // 'level 1 · starter items' or 'level 12': the player's wording on every screen (CONTRACT-v1.2 C)
  function levelText(n) {
    var P = PX.ui.play;
    if (P && typeof P.levelText === 'function') return P.levelText(n);
    return isNum(n) ? (n <= 1 ? 'level 1 · starter items' : 'level ' + Math.round(n)) : 'level –';
  }

  function unavailable(def) {
    if (!def) return 'not in this version';
    var v = PX.ex.view(def.id);
    if (!v) return 'coming soon';
    var needs = v.needs ? [].concat(v.needs) : [];
    if (needs.indexOf('webgl') >= 0) {
      var s3 = PX.core.stage3d;
      var ok = false;
      try { ok = !!(s3 && s3.available()); } catch (e) { ok = false; }
      if (!ok) return 'This exercise draws in 3D, and 3D graphics (WebGL) are not available in this browser' + (s3 && s3.reason ? ': ' + s3.reason() : '') + '.';
    }
    return null;
  }

  function explain(def, why) {
    var name = def ? def.short : 'This exercise';
    var soon = why === 'coming soon';
    return ui.modal({
      title: soon ? name + ' is coming soon' : name + ' is not available here',
      className: 'px-soon',
      body: [
        h('p', soon ? 'Its screen is still being built. It will appear in the Library with its own How to play as soon as it is ready.' : why),
        h('p.px-meta', soon ? 'Your other exercises and your progress are not affected.' : 'Other exercises still work. Try another browser or device for this one.'),
      ],
      actions: [{ label: 'OK', kind: 'secondary', autofocus: true }],
    });
  }

  function start(def, route) {
    var why = unavailable(def);
    if (why) { explain(def, why); return false; }
    PX.core.router.go('play', route);
    return true;
  }

  function experimental(def) { return !!def && (def.experimental === true || def.id === 'homing'); }
  function tags(def) {
    var out = [];
    if (def.practice === 'attention') out.push({ text: 'attention practice', kind: 'signal' });
    if (def.practice === 'perception') out.push({ text: 'perceptual-judgement practice', kind: 'signal' });
    if (def.pat === true) out.push({ text: 'DAT-style', kind: null });
    if (experimental(def)) out.push({ text: 'experimental', kind: 'warn' });
    return out;
  }
  function tagEls(def, extra, inGroup) {
    // inGroup: a card inside the DAT-style group, whose heading already says it
    return tags(def).filter(function (t) { return !(inGroup && t.text === 'DAT-style'); }).concat(extra || [])
      .map(function (t) { return h('span', { class: ['px-tag', t.kind ? 'px-tag--' + t.kind : null] }, t.text); });
  }

  function modeName(m) { return hasOwn.call(MODES, m) ? MODES[m] : m ? m.charAt(0).toUpperCase() + m.slice(1) : 'Unknown'; }
  function pct(x) { return isNum(x) ? Math.round(x * 100) + ' %' : '–'; }
  // O5: the one answer-time format of every screen (js/core/util.js)
  function secs(ms) { return U.fmtSecs ? U.fmtSecs(ms) : isNum(ms) ? U.round(ms / 1000, 1) + ' s' : '–'; }
  function when(t) { return PX.ui.kit ? PX.ui.kit.fmtWhen(t) : U.fmtDate(t, 'datetime'); }
  function ago(t, now) {
    if (!isNum(t)) return 'never';
    var d = Math.floor((U.dayNum(U.dayKey(now)) - U.dayNum(U.dayKey(t))));
    return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago';
  }

  /* ---------- How to play ---------- */

  function playApi(name) { return PX.ui.play && typeof PX.ui.play[name] === 'function' ? PX.ui.play[name] : null; }

  // The fallback sheet when the player is not loaded: the goal, the labelled parts, the keys.
  function howToSheet(def) {
    var L = PX.ex.learn(def.id);
    if (!L) { explain(def, 'coming soon'); return null; }
    var parts = (L.parts || []).map(function (p) {
      return h('li', h('b', p.label), p.variant && !sameName(def, p) ? h('span.px-meta', ' (' + variantName(def, p.variant) + ')') : null, h('span', p.text));
    });
    return ui.modal({
      title: 'How to play ' + def.short, className: 'px-howto',
      body: [
        h('p.px-howto-goal', L.goal || ''),
        parts.length ? h('ul.px-howto-parts', parts) : null,
        h('p.px-meta', 'Keys: the letter or number shown on an option picks it, Enter confirms, Space goes on, Esc pauses, S shows the solution.'),
      ],
      actions: [{ label: 'Close', kind: 'secondary' }],
    });
  }

  function howTo(def) {
    var f = playApi('howTo');
    if (f && !unavailable(def)) { try { return f(def.id); } catch (e) { if (window.console) console.error('PX.ui.play.howTo failed:', e); } }
    return howToSheet(def);
  }
  function watch(def, variant) {
    var why = unavailable(def);
    if (why) { explain(def, why); return; }
    var f = playApi('watch');
    if (f) { try { f(def.id, variant); return; } catch (e) { if (window.console) console.error('PX.ui.play.watch failed:', e); } }
    ui.toast('The demo plays in the trainer, which is not in this build yet. How to play describes it.', { kind: 'info' });
  }

  /* ---------- Practise ---------- */

  function protocolsOf(def) {
    var P = E().threshold ? E().threshold.PROTOCOLS : {}, out = [];
    Object.keys(P).forEach(function (pid) {
      if (P[pid].ex !== def.id) return;
      var pr = E().threshold.protocol(pid);
      out.push({ id: pid, name: PROTOCOL_NAMES[pid] || pid, label: P[pid].label, ok: !pr.unavailable, why: pr.unavailable || null });
    });
    return out;
  }

  // Every way to practise one exercise: [{ id, title, desc, ok, why, run() }].
  // Never played: no answer on any screen class and its Watch, Try, Go not seen (the player's
  // record of tutorials, rec.tour.seen).
  function neverPlayed(rec, def, now) {
    var seen = rec.tour && rec.tour.seen && rec.tour.seen[def.id] === true;
    return !seen && !(level(rec, def, now).total > 0);
  }

  function practiseOptions(def, rec, now) {
    var id = def.id, out = [], disp = display(), fresh = neverPlayed(rec, def, now);
    var ps = rec.path && rec.path[id], stage = ps && isNum(ps.stage) ? ps.stage : 1;
    // The tutorial comes first for every exercise, and is the default for one never played
    // (fresh-player tests: a newcomer who taps Practise must meet it).
    out.push({ id: 'watch', title: 'Watch, Try, Go', primary: fresh, tag: fresh ? 'start here' : null,
      desc: 'Learn it first: a slow demo with captions, a few practice items that don’t count, then easy items that do.',
      when: 'Right when ' + def.short + ' is new to you, or you want to see how it is solved again.',
      ok: true, run: function () { watch(def); } });
    // v1.3 (fresh-player run g9: the 3D board's own tutorial was out of reach): a variant with its own Watch and Try
    // (learn.practice entries with forVariant) gets its own Watch, Try, Go
    var L0 = PX.ex.learn ? PX.ex.learn(id) : null;
    (Array.isArray(def.variants) ? def.variants.slice(1) : []).forEach(function (v) {
      var own = L0 && Array.isArray(L0.practice) && L0.practice.some(function (x) { return x && x.forVariant === v; });
      if (!own) return;
      out.push({ id: 'watch-' + v, title: 'Watch, Try, Go: ' + variantName(def, v),
        desc: 'The tutorial of this form of ' + def.short + ': its own demo and practice items that don’t count.',
        when: 'Right when you want to learn ' + def.short + '’s ' + variantName(def, v) + ' before it comes up in a session.',
        ok: true, run: function () { watch(def, v); } });
    });
    out.push({ id: 'train', title: 'Train, with ' + def.short + ' as focus', primary: !fresh,
      desc: 'A session at your target success: ' + def.short + ' leads, mixed with two other exercises.', when: MODE_WHEN.train,
      ok: true, run: function () { start(def, { mode: 'train', exId: id, pin: id }); } });
    out.push({ id: 'path', title: 'Path, stage ' + stage + ' of 10',
      desc: 'Blocked practice, one tenth of the range at a time. A stage passes when your success stays high.', when: MODE_WHEN.path,
      ok: true, run: function () { start(def, { mode: 'path', exId: id }); } });
    var sp = { ok: false, why: '' };
    try { sp = E().speed.open(rec, def, { display: disp }); } catch (e) { sp = { ok: false, why: 'Speed is not available.' }; }
    out.push({ id: 'speed', title: 'Speed', desc: sp.ok ? 'Items you answer well, against a deadline that adapts to you. It has its own timed level.' : sp.why, when: MODE_WHEN.speed,
      ok: !!sp.ok, why: sp.ok ? null : sp.why, run: function () { start(def, { mode: 'speed', exId: id }); } });
    protocolsOf(def).forEach(function (pr) {
      out.push({ id: 'threshold:' + pr.id, title: 'Threshold: ' + pr.name, desc: pr.label + '. Changes no level.', when: MODE_WHEN.threshold, ok: pr.ok, why: pr.why,
        run: function () { start(def, { mode: 'threshold', protocol: pr.id, exId: id }); } });
    });
    out.push({ id: 'free', title: 'Free play', desc: 'Choose adaptive or fixed settings, a timer and the length. Logged, never rated.', when: MODE_WHEN.free, ok: true,
      run: function () { freePlay(def); } });
    out.push({ id: 'challenge', title: 'Challenge a friend', desc: 'A code for the same 8 items at your level. Your friend pastes it into Play a challenge.', ok: true,
      run: function () {
        var why = unavailable(def);
        if (why) { explain(def, why); return; }
        var lv = level(rec, def, now);
        PX.ui.share.challenge.share({ exId: id, params: lv.params || {}, n: 8 });
      } });
    return out;
  }

  function optionList(def, rec, now, onPick) {
    var list = h('ul.px-practise', { 'data-unavailable': unavailable(def) ? '' : null });
    practiseOptions(def, rec, now).forEach(function (o) {
      var b = h('button', { type: 'button', class: ['px-practise-item', o.primary ? 'is-primary' : null], 'data-practise': o.id, 'aria-disabled': o.ok ? null : 'true' },
        h('b', o.title, o.tag ? h('span.px-tag.px-practise-tag', o.tag) : null), h('span', o.desc), o.when ? h('span.px-practise-when', o.when) : null);
      if (o.primary) b.setAttribute('data-autofocus', ''); // the sheet opens on the default choice
      b.addEventListener('click', function () {
        if (!o.ok) { ui.toast(o.why || 'Not available yet.', { kind: 'info' }); return; }
        if (onPick) onPick();
        o.run();
      });
      list.appendChild(h('li', b));
    });
    return list;
  }

  // The player's Free play setup (exercise preselected): format, settings, timer, length.
  function freePlay(def) { return start(def, { mode: 'free', exId: def.id }); }

  function practiseSheet(def, rec, now) {
    var close = null;
    close = ui.modal({
      title: 'Practise ' + def.short, className: 'px-sheet px-practise-sheet',
      body: [optionList(def, rec, now, function () { if (close) close(); })],
    });
    if (close.el && close.el.parentNode) close.el.parentNode.classList.add('px-modal-backdrop--sheet');
    return close;
  }

  /* ---------- pieces ---------- */

  function levelBlock(def, lv, big) {
    if (!lv.n) {
      var other = lv.total > 0 && def.perDisplay;
      return h('div.px-lvl.is-empty', h('p.px-lvl-empty', other
        ? 'No level on ' + (display() === 'small' ? 'small' : 'larger') + ' screens yet. ' + def.short + ' is rated separately by screen size, and your ' + lv.total + ' answers so far were on ' + (display() === 'small' ? 'larger' : 'small') + ' screens.'
        : 'No level yet. It appears after your first few items, with a range that narrows as you practise.'));
    }
    var bo = { band: [lv.lo, lv.hi], label: def.short + ' level', kind: 'signal' };
    var bar = PX.ui.elite ? PX.ui.elite.bar(def, lv.level, bo) : ui.bar(lv.level, 100, bo); // 1.4: the elite scale, marked at 100
    bar.setAttribute('aria-valuetext', levelText(lv.level) + ', ' + likelyOf(lv.lo, lv.hi));
    var sb = lv.starter;
    // v1.3 (the owner, 28 Nov: which number is the real level was unclear): the number says it is your level, and the
    // band under the bar's bracket is named the likely range (the estimator's 95 % range)
    return h('div', { class: ['px-lvl', big ? 'px-lvl--big' : null] },
      h('div.px-lvl-row',
        h('div.px-lvl-bar', bar),
        h('div.px-lvl-num', { 'aria-hidden': 'true' }, h('span.px-lvl-k', 'Your level'), h('b', levelNum(lv.level)), h('span.px-lvl-range', /^about/.test(rangeOf(lv.lo, lv.hi)) ? rangeOf(lv.lo, lv.hi) : 'likely range ' + rangeOf(lv.lo, lv.hi)))),
      lv.level <= 1 && def.starter ? h('p.px-lvl-starter', { 'data-starter': '' }, 'Starter items' +
        (sb && isNum(sb.needOf5) ? ': level 2 comes at about ' + sb.needOf5 + ' of 5 right over a block.' : '.')) : null,
      lv.settings ? h('p.px-lvl-set', 'Handles ', lv.settings.charAt(0).toLowerCase() + lv.settings.slice(1), '.') : null,
      def.perDisplay ? h('p.px-meta', 'Rated separately on small and larger screens; this is your level on ' + (display() === 'small' ? 'small' : 'larger') + ' screens.') : null);
  }

  // v1.3 (the owner, 28 Nov): how a Path stage relates to the level, under the Path row of the exercise page. A stage is a
  // tenth of the exercise's range, practised on its own; it passes at about N in 10 right, N from the gate Path applies
  // to this player (E.path.gateOf, review L7: once the stage has answers, the moving average of each answered item's own
  // g + (1 − g)·0.80; before that gateT, at the exercise's usual guessing rate), so a stage can run ahead of the level.
  function gateWords(def, rec) {
    var g = null, ps = rec && rec.path && typeof rec.path === 'object' ? rec.path[def.id] : null;
    try { g = E().path.gateOf(def, ps && typeof ps === 'object' ? ps : null); } catch (e) { g = null; }
    if (!isNum(g)) return null;
    var n = g * 10, r = Math.round(n);
    return Math.abs(n - r) < 0.05 ? String(r) : String(U.round(n, 1));
  }
  function pathNote(def, rec) {
    var n = gateWords(def, rec);
    if (!n) return null;
    return h('p.px-meta.px-path-note', { 'data-path-note': '' }, 'A Path stage is a tenth of ' + def.short + '’s range. It passes at about ' + n +
      ' in 10 right while you practise that stage alone, so your stage can run ahead of your level.');
  }

  function pathInfo(rec, def) {
    var ps = rec.path && rec.path[def.id];
    var stage = ps && isNum(ps.stage) ? ps.stage : 1, passed = ps && ps.passed ? Object.keys(ps.passed).length : 0;
    return { stage: stage, passed: passed, started: !!(ps && ps.items > 0) };
  }

  function stateTags(def, lv, why, due) {
    var out = [];
    if (why === 'coming soon') out.push({ text: 'coming soon', kind: null });
    else if (why) out.push({ text: 'not available here', kind: 'warn' });
    if (!lv.n && NEW_IN[def.id] && !why) out.push({ text: 'new in ' + NEW_IN[def.id], kind: null });
    if (lv.n && due && due.due) out.push({ text: 'review due', kind: null });
    var mix = PX.ui.trainmix && PX.ui.trainmix.tagOf ? PX.ui.trainmix.tagOf(def) : null; // v1.3: switched off in "Your Train mix"
    if (mix) out.push(mix);
    return out;
  }

  function factsList(rows) {
    return h('dl.px-facts', rows.filter(Boolean).map(function (r) { return h('div', h('dt', r[0]), h('dd', r[1])); }));
  }

  /* ---------- the Library ---------- */

  function card(def, rec, now) {
    var e = entry(def.id), lv = level(rec, def, now), why = unavailable(def), pi = pathInfo(rec, def);
    var due = null;
    try { due = E().schedule.due(rec, def, now); } catch (err) { due = null; }
    var name = h('button.px-excard-name', { type: 'button', 'data-go': 'exercise/' + def.id }, e.name);
    var practise = ui.button('Practise', { kind: 'secondary', small: true, onClick: function () { practiseSheet(def, PX.core.store.state, Date.now()); } });
    practise.setAttribute('data-card', 'practise');
    var how = ui.button('How to play', { kind: 'ghost', small: true, onClick: function () { howTo(def); } });
    how.setAttribute('data-card', 'howto');
    var more = ui.button('Details', { kind: 'ghost', small: true, go: 'exercise/' + def.id });
    return h('article', { class: ['px-panel', 'px-excard'], 'data-ex': def.id, 'data-state': why === 'coming soon' ? 'soon' : why ? 'off' : 'ready' },
      h('div.px-excard-head', PX.ui.kit.spec([e.code, e.kind, e.abilities.join(' ')]), h('span.px-excard-tags', tagEls(def, stateTags(def, lv, why, due), def.pat === true))),
      h('h2.px-excard-title', name, NAME_TAIL[def.id] ? h('span.px-excard-tail', ' · ' + NAME_TAIL[def.id]) : null),
      e.blurb ? h('p.px-excard-blurb', e.blurb) : null,
      CARD_NOTE[def.id] ? h('p.px-meta.px-excard-note', CARD_NOTE[def.id]) : null,
      levelBlock(def, lv),
      factsList([
        ['Path', 'stage ' + pi.stage + ' of 10' + (pi.passed ? ', ' + pi.passed + ' passed' : '')],
        lv.n ? ['Answers', String(lv.n) + ', last ' + ago(lv.last, now)] : null,
        PX.ui.elite && PX.ui.elite.cardRow ? PX.ui.elite.cardRow(def) : null, // 1.4
      ]),
      h('div.px-excard-actions', practise, how, more));
  }

  function renderLibrary(host) {
    var rec = PX.core.store.state, now = Date.now(), list = defs();
    var main = list.filter(function (d) { return d.pat !== true; }), pat = list.filter(function (d) { return d.pat === true; });
    var started = list.filter(function (d) { return level(rec, d, now).n > 0; }).length;
    var checkTasks = probes(); // v1.3: the Spatial Check tasks a player may practise
    var practisedN = checkTasks.filter(function (d) { return isPractised(rec, d.id); }).length; // named in the line when any
    host.appendChild(h('div.px-screen-head',
      h('p.px-screen-meta', list.length + ' training exercises · ' + (started ? started + ' started' : 'none started yet') +
        (practisedN ? ' · ' + practisedN + (practisedN === 1 ? ' check task' : ' check tasks') + ' practised' : '')),
      h('h1', 'Library'),
      h('p.px-lead', 'Every exercise with your level, the bet it makes, how to play it and the ways to practise it. The tasks your Spatial Check measures come last: check-only unless you choose to practise one.')));
    // round 9: Jump to and the way down to the DAT-style formats come first, on the first screen of a small phone too
    host.appendChild(jumpTo(main, pat, host, checkTasks));
    var box = PX.ui.share && PX.ui.share.challenge ? PX.ui.share.challenge.box({ className: 'px-panel px-lib-challenge' }) : null;
    if (box) host.appendChild(box);
    var grid = h('div.px-excards', { 'data-group': 'main' });
    main.forEach(function (def) { grid.appendChild(card(def, rec, now)); });
    host.appendChild(grid);
    if (pat.length) host.appendChild(patGroup(pat, rec, now));
    if (checkTasks.length) host.appendChild(probeGroup(checkTasks, rec, now));
    if (!started) {
      host.appendChild(h('p.px-lib-foot', 'New here? Today’s session picks three exercises for you. ',
        ui.button('Go to Today', { kind: 'ghost', small: true, go: 'home' })));
    }
  }

  // "Jump to": one select that scrolls to an exercise's card (the cards are tall on phones, and a
  // fresh-player test needed several scrolls to find one). A button-free control: no hash links,
  // which would navigate a sandboxed preview away; focus moves to the card's name.
  function jumpTo(main, pat, host, checkTasks) {
    var opt = function (d) { return h('option', { value: d.id }, entry(d.id).code + ' · ' + entry(d.id).name); };
    var kids = [h('option', { value: '' }, 'Choose an exercise…')].concat(main.map(opt));
    if (pat.length) kids.push(h('optgroup', { label: 'DAT-style formats' }, pat.map(opt)));
    if (checkTasks && checkTasks.length) kids.push(h('optgroup', { label: 'Spatial Check tasks' }, checkTasks.map(function (d) { return h('option', { value: d.id }, d.code + ' · ' + d.name); }))); // v1.3
    var sel = h('select.px-select', { id: 'px-lib-jump', 'data-lib': 'jump' }, kids);
    function goTo(el, focusEl) {
      if (!el) return;
      try { el.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (e) { el.scrollIntoView(); }
      if (focusEl) { try { focusEl.focus({ preventScroll: true }); } catch (e2) { focusEl.focus(); } }
    }
    sel.addEventListener('change', function () {
      var id = sel.value, el = id ? host.querySelector('.px-excard[data-ex="' + id + '"], .px-probecard[data-ex="' + id + '"]') : null;
      sel.value = '';
      if (el) goTo(el, el.querySelector('.px-excard-name'));
    });
    // round 9 (DAT-style fresh run at 390 px: about 35 actions to find Openings): a second way down, to the DAT-style
    // group, whose head says they are opt-in and holds their switch
    var toPat = null;
    if (pat.length) {
      toPat = ui.button('DAT-style formats: opt-in ↓', { kind: 'secondary', small: true, ariaLabel: 'DAT-style formats: opt-in, further down the page', onClick: function () {
        var g = host.querySelector('.px-lib-group[data-group="pat"]');
        goTo(g, g && g.querySelector('h2'));
      } });
      toPat.setAttribute('data-lib', 'to-pat');
    }
    // v1.3 (fresh-player run: Steer and Routes sat 21st and 23rd of 23 cards): what is new in this version, one tap
    // away; the row lists the running version's NEW_IN and NEW_PARTS only, so it empties itself in the next one
    var ver = String(PX.version || '').split('.').slice(0, 2).join('.');
    var toCard = function (id) { return function () { var el = host.querySelector('.px-excard[data-ex="' + id + '"]'); goTo(el, el && el.querySelector('.px-excard-name')); }; };
    var fresh = main.filter(function (d) { return NEW_IN[d.id] === ver; }).map(function (d) { return { id: d.id, label: entry(d.id).name, say: 'go to its card', to: d.id }; })
      .concat((NEW_PARTS[ver] || []).filter(function (x) { return (!x.to || PX.ex.get(x.to)) && (!x.when || x.when()); }));
    var newRow = fresh.length ? h('div.px-lib-new', h('span.px-lib-new-label', 'New in ' + ver + ':'), fresh.map(function (x) {
      var b = ui.button(x.label, { kind: 'ghost', small: true, ariaLabel: x.label + ', new in ' + ver + ': ' + x.say, go: x.go, onClick: x.to ? toCard(x.to) : null });
      b.setAttribute('data-lib', 'new-' + x.id);
      return b;
    })) : null;
    return h('div.px-lib-jump', h('label', { for: 'px-lib-jump' }, 'Jump to'), sel, toPat, newRow);
  }

  /* ---------- the DAT-style formats (v1.1 PLAN M5; R3 §6, §8.0, §9) ---------- */

  // How long a Section is here, from the engine (parts missing in this build shorten it).
  function sectionText() {
    var S = E().section;
    if (!S || typeof S.shape !== 'function') return null;
    var o = { can: function (d) { return !unavailable(d); } }; // as the Section screen counts them
    var mini = S.shape('mini', o), full = S.shape('full', o);
    if (!mini.items) return null;
    return { mini: mini, full: full, text: 'a mini section of ' + mini.items + ' items in ' + S.fmtMinutes(mini.budgetMs) + ', or a full one of ' + full.items + ' items in ' + S.fmtMinutes(full.budgetMs) };
  }

  function patGroup(list, rec, now) {
    var O = PX.ui.overlap, K = PX.ui.kit, store = PX.core.store;
    var panel = h('div.px-panel.px-lib-pat');
    // round 9 (DAT-style fresh run): the group's head says in one line that the formats are opt-in, with the switch
    var sw = O ? K.toggle({
      key: 'patFocus', label: 'DAT-style focus', checked: rec.settings.patFocus === true,
      hint: 'On: these formats join Train and Today’s plan (Your Train mix, in Settings, can leave any of them out). Off: they stay here, in Free play and in Section practice.',
      onChange: function (on) {
        O.setFocus(store.state, on, Date.now());
        store.save();
        PX.bus.emit('settings', { key: 'patFocus', value: !!on });
      },
    }) : null;
    var st = sectionText();
    if (st) {
      var go = function (size) {
        var b = ui.button(size === 'mini' ? 'Mini section' : 'Full section', { kind: size === 'mini' ? 'primary' : 'secondary', small: true, go: 'section?size=' + size });
        b.setAttribute('data-section-start', size);
        return b;
      };
      panel.appendChild(h('div.px-lib-section', { 'data-lib': 'section' },
        h('h3', 'Section practice'),
        h('p', 'Under test conditions: every part’s instructions first, then the parts in the test’s order against one clock, with Back, Next, Mark and Strike: ' + st.text + '. Items come from each format’s test-range settings only. No feedback until a review at the end, with a show-me for every item; your levels do not change.'),
        h('div.px-data-row', go('mini'), go('full'))));
    }
    panel.appendChild(h('p.px-lib-pat-use', 'These formats appear in the Perceptual Ability Test of the Dental Admission Test. ',
      h('span.px-limit', 'Practice on a format usually raises scores on that format; Parallax has not measured any effect on DAT scores.')));
    if (O) panel.appendChild(h('p.px-meta.px-overlap-legal', O.ADA));
    var grid = h('div.px-excards', { 'data-group': 'pat' });
    list.forEach(function (def) { grid.appendChild(card(def, rec, now)); });
    return h('section.px-lib-group', { 'data-group': 'pat', 'aria-labelledby': 'px-lib-pat-h' },
      h('div.px-lib-group-head',
        h('h2', { id: 'px-lib-pat-h', tabindex: '-1' }, 'DAT-style formats'),
        sw ? h('p.px-lib-optin', { 'data-lib': 'optin' }, 'Opt-in: switch the DAT-style focus on to add them to Train and Today’s plan.') : null,
        sw,
        h('p.px-lead', 'Practice in the six question formats of the Perceptual Ability Test (PAT) of the Dental Admission Test (DAT®): lettered answers, plain line drawings, and a tag on each level that says where its features sit against the test’s documented format. Every item is generated by Parallax.')),
      panel, grid);
  }

  /* ---------- the Spatial Check tasks (v1.3 part 1, B1; DECISIONS 1 Dec; PLAN-v1.3) ----------
     The probes a player may practise (config measure.practise, in its ladder order) get cards here and pages of their
     own. Check-only by default: the first Practise tap shows a warning that names the cost before anything starts;
     confirmed, PX.engine.assess.practise marks the task practised for good and its practice opens (mode probe);
     declined, nothing is stored. Word Links, the word task that measures familiarity with testing, stays check-only. */

  // What each check task is, in a few words (the spec line under its code)
  var PROBE_KIND = {
    otherway: 'Trained skills, the other way round', cubematch: 'Turning cubes with symbols', viewmatch: 'Perspective taking',
    patterns: 'Visual memory', mechanisms: 'Gears, belts and pulleys', motiongraphs: 'Motion, strobe pictures and graphs',
    level: 'Water levels and plumb lines', wordlinks: 'Word analogies',
  };
  // The kinds of a check task of several kinds (def.cycle 'variant'), as How to play and the page name them
  var KIND_NAMES = {
    otherway: { turn: 'Turn a figure', foldback: 'Unfold a sheet', cutback: 'Find a cut', netback: 'Fold a net', viewfrom: 'Name a side', whereami: 'Find your place on a map' },
    motiongraphs: { pos: 'Position graphs', vel: 'Speed graphs', strobe: 'Pictures from a graph', frame: 'Seen from a moving bus' },
  };
  function kindName(def, v) {
    var m = def && KIND_NAMES[def.id];
    return m && hasOwn.call(m, v) ? m[v] : variantName(def, v);
  }
  // Its place on the Check's ladder (config measure.rungs; Level is optional and reported alone)
  var RUNG_SHORT = { near: 'near rung', mid: 'mid rung', far: 'far rung', alone: 'optional, reported alone', control: 'the control' };
  var RUNG_LONG = {
    near: 'Near rung: the trained skills, run backwards.', mid: 'Mid rung: other spatial tasks.', far: 'Far rung: motion and mechanisms, furthest from the training.',
    alone: 'Optional: a full check gives it when asked, and reports it on its own, never in the combined result.',
    control: 'The control: a word task that spatial training should leave alone, so it tells familiarity with testing apart from a real change.',
  };
  function A() { return E().assess; }
  function practisable(id) { try { return !!(A() && A().practisable(id)); } catch (e) { return false; } }
  function isPractised(rec, id) { try { return !!(A() && A().isPractised(rec, id)); } catch (e) { return false; } }
  function probes() {
    var list = E().config.measure && Array.isArray(E().config.measure.practise) ? E().config.measure.practise : [];
    return list.map(function (id) { return PX.ex.get(id); }).filter(function (d) { return !!d && d.role === 'probe' && practisable(d.id); });
  }
  function rungOf(id) {
    var M = E().config.measure || {}, R = M.rungs || {}, out = null;
    Object.keys(R).forEach(function (r) { if ((R[r] || []).indexOf(id) >= 0) out = r; });
    if (!out && (M.alone || []).indexOf(id) >= 0) out = 'alone';
    if (!out && id === M.control) out = 'control';
    return out;
  }
  function markedAt(rec, id) { var m = rec && rec.practised && rec.practised[id]; return m && isNum(m.at) ? m.at : null; }

  // The warning before a check task's first practice, then the practice. → the modal's close, or null when the
  // practice starts at once (the task is practised already) or cannot run here.
  function practiseProbe(def) {
    if (!def || def.role !== 'probe' || !practisable(def.id)) return null;
    var why = unavailable(def);
    if (why) { explain(def, why); return null; }
    if (isPractised(PX.core.store.state, def.id)) { start(def, { mode: 'probe', exId: def.id }); return null; }
    var name = def.name;
    var close = ui.modal({
      title: 'Practise ' + name + '?', className: 'px-probe-warn',
      body: [
        h('p', 'The Spatial Check measures carry-over on tasks you have not practised.'),
        h('p', 'Once you practise ' + name + ', your Check stops counting it, because any gain on it could just be practice. Your other check tasks keep counting.'),
        h('p', h('b', 'This cannot be undone.')),
      ],
      actions: [
        { label: 'Keep it check-only', kind: 'secondary', value: 'keep', autofocus: true, className: 'px-probe-keep' },
        { label: 'Practise anyway', kind: 'danger', value: 'practise', className: 'px-probe-go' },
      ],
      onClose: function (v) {
        if (v !== 'practise') return; // kept check-only (or closed): nothing is stored
        var S = PX.core.store;
        try { A().practise(S.state, def.id, Date.now()); } catch (e) { if (window.console) console.error('PX.ui.library: marking the task failed', e); return; }
        try { S.save(); S.flush(); } catch (e) { /* the debounced save writes it */ }
        PX.bus.emit('practised', { exId: def.id });
        start(def, { mode: 'probe', exId: def.id });
      },
    });
    if (close && close.el) close.el.setAttribute('data-probe-warning', def.id);
    return close;
  }

  function probeTags(def, rec, why) {
    var out = [];
    if (why === 'coming soon') out.push({ text: 'coming soon', kind: null });
    else if (why) out.push({ text: 'not available here', kind: 'warn' });
    out.push(isPractised(rec, def.id) ? { text: 'practised', kind: 'signal' } : { text: 'check-only', kind: null });
    return out;
  }
  function probeLevel(def, rec, lv, big) {
    if (isPractised(rec, def.id)) return levelBlock(def, lv, big);
    return h('div.px-lvl.is-empty', h('p.px-lvl-empty', 'No level: check-only so far. Practice gives it a level of its own.'));
  }

  function probeCard(def, rec, now) {
    var e = entry(def.id), lv = level(rec, def, now), why = unavailable(def), L = PX.ex.learn(def.id), r = rungOf(def.id);
    var name = h('button.px-excard-name', { type: 'button', 'data-go': 'exercise/' + def.id }, def.name);
    var practise = ui.button('Practise', { kind: 'secondary', small: true, onClick: function () { practiseProbe(def); } });
    practise.setAttribute('data-card', 'practise');
    var how = ui.button('How to play', { kind: 'ghost', small: true, onClick: function () { howTo(def); } });
    how.setAttribute('data-card', 'howto');
    var more = ui.button('Details', { kind: 'ghost', small: true, go: 'exercise/' + def.id });
    // (its own class: the Library's .px-excard cards are its training exercises, which the tests count)
    return h('article', { class: ['px-panel', 'px-probecard'], 'data-ex': def.id, 'data-probe': isPractised(rec, def.id) ? 'practised' : 'check-only', 'data-state': why === 'coming soon' ? 'soon' : why ? 'off' : 'ready' },
      h('div.px-excard-head', PX.ui.kit.spec([e.code, PROBE_KIND[def.id] || e.kind, e.abilities.join(' ')]), h('span.px-excard-tags', tagEls(def, probeTags(def, rec, why), true))),
      h('h2.px-excard-title', name),
      L && L.goal ? h('p.px-excard-blurb', L.goal) : null,
      probeLevel(def, rec, lv),
      factsList([
        r ? ['In the Check', RUNG_SHORT[r] || r] : null,
        lv.n ? ['Answers', String(lv.n) + ', last ' + ago(lv.last, now)] : null,
      ]),
      h('div.px-excard-actions', practise, how, more));
  }

  function probeGroup(list, rec, now) {
    var grid = h('div.px-excards', { 'data-group': 'probe' });
    list.forEach(function (def) { grid.appendChild(probeCard(def, rec, now)); });
    var wl = PX.ex.get(E().config.measure ? E().config.measure.control : 'wordlinks');
    return h('section.px-lib-group', { 'data-group': 'probe', 'aria-labelledby': 'px-lib-probe-h' },
      h('div.px-lib-group-head',
        h('h2', { id: 'px-lib-probe-h', tabindex: '-1' }, 'Spatial Check tasks'),
        h('p.px-lib-optin', { 'data-lib': 'check-only' }, 'Check-only by default: the Spatial Check measures carry-over on tasks you have not practised, so practising one takes it out of that result for good.'),
        h('p.px-lead', 'The short tasks of your Spatial Check. Each has a page with How to play, and you can practise any of them; the first Practise tap says what that changes before anything starts.' +
          (wl ? ' ' + wl.name + ', the word task, stays check-only: it measures familiarity with testing.' : ''))),
      grid);
  }

  // A check task's page (route exercise/<id>): what it is, its level once practised, Practise (the warning first), How to
  // play and what changes as it gets harder. Word Links, the control, has a page with no Practise.
  function renderProbe(host, def) {
    var rec = PX.core.store.state, now = Date.now(), e = entry(def.id), L = PX.ex.learn(def.id), why = unavailable(def);
    var can = practisable(def.id), marked = can && isPractised(rec, def.id), lv = level(rec, def, now), r = rungOf(def.id), name = def.name;
    var tags = can ? probeTags(def, rec, why) : [{ text: 'check-only', kind: null }];
    host.appendChild(h('div.px-screen-head.px-ex-head',
      h('p.px-screen-meta', PX.ui.kit.spec([e.code, PROBE_KIND[def.id] || e.kind, e.abilities.join(' ')])),
      h('h1', def.name, ' ', h('span.px-ex-tags', tagEls(def, tags))),
      h('p.px-lead', (L && L.goal) || '')));
    var at = markedAt(rec, def.id);
    var note = marked ? 'You practise ' + name + (at ? ' (since ' + U.fmtDate(at, 'long') + ')' : '') + ': your Spatial Check still gives its items and reports it apart, outside the carry-over result. Your other check tasks keep counting.'
      : can ? 'Check-only so far: your Spatial Check uses ' + name + ' to measure whether your training carries over to tasks you have not practised. You can practise it here; the first time, a warning says what that changes.'
        : name + ' stays check-only: it is the word task that measures familiarity with testing, so the Spatial Check needs it untrained.';
    host.appendChild(h('p.px-notice.px-ex-note', { 'data-note': marked ? 'practised' : 'check-only' }, PX.ui.kit.icon('about'), h('span', note)));
    if (why) host.appendChild(h('p.px-notice.px-notice--warn.px-ex-note', PX.ui.kit.icon('warn'), h('span', why === 'coming soon' ? 'This task is coming soon.' : why)));
    if (can) {
      var top = h('div.px-ex-top');
      top.appendChild(section('Your level', [
        probeLevel(def, rec, lv, true),
        factsList([['Answers', lv.n ? lv.n + ', last ' + ago(lv.last, now) : 'none yet']]),
      ], { 'data-section': 'level' }));
      var go = ui.button(marked ? 'Practise ' + name : 'Practise', { kind: 'primary', onClick: function () { practiseProbe(def); } });
      go.setAttribute('data-ex-action', 'practise');
      var again = marked ? ui.button('Watch, Try, Go again', { kind: 'ghost', onClick: function () { watch(def); } }) : null;
      if (again) again.setAttribute('data-ex-action', 'watch');
      top.appendChild(section('Practise', [
        h('p', 'Rated practice with feedback and See solution, like a training exercise: its worked example, a short Try at the easiest level, then items at the edge of your level on this task.'),
        h('div.px-data-row', go, again),
      ], { 'data-section': 'practise' }));
      host.appendChild(top);
    }
    var howBtn = ui.button('How to play', { kind: 'ghost', onClick: function () { howTo(def); } });
    howBtn.setAttribute('data-ex-action', 'howto');
    var howKids = [h('div.px-data-row', howBtn)];
    if (L && Array.isArray(L.brief)) L.brief.forEach(function (t) { if (typeof t === 'string') howKids.push(h('p', t)); });
    if (L && L.parts && L.parts.length) howKids.push(h('dl.px-parts', L.parts.map(function (p) { return h('div', h('dt', p.label), h('dd', p.text)); })));
    if (L && L.kinds && Array.isArray(def.variants)) {
      howKids.push(h('dl.px-parts', { 'data-kinds': '' }, def.variants.filter(function (v) { return typeof L.kinds[v] === 'string'; }).map(function (v) {
        return h('div', h('dt', kindName(def, v)), h('dd', L.kinds[v]));
      })));
    }
    host.appendChild(section('How to play', howKids, { 'data-section': 'howto' }));
    if (r) {
      host.appendChild(section('In the Spatial Check', [
        h('p', (RUNG_LONG[r] || r) + (r === 'alone' || r === 'control' ? '' : ' The meter and the combined result read every task on the ladder that you have not practised.')),
        can ? h('p.px-meta', 'Practising a task takes it out of the carry-over result for good; the Check still gives its items and reports it apart.') : null,
      ], { 'data-section': 'check' }));
    }
    var rows = def.dims.map(function (d) {
      var vals = d.levels.map(function (v) { return valueText(d, v); });
      return h('div', h('dt', d.label), h('dd', vals.length > 8 ? vals[0] + ' to ' + vals[vals.length - 1] + ' (' + vals.length + ' steps)' : vals.join(', ')));
    });
    host.appendChild(section('What changes as you go up', [
      h('p.px-muted.px-ex-intro', 'Items get harder along these settings' + (can ? '. Once you practise it, your level is placed on this task’s own range: level 1 is its easiest item, level 100 its hardest.' : '.')),
      h('dl.px-facts.px-facts--dims', rows),
      Array.isArray(def.variants) && def.variants.length > 1 ? h('p.px-meta', 'Kinds of question: ' + def.variants.map(function (v) { return kindName(def, v).toLowerCase(); }).join(', ') + '.') : null,
    ], { 'data-section': 'settings' }));
  }

  /* ---------- one exercise ---------- */

  var LIMIT = 'Practice improves the practised task and often similar spatial tests. Effects on grades, work, sport or IQ have not been shown.';
  var STRAT_KIND = { imagery: 'picture it', analytic: 'reason it out', switch: 'switch between them' };

  function section(title, kids, attrs) {
    var p = PX.ui.kit.panel({ title: title, className: 'px-ex-section' });
    if (attrs) for (var k in attrs) if (hasOwn.call(attrs, k)) p.el.setAttribute(k, attrs[k]);
    [].concat(kids).forEach(function (k) { if (k) p.body.appendChild(k); });
    return p.el;
  }

  function strategyCards(L) {
    var list = (L && L.strategies) || [];
    if (!list.length) return null;
    return h('div.px-strats', list.map(function (s) {
      return h('article.px-strat', { 'data-strategy': s.id },
        h('p.px-strat-kind', STRAT_KIND[s.id] || s.id),
        h('h3', s.title),
        s.text ? h('p', s.text) : null,
        s.steps && s.steps.length ? h('ol.px-strat-steps', s.steps.map(function (t) { return h('li', t); })) : null,
        s.when ? h('p.px-strat-when', h('b', 'When: '), s.when) : null);
    }));
  }

  // v1.2 wave 2 (CONTRACT-v1.2 R): lines other modules add to the page's first section (the bet, the
  // settings handled per dimension, the last plateau change), by their order.
  function exerciseLines(def, rec, now) {
    var Hk = PX.ui.hooks, res = [];
    if (!Hk) return [];
    try { res = Hk.collect('exercise:lines', { def: def, rec: rec, now: now, where: 'page' }); } catch (e) { if (window.console) console.error('PX.ui.library: exercise:lines failed', e); return []; }
    return res.map(function (x, i) {
      var el = x && x.nodeType === 1 ? x : x && x.el && x.el.nodeType === 1 ? x.el : null;
      return el ? { el: el, order: x && typeof x.order === 'number' && isFinite(x.order) ? x.order : 50, i: i } : null;
    }).filter(Boolean).sort(function (a, b) { return a.order - b.order || a.i - b.i; }).map(function (x) { return x.el; });
  }

  function renderExercise(host, route) {
    var def = PX.ex.get(route.arg);
    var rec = PX.core.store.state, now = Date.now();
    host.appendChild(h('p.px-back', ui.button('Library', { kind: 'ghost', small: true, go: 'library', ariaLabel: 'Library: back to the list' })));
    // v1.3: a Spatial Check task has a page (practisable ones and Word Links, the control); a Lab check has none
    if (def && def.role === 'probe' && (practisable(def.id) || def.id === (E().config.measure && E().config.measure.control))) { renderProbe(host, def); return; }
    if (!def || def.role !== 'train') {
      host.appendChild(h('div.px-screen-head', h('h1', 'Exercise not found'),
        h('p.px-lead', def ? def.short + ' is a Lab check: it is never practised and shows no results, so it has no page here. The Lab explains it.' : 'There is no exercise called “' + route.arg + '” in this version.')));
      return;
    }
    var e = entry(def.id), L = PX.ex.learn(def.id), lv = level(rec, def, now), why = unavailable(def), pi = pathInfo(rec, def);
    var best = rec.ex && rec.ex[def.id] && rec.ex[def.id].best && rec.ex[def.id].best.block;
    host.appendChild(h('div.px-screen-head.px-ex-head',
      h('p.px-screen-meta', PX.ui.kit.spec([e.code, e.kind, e.abilities.join(' ')])),
      h('h1', e.name, NAME_TAIL[def.id] ? h('span.px-ex-tail', ' · ' + NAME_TAIL[def.id]) : null, ' ', h('span.px-ex-tags', tagEls(def, stateTags(def, lv, why, null)))),
      h('p.px-lead', (L && L.goal) || e.blurb)));
    if (def.practice === 'attention') host.appendChild(h('p.px-notice.px-ex-note', PX.ui.kit.icon('about'), h('span', 'Track is attention practice: following several moving objects at once draws on attention and working memory more than on visuospatial ability. Its bet, and the evidence so far, are below.')));
    if (def.practice === 'perception' && L && L.labelLine) host.appendChild(h('p.px-notice.px-ex-note', PX.ui.kit.icon('about'), h('span', L.labelLine)));
    // O43: one plain line here; the research terms wait below How to play, after the rule
    if (experimental(def)) host.appendChild(h('p.px-notice.px-ex-note', { 'data-note': 'experimental' }, PX.ui.kit.icon('about'),
      h('span', def.short + ' is experimental: its items are new and still being tested.' + (EXPERIMENTAL[def.id] ? ' More under “About this exercise” below.' : ''))));
    var adaBelow = !!(L && typeof L.bridge === 'string' && /American Dental Association/.test(L.bridge)); // the bridge carries the ADA line
    var ov = PX.ui.overlap ? PX.ui.overlap.noteNode(def.id, 'px-notice px-ex-note', { legal: !adaBelow }) : null;
    if (ov) host.appendChild(ov);
    if (why) host.appendChild(h('p.px-notice.px-notice--warn.px-ex-note', PX.ui.kit.icon('warn'), h('span', why === 'coming soon' ? 'This exercise is coming soon: its screen is still being built. Your level and its settings below are already kept.' : why)));

    var top = h('div.px-ex-top');
    // 1.4 (docs/dev/v1.4/ELITE.md): the "Elite levels" switch right under the level it extends (js/ui/elite.js; fix
    // round 2: at the foot of Practise a fresh player on a phone never found it)
    var lvPanel = section('Your level', [
      levelBlock(def, lv, true),
      PX.ui.elite ? PX.ui.elite.pageSwitch(def) : null,
      factsList([
        ['Path', 'stage ' + pi.stage + ' of 10' + (pi.passed ? ', ' + pi.passed + (pi.passed === 1 ? ' stage passed' : ' stages passed') : '')],
      ]),
      pathNote(def, rec),
      factsList([
        ['Answers', lv.n ? lv.n + ', last ' + ago(lv.last, now) : 'none yet'],
        // 1.4: a best past 100 says it was elite, also once the switch is off and the bar ends at 100 (RV-code-1.4 L6)
        best ? ['Best whole block', (best.level > 100.5 ? 'elite ' : '') + levelText(best.level) + ' (' + Math.round(best.acc * 10) + ' of 10 right' + (best.items ? '; its items, while your level settled' : '') + '), ' + U.fmtDate(best.at, 'long')] : null,
      ]),
      lv.n ? h('div.px-data-row', ui.button('Learning curve', { kind: 'ghost', small: true, go: 'progress?ex=' + def.id }), ui.button('Trials in the Log', { kind: 'ghost', small: true, go: 'log?ex=' + def.id })) : null,
    ].concat(exerciseLines(def, rec, now)), { 'data-section': 'level' });
    // v1.3 (docs/dev/v1.3/MIX.md): the "In your Train mix" switch under the ways to practise (js/ui/trainmix.js)
    var prPanel = section('Practise', [optionList(def, rec, now), PX.ui.trainmix ? PX.ui.trainmix.pageSwitch(def) : null], { 'data-section': 'practise' });
    top.appendChild(lvPanel);
    top.appendChild(prPanel);
    host.appendChild(top);

    var howKids = [];
    var watchBtn = ui.button('Watch, Try, Go', { kind: 'primary', onClick: function () { watch(def); } });
    watchBtn.setAttribute('data-ex-action', 'watch');
    var howBtn = ui.button('How to play', { kind: 'ghost', onClick: function () { howTo(def); } });
    howBtn.setAttribute('data-ex-action', 'howto');
    howKids.push(h('div.px-data-row', watchBtn, howBtn));
    if (L && L.parts && L.parts.length) {
      howKids.push(h('dl.px-parts', L.parts.map(function (p) {
        return h('div', h('dt', p.label, p.variant && !sameName(def, p) ? h('span.px-meta', ' · ' + variantName(def, p.variant)) : null), h('dd', p.text));
      })));
    } else if (!L) howKids.push(h('p.px-meta', 'How to play arrives with the exercise.'));
    host.appendChild(section('How to play', howKids, { 'data-section': 'howto' }));
    if (experimental(def) && EXPERIMENTAL[def.id]) host.appendChild(section('About this exercise', [h('p', EXPERIMENTAL[def.id])], { 'data-section': 'experimental' }));

    var strats = strategyCards(L);
    if (strats) host.appendChild(section('Strategies', [h('p.px-muted.px-ex-intro', 'Two ways to solve the same item: one pictures it, one reasons it out. On rotation tasks, people who switch between strategies tend to score higher; try both here, and the check-ins that ask which one you used help find out where else that holds.'), strats], { 'data-section': 'strategies' }));

    if (L && L.bridge) {
      var lim = /not been shown|not been studied|not been tested|little or no|not established/i.test(L.bridge) ? null : h('p.px-limit', LIMIT);
      host.appendChild(section(def.practice === 'attention' || def.practice === 'perception' ? 'Where this skill is used' : 'Where spatial thinking is used', [h('p', L.bridge), lim], { 'data-section': 'bridge' }));
    }
    if (L && L.offscreen) {
      var o = L.offscreen;
      host.appendChild(section('Off-screen challenge', [
        h('h3.px-off-title', o.title),
        o.text ? h('p', o.text) : null,
        o.steps && o.steps.length ? h('ol.px-off-steps', o.steps.map(function (t) { return h('li', t); })) : null,
        o.note ? h('p.px-meta', o.note) : null,
      ], { 'data-section': 'offscreen' }));
    }

    // What changes as the level rises: the settings and the formats
    var rows = def.dims.map(function (d) {
      var vals = d.levels.map(function (v) { return valueText(d, v); });
      return h('div', h('dt', d.label), h('dd', vals.length > 8 ? vals[0] + ' to ' + vals[vals.length - 1] + ' (' + vals.length + ' steps)' : vals.join(', ')));
    });
    var fmts = def.variants ? h('ul.px-formats', def.variants.map(function (v) {
      var goal = formGoal(def, L, v);
      return h('li', h('b', cap(formName(def, v)) + (eliteOnly(def, v) ? ' (elite levels only)' : '')), goal ? h('span', goal) : null);
    })) : null;
    host.appendChild(section('What changes as you go up', [
      h('p.px-muted.px-ex-intro', 'Items get harder along these settings. Your level is placed on this exercise’s own range: level 1 is its easiest item, level 100 its hardest.'),
      h('dl.px-facts.px-facts--dims', rows),
      def.dims.some(function (d) { return /cw\/s/.test(d.unit || ''); }) ? h('p.px-meta', 'cw/s: widths of the box per second, Parallax’s own unit of speed.') : null,
      fmts ? h('p.px-setting-label', 'Formats') : null, fmts,
    ].concat(rangeBlock(def) || []), { 'data-section': 'settings' }));
  }

  PX.ui.exinfo = {
    defs: defs, entry: entry, display: display, level: level, settingsText: settingsText, paramsText: paramsText,
    variantName: variantName, formName: formName, eliteOnly: eliteOnly, valueText: valueText, dimText: dimText, unavailable: unavailable, explain: explain, start: start, // dimText(def, dim, value): '10 cubes', 'board turned 90°'… (Free play's labels)
    tags: tags, tagEls: tagEls, modeName: modeName, pct: pct, secs: secs, when: when, ago: ago,
    protocolsOf: protocolsOf, PROTOCOL_NAMES: PROTOCOL_NAMES, MODES: MODES, MODE_WHEN: MODE_WHEN, levelText: levelText, levelNum: levelNum,
    rangeName: rangeName, RANGE_NOTE: RANGE_NOTE, rangeBlock: rangeBlock, // v1.2 milestone 8 (CONTRACT-v1.2 W3)
    probes: probes, kindName: kindName, practiseProbe: practiseProbe, gateWords: gateWords, // v1.3 (part 1, B1)
  };
  PX.ui.library = { practiseSheet: practiseSheet, freePlay: freePlay, howTo: howTo, watch: watch, options: practiseOptions, practiseProbe: practiseProbe };
  PX.ui.screens = PX.ui.screens || {};
  PX.ui.screens.library = { title: 'Library', render: renderLibrary };
  PX.ui.screens.exercise = {
    title: function (route) { var d = route && PX.ex.get(route.arg); return d ? (d.role === 'probe' ? d.name : d.short) : 'Exercise'; },
    render: renderExercise,
  };
})(window.PX);
