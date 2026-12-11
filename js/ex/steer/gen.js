/* EX-21 Steer (experimental): generator, validator and scorer (ARCHITECTURE.md §5; EXERCISE-GUIDE.md §3–4; design:
   docs/research/v1.2/N1-reckon.md §4.3 and §6 #9, #14). Reckon's steering rung as an exercise of its own, with a
   rating of its own: steering to a target seen before moving is a different task from homing, and its bias runs the
   other way (Lappe et al. 2007; the lead's decision of 10 Dec 2026, DECISIONS).
   A flag stands on an empty plain for STEER.ms, STEER.d metres away (log-uniform) within ±STEER.b of straight ahead,
   inside the view's 70° field. Then it goes, and the player steers to where it stood (the pad, or ↑ ← →) under one
   velocity control law (a first-order lag with one time constant and a dead zone: Stavropoulos et al. 2022 found the
   biases follow the dynamics, so the law never changes within this rating) and stops with Here. Only the top forward
   speed changes from item to item (STEER.v, log-uniform; N1 §6 #9: vary the gain, keep the dynamics), so counting
   seconds cannot stand in for the ground's flow (Lakshminarasimhan et al. 2018: doubling the speed limits changed
   nothing). The ground is short-lived dots of the level's density (Reckon's third ground level, thinned), so no mark
   can be followed to the flag. Right: the stop within τ × the flag's distance.
   dims: ground (dense, medium, sparse dots: 0.6, 0.3, 0.15 per m²) × tolerance (τ 0.25, 0.2, 0.15, 0.1 of the flag's
   distance: tighter than a walk back's, since with the flags in one sector a fixed stop 3–4 m ahead finds 30 % or
   more of them at τ 0.35; at τ 0.25 about 15 % against chance + 10 = 18 %, tests/node/steer.test.mjs).
   Difficulty (hand-set; pooled exports refit it): base −2.45 (≈ 90 % right at θ = 0 against chance 8 %), ground 0.3
   per level, tolerance 0.9 per level (Reckon's step): a range of 3.3 logits (DECISIONS: no honest third dim).
   Item: { ex 'steer', params { ground, tolerance }, seed, answer 'position', experimental, frame 'start', key { x, z }
   (the flag in the start's frame: x right, z ahead; m), keyDeg (its bearing, deg clockwise of straight ahead, [0, 360)),
   distance (m), tolerance (share), tolDeg (the direction error that ends on the limit at the right distance),
   startHeading (deg), target { b (deg, + right), d (m), ms }, control { v (m/s), w (deg/s), tau (s), dead (share) },
   ground { seed, kind 'dots', density, size, life }, legs [], turns [], path [[0, 0]], heading, pathLength 0 }.
   Response: { x, z, path? }: where the player stopped, in the start's frame (path: points along the way, for show
   me). Scored like Reckon's walk back: value the signed direction error (deg, + clockwise), value2 the distance ratio
   (walked ÷ the flag's distance), detail { posErr, rel, dist, ratio, dir, signed, radial (m, + past the flag along
   the way to it), lateral (m, + right of the line to it) }.
   chance: 2·asin(τ)/360 (an upper bound: a guesser who knew the distance exactly).
   The maths is Homing's (PX.ex.get('homing').lib: only + − × ÷ and sqrt, so a seed gives the same item in every
   engine), read when an item is made: this file needs nothing else as it loads (def.requires: Reckon, whose view
   plays the items, and Homing, whose 3D kit that view uses). */
