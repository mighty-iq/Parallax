/* EX-12 Reckon (experimental): dead reckoning with no landmarks (pure; ARCHITECTURE.md §5; design:
   docs/research/v1.1/R1-path-integration.md §6, §8; PLAN.md M3). The view carries the player along a
   passive route of 2–4 straight legs with turns on the spot, first person, across an endless plain that
   holds no fix of any kind: no objects, a flat sky, unlit ground whose marks are re-seeded every item and
   wrap round the viewer, no start marker once you leave it, and speeds that vary so that time is not
   distance. Then the player answers in the body frame:
     point   turn to face the start (answer 'angle': degrees clockwise from the final heading);
     return  turn, then walk back and stop where the start is (answer 'position': { x, z } in metres in
             the item's frame 'end': origin at the end of the route, x to the right, z straight ahead).
   Homing (EX-11) is the landmark-aided stage before it. Ratings are kept per screen class (perDisplay).

   Right or wrong (R1 §6.2): point items are right when the angular error is at most the tolerance (40,
   30, 20, 15°); return items when the stop lies within a disk round the start whose radius is a share of
   the home distance d (50, 35, 25, 20 %), which never contains the end itself. The continuous errors go to
   score().detail and the view's feedback: angle error, distance ratio, position error and drift.
   value: point → the absolute angular error (°); return → the position error as a share of d.
   chance: point 2τ/360; return 2·asin(τ)/360 (an upper bound: a guesser who knew d exactly).

   Dims: route (Homing's 8 levels: legs × turn size), flow (textured blobs, sparse blobs, short-lived
   dots), speed (steady with ±10 % jitter; varied between legs, 0.5–2.0 m/s (each leg's time drawn first), turns 30–45°/s; varied
   within legs: two speeds per leg at least 0.4 m/s apart), tolerance (as above), legs (v1.2: 'the turns
   tell a lot' or 'the legs decide', see below); variants point and return (+0.5 logit). Initial steps
   (hand-set, R1 §8.4; to be refitted from pooled exports): 0.55 per extra leg (a placeholder: the refit
   should model path length, total turning and the largest single rotation, N1 addendum A3), 0.4 per turn
   size, 0.35 per flow level, 0.3 per speed level, 0.9 per tolerance level, 0.3 for the final turn on the
   spot (every rated route, a constant shift), 0.4 where the legs decide (only in LEG_CELLS).
   extraParams.task: 'heading' (turn on the spot, then face the way you started) and 'distance' (walk,
   then walk the same distance again at another speed): tutorial items only, never chosen by the engine;
   v1.2: they move slower than rated items (TASK_RATE 30°/s, TASK_SPEED 1.2 m/s ± 10 %) and keep params.task.

   Generation reuses Homing's route model (PX.ex.get('homing').lib: route, steer, drawTarget, search,
   routeOk, checkRoute, checkMotion, the motion pieces), with Reckon's own rules on top (R1 §6.4, §8.4):
   the shortcut answers "turns reversed" (180° − Σ turns), "heading not updated" (key + Σ turns, as if
   no turn had happened) and "mirror" (360° − key, sides swapped) miss by more than the tolerance + 2°
   (for return items the tolerance in angle is 2·asin(τ/2), the miss of a perfect distance at the disk's
   edge); "turn around" (180°) misses unless the drawn target lies within it; the key is never within
   max(20°, (tol + 2°)/2) of straight ahead or behind; home distance 5–20 m (walks back 3–20 m, with a
   log-uniform preference); routes 12–28 m in all. Every shortcut counts the final turn on the spot.
   v1.2 (O35; note docs/research/v1.2/N1-reckon.md §3.3–3.4, §6 #6–11): every rated route ends with a turn on
   the spot of 30–150° either way (the last entry of turns, so turns has as many entries as legs), which
   takes away the side of the net turn and spreads the key: a fixed angle (or place) stays within chance + 10
   points in every cell, with no exemptions (1.1's EXEMPT_FIXED is gone). Where the legs decide (LEG_CELLS,
   legs level 1) the turns are drawn first and the legs then pick one of two answers more than 2·w + 8° apart
   (w: the tolerance, or asin(τ) for walks back); the item stores both (alts) and which one it shows (alt), so
   any answer worked out from the turns alone is right at most half the time. Elsewhere turn-only answers are
   reported, not held down (they integrate every turn: partial path integration; RV-reckon-homing B1, the
   lead's decision (a)). The trial log keeps the angle error (value) and, for walks back, the distance ratio
   (value2) apart, so the leg part stays measurable.

   v1.3 part 2 (version 4; note N1 §4.1–4.3, §6 #12–14, addendum A3): the later rungs. One new dim, 'rung' (none, a
   stop to point, two stops to point, curved legs; one dim because a sixth and a seventh would take the pool past the
   5 000 combinations where PX.ex.enumerate samples):
     stops   the walk halts at the end of a leg, before the turn after it, and the player points to the start from
             there (the dial only, no feedback until the end; Stangl et al. 2020); only the final answer is rated, the
             stops' errors go to score().detail. A stop comes after two legs or more (after one, the start is straight
             behind or 180° − the turn), so 3-leg routes have room for one and 4-leg routes for two; the route is the
             one the item's seed gives without stops (the stops have their own fork).
     curves  the turns between legs are walked, not made on the spot: leg i (all but the last) is an arc of constant
             curvature turning by turns[i] as it goes (Chrastil et al. 2017; Stangl 2020's smoothed paths), the last
             leg straight, the turn on the spot at the end kept. Routes of 3 or 4 legs with small or medium turns
             (sweeps 30–120°), radius ≥ R_MIN so the view turns at most 30°/s at any speed up to 2 m/s (§5.4: one
             rotation axis, slower than the turns on the spot). Every shortcut counts the arcs' sweeps as turns (they
             are in turns). Not on 2-leg routes: one arc and one straight leg leave the start within half the sweep of
             straight back along the last leg. Never with the legs-decide construction (two answers rarely fit).
   Steps hand-set (to refit from pooled exports): 0.2 per stop made, 0.4 for curved legs (one turn-size level; the
   screen study found curved loops harder than translations or rotations alone). Where a level does nothing at the
   route (stops on 2-leg routes, curves on large turns) it costs nothing, as the legs level does outside its cells.
   extraParams.task 'steer' (v1.3): the active-steering rung (note N1 §4.3, §6 #14; Lakshminarasimhan et al. 2018,
   Noel et al. 2020): a target ring shows for 1 s, then the player steers to it with a fixed velocity control law
   (forward 0–2 m/s, turn ±60°/s, one 0.3 s time constant, a 10 % dead zone) and stops; right within τ × its distance.
   It needs a rating of its own (the bias runs the other way: Lappe et al. 2007), which the engine keeps per exercise,
   so for now it is a task item like the tutorial rungs: never chosen by the engine, never rated (lib.steer).

   Item (JSON): { ex: 'reckon', seed, params: { variant, route, flow, speed, tolerance, legs, rung }, task?, answer,
     key (deg | { x, z }), keyDeg, tolerance (deg | share), tolDeg, frame: 'end', experimental: true,
     startHeading, legs, turns (rated routes: one per leg, the last on the spot), path, heading, distance,
     returnBearing, pathLength, alts?: [{ legs, key }, { legs, key }], alt? (0 | 1, the one shown),
     stops?: [leg index], stopKeys?: [deg], stopDist?: [m] (v1.3: where the walk halts, the start's direction in the
     body frame there and its distance), curved?: true (v1.3: legs 0 … n − 2 are arcs sweeping turns[i]),
     speeds: [[m/s] or [m/s, m/s]] per leg, splits: [share | null] per leg, turnRates: [deg/s] (0 for a turn that is
     walked), ramp, blend, duration (s), walkSpeed (m/s, the walk back), ground: { seed, kind, density, size, life? } }
   A steering item (task 'steer'): frame 'start', answer 'position', key { x, z } (the target in the start's frame: x
     right, z ahead), keyDeg, distance (m), tolerance (share), target: { b (deg, + right), d (m), r (ring, m), ms },
     control: { v, w, tau, dead }, no legs or turns.
   The ground seed comes from its own fork of the item's stream, so the marks carry no route information. */
(function (PX) {
  'use strict';

  var HOMING = PX.ex.get('homing');
  if (!HOMING || !HOMING.lib || typeof HOMING.lib.search !== 'function') {
    throw new Error('js/ex/reckon/gen.js needs Homing\'s route model: load js/ex/homing/gen.js first');
  }
  var H = HOMING.lib;
  var sincos = H.sincos, compass = H.compass, norm180 = H.norm180, norm360 = H.norm360, adiff = H.adiff, rnd = H.rnd, sum = H.sum, asind = H.asind;
  function isNum(x) { return typeof x === 'number' && isFinite(x); }

  /* ------------------------------------------------------------ levels and constants */
  var VARIANTS = ['point', 'return'];
  var TASKS = ['heading', 'distance', 'steer']; // v1.3: 'steer', the active-steering rung (unrated until it has its own rating)
  var ROUTES = H.ROUTES, TURNS = H.TURNS;
  var FLOWS = [
    { name: 'textured', kind: 'blobs', density: 0.35, size: [0.3, 0.9] },
    { name: 'sparse', kind: 'blobs', density: 0.12, size: [0.3, 0.9] },
    { name: 'short-lived dots', kind: 'dots', density: 0.6, size: [0.3, 0.5], life: [0.8, 1.4] },
  ];
  var SPEEDS = ['steady', 'varied between legs', 'varied within legs'];
  var TOL_POINT = [40, 30, 20, 15];      // degrees (v1.2: a fourth level)
  var TOL_RETURN = [0.5, 0.35, 0.25, 0.2]; // share of the home distance (v1.2: τ = 0.2, note N1 §3.4 #4)
  // Hand-set steps (R1 §8.4; v1.2: rot and legs, note N1 §3.4, §6 #6–7, addendum A3). leg stays a placeholder: the
  // O16 refit should model path length, total turning and the largest single rotation instead (A3 #1). rot: the
  // final turn on the spot every rated route now ends with (a constant shift). legs: the 'legs decide' level,
  // only where it applies (legCell).
  // v1.3 (version 4): stop, per stop made; curve, where the turns between legs are walked (hand-set, see the header)
  var MODEL = { base: -2.25, leg: 0.55, turn: 0.4, flow: 0.35, speed: 0.3, tolerance: 0.9, ret: 0.5, rot: 0.3, legs: 0.4, stop: 0.2, curve: 0.4 };
  // v1.2 (O35; note N1 §3.3–3.4, §6 #6–8): every rated route ends with a turn on the spot of ROT (either way), so
  // the side of the net turn says nothing and a fixed answer stays near chance; on the 'legs decide' level the
  // route is built from its turns first and the legs then choose between two answers more than 2·w + SEP_PAD
  // apart (w: the half-width a right answer can have), so any answer worked out from the turns alone is right
  // at most half the time (the item stores both: alts). Legs LEG2, routes PATH2 there. Walks back end 3–20 m
  // from the start (D_MIN_RETURN), with a log-uniform preference.
  var LEGS_LEVELS = ['the turns tell a lot', 'the legs decide'];
  var ROT = [30, 150];
  var LEG2 = [3, 15], PATH2 = [10, 28];
  var SEP_PAD = 8;
  var D_MIN = 5, D_MIN_RETURN = 3;
  // The cells where the two-answer construction applies (route → tolerance levels), from N1 §3.3(b): 3–4 legs with
  // medium or large turns and 2 legs with large turns; 2 or 3 legs with large turns and 4 legs with large turns
  // start at 30° (2l at 40° rarely qualifies with a fair spread, 3l at 40° left fixed answers at 39–40 %, 4l at 40°
  // qualifies in 1 % of turn draws). Elsewhere the level reads like 'the turns tell a lot' and costs nothing.
  var LEG_CELLS = { 2: [1, 2, 3], 3: [0, 1, 2, 3], 5: [1, 2, 3], 6: [0, 1, 2, 3], 7: [1, 2, 3] };
  var TURN_DRAWS = 200, RETARGET = 50, LEG_TRIES = 300, PAIR_TRIES = 12, STEER_TRIES = 30;
  var STEADY = 1.8, JITTER = 0.1;        // m/s, ± share per item at the steady level (R1 §9 risk 7)
  var V = [0.5, 2.0], V_GAP = 0.4;       // varied speeds (m/s); two speeds in one leg differ by ≥ V_GAP
  // Above 'steady' a leg's time must say little about its length (RV S1: |r| ≤ 0.5). Each leg's mean speed is
  // its length over a duration T0 · ((1 − KAPPA) + KAPPA · L / 7 m) · (1 + SIGMA · u), u ∈ [−1, 1], redrawn
  // while the speed falls outside V: time and speed each carry part of the length, the ground flow all of it.
  var T0 = 6.6, KAPPA = 0, SIGMA = 0.3;
  var V_MEAN = 1.15;                     // m/s: the varied levels' mean walking speed over a route (estMs; the node test checks it)
  var W = [30, 45];                      // varied turn rates (deg/s)
  var BLEND = 0.8, SPLIT = [0.3, 0.7];   // s to change speed within a leg; share of the leg at the first speed
  var WALK = [1.05, 1.95];               // the walk back (m/s): 1.5 ± 30 %, new every item
  var D_MAX = 20;                        // home distance (m): 5–20 (walks back: 3–20)
  var LEAD_MS = 1200;                    // standing in the start ring before the walk
  var MARGIN = H.MARGIN, TARGET_WIN = H.TARGET_WIN, STRICT = 16; // on-target attempts (Homing: 8; more keeps a fixed angle under chance + 10 at route 7; v1.2: in every rated cell)
  var HEADING_TURN = [70, 150];          // the heading task's one turn (deg)
  var DIST_LEG = [6, 10];                // the distance task's walk (m)
  // The two tutorial rungs move slower than any rated item, so a first-timer has time to watch the ground flow
  // (v1.2: the fresh-player retest found 3–5 s walks too short to read): the turn on the spot at TASK_RATE, the
  // first walk at TASK_SPEED ± JITTER (the second walk still ≥ 0.4 m/s apart from it). Never rated.
  var TASK_RATE = 30, TASK_SPEED = 1.2;

  // v1.3 (version 4): the later rungs (see the header). RUNGS: the levels of the dim 'rung'. R_MIN: the radius of a
  // walked turn, 2 m/s ÷ 30°/s (0.5236 rad/s), so no speed of any level turns the view faster than 30°/s on an arc.
  var RUNGS = ['none', 'a stop to point', 'two stops to point', 'curved legs'];
  var R_MIN = 3.82;
  var CURVED_TRIES = 500; // candidates per attempt in a curved item's last-leg pre-pass (Homing's search tries 2 000)
  var CURVE_HI = 120; // the largest sweep of a walked turn (deg): routes with small or medium turns
  // The steering rung (task 'steer'; note N1 §4.3): a target ring at 2–8 m (log-uniform) within ±30° of straight
  // ahead, shown STEER.ms; the control law of N1's table, fixed (Stavropoulos et al. 2022: biases follow the dynamics);
  // the ground is always the short-lived dots, so no mark can be tracked to the target. The tolerances are tighter
  // than a walk back's: with the targets in one sector, a fixed stop at 3–4 m ahead would find 30 % or more of them at
  // τ 0.35 (my simulation; chance + 10 is 21 %); at τ 0.25 it finds about 15 % against 18 %.
  var STEER = { d: [2, 8], b: 30, r: 0.4, ms: 1000, v: 2, w: 60, tau: 0.3, dead: 0.1 };
  var STEER_TOL = [0.25, 0.2, 0.15, 0.1];

  function clampInt(x, n) { x = Number.isInteger(x) ? x : 0; return x < 0 ? 0 : x >= n ? n - 1 : x; }
  function normParams(params) {
    var p = params || {};
    var out = {
      variant: VARIANTS.indexOf(p.variant) >= 0 ? p.variant : VARIANTS[0],
      route: clampInt(p.route, ROUTES.length), flow: clampInt(p.flow, FLOWS.length),
      speed: clampInt(p.speed, SPEEDS.length), tolerance: clampInt(p.tolerance, TOL_POINT.length),
      legs: clampInt(p.legs, LEGS_LEVELS.length), rung: clampInt(p.rung, RUNGS.length),
    };
    if (TASKS.indexOf(p.task) >= 0) out.task = p.task;
    return out;
  }
  function routeCost(rt) { return MODEL.leg * (rt.legs - 2) + MODEL.turn * rt.turns; }
  // The 'legs decide' construction applies to this cell (tutorial items never use it). v1.3: nor curved items: with
  // walked turns two answers more than 2·w + 8° apart are rarely reachable (6 in 6 items at ±40° fell back in a trial),
  // so there the curved rung takes the level's place and the legs level costs nothing.
  function legCell(p) { var t = LEG_CELLS[p.route]; return p.legs === 1 && !p.task && !!t && t.indexOf(p.tolerance) >= 0 && !curvedOf(p); }
  // v1.3: the stops this item makes (after two legs or more: at most n − 2) and whether its turns between legs are walked
  function stopsOf(p) { return p.task || p.rung < 1 || p.rung > 2 ? 0 : Math.min(p.rung, Math.max(0, ROUTES[p.route].legs - 2)); }
  // Curved legs on routes of 3 or 4 legs with small or medium turns: on 2 legs one arc and one straight leg leave the
  // start within half the arc's sweep of straight back along the last leg (43 % right at ±40° against 32 % in a trial).
  function curvedOf(p) { return !p.task && p.rung === 3 && TURNS[ROUTES[p.route].turns].hi <= CURVE_HI && ROUTES[p.route].legs >= 3; }
  function difficulty(params) {
    var p = normParams(params);
    return MODEL.base + MODEL.rot + routeCost(ROUTES[p.route]) + MODEL.flow * p.flow + MODEL.speed * p.speed + MODEL.tolerance * p.tolerance
      + (p.variant === 'return' ? MODEL.ret : 0) + (legCell(p) ? MODEL.legs : 0) + MODEL.stop * stopsOf(p) + (curvedOf(p) ? MODEL.curve : 0);
  }
  // The dims an item at these params does not use (texts leave them out: PX.ex.ignored): the rung where it does nothing.
  function ignores(params) {
    var p = normParams(params);
    return stopsOf(p) || curvedOf(p) ? null : ['rung'];
  }
  // The half-width (deg) of the directions a right answer can take from the end: point items their tolerance; a
  // walk back's disk of radius τ·d round the start subtends asin(τ) either side. Two answers more than 2·w apart
  // cannot both be right for one direction (keySep adds SEP_PAD).
  function halfWidth(p) { return p.variant === 'point' ? TOL_POINT[p.tolerance] : asind(TOL_RETURN[p.tolerance]); }
  function keySep(p) { return 2 * halfWidth(p) + SEP_PAD; }
  function dMinOf(p) { return p.variant === 'return' ? D_MIN_RETURN : D_MIN; }
  // The tolerance in angle: point items their own; return items the direction error that, with a perfect
  // distance, puts the stop on the disk's edge (chord 2·d·sin(e/2) = τ·d): 29.0°, 20.1°, 14.4°.
  function tolDeg(p) { return p.variant === 'point' ? TOL_POINT[p.tolerance] : 2 * asind(TOL_RETURN[p.tolerance] / 2); }
  function axisGap(tol) { return Math.max(H.AXIS_GAP, (tol + MARGIN) / 2 + 0.5); }
  function chance(params) {
    var p = normParams(params);
    return p.variant === 'point' ? 2 * TOL_POINT[p.tolerance] / 360 : 2 * asind(TOL_RETURN[p.tolerance]) / 360;
  }

  /* ------------------------------------------------------------ the shortcut answers (R1 §6.4) */
  // In degrees clockwise from the final heading, for a route with these turns and this key.
  function shortcuts(key, turns) {
    var S = sum(turns);
    return { around: 180, reversed: norm360(180 - S), notUpdated: norm360(key + S), mirror: norm360(360 - key) };
  }
  // The rules every scored item meets (the validator checks them; "turn around" is checked by the tests).
  // extra: the generator asks for SAFE degrees more, so the rounded stored route still passes.
  var SAFE = 0.1;
  function shortcutsMiss(key, turns, tol, extra) {
    var s = shortcuts(key, turns), lim = tol + MARGIN + (extra || 0);
    return adiff(key, s.reversed) > lim && adiff(key, s.notUpdated) > lim && adiff(key, s.mirror) > lim;
  }
  // v1.3 (part 1, item 11; RV-items-1.2 L4): "the start is straight back along the last leg" (180° − the turn on the
  // spot: only the last turn undone, the route ignored) joins the bounded answers. On 2-leg routes with medium or large
  // turns the start lay within 40° of it on 60-80 % of version 2's routes (the fold-back routes end past the start),
  // and it beat chance + 10 in 14-16 of 98 cells. Now every item first asks version 2's strict attempts (the same
  // streams and target) for a route that also puts the start more than the tolerance + 2° from it (for walks back: the
  // angle that, with the true distance, misses the disk); only where none lands on the item's target (on 2-leg routes
  // at the widest tolerance some targets can be reached no other way: about 17 % of those items) is the item built as
  // in version 2. The keys keep version 2's targets, so they spread as before.
  var LAST_PAD = 5, LAST_DRAWS = 50;
  function lastMiss(key, rot, tol, extra) { return adiff(key, norm360(180 - rot)) > tol + MARGIN + (extra || 0); }

  /* ------------------------------------------------------------ v1.3: curved legs (deterministic geometry) */
  // A walked turn: a leg of length L that turns by a degrees as it goes, at constant curvature (radius L ÷ |a| in
  // radians). Its chord, from start to end, points a ÷ 2 off the heading at its start and is 2r·sin(|a| ÷ 2) long.
  function radiusOf(L, a) { return L * 180 / (Math.PI * Math.abs(a)); }
  function chordOf(L, a) { return 2 * radiusOf(L, a) * sincos(Math.abs(a) / 2)[0]; }
  // The shortest leg that can walk a turn of a degrees within R_MIN, to 0.1 m above (legs are stored to 0.1 m).
  function arcMin(a) { return Math.ceil(10 * R_MIN * Math.PI * Math.abs(a) / 180 - 1e-9) / 10; }
  // The route of an item: Homing's route() when no turn is walked; with nArc > 0 (curved items: n − 1), legs 0 …
  // nArc − 1 are arcs sweeping turns[i] and the turns after them follow as in route(). Also gives each leg's start
  // pose (segs: { x, y, h, L, a }) for the near-start rule.
  function routeOf(h0, legs, turns, nArc) {
    if (!nArc) return H.route(h0, legs, turns);
    var x = 0, y = 0, h = h0, path = [[0, 0]], segs = [], n = legs.length, i, sc;
    for (i = 0; i < n; i++) {
      if (i > 0 && i - 1 >= nArc) h += turns[i - 1]; // a turn on the spot before this leg (none while the turns are walked)
      var a = i < nArc ? turns[i] : 0;
      segs.push({ x: x, y: y, h: h, L: legs[i], a: a });
      if (a) { var c = chordOf(legs[i], a); sc = sincos(h + a / 2); x += c * sc[0]; y += c * sc[1]; h += a; }
      else { sc = sincos(h); x += legs[i] * sc[0]; y += legs[i] * sc[1]; }
      path.push([x, y]);
    }
    for (var j = Math.max(nArc, n - 1); j < turns.length; j++) h += turns[j]; // turns after the last leg
    var back = compass(-x, -y);
    return { path: path, heading: norm360(h), returnBearing: back, key: norm360(back - h), distance: Math.sqrt(x * x + y * y), segs: segs };
  }
  function nArcOf(p) { return curvedOf(p) ? ROUTES[p.route].legs - 1 : 0; }
  // The distance from the point (px, py) to a leg (seg: its start pose, length and sweep): a straight segment, or
  // the arc round its centre (the radial gap where the point's direction from the centre lies within the sweep, else
  // the nearer end).
  function legDist(px, py, s) {
    var sc = sincos(s.h);
    if (!s.a) return H.segDist([px, py], [s.x, s.y], [s.x + s.L * sc[0], s.y + s.L * sc[1]]);
    var r = radiusOf(s.L, s.a), sg = s.a > 0 ? 1 : -1, cx = s.x + sg * r * sc[1], cy = s.y - sg * r * sc[0];
    var b0 = compass(s.x - cx, s.y - cy), bp = compass(px - cx, py - cy), dp = Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
    if (norm360(sg * (bp - b0)) <= Math.abs(s.a)) return Math.abs(dp - r);
    var c = chordOf(s.L, s.a), se = sincos(s.h + s.a / 2), ex = s.x + c * se[0], ey = s.y + c * se[1];
    return Math.min(Math.sqrt((px - s.x) * (px - s.x) + (py - s.y) * (py - s.y)), Math.sqrt((px - ex) * (px - ex) + (py - ey) * (py - ey)));
  }
  // Homing's routeOk with the legs as walked: the key's gap from ahead and behind, the home distance, and every leg
  // after the first at least NEAR_START from the start.
  function routeOkR(g, spec) {
    var gap = isNum(spec.gap) ? spec.gap : H.AXIS_GAP, dMin = isNum(spec.dMin) ? spec.dMin : H.END_MIN, dMax = isNum(spec.dMax) ? spec.dMax : Infinity;
    if (adiff(g.key, 0) < gap || adiff(g.key, 180) < gap || g.distance < dMin || g.distance > dMax) return false;
    for (var i = 1; i < g.segs.length; i++) if (legDist(0, 0, g.segs[i]) < H.NEAR_START) return false;
    return true;
  }
  // Homing's search (the candidate loop) for curved routes: the turns first, then the first legs, each at least long
  // enough for its walked turn (arcMin), then the last leg, straight, steered onto spec.target when a leg of allowed
  // length can. Same spec and result ({ legs, turns, g, score }) as H.search.
  function searchCurved(r, spec) {
    var n = spec.n, band = spec.band, h0 = spec.h0, best = null, bestScore = -1, goodAt = -1, LG = H.LEG, PT = H.PATH;
    var hiFirst = Math.min(LG[1], (PT[1] - LG[0]) / Math.max(1, n - 1)), tries = spec.tries || H.TRIES;
    for (var i = 0; i < tries; i++) {
      var legs = [], turns = [], j, ok = true;
      for (j = 1; j < n; j++) turns.push(rnd((r.chance(0.5) ? 1 : -1) * r.float(band.lo, band.hi), 10));
      for (j = 0; j < n - 1; j++) {
        var lo = Math.max(LG[0], arcMin(turns[j]));
        if (lo > hiFirst) { ok = false; break; }
        legs.push(rnd(r.float(lo, hiFirst), 10));
      }
      if (!ok) continue;
      var sofar = sum(legs), lo2 = Math.max(LG[0], PT[0] - sofar), hi2 = Math.min(LG[1], PT[1] - sofar);
      if (hi2 < lo2) continue;
      var head = routeOf(h0, legs, turns, n - 1), Ls = H.steer(head.path[n - 1], h0 + sum(turns), spec.target), last = rnd(r.float(lo2, hi2), 10);
      if (Ls !== null && Ls >= lo2 + 0.05 && Ls <= hi2 - 0.05) last = rnd(Ls, 10);
      legs.push(last);
      var g = routeOf(h0, legs, turns, n - 1);
      if (!routeOkR(g, spec)) continue;
      var sc = spec.score(g, legs, turns);
      if (sc >= spec.good && goodAt < 0) goodAt = i;
      if (sc > bestScore) { bestScore = sc; best = { legs: legs, turns: turns, g: g, score: sc }; }
      if (sc >= spec.full || (goodAt >= 0 && i - goodAt >= (spec.patience || 0))) break;
    }
    return best;
  }

  /* ------------------------------------------------------------ v1.3: the motion of curved legs */
  // Homing's plan() and poseAt() with walked turns: a curved item's leg i (i < n − 1) is a 'walk' segment that also
  // turns, by turns[i] in proportion to the distance walked (sweep: arc), with no turn on the spot after it. Every
  // other item gets Homing's plan unchanged. The views play these (lib.plan, lib.poseAt); plan.poseAt is set so the
  // kit's walker plays a curved plan too.
  function piecesDur(ps) { var d = 0; for (var i = 0; i < ps.length; i++) d += ps[i].dur; return d; }
  function planOf(item, leadSec) {
    if (!item || !item.curved) return H.plan(item, leadSec);
    var P = item.path, h = item.startHeading, x = P[0][0], y = P[0][1], n = item.legs.length, i, sc;
    var segs = [{ kind: 'stand', dur: leadSec || 0, pieces: [], x: x, y: y, h: h, sign: 0 }];
    for (i = 0; i < n; i++) {
      var lp = H.legPieces(item, i), a = i < n - 1 ? item.turns[i] : 0;
      segs.push({ kind: 'walk', dur: piecesDur(lp), pieces: lp, x: x, y: y, h: h, sign: 1, arc: a, L: item.legs[i] });
      if (a) { var c = chordOf(item.legs[i], a); sc = sincos(h + a / 2); x += c * sc[0]; y += c * sc[1]; h += a; }
      else { sc = sincos(h); x += item.legs[i] * sc[0]; y += item.legs[i] * sc[1]; }
    }
    for (i = n - 1; i < item.turns.length; i++) {
      var tp = H.turnPieces(item, i);
      segs.push({ kind: 'turn', dur: piecesDur(tp), pieces: tp, x: x, y: y, h: h, sign: item.turns[i] < 0 ? -1 : 1 });
      h += item.turns[i];
    }
    var total = 0, motion = 0;
    segs.forEach(function (s) { total += s.dur; if (s.kind !== 'stand') motion += s.dur; });
    return { segs: segs, total: total, motion: motion, poseAt: poseAt };
  }
  // The pose t seconds into a plan (Homing's or a curved one): { x, y, h, seg, kind }.
  function poseAt(pl, t) {
    for (var i = 0; i < pl.segs.length; i++) {
      var s = pl.segs[i];
      if (t <= s.dur || i === pl.segs.length - 1) {
        var tt = t < 0 ? 0 : t > s.dur ? s.dur : t, d = H.segAt(s, tt), s0;
        if (s.kind === 'turn') return { x: s.x, y: s.y, h: s.h + s.sign * d, seg: i, kind: s.kind };
        if (s.kind !== 'walk') return { x: s.x, y: s.y, h: s.h, seg: i, kind: s.kind };
        var phi = s.arc && s.L > 0 ? s.arc * d / s.L : 0;
        if (Math.abs(phi) < 1e-9) { s0 = sincos(s.h); return { x: s.x + d * s0[0], y: s.y + d * s0[1], h: s.h, seg: i, kind: 'walk' }; }
        var c = 2 * radiusOf(s.L, s.arc) * sincos(Math.abs(phi) / 2)[0], sc = sincos(s.h + phi / 2);
        return { x: s.x + c * sc[0], y: s.y + c * sc[1], h: s.h + phi, seg: i, kind: 'walk' };
      }
      t -= s.dur;
    }
    return null;
  }
  function motionSeconds(item) { return planOf(item, 0).motion; }
  // Every piece of the motion lasts > 0 s within the comfort limits, each leg covers its length and each turn on the
  // spot its angle, a walked turn turns the view at most 30°/s (its fastest speed ÷ its radius), and the duration
  // matches. Straight items: Homing's checkMotion.
  function checkMotion(item) {
    if (!item.curved) return H.checkMotion(item);
    var pl = planOf(item, 0), w = 0, k = item.legs.length - 1;
    for (var i = 1; i < pl.segs.length; i++) {
      var s = pl.segs[i], want = s.kind === 'walk' ? item.legs[w++] : Math.abs(item.turns[k++]), lim = s.kind === 'walk' ? H.V_MAX : H.W_MAX, d = 0, vTop = 0;
      for (var j = 0; j < s.pieces.length; j++) {
        var p = s.pieces[j];
        if (!(p.dur > 1e-6) || !(p.v0 >= 0) || !(p.v1 >= 0) || p.v0 > lim + 1e-9 || p.v1 > lim + 1e-9) return 'segment ' + i + ' breaks the motion limits (≤ ' + H.V_MAX + ' m/s, ≤ ' + H.W_MAX + '°/s, every piece longer than 0 s)';
        d += H.pieceDist(p); vTop = Math.max(vTop, p.v0, p.v1);
      }
      if (Math.abs(d - want) > 1e-6) return 'segment ' + i + ' covers ' + d + ' instead of ' + want;
      if (s.kind === 'walk' && s.arc && vTop / radiusOf(s.L, s.arc) * 180 / Math.PI > ARC_RATE + 1e-6) return 'a walked turn turns the view faster than ' + ARC_RATE + '°/s';
    }
    if (!isNum(item.duration) || Math.abs(item.duration - pl.motion) > 0.006) return 'duration does not match the motion';
    return true;
  }
  var ARC_RATE = 30; // °/s: the fastest a walked turn may turn the view (N1 §4.2)
  // Homing's gentle profile (lib.gentle) for curved items too: the same transform, timed with this plan.
  function gentle(item) {
    if (!item || !item.curved || item.gentle === true) return H.gentle(item);
    var g = {}, k, sc = H.GENTLE.SCALE, G = H.GENTLE;
    for (k in item) if (Object.prototype.hasOwnProperty.call(item, k)) g[k] = item[k];
    var legV = item.legs.map(function (L, i) { var v = item.speeds[i]; return v.length < 2 ? v[0] : L / (piecesDur(H.legPieces(item, i)) - (item.ramp || H.RAMP)); });
    function set(f) {
      g.speeds = legV.map(function (v) { return [Math.min(H.V_MAX, rnd(v * sc * f, 100))]; });
      g.splits = legV.map(function () { return null; });
      g.turnRates = item.turnRates.map(function (w) { return w ? Math.min(H.W_MAX, rnd(w * sc * f, 10)) : 0; });
      return motionSeconds(g);
    }
    g.ramp = G.RAMP;
    var f = 1, s = set(1);
    if (s > G.MAX) {
      var nP = item.legs.length + item.turns.filter(function (w, i) { return item.turnRates[i] > 0; }).length, cruise = s - nP * G.RAMP;
      f = Math.min(G.FIT_MAX, cruise / Math.max(0.1, G.MAX - nP * G.RAMP));
      s = set(f);
      for (var i = 0; i < 40 && s > G.MAX && f < G.FIT_MAX; i++) { f = Math.min(G.FIT_MAX, f * 1.004); s = set(f); }
    }
    if (isNum(item.walkSpeed)) g.walkSpeed = rnd(item.walkSpeed * sc, 100);
    g.duration = rnd(s, 100);
    g.gentle = true;
    g.fit = rnd(f, 1000);
    return g;
  }

  /* ------------------------------------------------------------ items */
  var stats = { fallbacks: 0, builds: 0, onTarget: 0, full: 0 };
  function spreads(p) { var rt = ROUTES[p.route]; return rt.legs >= 3 && rt.turns >= 1; }

  // The final turn on the spot (v1.2): either way, ROT degrees, to 0.1°.
  function drawRot(r) { return rnd((r.chance(0.5) ? 1 : -1) * r.float(ROT[0], ROT[1]), 10); }
  // A walk back's preferred home distance: log-uniform over 3–20 m (note N1 §3.3(d), §3.4 #4), as the routes allow.
  function drawDist(r) { return D_MIN_RETURN * Math.pow(D_MAX / D_MIN_RETURN, r.float(0, 1)); }

  // 'The turns tell a lot' (Homing's search, then the turn on the spot). Scores a candidate: 8 the shortcuts miss
  // (and "turn around" unless the target lies within it), 4 the key lands on the target, 2 turning alone with equal
  // legs misses too, 1 (walks back) the home distance lies within 20 % of the preferred one. Every rule is applied
  // to the final key (after the turn on the spot, which counts as one more turn). target: the final answer this item
  // aims at, drawn once per item (generate), so a failed attempt does not trade a hard-to-reach answer for an easy
  // one (answers would pile up where routes end easily: RV B1).
  // v1.2: the turn on the spot R is fitted to the route: R = (the key before it) − target whenever that lies within
  // ROT, so the key lands on the target whatever the turns did; otherwise the drawn R0 (off target). A drawn R0
  // alone would not do: counted in "heading not updated", it must keep away from −(the turns between legs), which
  // on small-turn routes leaves mostly rotations the same way as the turns and piles the keys up again (best fixed
  // angle 47 % on 3 legs with small turns at 40°). The search steers the last leg towards target + R0.
  function build(r, p, strict, target, free) {
    var rt = ROUTES[p.route], tol = tolDeg(p), gap = axisGap(tol), ret = p.variant === 'return';
    var rf = r.fork('rot'), h0 = rnd(r.float(0, 360), 100), R0 = drawRot(rf), dStar = ret ? drawDist(r.fork('dist')) : 0, aroundFree;
    if (!isNum(target)) target = H.drawTarget(r, gap);
    aroundFree = adiff(target, 180) <= tol + MARGIN;
    // v1.3: where the last-leg answer must miss, the turn on the spot the search steers for (R0, redrawn from its own
    // fork) leaves the start at least LAST_PAD° further than that from straight back along the last leg, so the
    // routes that land on the target can miss it (steering for a key behind the last leg left the items off target,
    // and their keys piled up where routes end easily)
    for (var q = 0; free === false && q < 24 && adiff(norm360(target + R0), 180) <= tol + MARGIN + SAFE + LAST_PAD; q++) R0 = drawRot(rf);
    var nArc = nArcOf(p); // v1.3: curved items walk their turns between legs (searchCurved, routeOf)
    var best = (nArc ? searchCurved : H.search)(r, {
      n: rt.legs, band: TURNS[rt.turns], h0: h0, target: norm360(target + R0), gap: 0, dMax: D_MAX, dMin: dMinOf(p), good: 12, full: ret ? 15 : 14, patience: H.EQUAL_TRIES,
      tries: nArc && free === false ? CURVED_TRIES : undefined, // v1.3: a curved item's pre-pass gives up sooner (its attempts are costlier)
      score: function (g, legs, turns) {
        var R = rnd(norm180(g.key - target), 10);
        if (!(Math.abs(R) >= ROT[0] && Math.abs(R) <= ROT[1])) R = R0;
        g.rot = R;
        var k = norm360(g.key - R), all = turns.concat([R]);
        var need = shortcutsMiss(k, all, tol, SAFE) && (adiff(k, 180) > tol + MARGIN || aroundFree) && adiff(k, 0) >= gap + SAFE && adiff(k, 180) >= gap + SAFE
          && (free !== false || lastMiss(k, R, tol, SAFE)); // v1.3: free === false: the last-leg answer must miss
        var sc = (need ? 8 : 0) + (adiff(k, target) <= TARGET_WIN ? 4 : 0);
        if (sc >= 12) {
          var eq = routeOf(h0, legs.map(function () { return 1; }), all, nArc);
          if (adiff(k, eq.key) > tol + MARGIN) sc += 2;
          if (ret && Math.abs(Math.log(g.distance / dStar)) <= 0.2) sc += 1;
        }
        return sc;
      },
    });
    if (!best || best.score < 8 || (strict && best.score < 12)) return null;
    stats.builds++; if (best.score >= 12) stats.onTarget++; if (best.score >= 14) stats.full++;
    return assemble(r, p, h0, best.legs, best.turns.concat([best.g.rot]));
  }

  // 'The legs decide' (v1.2; note N1 §3.3(b)): the turns and the turn on the spot first; then LEG_TRIES leg sets
  // (legs LEG2, total PATH2, up to 5 : 1 between legs); those that pass every rule (home distance, 3 m from the
  // start, the axis gap, turn around, turns reversed, heading not updated, mirror, all on the final key) are
  // candidates; two whose keys lie more than keySep(p) apart become the item's alternatives, one of them shown.
  // Turn draws with no such pair are redrawn (TURN_DRAWS). Returns null when none is found.
  // v1.3: mins (curved items) the shortest leg each walked turn allows (arcMin), else none.
  function legSets(r, n, mins) {
    var T = r.float(PATH2[0], PATH2[1]), w = [], sw = 0, i, legs = [];
    for (i = 0; i < n; i++) { w.push(r.float(0.2, 1)); sw += w[i]; }
    for (i = 0; i < n; i++) { var L = rnd(T * w[i] / sw, 10); if (L < LEG2[0] || L > LEG2[1] || (mins && L < mins[i] - 1e-9)) return null; legs.push(L); }
    var tot = sum(legs);
    return tot >= PATH2[0] - 1e-9 && tot <= PATH2[1] + 1e-9 ? legs : null;
  }
  // "Turn around" is not excluded here: with the keys spread evenly it is one fixed angle among others, and keeping
  // keys out of 180° ± (tol + 2°) would leave 228° at 40°, where an even spread still gives a fixed angle 35 %.
  function legOk(g, all, p, tol, gap, free) {
    if (g.distance < dMinOf(p) || g.distance > D_MAX) return false;
    for (var i = 1; i < g.path.length - 1; i++) if ((g.segs ? legDist(0, 0, g.segs[i]) : H.segDist([0, 0], g.path[i], g.path[i + 1])) < H.NEAR_START) return false;
    var k = g.key;
    return adiff(k, 0) >= gap + SAFE && adiff(k, 180) >= gap + SAFE && shortcutsMiss(k, all, tol, SAFE) && (free !== false || lastMiss(k, all[all.length - 1], tol, SAFE));
  }
  // Two targets per item, kept across the turn draws (H.drawTarget, so the keys spread evenly): the first
  // alternative lands within TARGET_WIN of the first target, the second is the candidate far enough from the
  // first that lies nearest the second target, and a fair coin picks the one shown, so the guarantee does not
  // depend on how the pair was chosen.
  // v1.3: an item first takes version 2's first LAST_DRAWS turn draws (the same streams and targets) with every
  // candidate missing the last-leg answer (free === false); when none gives a pair, version 2's search follows (there the
  // last-leg answer may be right). The fallback passes free undefined: version 2's search alone.
  function buildLegs(r, p, draws, free) {
    if (free === false) { var it0 = legsSearch(r, p, LAST_DRAWS, false); if (it0) return it0; }
    return legsSearch(r, p, draws);
  }
  function legsSearch(r, p, draws, free) {
    var rt = ROUTES[p.route], n = rt.legs, band = TURNS[rt.turns], tol = tolDeg(p), gap = axisGap(tol), sep = keySep(p), nArc = nArcOf(p);
    var target = H.drawTarget(r.fork('target'), gap), target2 = H.drawTarget(r.fork('target2'), gap);
    for (var t = 0; t < (draws || TURN_DRAWS); t++) {
      // a target the route type rarely reaches is redrawn after RETARGET turn draws (instead of a fallback item,
      // which the engine voids); the keys still spread (the targets are even), slightly less where reach is poor
      if (t && t % RETARGET === 0) { target = H.drawTarget(r.fork('target' + t), gap); target2 = H.drawTarget(r.fork('target2.' + t), gap); }
      var rr = r.fork('turns' + t), h0 = rnd(rr.float(0, 360), 100), turns = [], j;
      for (j = 1; j < n; j++) turns.push(rnd((rr.chance(0.5) ? 1 : -1) * rr.float(band.lo, band.hi), 10));
      var all = turns.concat([drawRot(rr)]), cands = [], mins = nArc ? turns.map(arcMin).concat([0]) : undefined;
      for (var c = 0; c < LEG_TRIES; c++) {
        var legs = legSets(rr, n, mins);
        if (!legs) continue;
        var g = routeOf(h0, legs, all, nArc);
        if (legOk(g, all, p, tol, gap, free)) cands.push({ legs: legs, key: g.key });
      }
      if (!cands.length) continue;
      // the first alternative: a candidate within TARGET_WIN of the target, or a leg set whose last leg is steered
      // (H.steer) so that the key lands on it
      var Rt = all[n - 1], Hb = h0 + sum(turns), near = cands.filter(function (x) { return adiff(x.key, target) <= TARGET_WIN; });
      for (var s2 = 0; s2 < STEER_TRIES && near.length < 4; s2++) {
        var pre = legSets(rr, n, mins);
        if (!pre) continue;
        var first = pre.slice(0, n - 1), head = nArc ? routeOf(h0, first, turns, nArc) : H.route(h0, first, turns.slice(0, n - 2));
        var Ls = H.steer(head.path[n - 1], Hb, norm360(target + Rt));
        if (Ls === null) continue;
        Ls = rnd(Ls, 10);
        var tot = sum(first) + Ls;
        if (Ls < LEG2[0] || Ls > LEG2[1] || tot < PATH2[0] - 1e-9 || tot > PATH2[1] + 1e-9) continue;
        var legsA = first.concat([Ls]), gA = routeOf(h0, legsA, all, nArc);
        if (legOk(gA, all, p, tol, gap, free) && adiff(gA.key, target) <= TARGET_WIN) near.push({ legs: legsA, key: gA.key });
      }
      if (!near.length) continue;
      for (var a = 0; a < PAIR_TRIES; a++) {
        var A = near[Math.min(near.length - 1, Math.floor(rr.float(0, near.length)))];
        var far = cands.filter(function (B) { return adiff(A.key, B.key) > sep + SAFE; });
        if (!far.length) continue;
        // the second: the far candidate nearest a second target, so that it spreads too (a random one piles up
        // where the route's keys gather)
        var B = far[a % far.length];
        far.forEach(function (x) { if (adiff(x.key, target2) < adiff(B.key, target2)) B = x; });
        var shown = rr.chance(0.5) ? 0 : 1, alts = [A, B];
        var it = assemble(rr, p, h0, alts[shown].legs, all);
        it.alts = alts.map(function (x) { return { legs: x.legs.slice(), key: rnd(x.key, 100) % 360 }; });
        it.alt = shown;
        if (check(it) !== true) continue; // e.g. a route whose speeds cannot fit the 30-s cap: another pair
        stats.builds++; stats.full++;
        return it;
      }
    }
    return null;
  }

  // Speeds, turn rates and splits of the route (their own stream: independent of the geometry, so the
  // outbound time says little about the distance back), redrawn until the motion lasts at most
  // MAX_MOTION s (R1 §7.2: never over 30 s); after 30 draws the slowest plan is sped up to fit.
  var MAX_MOTION = 30;
  // v1.3: nArc (curved items) the turns walked as arcs: they have no turn on the spot, so their rate is 0.
  function speedPlan(r, level, legs, turns, nArc) {
    var best = null;
    for (var k = 0; k < 30; k++) {
      var sp = drawSpeeds(k ? r.fork('again' + k) : r, level, legs, turns.length);
      for (var a = 0; a < (nArc || 0); a++) sp.rates[a] = 0;
      var s = motionOf(legs, turns, sp, nArc);
      if (s <= MAX_MOTION) return sp;
      if (!best || s < best.s) best = { sp: sp, s: s };
    }
    // sped up in steps until it fits: a leg that would pass V[1] keeps its two speeds' gap (both shift down)
    var sp = best.sp, s = best.s;
    for (var it = 0; it < 24 && s > MAX_MOTION; it++) {
      var f = Math.min(1.25, s / MAX_MOTION + 0.01);
      sp.speeds = sp.speeds.map(function (v) {
        var w = v.map(function (x) { return x * f; }), over = Math.max.apply(null, w) - V[1];
        return w.map(function (x) { return rnd(over > 0 ? Math.max(V[0], x - over) : x, 100); }); // never under V[0] (a two-speed leg may then lose its gap: the item is redrawn)
      });
      sp.rates = sp.rates.map(function (w) { return Math.min(W[1], rnd(w * f, 10)); });
      s = motionOf(legs, turns, sp, nArc);
    }
    return sp;
  }
  function motionOf(legs, turns, sp, nArc) {
    return motionSeconds({ legs: legs, turns: turns, speeds: sp.speeds, splits: sp.splits, turnRates: sp.rates, ramp: H.RAMP, blend: BLEND,
      startHeading: 0, path: [[0, 0]], curved: nArc ? true : undefined });
  }
  function legMean(r, L) {
    var base = T0 * ((1 - KAPPA) + KAPPA * L / 7);
    for (var k = 0; k < 40; k++) { var v = L / (base * (1 + SIGMA * r.float(-1, 1))); if (v >= V[0] && v <= V[1]) return rnd(v, 100); }
    return rnd(Math.max(V[0], Math.min(V[1], L / base)), 100);
  }
  function drawSpeeds(r, level, legs, nTurns) {
    var nLegs = legs.length, out = { speeds: [], splits: [], rates: [] }, i;
    var steady = rnd(STEADY * (1 + r.float(-JITTER, JITTER)), 100);
    for (i = 0; i < nLegs; i++) {
      if (level === 0) { out.speeds.push([steady]); out.splits.push(null); }
      else if (level === 1) { out.speeds.push([legMean(r, legs[i])]); out.splits.push(null); }
      else {
        // two speeds round the leg's mean, at least V_GAP apart, the split chosen so that the leg takes the
        // time its mean speed gives (the harmonic mean of the two, by distance)
        var m = legMean(r, legs[i]), g = r.float(V_GAP, V_GAP + 0.3), lo = Math.max(V[0], Math.min(m - g / 2, V[1] - g)), hi = rnd(lo + g, 100);
        lo = rnd(lo, 100);
        var first = r.chance(0.5) ? lo : hi, second = first === lo ? hi : lo, f = (1 / m - 1 / second) / (1 / first - 1 / second);
        out.speeds.push([first, second]);
        out.splits.push(rnd(Math.max(SPLIT[0], Math.min(SPLIT[1], f)), 100));
      }
    }
    for (i = 0; i < nTurns; i++) out.rates.push(level === 0 ? W[1] : rnd(r.float(W[0], W[1]), 10));
    return out;
  }
  function groundFor(r, flow) {
    var f = FLOWS[flow], g = { seed: r.int(1, 2147483646), kind: f.kind, density: f.density, size: f.size.slice() };
    if (f.life) g.life = f.life.slice();
    return g;
  }
  function keyXZ(k, d) { var sc = sincos(k); return { x: rnd(d * sc[0], 1000), z: rnd(d * sc[1], 1000) }; }

  function base(r, p, extra) {
    var it = {
      ex: 'reckon', params: { variant: p.variant, route: p.route, flow: p.flow, speed: p.speed, tolerance: p.tolerance, legs: p.legs || 0, rung: p.rung || 0 },
      answer: p.variant === 'point' ? 'angle' : 'position', experimental: true, frame: 'end',
    };
    for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) it[k] = extra[k];
    it.ramp = H.RAMP; it.blend = BLEND;
    it.walkSpeed = rnd(r.fork('walk').float(WALK[0], WALK[1]), 100);
    it.ground = groundFor(r.fork('ground'), p.flow);
    it.duration = rnd(motionSeconds(it), 100);
    return it;
  }
  function assemble(r, p, h0, legs, turns) {
    var nArc = nArcOf(p), g = routeOf(h0, legs, turns, nArc), sp = speedPlan(r.fork('speeds'), p.speed, legs, turns, nArc), k = rnd(g.key, 100) % 360;
    var extra = {
      key: p.variant === 'point' ? k : keyXZ(g.key, g.distance), keyDeg: k,
      tolerance: p.variant === 'point' ? TOL_POINT[p.tolerance] : TOL_RETURN[p.tolerance], tolDeg: rnd(tolDeg(p), 100),
      startHeading: h0, legs: legs, turns: turns,
      path: g.path.map(function (q) { return [rnd(q[0], 1000), rnd(q[1], 1000)]; }),
      heading: rnd(g.heading, 100) % 360, distance: rnd(g.distance, 1000), returnBearing: rnd(g.returnBearing, 100) % 360,
      pathLength: rnd(sum(legs), 100), speeds: sp.speeds, splits: sp.splits, turnRates: sp.rates,
    };
    if (nArc) extra.curved = true; // v1.3: legs 0 … n − 2 walk their turns (before the duration is timed)
    var it = base(r, p, extra);
    if (stopsOf(p)) addStops(it, r.fork('stops'), stopsOf(p), g.path); // v1.3: its own fork, so the route stays the rung-0 route
    return it;
  }
  // v1.3: the stops (note N1 §4.1): the walk halts at the end of leg k (1 ≤ k ≤ n − 2), before the turn after it. One
  // stop on a 4-leg route is at the end of leg 1 or 2 (a coin); otherwise every leg from 1 to n − 2 has one. stopKeys:
  // the start's direction there, in degrees clockwise from the way the walker faces; stopDist: its distance.
  function stopAt(item, k, path) {
    var P = (path || item.path)[k + 1], h = item.startHeading;
    for (var j = 0; j < k; j++) h += item.turns[j];
    return { key: norm360(compass(-P[0], -P[1]) - h), dist: Math.sqrt(P[0] * P[0] + P[1] * P[1]) };
  }
  function addStops(item, r, nStops, path) {
    var n = item.legs.length, ks = [];
    for (var k = 1; k <= n - 2; k++) ks.push(k);
    if (nStops < ks.length) ks = [ks[r.int(0, ks.length - 1)]];
    item.stops = ks;
    item.stopKeys = ks.map(function (k) { return rnd(stopAt(item, k, path).key, 100) % 360; });
    item.stopDist = ks.map(function (k) { return rnd(stopAt(item, k, path).dist, 1000); });
    return item;
  }

  // Tutorial items (extraParams.task; never rated). heading: stand in the ring, turn once on the spot,
  // then face the way you faced at the start (key −T). distance: walk straight, then walk the same
  // distance again at another speed (key { x: 0, z: L }: L ahead of where the first walk ended).
  function taskItem(r, p) {
    var h0 = rnd(r.float(0, 360), 100), L = p.task === 'distance' ? rnd(r.float(DIST_LEG[0], DIST_LEG[1]), 10) : 0;
    var sr = r.fork('speeds'), sp = { speeds: p.task === 'distance' ? [[rnd(TASK_SPEED * (1 + sr.float(-JITTER, JITTER)), 100)]] : [], splits: p.task === 'distance' ? [null] : [], rates: p.task === 'heading' ? [TASK_RATE] : [] };
    if (p.task === 'heading') {
      var T = rnd((r.chance(0.5) ? 1 : -1) * r.float(HEADING_TURN[0], HEADING_TURN[1]), 10), key = rnd(norm360(-T), 100) % 360;
      return base(r, { variant: 'point', route: p.route, flow: p.flow, speed: p.speed, tolerance: p.tolerance }, {
        task: 'heading', key: key, keyDeg: key, tolerance: TOL_POINT[p.tolerance], tolDeg: TOL_POINT[p.tolerance],
        startHeading: h0, legs: [], turns: [T], path: [[0, 0]], heading: rnd(norm360(h0 + T), 100) % 360, distance: 0,
        returnBearing: null, pathLength: 0, speeds: [], splits: [], turnRates: sp.rates,
      });
    }
    var sc = sincos(h0);
    var it = base(r, { variant: 'return', route: p.route, flow: p.flow, speed: p.speed, tolerance: p.tolerance }, {
      task: 'distance', key: { x: 0, z: L }, keyDeg: 0, tolerance: TOL_RETURN[p.tolerance], tolDeg: rnd(tolDeg({ variant: 'return', tolerance: p.tolerance }), 100),
      startHeading: h0, legs: [L], turns: [], path: [[0, 0], [rnd(L * sc[0], 1000), rnd(L * sc[1], 1000)]], heading: h0, distance: L,
      returnBearing: null, pathLength: L, speeds: sp.speeds, splits: sp.splits, turnRates: [],
    });
    // The second walk at a clearly different speed (≥ 0.4 m/s apart), so counting seconds misleads.
    var v1 = it.speeds[0][0], wr = r.fork('walk2');
    it.walkSpeed = v1 <= 1.55 ? rnd(wr.float(Math.max(WALK[0], v1 + 0.4), WALK[1]), 100) : rnd(wr.float(WALK[0], v1 - 0.4), 100);
    return it;
  }

  // v1.3: the active-steering rung (task 'steer'; note N1 §4.3, §6 #14). The target ring lies STEER.d away
  // (log-uniform) within ±STEER.b of straight ahead and shows for STEER.ms; the ground is always the short-lived dots
  // (FLOWS[2], from its own fork); the control law is STEER's, the same for every item; the answer is where the player
  // stops, { x, z } in the start's frame (x right, z ahead), right within τ × the target's distance (STEER_TOL).
  function steerItem(r, p) {
    var h0 = rnd(r.float(0, 360), 100), d = rnd(STEER.d[0] * Math.pow(STEER.d[1] / STEER.d[0], r.float(0, 1)), 100);
    var b = rnd(r.float(-STEER.b, STEER.b), 10), sc = sincos(b), tau = STEER_TOL[p.tolerance];
    return {
      ex: 'reckon', params: { variant: 'return', route: p.route, flow: p.flow, speed: p.speed, tolerance: p.tolerance, legs: p.legs || 0, rung: p.rung || 0 },
      task: 'steer', answer: 'position', experimental: true, frame: 'start',
      key: { x: rnd(d * sc[0], 1000), z: rnd(d * sc[1], 1000) }, keyDeg: rnd(norm360(b), 100) % 360, distance: d,
      tolerance: tau, tolDeg: rnd(2 * asind(tau / 2), 100), startHeading: h0,
      target: { b: b, d: d, r: STEER.r, ms: STEER.ms }, control: { v: STEER.v, w: STEER.w, tau: STEER.tau, dead: STEER.dead },
      legs: [], turns: [], path: [[0, 0]], heading: h0, pathLength: 0, speeds: [], splits: [], turnRates: [], ramp: H.RAMP, blend: BLEND, duration: 0,
      ground: groundFor(r.fork('ground'), 2),
    };
  }
  function checkSteer(item, p) {
    var T = item.target, C = item.control, tau = STEER_TOL[p.tolerance];
    if (item.answer !== 'position' || item.frame !== 'start') return 'a steering item answers a position in the start\'s frame';
    if (!T || !within(T.d, STEER.d[0], STEER.d[1]) || !within(T.b, -STEER.b, STEER.b) || T.r !== STEER.r || T.ms !== STEER.ms) return 'the target lies ' + STEER.d.join('–') + ' m away within ±' + STEER.b + '°, a ring of ' + STEER.r + ' m shown ' + STEER.ms + ' ms';
    var sc = sincos(T.b);
    if (item.distance !== T.d || !item.key || Math.abs(item.key.x - T.d * sc[0]) > 0.003 || Math.abs(item.key.z - T.d * sc[1]) > 0.003 || adiff(item.keyDeg, T.b) > 0.02) return 'the steering key is the target';
    if (!C || C.v !== STEER.v || C.w !== STEER.w || C.tau !== STEER.tau || C.dead !== STEER.dead) return 'the control law is the fixed one (' + STEER.v + ' m/s, ' + STEER.w + '°/s, ' + STEER.tau + ' s, ' + STEER.dead + ' dead zone)';
    if (item.tolerance !== tau || Math.abs(item.tolDeg - 2 * asind(tau / 2)) > 0.006) return 'tolerance does not match the level';
    if (item.legs.length || item.turns.length || !isNum(item.startHeading)) return 'a steering item has no route';
    return checkGround(item, 2);
  }

  function generate(rng, params) {
    var p = normParams(params), item = null;
    // a tutorial item keeps its task in params too (an extra param, as Painted Cubes keeps `ask`), so the
    // player's tips can be aimed at it (learn.js tips with when: { dim: 'task' }; v1.2 O39)
    if (p.task) { item = p.task === 'steer' ? steerItem(rng, p) : taskItem(rng, p); item.params.task = p.task; item.seed = rng.seed; return item; }
    if (legCell(p)) {
      item = buildLegs(rng, p, undefined, false); // v1.3: the last-leg answer misses where a pair allows it
      if (item && validate(item) !== true) item = null;
      if (!item) { item = fallback(rng, p); item.fallback = true; }
      item.seed = rng.seed;
      return item;
    }
    // v1.2: every rated cell asks for the target first (the fitted turn on the spot can reach it on any route)
    var strict = STRICT, target = H.drawTarget(rng.fork('target'), axisGap(tolDeg(p)));
    // v1.3: version 2's strict attempts (the same streams: a fresh copy of the item's own stream, then its retry forks)
    // first ask for a route on the item's target that also misses the last-leg answer; where none does, the target
    // cannot be reached that way and version 2's attempts follow unchanged (the last-leg answer may then be right)
    for (var m = 0; m < strict && !item; m++) {
      var im = build(m === 0 ? PX.rng(rng.seed) : rng.fork('retry' + m), p, true, target, false);
      if (im && validate(im) === true) item = im;
    }
    for (var i = 0; i < 50 && !item; i++) {
      var it = build(i === 0 ? rng : rng.fork('retry' + i), p, i < strict, target);
      if (it && validate(it) === true) item = it;
    }
    if (!item) { item = fallback(rng, p); item.fallback = true; } // ARCHITECTURE §5: the engine voids fallback trials
    item.seed = rng.seed;
    return item;
  }

  // A construction known to be valid: Homing's search from fixed forks of the item's stream, without
  // the target and patience rules, tried in order; the tests check that one is valid at every
  // combination of levels.
  function fallback(rng, p) {
    stats.fallbacks++;
    var last = null;
    if (legCell(p)) { // the two-answer construction with many more turn draws (every leg cell qualifies in ≥ 8 % of them)
      last = buildLegs(rng.fork('fallback'), p, 600);
      if (last) return last;
    }
    for (var k = 0; k < 40; k++) {
      var it = build(rng.fork('fallback' + k), p, false);
      if (it) { last = it; if (validate(Object.assign({ seed: 0 }, it)) === true) return it; }
    }
    return last || build(rng.fork('fallback-last'), Object.assign({}, p, { route: 0 }), false);
  }

  /* ------------------------------------------------------------ validation */
  function validate(item) {
    try { return check(item); } catch (e) { return 'validate threw: ' + (e && e.message); }
  }
  function within(x, lo, hi) { return isNum(x) && x >= lo - 1e-9 && x <= hi + 1e-9; }
  // Speeds by level: steady (one speed for every leg, 1.8 ± 10 %, turns at 45°/s); varied between legs
  // (one speed per leg in 1.2–2.0, turns 30–45°/s); varied within legs (two speeds ≥ 0.4 apart, a split).
  function checkSpeeds(item, level) {
    var n = item.legs.length, m = item.turns.length, i;
    if (!Array.isArray(item.speeds) || item.speeds.length !== n || !Array.isArray(item.splits) || item.splits.length !== n || !Array.isArray(item.turnRates) || item.turnRates.length !== m) {
      return 'speeds, splits and turnRates need one entry per leg or turn';
    }
    for (i = 0; i < n; i++) {
      var v = item.speeds[i], f = item.splits[i];
      if (!Array.isArray(v) || v.length !== (level === 2 ? 2 : 1)) return 'leg ' + i + ' needs ' + (level === 2 ? 'two speeds' : 'one speed');
      if (level === 0 && (!within(v[0], STEADY * (1 - JITTER), STEADY * (1 + JITTER)) || v[0] !== item.speeds[0][0])) return 'the steady level walks every leg at one speed of 1.8 m/s ± 10 %';
      if (level > 0 && !(within(v[0], V[0], V[1]) && (v.length < 2 || within(v[1], V[0], V[1])))) return 'leg ' + i + ' speed outside ' + V[0] + '–' + V[1] + ' m/s';
      if (level === 2 && (Math.abs(v[0] - v[1]) < V_GAP - 1e-9 || !within(f, SPLIT[0], SPLIT[1]))) return 'leg ' + i + ' needs two speeds ' + V_GAP + ' m/s apart and a split in ' + SPLIT.join('–');
      if (level < 2 && f !== null) return 'leg ' + i + ' has a split but one speed';
    }
    for (i = 0; i < m; i++) {
      var w = item.turnRates[i];
      if (item.curved && i < n - 1) { if (w !== 0) return 'walked turn ' + i + ' has a rate on the spot'; continue; } // v1.3: its rate is the walk's
      if (level === 0 ? w !== W[1] : !within(w, W[0], W[1])) return 'turn ' + i + ' rate does not match the speed level';
    }
    if (item.ramp !== H.RAMP || item.blend !== BLEND) return 'ramp and blend must be the model\'s';
    if (!within(item.walkSpeed, WALK[0], WALK[1])) return 'walkSpeed outside ' + WALK.join('–') + ' m/s';
    return checkMotion(item); // v1.3: curved items timed with their walked turns (Homing's checkMotion otherwise)
  }
  // Nothing in the item can be a fix: no objects, and ground marks of the level's kind from their own seed.
  function checkGround(item, flow) {
    var g = item.ground, f = FLOWS[flow];
    if (item.landmarks !== undefined || item.objects !== undefined) return 'Reckon items carry no landmarks or objects';
    if (!g || g.kind !== f.kind || g.density !== f.density || !Array.isArray(g.size) || g.size[0] !== f.size[0] || g.size[1] !== f.size[1]) return 'the ground does not match the flow level';
    if (!Number.isInteger(g.seed) || g.seed < 1 || g.seed > 2147483646) return 'the ground needs its own seed';
    if (f.life ? !(Array.isArray(g.life) && g.life[0] === f.life[0] && g.life[1] === f.life[1]) : g.life !== undefined) return 'the ground marks\' lifetime does not match the flow level';
    return true;
  }
  // The tutorial rungs' motion (taskItem): their own slow speeds, at every speed level.
  function checkTaskSpeeds(item) {
    var n = item.legs.length, i;
    if (!Array.isArray(item.speeds) || item.speeds.length !== n || !Array.isArray(item.splits) || item.splits.length !== n || !Array.isArray(item.turnRates) || item.turnRates.length !== item.turns.length) {
      return 'speeds, splits and turnRates need one entry per leg or turn';
    }
    for (i = 0; i < n; i++) {
      var v = item.speeds[i];
      if (!Array.isArray(v) || v.length !== 1 || !within(v[0], TASK_SPEED * (1 - JITTER), TASK_SPEED * (1 + JITTER)) || item.splits[i] !== null) return 'a tutorial walk goes at one speed of ' + TASK_SPEED + ' m/s ± 10 %';
    }
    for (i = 0; i < item.turnRates.length; i++) if (item.turnRates[i] !== TASK_RATE) return 'a tutorial turn goes at ' + TASK_RATE + '°/s';
    if (item.ramp !== H.RAMP || item.blend !== BLEND) return 'ramp and blend must be the model\'s';
    if (!within(item.walkSpeed, WALK[0], WALK[1])) return 'walkSpeed outside ' + WALK.join('–') + ' m/s';
    return H.checkMotion(item);
  }
  function checkTask(item, p) {
    var ok;
    if (item.task === 'heading') {
      if (item.answer !== 'angle' || item.legs.length !== 0 || !Array.isArray(item.turns) || item.turns.length !== 1) return 'a heading item turns once on the spot and answers an angle';
      var T = item.turns[0];
      if (!within(Math.abs(T), HEADING_TURN[0], HEADING_TURN[1])) return 'the heading item\'s turn is outside ' + HEADING_TURN.join('–') + '°';
      if (adiff(item.key, -T) > 0.02 || item.keyDeg !== item.key || item.tolerance !== TOL_POINT[p.tolerance]) return 'the heading item\'s key is −turn';
      if (adiff(item.heading, item.startHeading + T) > 0.02) return 'heading does not match the turn';
    } else if (item.task === 'distance') {
      if (item.answer !== 'position' || item.legs.length !== 1 || item.turns.length !== 0) return 'a distance item walks one leg and answers a position';
      var L = item.legs[0];
      if (!within(L, DIST_LEG[0], DIST_LEG[1]) || !item.key || item.key.x !== 0 || item.key.z !== L || item.distance !== L) return 'the distance item\'s key is L straight ahead';
      if (item.tolerance !== TOL_RETURN[p.tolerance]) return 'tolerance does not match the level';
    } else return 'unknown task';
    ok = checkTaskSpeeds(item);
    if (ok !== true) return ok;
    if (item.task === 'distance' && Math.abs(item.walkSpeed - item.speeds[0][0]) < 0.4 - 1e-9) return 'the second walk needs another speed';
    return checkGround(item, p.flow);
  }
  function check(item) {
    if (!item || item.ex !== 'reckon') return 'not a reckon item';
    var p = item.params;
    if (!p) return 'params missing';
    if (VARIANTS.indexOf(p.variant) < 0) return 'unknown variant';
    var dims = [['route', ROUTES], ['flow', FLOWS], ['speed', SPEEDS], ['tolerance', TOL_POINT], ['legs', LEGS_LEVELS], ['rung', RUNGS]];
    for (var d = 0; d < dims.length; d++) {
      var v = p[dims[d][0]];
      if (!Number.isInteger(v) || v < 0 || v >= dims[d][1].length) return 'params.' + dims[d][0] + ' out of range';
    }
    if (item.experimental !== true) return 'experimental missing';
    if (item.task === 'steer') return checkSteer(item, p); // v1.3: its own frame (the start's) and no route
    if (item.frame !== 'end') return 'frame missing';
    if (item.task !== undefined) return checkTask(item, p);
    if (item.answer !== (p.variant === 'point' ? 'angle' : 'position')) return 'the answer type does not match the variant';
    var tol = tolDeg(p);
    if (item.tolerance !== (p.variant === 'point' ? TOL_POINT : TOL_RETURN)[p.tolerance] || Math.abs(item.tolDeg - tol) > 0.006) return 'tolerance does not match the level';
    var rt = ROUTES[p.route], lc = legCell(p), out = {}, cv = curvedOf(p);
    if (cv ? item.curved !== true : item.curved !== undefined) return cv ? 'a curved-legs item walks its turns (curved: true)' : 'only a curved-legs item walks its turns';
    var ok = (cv ? checkRouteCurved : H.checkRoute)(item, rt.legs, TURNS[rt.turns], out, { rot: ROT, dMin: dMinOf(p), leg: lc ? LEG2 : undefined, path: lc ? PATH2 : undefined });
    if (ok !== true) return ok;
    if (out.dist > D_MAX + 1e-9) return 'the route ends more than ' + D_MAX + ' m from the start';
    // The key from the stored path: bearing of the start from the end, minus the final heading.
    var key = norm360(out.back - (item.startHeading + sum(item.turns)));
    if (!isNum(item.keyDeg) || adiff(key, item.keyDeg) > 0.02) return 'the key does not match the route';
    if (p.variant === 'point' ? item.key !== item.keyDeg : !(item.key && Math.abs(item.key.x - out.dist * Math.sin(key * Math.PI / 180)) < 0.003 && Math.abs(item.key.z - out.dist * Math.cos(key * Math.PI / 180)) < 0.003)) {
      return 'the answer key does not match the route';
    }
    var gap = axisGap(tol);
    if (adiff(key, 0) < gap - 1e-9 || adiff(key, 180) < gap - 1e-9) return 'the start is within ' + rnd(gap, 10) + '° of straight ahead or behind';
    if (!shortcutsMiss(key, item.turns, tol)) return 'a shortcut answer (turns reversed, heading not updated or mirror) lands within the tolerance';
    ok = lc ? checkAlts(item, p, key) : item.alts === undefined && item.alt === undefined ? true : 'only a legs-decide item has alternatives';
    if (ok !== true) return ok;
    ok = checkStops(item, p, out.g);
    if (ok !== true) return ok;
    ok = checkSpeeds(item, p.speed);
    if (ok !== true) return ok;
    if (item.duration > MAX_MOTION + 1e-9) return 'the route moves for more than ' + MAX_MOTION + ' s';
    return checkGround(item, p.flow);
  }

  // v1.3: H.checkRoute for curved items (legs 0 … n − 2 walk turns[i] as arcs, the last leg straight, then the turn
  // on the spot): the legs and their lengths, the band of every walked turn, a radius of at least R_MIN for each, the
  // turn on the spot, the path from them (closed-form arcs), the distances, every leg after the first at least
  // NEAR_START from the start along its arc, the heading and the way back. Same result as H.checkRoute (out.g, back,
  // dist).
  function checkRouteCurved(item, n, band, out, opts) {
    var o = opts || {}, leg = o.leg || H.LEG, pth = o.path || H.PATH, dMin = isNum(o.dMin) ? o.dMin : H.END_MIN, i;
    if (!Array.isArray(item.legs) || item.legs.length !== n) return 'the route needs ' + n + ' legs';
    if (!Array.isArray(item.turns) || item.turns.length !== n) return 'the route needs ' + n + ' turns';
    for (i = 0; i < n; i++) if (!isNum(item.legs[i]) || item.legs[i] < leg[0] - 1e-9 || item.legs[i] > leg[1] + 1e-9) return 'leg ' + i + ' is too short to see or too long';
    var total = sum(item.legs);
    if (total < pth[0] - 1e-9 || total > pth[1] + 1e-9) return 'the route is shorter than ' + pth[0] + ' m or longer than ' + pth[1] + ' m';
    if (!isNum(item.pathLength) || Math.abs(item.pathLength - total) > 0.006) return 'pathLength does not match the legs';
    for (i = 0; i < n - 1; i++) {
      var t = item.turns[i];
      if (!isNum(t) || Math.abs(t) < band.lo - 1e-9 || Math.abs(t) > band.hi + 1e-9 || Math.abs(t) > CURVE_HI + 1e-9) return 'walked turn ' + i + ' is outside the ' + band.name + ' band';
      if (radiusOf(item.legs[i], t) < R_MIN - 1e-9) return 'leg ' + i + ' turns on a radius under ' + R_MIN + ' m';
    }
    if (!(isNum(item.turns[n - 1]) && Math.abs(item.turns[n - 1]) >= ROT[0] - 1e-9 && Math.abs(item.turns[n - 1]) <= ROT[1] + 1e-9)) return 'the turn on the spot at the end is outside ' + ROT.join('–') + '°';
    if (!isNum(item.startHeading)) return 'startHeading missing';
    var g = routeOf(item.startHeading, item.legs, item.turns, n - 1);
    if (!Array.isArray(item.path) || item.path.length !== n + 1) return 'path has the wrong length';
    for (i = 0; i <= n; i++) {
      var q = item.path[i];
      if (!Array.isArray(q) || Math.abs(q[0] - g.path[i][0]) > 0.002 || Math.abs(q[1] - g.path[i][1]) > 0.002) return 'path point ' + i + ' does not follow from the legs and turns';
    }
    var E = item.path[n], back = compass(-E[0], -E[1]), dist = Math.sqrt(E[0] * E[0] + E[1] * E[1]);
    if (dist < dMin - 1e-9) return 'the route ends too close to the start';
    if (Math.abs(dist - item.distance) > 0.002) return 'distance does not match the route';
    for (i = 1; i < n; i++) if (legDist(0, 0, g.segs[i]) < H.NEAR_START - 1e-6) return 'leg ' + i + ' passes within ' + H.NEAR_START + ' m of the start';
    if (adiff(item.heading, item.startHeading + sum(item.turns)) > 0.02 || adiff(item.returnBearing, back) > 0.02) return 'heading or returnBearing does not match the route';
    out.g = g; out.back = back; out.dist = dist;
    return true;
  }
  // v1.3: the stops of an item at its params (stopsOf): which legs they end, and the start's direction and distance
  // there, re-derived from the route. An item without stops has none of these fields.
  function checkStops(item, p, g) {
    var want = stopsOf(p), n = item.legs.length;
    if (!want) return item.stops === undefined && item.stopKeys === undefined && item.stopDist === undefined ? true : 'only an item with stops has stops';
    var S = item.stops, path = g && g.path ? g.path : item.path;
    if (!Array.isArray(S) || S.length !== want || !Array.isArray(item.stopKeys) || item.stopKeys.length !== want || !Array.isArray(item.stopDist) || item.stopDist.length !== want) return 'the item needs ' + want + ' stop(s)';
    for (var i = 0; i < want; i++) {
      if (!Number.isInteger(S[i]) || S[i] < 1 || S[i] > n - 2 || (i && S[i] <= S[i - 1])) return 'a stop ends leg 1 to ' + (n - 2) + ', in order';
      var st = stopAt(item, S[i], path);
      if (!isNum(item.stopKeys[i]) || adiff(st.key, item.stopKeys[i]) > 0.02 || !isNum(item.stopDist[i]) || Math.abs(st.dist - item.stopDist[i]) > 0.002) return 'stop ' + i + ' does not match the route';
    }
    return true;
  }

  // The two alternatives of a legs-decide item (v1.2): each re-derived from its own legs and the shared turns, each
  // passing every rule; their keys more than keySep apart; the item shows one of them.
  function checkAlts(item, p, key) {
    var A = item.alts, n = ROUTES[p.route].legs, tol = tolDeg(p), gap = axisGap(tol);
    if (!Array.isArray(A) || A.length !== 2 || (item.alt !== 0 && item.alt !== 1)) return 'a legs-decide item needs two alternatives and the one shown';
    for (var i = 0; i < 2; i++) {
      var a = A[i];
      if (!a || !Array.isArray(a.legs) || a.legs.length !== n || !a.legs.every(function (L) { return isNum(L) && L >= LEG2[0] - 1e-9 && L <= LEG2[1] + 1e-9; })) return 'alternative ' + i + ' needs ' + n + ' legs of ' + LEG2.join('–') + ' m';
      var tot = sum(a.legs);
      if (tot < PATH2[0] - 1e-9 || tot > PATH2[1] + 1e-9) return 'alternative ' + i + ' is shorter than ' + PATH2[0] + ' m or longer than ' + PATH2[1] + ' m';
      var g = routeOf(item.startHeading, a.legs, item.turns, nArcOf(p));
      if (!isNum(a.key) || adiff(g.key, a.key) > 0.02) return 'alternative ' + i + "'s key does not follow from its legs";
      if (item.curved) for (var j = 0; j < n - 1; j++) if (radiusOf(a.legs[j], item.turns[j]) < R_MIN - 1e-9) return 'alternative ' + i + ' turns on a radius under ' + R_MIN + ' m';
      if (!legOk(g, item.turns, p, tol, gap - SAFE)) return 'alternative ' + i + ' breaks a route rule';
    }
    if (adiff(A[0].key, A[1].key) <= keySep(p)) return 'the alternatives lie within ' + rnd(keySep(p), 10) + '° of each other';
    var S = A[item.alt];
    if (S.legs.some(function (L, k) { return L !== item.legs[k]; }) || adiff(S.key, key) > 0.02) return 'the item does not show its alternative';
    return true;
  }

  /* ------------------------------------------------------------ scoring */
  // point: degrees clockwise from the final heading. return: { x, z } in the frame 'end' (x right, z ahead).
  // v1.3: an item with stops takes { angle, stops: [deg | null] } (point) or { x, z, stops } (return); a plain angle
  // or place still scores (no stop answered). The stops' errors go to detail.stops ([{ signed, error } | null]); they
  // never change correct, value or value2. A steering item (task 'steer') scores like a walk back, in the start's
  // frame, with the overshoot along the way to the target (radial, m) and the miss beside it (lateral, m, + right).
  function score(item, response) {
    var bad = { correct: false, value: null, detail: { invalid: true } }, out;
    if (item.answer === 'angle') {
      var a = isNum(response) ? response : response && typeof response === 'object' && isNum(response.angle) ? response.angle : null;
      if (a === null) return bad;
      var signed = norm180(a - item.key), error = Math.abs(signed);
      // value: the signed angle error (degrees, + clockwise of the start); the trial log keeps it as is
      out = { correct: error <= item.tolerance + 1e-9, value: rnd(signed, 100), detail: { signed: rnd(signed, 100), error: rnd(error, 100) } };
    } else {
      if (!response || typeof response !== 'object' || !isNum(response.x) || !isNum(response.z)) return bad;
      var dx = response.x - item.key.x, dz = response.z - item.key.z, posErr = Math.sqrt(dx * dx + dz * dz), d = item.distance;
      var r = Math.sqrt(response.x * response.x + response.z * response.z), dir = r > 1e-6 ? compass(response.x, response.z) : null;
      // value: the signed angle error of the way walked (degrees; null without a walk); value2 (trial column
      // 13): the distance ratio, walked ÷ true. The position error stays in the detail (posErr, rel).
      var signedR = dir === null ? null : rnd(norm180(dir - item.keyDeg), 10);
      out = {
        correct: posErr <= item.tolerance * d + 1e-9, value: signedR, value2: rnd(r / d, 1000),
        detail: { posErr: rnd(posErr, 100), rel: rnd(posErr / d, 1000), dist: rnd(r, 100), ratio: rnd(r / d, 1000), dir: dir === null ? null : rnd(dir, 10), signed: signedR },
      };
      if (item.task === 'steer') {
        var u = sincos(item.keyDeg); // the way to the target: radial along it, lateral to its right
        out.detail.radial = rnd(response.x * u[0] + response.z * u[1] - d, 100);
        out.detail.lateral = rnd(response.x * u[1] - response.z * u[0], 100);
      }
    }
    if (Array.isArray(item.stops)) {
      var given = response && typeof response === 'object' && Array.isArray(response.stops) ? response.stops : [];
      out.detail.stops = item.stops.map(function (k, i) {
        var q = given[i];
        if (!isNum(q)) return null;
        var sg = norm180(q - item.stopKeys[i]);
        return { signed: rnd(sg, 100), error: rnd(Math.abs(sg), 100) };
      });
    }
    return out;
  }

  /* ------------------------------------------------------------ the player's own errors (feedback) */
  // One entry per answered scored item, kept by the view (last HIST_N): [tSec, variant (0 point, 1
  // return), key (deg), answer direction (deg, null if none), home distance d (m), walked r (m; −1 for
  // point items), route length (m), right (1/0), display class (0 phone, 1 wide; entries without it are
  // older)]. Reckon is rated per display, so the bias line counts one class at a time.
  var HIST_N = 40;
  function entry(item, response, result, tSec, display) {
    if (!item || item.task || item.fallback || !result || !result.detail || result.detail.invalid) return null;
    // v1.3: an item with stops answers { angle, stops } (point)
    var ang = isNum(response) ? response : response && typeof response === 'object' && isNum(response.angle) ? response.angle : null;
    var ret = item.answer === 'position', dir = ret ? result.detail.dir : ang === null ? null : norm360(ang);
    var e = [Math.round(tSec || 0), ret ? 1 : 0, item.keyDeg, dir === null || dir === undefined ? null : rnd(dir, 10), rnd(item.distance, 100),
      ret ? rnd(result.detail.dist, 100) : -1, rnd(item.pathLength, 10), result.correct ? 1 : 0];
    if (display === 0 || display === 1) e.push(display);
    return e;
  }
  function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  // A robust summary of the last n entries (R1 §8.1(c), §9 risk 6: worded as a tendency):
  //   turn: median overshoot of the homing turn (|answer| − |key|, same side only; + = turned too far)
  //   ratio: median walked / home distance over return items; swaps: answers on the other side
  // display (0 or 1): only that class's entries (older entries without a class count for both).
  function bias(hist, n, display) {
    var list = (Array.isArray(hist) ? hist : []).filter(function (e) { return Array.isArray(e) && e.length >= 8 && (display === undefined || e.length < 9 || e[8] === display); }).slice(-(n || 20));
    var over = [], ratios = [], swaps = 0, sides = 0;
    list.forEach(function (e) {
      if (e[3] === null) return;
      var k = norm180(e[2]), q = norm180(e[3]);
      if (Math.abs(k) >= 20 && Math.abs(k) <= 160 && Math.abs(q) >= 5 && Math.abs(q) <= 175) {
        sides++;
        if ((k < 0) === (q < 0)) over.push(Math.abs(q) - Math.abs(k)); else swaps++;
      }
      if (e[1] === 1 && e[5] >= 0 && e[4] > 0) ratios.push(e[5] / e[4]);
    });
    return {
      n: list.length, turnN: over.length, turn: over.length >= 5 ? rnd(median(over), 1) : null,
      ratioN: ratios.length, ratio: ratios.length >= 3 ? rnd(median(ratios), 100) : null, swaps: swaps, sides: sides,
    };
  }

  /* ------------------------------------------------------------ v1.3: the drift trend over weeks (note N1 §4.4) */
  // The record field 'reckonLog' (js/ex/reckon/view.js) keeps the last LOG_N entries in entry()'s form, for Progress.
  // driftTrend(rows, opts) → { ret, point, band, min } for one display class (opts.display: 0 phone, 1 wide; entries
  // without a class count for both), opts.weekOf(tSec) → a sortable week key (default: the local Monday, 'YYYY-MM-DD'):
  //   ret    walks back whose route lies within DRIFT_BAND m: the end error per metre of the route, in cm per m (100 ×
  //          the distance from the stop to the start ÷ the route's length: the reporting part of the error does not
  //          grow with the route, so one band of lengths keeps the weeks comparable as the engine lengthens routes)
  //   point  pointing routes: the absolute angle error (°)
  // Each is { bins: [{ from, to, n, med, q1, q3 }], pending (the routes of a trailing week still under DRIFT_MIN),
  // change }: routes are binned by week, a week of fewer than DRIFT_MIN routes merging into the next (a bin may span
  // weeks: from … to); change is 'lower' or 'higher' only when the latest bin's middle half (q1 … q3) and the first's
  // do not overlap, else null (the wording says nothing about change then). Quartiles interpolate linearly.
  var DRIFT_BAND = [15, 28], DRIFT_MIN = 15, LOG_N = 600;
  function quantile(sorted, q) {
    var pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  function weekKeyOf(tSec) {
    var U = PX.util, day = U.dayKey(tSec * 1000), n = U.dayNum(day);
    return U.addDays(day, -((n + 3) % 7)); // 1970-01-01 was a Thursday
  }
  function trendBins(list) {
    list.sort(function (a, b) { return a.wk < b.wk ? -1 : a.wk > b.wk ? 1 : a.t - b.t; });
    var out = [], cur = null;
    list.forEach(function (x, i) {
      if (!cur) cur = { from: x.wk, to: x.wk, vals: [] };
      cur.to = x.wk;
      cur.vals.push(x.v);
      var next = list[i + 1];
      if (cur.vals.length >= DRIFT_MIN && (!next || next.wk !== x.wk)) { out.push(cur); cur = null; } // a bin closes at a week's end
    });
    var bins = out.map(function (b) {
      var v = b.vals.slice().sort(function (x, y) { return x - y; });
      return { from: b.from, to: b.to, n: v.length, med: rnd(quantile(v, 0.5), 10), q1: rnd(quantile(v, 0.25), 10), q3: rnd(quantile(v, 0.75), 10) };
    });
    var first = bins[0], last = bins[bins.length - 1];
    var change = bins.length >= 2 ? (last.q3 < first.q1 ? 'lower' : last.q1 > first.q3 ? 'higher' : null) : null;
    return { bins: bins, pending: cur ? cur.vals.length : 0, change: change };
  }
  function driftTrend(rows, opts) {
    var o = opts || {}, disp = o.display, weekOf = typeof o.weekOf === 'function' ? o.weekOf : weekKeyOf, ret = [], pt = [];
    (Array.isArray(rows) ? rows : []).forEach(function (e) {
      if (!Array.isArray(e) || e.length < 8 || !isNum(e[0]) || !isNum(e[2]) || !isNum(e[3])) return;
      if ((disp === 0 || disp === 1) && e.length >= 9 && e[8] !== disp) return;
      var wk = weekOf(e[0]);
      if (e[1] === 1) {
        var d = e[4], r = e[5], L = e[6];
        if (!(isNum(d) && d > 0 && isNum(r) && r >= 0 && isNum(L) && L >= DRIFT_BAND[0] - 1e-9 && L <= DRIFT_BAND[1] + 1e-9)) return;
        var c = Math.cos((e[3] - e[2]) * Math.PI / 180), pe = Math.sqrt(Math.max(0, d * d + r * r - 2 * d * r * c));
        ret.push({ wk: wk, t: e[0], v: 100 * pe / L });
      } else pt.push({ wk: wk, t: e[0], v: adiff(e[3], e[2]) });
    });
    return { ret: trendBins(ret), point: trendBins(pt), band: DRIFT_BAND.slice(), min: DRIFT_MIN };
  }
  // The log's two-tab merge and repair: entries of either side once each (by value), in time order, the last LOG_N.
  function logRows(a, b) {
    var seen = {}, out = [];
    [].concat(Array.isArray(a) ? a : [], Array.isArray(b) ? b : []).forEach(function (e) {
      if (!Array.isArray(e) || (e.length !== 8 && e.length !== 9) || !e.every(function (v) { return v === null || isNum(v); })) return;
      var k = e.join(',');
      if (seen[k]) return;
      seen[k] = 1;
      out.push(e.slice());
    });
    out.sort(function (x, y) { return x[0] - y[0]; });
    return out.length > LOG_N ? out.slice(out.length - LOG_N) : out;
  }

  /* ------------------------------------------------------------ the numbers behind the feedback (v1.2 O40) */
  // feedback(item, result) → { dist, drift } for the view's text (RV-play-nav-knots, Reckon's feedback):
  //   dist (walked items): { pct: whole % off, word: 'even' | 'short' | 'long' }; 'even' when it rounds to
  //     0 %, so the text never reads "0 % too far"
  //   drift (route items walked back): { ep: m off, walked: m in all (the route plus the walk back; the text
  //     says so), cm: cm per metre walked, limCm: this item's own limit in the same unit, τ·d / walked, so
  //     cm ≤ limCm exactly when the answer is right (a yardstick from the scoring rule, not a norm) }
  function feedback(item, result) {
    var d = result && result.detail ? result.detail : {}, out = { dist: null, drift: null };
    if (!item || item.answer !== 'position' || !isNum(d.ratio)) return out;
    var pct = Math.round(Math.abs(d.ratio - 1) * 100);
    out.dist = { pct: pct, word: pct === 0 ? 'even' : d.ratio < 1 ? 'short' : 'long' };
    if (!item.task && isNum(d.posErr) && isNum(d.dist) && isNum(item.pathLength)) {
      var walked = Math.max(1, item.pathLength + d.dist);
      out.drift = { ep: rnd(d.posErr, 10), walked: Math.round(walked), cm: Math.round(100 * d.posErr / walked), limCm: Math.round(100 * item.tolerance * item.distance / walked) };
    }
    return out;
  }

  // v1.2 wave 2 (W2-bets' request; CONTRACT-v1.2 conflict 9): does the reveal show the calibration detail (the
  // bias line and the habit chart)? Yes on calib-detail items (the player sets ctx.layer: players outside the bet
  // trials always, and the detail arm) and where the host passes no layer at all (the dev harness); not in the
  // plain arm ('' or another layer), which keeps this answer's own errors.
  function showDetail(ctx) { return !ctx || ctx.layer === undefined || ctx.layer === 'calib-detail'; }

  /* ------------------------------------------------------------ timing */
  var RESPONSE_MS = 5000;   // typical time to turn to face the start and confirm
  var STOP_MS = 2000;       // after the walk back: stopping and confirming
  // Mean route length (m), walk-back distance (m) and turn on the spot (°) per route level, as the generator
  // draws them (v1.2, version 2; _L: where the legs decide), measured on 2 × 1 152 × 4 items; the node test keeps
  // estMs within 15 % of the generated items' mean. Motion is capped at MAX_MOTION as the speed plan caps it.
  var MEAN_PATH = [15.6, 21.2, 16.2, 23.1, 24.4, 24.2, 25.1, 24.5], MEAN_D = [10.6, 16.9, 6.8, 8.2, 16.1, 6.8, 8.0, 7.1];
  var MEAN_ROT = [81, 80, 80, 88, 82, 92, 86, 71];
  var MEAN_PATH_L = { 2: 19.0, 3: 22.1, 5: 23.4, 6: 24.3, 7: 24.1 }, MEAN_D_L = { 2: 7.6, 3: 9.0, 5: 6.8, 6: 7.7, 7: 6.5 }, MEAN_ROT_L = { 2: 83, 3: 88, 5: 91, 6: 92, 7: 87 };
  // v1.3 (version 4): curved items (_C: their own means, measured the same way) turn on the spot only at the end, and
  // each stop adds a pointing answer (RESPONSE_MS).
  var MEAN_PATH_C = { 1: 20.4, 3: 24.8, 4: 24.4, 6: 26.3 }, MEAN_D_C = { 1: 17.3, 3: 12.3, 4: 17.3, 6: 7.6 }, MEAN_ROT_C = { 1: 81, 3: 82, 4: 81, 6: 90 };
  function estMs(params) {
    var p = normParams(params), rt = ROUTES[p.route], band = TURNS[rt.turns], lc = legCell(p), cv = curvedOf(p);
    if (p.task === 'steer') return Math.round(LEAD_MS + STEER.ms + 1000 * (STEER.d[0] + STEER.d[1]) / 2 / (STEER.v / 2) + STOP_MS);
    var v = p.speed === 0 ? STEADY : V_MEAN, w = p.speed === 0 ? W[1] : (W[1] - W[0]) / Math.log(W[1] / W[0]);
    var M = cv ? [MEAN_PATH_C, MEAN_D_C, MEAN_ROT_C] : lc ? [MEAN_PATH_L, MEAN_D_L, MEAN_ROT_L] : [MEAN_PATH, MEAN_D, MEAN_ROT];
    var path = M[0][p.route], d = M[1][p.route], rot = M[2][p.route];
    var motion = cv ? Math.min(MAX_MOTION, path / v + rot / w + (rt.legs + 1) * H.RAMP)
      : Math.min(MAX_MOTION, path / v + ((rt.legs - 1) * (band.lo + band.hi) / 2 + rot) / w + 2 * rt.legs * H.RAMP);
    var answer = RESPONSE_MS * (1 + stopsOf(p)) + (p.variant === 'return' ? 1000 * d / ((WALK[0] + WALK[1]) / 2) + STOP_MS : 0);
    return Math.round(LEAD_MS + 1000 * motion + answer);
  }

  function routeName(rt) { return rt.legs + ' legs, ' + TURNS[rt.turns].name + ' turns (' + TURNS[rt.turns].lo + '–' + TURNS[rt.turns].hi + '°)'; }

  PX.ex.define({
    id: 'reckon', version: 4, code: 'EX-12', name: 'Reckon (experimental)', short: 'Reckon', experimental: true,
    abilities: ['NAV'], cell: 'extrinsic-dynamic', role: 'train', answer: 'angle', answers: { point: 'angle', return: 'position' },
    bet: 'calibrate', format: { point: 'reckon:walk-point-start', return: 'reckon:walk-back-start' }, // v1.2 wave 2 (W2-bets): PLAN milestone 4, CONTRACT-v1.2 S; note T1 §3.2
    layers: { calib: true }, // v1.2 wave 2 (W2-bets' request of 22:10 UTC): the bias line and habit chart in view.js are the calibration-detail arm
    perDisplay: true, variants: VARIANTS.slice(), extraParams: ['task'],
    requires: ['homing'], // its route model (gen.js) and its 3D kit (view.js): load Homing's files first
    dims: [
      { key: 'route', label: 'Route', levels: ROUTES.map(routeName), step: (routeCost(ROUTES[ROUTES.length - 1]) - routeCost(ROUTES[0])) / (ROUTES.length - 1) },
      { key: 'flow', label: 'Ground', levels: FLOWS.map(function (f) { return f.name; }), step: MODEL.flow },
      { key: 'speed', label: 'Speed', levels: SPEEDS.slice(), step: MODEL.speed },
      { key: 'tolerance', label: 'Tolerance', levels: TOL_POINT.map(function (t, i) { return '±' + t + '° or ' + Math.round(100 * TOL_RETURN[i]) + ' % of the way back'; }), step: MODEL.tolerance },
      // v1.2: 'the legs decide' where the route has room (LEG_CELLS); its step is hand-set (note N1 §3.4 #1)
      { key: 'legs', label: 'Legs', levels: LEGS_LEVELS.slice(), step: MODEL.legs },
      // v1.3 (version 4): the later rungs, one dim (stops, then curved legs); where a level does nothing it costs nothing
      { key: 'rung', label: 'Later rung', levels: RUNGS.slice(), step: MODEL.stop },
    ],
    ignores: ignores,
    base: difficulty({ variant: 'point', route: 0, flow: 0, speed: 0, tolerance: 0, legs: 0, rung: 0 }),
    difficulty: difficulty,
    chance: chance,
    estMs: estMs,
    generate: generate,
    validate: validate,
    score: score,
    lib: {
      VARIANTS: VARIANTS, TASKS: TASKS, ROUTES: ROUTES, TURNS: TURNS, FLOWS: FLOWS, SPEEDS: SPEEDS, TOL_POINT: TOL_POINT, TOL_RETURN: TOL_RETURN,
      MODEL: MODEL, STEADY: STEADY, JITTER: JITTER, V: V, V_GAP: V_GAP, W: W, BLEND: BLEND, SPLIT: SPLIT, WALK: WALK, D_MAX: D_MAX,
      LEAD_MS: LEAD_MS, MAX_MOTION: MAX_MOTION, RESPONSE_MS: RESPONSE_MS, STOP_MS: STOP_MS, MEAN_PATH: MEAN_PATH, MEAN_D: MEAN_D, HEADING_TURN: HEADING_TURN, DIST_LEG: DIST_LEG,
      TASK_RATE: TASK_RATE, TASK_SPEED: TASK_SPEED,
      LEGS_LEVELS: LEGS_LEVELS, ROT: ROT, LEG2: LEG2, PATH2: PATH2, SEP_PAD: SEP_PAD, D_MIN: D_MIN, D_MIN_RETURN: D_MIN_RETURN, LEG_CELLS: LEG_CELLS,
      LAST_PAD: LAST_PAD, LAST_DRAWS: LAST_DRAWS, lastMiss: lastMiss,
      legCell: legCell, halfWidth: halfWidth, keySep: keySep, dMinOf: dMinOf, buildLegs: buildLegs, legOk: legOk, drawRot: drawRot, checkAlts: checkAlts, showDetail: showDetail,
      MARGIN: MARGIN, SAFE: SAFE, HIST_N: HIST_N, stats: stats, homing: H,
      normParams: normParams, routeCost: routeCost, tolDeg: tolDeg, axisGap: axisGap, shortcuts: shortcuts, shortcutsMiss: shortcutsMiss, spreads: spreads,
      build: build, assemble: assemble, speedPlan: speedPlan, drawSpeeds: drawSpeeds, taskItem: taskItem, fallback: fallback, keyXZ: keyXZ,
      entry: entry, bias: bias, median: median,
      // the gentle motion profile (Homing's, curved items too; v1.2 O36) and the feedback numbers (v1.2 O40)
      GENTLE: H.GENTLE, gentle: gentle, feedback: feedback,
      // v1.3 (version 4): the later rungs (stops, curved legs) and the steering rung, and the motion that plays them
      RUNGS: RUNGS, R_MIN: R_MIN, CURVE_HI: CURVE_HI, ARC_RATE: ARC_RATE, STEER: STEER, STEER_TOL: STEER_TOL,
      stopsOf: stopsOf, curvedOf: curvedOf, nArcOf: nArcOf, routeOf: routeOf, legDist: legDist, radiusOf: radiusOf, chordOf: chordOf, arcMin: arcMin,
      searchCurved: searchCurved, stopAt: stopAt, steerItem: steerItem, checkSteer: checkSteer, ignores: ignores,
      plan: planOf, poseAt: poseAt, motionSeconds: motionSeconds, checkMotion: checkMotion,
      // v1.3: the drift trend on Progress (note N1 §4.4) and its log
      DRIFT_BAND: DRIFT_BAND, DRIFT_MIN: DRIFT_MIN, LOG_N: LOG_N, driftTrend: driftTrend, trendBins: trendBins, quantile: quantile, weekKeyOf: weekKeyOf, logRows: logRows,
    },
  });
})(window.PX);