(function (PX) {
  'use strict';

  function H() {
    var d = PX.ex.get('homing');
    if (!d || !d.lib) throw new Error('Steer: Homing\'s gen.js (its maths) is not loaded');
    return d.lib;
  }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function within(x, lo, hi) { return isNum(x) && x >= lo - 1e-9 && x <= hi + 1e-9; }

  /* ------------------------------------------------------------ levels and constants */
  var GROUNDS = [
    { name: 'dense dots', density: 0.6 },   // Reckon's short-lived dots (its third ground level)
    { name: 'medium dots', density: 0.3 },
    { name: 'sparse dots', density: 0.15 },
  ];
  var DOTS = { kind: 'dots', size: [0.3, 0.5], life: [0.8, 1.4] }; // as Reckon's: they fade after about a second
  var TOL = [0.25, 0.2, 0.15, 0.1]; // share of the flag's distance
  // d: the flag's distance (m, log-uniform); b: its bearing (±deg); ms: how long it shows; v: the top forward speed
  // (m/s, log-uniform per item); w: the top turn rate (deg/s, fixed); tau: the lag's time constant (s); dead: the
  // pad's dead zone (share of a full deflection)
  var STEER = { d: [2, 8], b: 30, ms: 1000, v: [1.2, 2.4], w: 60, tau: 0.3, dead: 0.1 };
  var LN_D = 1.3862943611198906; // ln(8 / 2)
  var LN_V = 0.6931471805599453; // ln(2.4 / 1.2)
  var MODEL = { base: -2.45, ground: 0.3, tolerance: 0.9 };
  var HERE_MS = 1500; // the last metres slower, stopping and tapping Here
  // the ready moment before the flag (fresh-player run g9, 11 Dec: the flag came the instant the item did): the empty
  // plain with a cue to look ahead, timed from its painted frame; the flag keeps its full second after it
  var READY_MS = 700;

  // exp(y) with + − × ÷ only (a seed gives the same item in every engine): the series at y/16, squared four times
  function expDet(y) {
    var x = y / 16, s = 1, t = 1;
    for (var k = 1; k < 20; k++) { t = t * x / k; s += t; }
    s *= s; s *= s; s *= s; s *= s;
    return s;
  }
  function logUniform(r, lo, ln) { return lo * expDet(ln * r.float(0, 1)); }

  function clampInt(x, n) { x = Number.isInteger(x) ? x : 0; return x < 0 ? 0 : x >= n ? n - 1 : x; }
  function normParams(params) {
    var p = params || {};
    return { ground: clampInt(p.ground, GROUNDS.length), tolerance: clampInt(p.tolerance, TOL.length) };
  }
  function difficulty(params) {
    var p = normParams(params);
    return MODEL.base + MODEL.ground * p.ground + MODEL.tolerance * p.tolerance;
  }
  function chance(params) { return 2 * H().asind(TOL[normParams(params).tolerance]) / 360; }
  // the direction error that, at the right distance, ends on the limit (chord 2·d·sin(e/2) = τ·d)
  function tolDeg(tau) { return 2 * H().asind(tau / 2); }

  /* ------------------------------------------------------------ generator */
  // Every draw is valid (the flag in view, the control law fixed), so there are no retries and no fallback.
  function generate(rng, params) {
    var p = normParams(params), M = H(), rnd = M.rnd, tau = TOL[p.tolerance];
    var h0 = rnd(rng.float(0, 360), 100) % 360;
    var d = rnd(logUniform(rng, STEER.d[0], LN_D), 100);
    var b = rnd(rng.float(-STEER.b, STEER.b), 10);
    var v = rnd(logUniform(rng, STEER.v[0], LN_V), 100);
    var sc = M.sincos(b), g = rng.fork('ground');
    return {
      ex: 'steer', params: { ground: p.ground, tolerance: p.tolerance }, seed: rng.seed,
      answer: 'position', experimental: true, frame: 'start',
      key: { x: rnd(d * sc[0], 1000), z: rnd(d * sc[1], 1000) }, keyDeg: rnd(M.norm360(b), 100) % 360, distance: d,
      tolerance: tau, tolDeg: rnd(tolDeg(tau), 100), startHeading: h0,
      target: { b: b, d: d, ms: STEER.ms }, control: { v: v, w: STEER.w, tau: STEER.tau, dead: STEER.dead },
      ground: { seed: g.int(1, 2147483646), kind: DOTS.kind, density: GROUNDS[p.ground].density, size: DOTS.size.slice(), life: DOTS.life.slice() },
      legs: [], turns: [], path: [[0, 0]], heading: h0, pathLength: 0,
    };
  }

  /* ------------------------------------------------------------ validation */
  function check(item) {
    if (!item || typeof item !== 'object') return 'not an item';
    if (item.ex !== 'steer') return 'ex must be "steer"';
    var p = item.params;
    if (!p || !Number.isInteger(p.ground) || p.ground < 0 || p.ground >= GROUNDS.length || !Number.isInteger(p.tolerance) || p.tolerance < 0 || p.tolerance >= TOL.length) return 'params out of range';
    if (item.answer !== 'position' || item.frame !== 'start' || item.experimental !== true) return 'a steering item answers a position in the start\'s frame';
    var T = item.target, C = item.control, M = H();
    if (!T || !within(T.d, STEER.d[0], STEER.d[1]) || !within(T.b, -STEER.b, STEER.b) || T.ms !== STEER.ms) return 'the flag lies ' + STEER.d.join('–') + ' m away within ±' + STEER.b + '° (in view), shown ' + STEER.ms + ' ms';
    var sc = M.sincos(T.b);
    if (item.distance !== T.d || !item.key || Math.abs(item.key.x - T.d * sc[0]) > 0.003 || Math.abs(item.key.z - T.d * sc[1]) > 0.003 || M.adiff(item.keyDeg, T.b) > 0.02) return 'the key is the flag';
    if (!C || !within(C.v, STEER.v[0], STEER.v[1]) || C.w !== STEER.w || C.tau !== STEER.tau || C.dead !== STEER.dead) return 'the control law is the fixed one (' + STEER.w + '°/s, ' + STEER.tau + ' s, a ' + STEER.dead + ' dead zone) with a top speed of ' + STEER.v.join('–') + ' m/s';
    var tau = TOL[p.tolerance];
    if (item.tolerance !== tau || !isNum(item.tolDeg) || Math.abs(item.tolDeg - tolDeg(tau)) > 0.006) return 'tolerance does not match the level';
    if (!Array.isArray(item.legs) || item.legs.length || !Array.isArray(item.turns) || item.turns.length || !within(item.startHeading, 0, 359.99) || item.heading !== item.startHeading) return 'a steering item has no route';
    if (item.landmarks !== undefined || item.objects !== undefined) return 'nothing on the plain may mark a place';
    var g = item.ground;
    if (!g || g.kind !== DOTS.kind || g.density !== GROUNDS[p.ground].density || !Array.isArray(g.size) || g.size[0] !== DOTS.size[0] || g.size[1] !== DOTS.size[1]
      || !Array.isArray(g.life) || g.life[0] !== DOTS.life[0] || g.life[1] !== DOTS.life[1]) return 'the ground does not match the level';
    if (!Number.isInteger(g.seed) || g.seed < 1 || g.seed > 2147483646) return 'the ground needs its own seed';
    return true;
  }
  function validate(item) {
    try { return check(item); } catch (e) { return 'validate threw: ' + (e && e.message); }
  }

  /* ------------------------------------------------------------ scoring */
  function score(item, response) {
    var bad = { correct: false, value: null, detail: { invalid: true } };
    if (!item || !item.key || !response || typeof response !== 'object' || !isNum(response.x) || !isNum(response.z)) return bad;
    var M = H(), rnd = M.rnd, d = item.distance, dx = response.x - item.key.x, dz = response.z - item.key.z, posErr = Math.sqrt(dx * dx + dz * dz);
    var r = Math.sqrt(response.x * response.x + response.z * response.z), dir = r > 1e-6 ? M.compass(response.x, response.z) : null;
    var signed = dir === null ? null : rnd(M.norm180(dir - item.keyDeg), 10), u = M.sincos(item.keyDeg);
    return {
      correct: posErr <= item.tolerance * d + 1e-9, value: signed, value2: rnd(r / d, 1000),
      detail: {
        posErr: rnd(posErr, 100), rel: rnd(posErr / d, 1000), dist: rnd(r, 100), ratio: rnd(r / d, 1000), dir: dir === null ? null : rnd(dir, 10), signed: signed,
        radial: rnd(response.x * u[0] + response.z * u[1] - d, 100), lateral: rnd(response.x * u[1] - response.z * u[0], 100),
      },
    };
  }

  // The ready moment, the flag's time, the turn and the walk at three quarters of the mean top speed (the lag, slowing
  // near the end), then Here: about 7 s (hand-set; the fresh-player run and the trial log check it).
  var MEAN_D = (STEER.d[1] - STEER.d[0]) / LN_D, MEAN_V = (STEER.v[1] - STEER.v[0]) / LN_V;
  function estMs() { return Math.round(READY_MS + STEER.ms + 1000 * (MEAN_D / (0.75 * MEAN_V) + (STEER.b / 2) / (0.5 * STEER.w)) + HERE_MS); }

  PX.ex.define({
    id: 'steer', version: 1, code: 'EX-21', name: 'Steer (experimental)', short: 'Steer', experimental: true,
    abilities: ['NAV'], cell: 'extrinsic-dynamic', role: 'train', answer: 'position',
    bet: 'calibrate', format: 'steer:flag-steer-stop',
    perDisplay: true, // as Reckon and Homing: the screen's size changes how far the flag looks
    requires: ['reckon'], // its view is Reckon's (make('steer')), which uses Homing's 3D kit: load them first
    dims: [
      { key: 'ground', label: 'Ground', levels: GROUNDS.map(function (g) { return g.name; }), step: MODEL.ground },
      { key: 'tolerance', label: 'Tolerance', levels: TOL.map(function (t) { return 'within ' + Math.round(100 * t) + ' % of the flag\'s distance'; }), step: MODEL.tolerance },
    ],
    base: difficulty({ ground: 0, tolerance: 0 }),
    difficulty: difficulty,
    chance: chance,
    estMs: estMs,
    generate: generate,
    validate: validate,
    score: score,
    lib: {
      GROUNDS: GROUNDS, DOTS: DOTS, TOL: TOL, STEER: STEER, MODEL: MODEL, HERE_MS: HERE_MS, READY_MS: READY_MS, MEAN_D: MEAN_D, MEAN_V: MEAN_V,
      normParams: normParams, tolDeg: tolDeg, expDet: expDet,
    },
  });
})(window.PX);
