/* EX-24 Pen in mind (experimental): generator, validator and scorer (pure; ARCHITECTURE.md §5, docs/dev/EXERCISE-GUIDE.md
   §3–4; design: docs/research/v1.3/R3-new-exercises.md §4.4; scope: docs/dev/v1.3/PART3.md, P3-I; notes:
   docs/dev/progress/P3-I.md).

   An invisible pen moves on a dot lattice. Its moves come one at a time, an arrow with a count (→ 2: two dots to the
   right), each for a set time, and vanish; the pen and its line are never drawn. Then one question:
     shape  which of four drawings did the pen make? (choice, chance 1/4)
     cross  how many times did the line cross or touch itself: 0, 1, 2 or 3? (choice, chance 1/4)
     where  which dot did the pen stop on? (point, chance 1/dots). A running tally of the pen's position solves it at
            any length, so R3 §4.4 keeps it to the start: it is the tutorial's question (Try 1 and 2, four moves) and a
            Free play pick, and automatic choices deal shape and cross only (trainVariants; the engine has no per-level
            variant filter, and a first-stage run of one variant would deal twenty; DECISIONS).
   Moves: drawings and crossings 7 to 12 (the moves dim), the end point three fewer (4 to 9).
   CHC visual imagery (IM; R3 §4.1): building a figure from input that never shows it, then inspecting it. The task is
   the line-pattern task of the imagery-quality factor (Burton & Fogarty 2003, R3 §4.1), built as a game; no test's
   items or instructions are used (js/ui/overlap.js). Its nearest probe is Pattern Memory (grid patterns shown briefly,
   then recalled): Pen in mind never shows the figure before the question (tests/node/penmind.test.mjs names the
   boundary).

   The walk. Moves alternate between across and up-down (two moves the same way would be one move), each 1 to 3 dots,
   all on the lattice; the first move's axis is drawn. The line never runs along itself (no stretch between two
   neighbouring dots drawn twice) and never ends where it began, so where it meets itself it does so at a dot, as a +
   or a T that a drawing shows (a dot is met at most twice). Its crossings are those dots.

   Drawings (shape). Four walks from one base with two choice points, each an exchange of two moves on one axis: a
   flip (two moves of equal length in opposite directions: the stretch between them moves to the other side) and a
   length swap (two moves the same way with different lengths: the stretch between them shifts by the difference). The
   four drawings are the four combinations; the key is one of them at random and the order is shuffled. In choice space
   each drawing is one exchange from two others and two from the third, so none is the hub, and since the key is drawn
   after the four, stem-blind solvers (odd one out, most like the others) sit at chance. An exchange on one axis keeps
   the end point, the total length, the number of lines and the lengths and directions used, and a pair of choice
   points is kept only where all four drawings fill the same box on the lattice: a running tally of the pen's
   position, its extent or its length never singles out the key (R3 §4.4 risk 2: a tally must not decide a drawing
   item). The note's own choice points (one move mirrored, one move a dot longer) give each drawing its own end point,
   so a tally of the end alone would decide every item: the exchanges replace them (DECISIONS). Every set has one flip
   and one length swap, so neither the lengths alone nor the directions alone pick the drawing (each settles one
   choice point of two: about 50 %, a scoped exception, DECISIONS), and the first and last moves never sit in different
   choice points, so the two moves remembered best settle one at most; below seven moves no flip keeps the box, so
   drawings start at seven moves (docs/dev/progress/P3-I.md, the lead's choice C).

   Crossings (cross). Seven to twelve moves (a line needs four moves to meet itself and more to meet itself three
   times). The count is drawn first, each a quarter of the time; then a
   cell of CELLS (a number of reversals, a move back the way the last move on its axis went; a span of distances from
   start to end; a span of areas of the box the line fills), among the cells where every count is common at that
   length and lattice; then walks are drawn until one meets itself that often inside the cell. Reversals and net
   displacement, the cheap cues R3 §4.4 names, and the figure's extent so carry no information about the count; the
   number of moves is the setting's.

   End point (where). Any walk of the setting's length; the key is the dot it stops on.

   Difficulty (hand-set, no human data yet; pooled exports refit it): base −2.2 (≈ 90 % right at θ = 0 against chance
   1/4: the seven-move drawing item, 2 s a move, five dots a side, the floor of the scale), +0.4 a move (one more line
   to place and hold), +0.45 a pace level (2.0, 1.5, 1.1, 0.8 s a move: less time to place each line), +0.15 a lattice
   level (5, 6, 7 dots: positions less pinned by the edges), crossings +0.4 (a move's worth: the count needs the whole
   line held and searched, where each of a drawing set's two choice points can be settled alone), the end point as the
   drawing item at its setting: a range of 4.05 logits (3.65 within one question, crossings 0.4 more).

   Item (JSON):
     { ex 'penmind', seed, params { moves, pace, lattice, variant }, answer 'choice' | 'point', experimental true,
       L (dots a side), start [x, y] (x right, y down), moves [[dx, dy] × n] (one of them 0, the other ±1–3),
       paceMs (a move's slot), onMs (how long a move shows in it), leadMs (before the first), holdMs (after the last),
       shape: options [{ moves } × 4], key (index), choice { pairs [[i, k], [j, l]], kinds [kind × 2], bits [[a, b] × 4] }
       cross: options [0, 1, 2, 3], key (the count), cell [reversals, displacement, area]
       where: key { x, y }, wrongResponse { x, y } (the start: tests answer wrong with it) }
   Response: an option index (shape, cross) or { x, y } (a dot; where). */
(function (PX) {
  'use strict';

  var MOVES = [7, 8, 9, 10, 11, 12];         // moves before a drawing or crossings question
  var WHERE_LESS = 3;                        // an end-point question has three fewer (4–9: the tutorial's four)
  var PACE = [2000, 1500, 1100, 800];        // ms a move (R3 §4.4: 2.0, 1.5, 1.1, 0.8 s)
  var LATTICE = [5, 6, 7];                   // dots a side
  var VARIANTS = ['shape', 'cross', 'where'];
  var TRAIN_VARIANTS = ['shape', 'cross'];
  var ANSWERS = { where: 'point' };
  var ON = 0.8;                              // a move shows for this share of its slot, then the card is blank
  var LEAD_MS = 1200, HOLD_MS = 700;         // the lattice alone before the first move; a blank after the last
  var MAXLEN = 3;
  var MODEL = { base: -2.2, moves: 0.4, pace: 0.45, lattice: 0.15, cross: 0.4 };
  var ANSWER_MS = { shape: 4500, cross: 3500, where: 3000 }; // estMs: the answer after the moves (hand-set)
  var WALK_TRIES = 400, MAX_TRIES = 50;
  var DIR = { E: [1, 0], S: [0, 1], W: [-1, 0], N: [0, -1] };
  var ARROW = { E: '→', S: '↓', W: '←', N: '↑' };
  var WORD = { E: 'right', S: 'down', W: 'left', N: 'up' };

  /* Cross cells by number of moves (7–12) and lattice (5, 6, 7 dots): [reversals, lowest and highest displacement
     (|Δx| + |Δy| from start to end), lowest and highest area of the box the line fills (in dots), weight]. Each holds
     at least 0.2 % of the generator's own walks for every count from 0 to 3 (its weight: the rarest count's share, in
     1/10 000), from 100 000 walks of lib.randomWalk per length and lattice (seeds PX.rng.hash('penmind-cells', n, L)):
     runs of displacements, then of areas inside them, are merged until they do. A cell is drawn by weight, never by
     count, so it says nothing about the count; tests/node/penmind.test.mjs bounds the solvers on all three cues. */
  var CELLS = {
    7: {
      5: [[4, 1, 2, 6, 25, 32], [4, 3, 3, 9, 12, 23], [4, 3, 3, 15, 25, 21], [4, 4, 4, 12, 25, 22], [4, 5, 8, 12, 16, 8], [4, 5, 8, 20, 25, 9], [5, 1, 7, 8, 25, 18]],
      6: [[4, 1, 2, 6, 25, 19], [4, 3, 3, 9, 12, 15], [4, 3, 3, 15, 30, 12], [4, 4, 4, 12, 36, 13], [4, 5, 10, 12, 36, 13], [5, 1, 9, 8, 36, 10]],
      7: [[4, 1, 2, 6, 28, 11], [4, 3, 3, 9, 12, 10], [4, 3, 3, 14, 30, 8], [4, 4, 4, 12, 36, 9], [4, 5, 11, 12, 42, 10]],
    },
    8: {
      5: [[3, 1, 7, 9, 25, 12], [4, 1, 1, 9, 16, 20], [4, 1, 1, 20, 25, 11], [4, 2, 2, 8, 15, 8], [4, 2, 2, 16, 16, 17], [4, 2, 2, 20, 25, 16], [4, 3, 3, 9, 15, 14], [4, 3, 3, 16, 16, 19], [4, 3, 3, 20, 25, 12], [4, 4, 4, 9, 16, 19], [4, 4, 4, 20, 25, 17], [4, 5, 5, 12, 25, 25], [4, 6, 8, 15, 25, 12], [5, 1, 2, 8, 16, 10], [5, 1, 2, 20, 25, 9], [5, 3, 3, 9, 16, 15], [5, 3, 3, 20, 25, 20], [5, 4, 7, 12, 16, 10], [5, 4, 7, 20, 25, 21]],
      6: [[3, 1, 9, 9, 36, 12], [4, 1, 1, 9, 16, 11], [4, 1, 1, 18, 36, 9], [4, 2, 2, 8, 16, 11], [4, 2, 2, 18, 36, 12], [4, 3, 3, 9, 16, 14], [4, 3, 3, 18, 36, 10], [4, 4, 4, 9, 16, 9], [4, 4, 4, 18, 36, 11], [4, 5, 5, 12, 36, 17], [4, 6, 10, 15, 36, 15], [5, 1, 2, 8, 36, 13], [5, 3, 3, 9, 18, 10], [5, 3, 3, 20, 36, 14], [5, 4, 4, 12, 36, 14], [5, 5, 9, 15, 36, 8]],
      7: [[3, 1, 11, 9, 49, 9], [4, 1, 1, 9, 49, 13], [4, 2, 2, 8, 49, 15], [4, 3, 3, 9, 49, 15], [4, 4, 4, 9, 49, 13], [4, 5, 5, 12, 49, 13], [4, 6, 12, 15, 49, 14], [5, 1, 2, 8, 36, 11], [5, 3, 3, 9, 42, 20], [5, 4, 10, 12, 42, 17]],
    },
    9: {
      5: [[4, 1, 1, 9, 25, 26], [4, 2, 2, 9, 25, 59], [4, 3, 3, 9, 25, 76], [4, 4, 4, 12, 20, 57], [4, 4, 4, 25, 25, 21], [4, 5, 5, 10, 25, 32], [4, 6, 8, 15, 25, 21], [5, 1, 1, 8, 25, 23], [5, 2, 2, 9, 25, 31], [5, 3, 3, 9, 25, 43], [5, 4, 4, 10, 25, 47], [5, 5, 7, 15, 25, 40]],
      6: [[4, 1, 2, 9, 36, 46], [4, 3, 3, 9, 36, 40], [4, 4, 4, 12, 36, 41], [4, 5, 5, 12, 36, 24], [4, 6, 10, 12, 36, 28], [5, 1, 2, 8, 20, 24], [5, 1, 2, 24, 36, 22], [5, 3, 3, 9, 36, 39], [5, 4, 4, 10, 36, 49], [5, 5, 9, 12, 24, 27], [5, 5, 9, 25, 36, 21], [6, 1, 10, 9, 36, 22]],
      7: [[4, 1, 2, 9, 49, 34], [4, 3, 3, 9, 49, 26], [4, 4, 4, 12, 49, 27], [4, 5, 12, 10, 49, 43], [5, 1, 2, 8, 42, 37], [5, 3, 3, 9, 49, 31], [5, 4, 4, 10, 49, 34], [5, 5, 11, 12, 49, 40]],
    },
    10: {
      5: [[4, 1, 1, 12, 25, 23], [4, 2, 2, 12, 20, 29], [4, 2, 2, 25, 25, 20], [4, 3, 3, 12, 20, 25], [4, 3, 3, 25, 25, 20], [4, 4, 4, 12, 25, 47], [4, 5, 5, 12, 25, 28], [4, 6, 8, 15, 25, 32], [5, 1, 2, 9, 25, 38], [5, 3, 3, 12, 20, 20], [5, 3, 3, 25, 25, 24], [5, 4, 4, 10, 20, 25], [5, 4, 4, 25, 25, 27], [5, 5, 5, 15, 25, 34], [5, 6, 7, 20, 25, 25], [6, 1, 8, 9, 20, 22], [6, 1, 8, 25, 25, 21]],
      6: [[3, 1, 9, 12, 36, 20], [4, 1, 1, 12, 36, 33], [4, 2, 2, 12, 24, 22], [4, 2, 2, 25, 36, 21], [4, 3, 3, 12, 36, 39], [4, 4, 4, 12, 36, 28], [4, 5, 5, 12, 36, 29], [4, 6, 6, 15, 36, 21], [4, 7, 10, 18, 36, 21], [5, 1, 2, 9, 36, 40], [5, 3, 3, 12, 24, 20], [5, 3, 3, 25, 36, 34], [5, 4, 4, 10, 24, 21], [5, 4, 4, 25, 36, 34], [5, 5, 5, 12, 24, 22], [5, 5, 5, 25, 36, 33], [5, 6, 9, 18, 25, 25], [5, 6, 9, 30, 36, 34], [6, 1, 4, 9, 36, 31], [6, 5, 10, 15, 36, 41]],
      7: [[3, 1, 11, 12, 49, 21], [4, 1, 1, 12, 49, 26], [4, 2, 2, 12, 49, 34], [4, 3, 3, 12, 49, 30], [4, 4, 5, 12, 49, 38], [4, 6, 12, 12, 49, 36], [5, 1, 2, 9, 49, 30], [5, 3, 3, 12, 49, 46], [5, 4, 4, 10, 49, 52], [5, 5, 5, 12, 49, 46], [5, 6, 6, 14, 49, 31], [5, 7, 11, 21, 49, 25], [6, 1, 4, 9, 42, 25], [6, 5, 12, 14, 49, 56]],
    },
    11: {
      5: [[4, 1, 2, 12, 25, 38], [4, 3, 3, 12, 25, 34], [4, 4, 8, 12, 25, 42], [5, 1, 1, 12, 25, 24], [5, 2, 2, 12, 25, 27], [5, 3, 3, 12, 25, 24], [5, 4, 4, 12, 25, 23], [5, 5, 7, 15, 25, 36], [6, 1, 3, 12, 25, 27], [6, 4, 8, 12, 25, 30]],
      6: [[4, 1, 2, 12, 25, 21], [4, 1, 2, 30, 36, 22], [4, 3, 3, 12, 36, 43], [4, 4, 4, 12, 36, 44], [4, 5, 5, 12, 36, 24], [4, 6, 10, 15, 36, 46], [5, 1, 1, 12, 36, 25], [5, 2, 2, 12, 36, 38], [5, 3, 3, 12, 36, 46], [5, 4, 4, 12, 36, 52], [5, 5, 5, 15, 36, 48], [5, 6, 6, 18, 36, 42], [5, 7, 9, 24, 36, 25], [6, 1, 3, 10, 36, 35], [6, 4, 4, 12, 36, 29], [6, 5, 5, 15, 36, 27], [6, 6, 10, 15, 36, 37]],
      7: [[4, 1, 2, 12, 49, 49], [4, 3, 3, 12, 49, 32], [4, 4, 4, 12, 49, 30], [4, 5, 5, 12, 49, 22], [4, 6, 12, 18, 49, 40], [5, 1, 1, 12, 49, 25], [5, 2, 2, 12, 49, 40], [5, 3, 3, 12, 49, 57], [5, 4, 4, 15, 49, 65], [5, 5, 5, 15, 49, 63], [5, 6, 6, 14, 49, 41], [5, 7, 11, 21, 49, 40], [6, 1, 3, 12, 49, 25], [6, 4, 4, 12, 49, 27], [6, 5, 5, 12, 49, 32], [6, 6, 6, 15, 49, 28], [6, 7, 12, 18, 49, 39]],
    },
    12: {
      5: [[4, 1, 8, 12, 25, 38], [5, 1, 3, 12, 25, 28], [5, 4, 7, 12, 25, 29], [6, 1, 3, 12, 25, 24], [6, 4, 8, 12, 25, 23]],
      6: [[4, 1, 2, 12, 36, 42], [4, 3, 3, 15, 36, 30], [4, 4, 4, 16, 36, 22], [4, 5, 10, 16, 36, 51], [5, 1, 2, 12, 36, 39], [5, 3, 3, 12, 36, 36], [5, 4, 4, 12, 36, 39], [5, 5, 5, 15, 36, 39], [5, 6, 6, 18, 36, 28], [5, 7, 9, 24, 36, 32], [6, 1, 2, 12, 36, 21], [6, 3, 3, 12, 36, 25], [6, 4, 4, 15, 36, 26], [6, 5, 5, 15, 36, 26], [6, 6, 10, 16, 30, 20], [6, 6, 10, 36, 36, 22], [7, 1, 9, 12, 36, 30]],
      7: [[4, 1, 2, 18, 49, 38], [4, 3, 3, 16, 49, 21], [4, 4, 5, 15, 49, 38], [4, 6, 12, 16, 35, 23], [4, 6, 12, 36, 49, 21], [5, 1, 2, 12, 49, 46], [5, 3, 3, 12, 49, 50], [5, 4, 4, 15, 49, 66], [5, 5, 5, 15, 49, 62], [5, 6, 6, 18, 49, 53], [5, 7, 7, 21, 49, 35], [5, 8, 11, 28, 49, 27], [6, 1, 3, 12, 35, 22], [6, 1, 3, 36, 49, 20], [6, 4, 4, 15, 49, 32], [6, 5, 5, 15, 49, 38], [6, 6, 6, 16, 49, 39], [6, 7, 7, 18, 49, 31], [6, 8, 12, 21, 49, 31], [7, 1, 5, 12, 49, 22], [7, 6, 11, 18, 49, 24]],
    },
  };

  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function isInt(x) { return Number.isInteger(x); }
  function clampInt(x, n) { return isInt(x) && x >= 0 && x < n ? x : 0; }

  function normParams(params) {
    var p = params || {};
    return {
      moves: clampInt(p.moves, MOVES.length), pace: clampInt(p.pace, PACE.length), lattice: clampInt(p.lattice, LATTICE.length),
      variant: VARIANTS.indexOf(p.variant) >= 0 ? p.variant : VARIANTS[0],
    };
  }
  function countOf(p) { return MOVES[p.moves] - (p.variant === 'where' ? WHERE_LESS : 0); }
  function difficulty(params) {
    var p = normParams(params);
    return MODEL.base + MODEL.moves * p.moves + MODEL.pace * p.pace + MODEL.lattice * p.lattice + (p.variant === 'cross' ? MODEL.cross : 0);
  }
  function chance(params) {
    var p = normParams(params), L = LATTICE[p.lattice];
    return p.variant === 'where' ? 1 / (L * L) : 0.25;
  }
  function timeline(item, scale) {
    var k = isNum(scale) && scale > 0 ? scale : 1, out = [], n = item.moves.length, t = item.leadMs * k;
    for (var i = 0; i < n; i++) { out.push([t, t + item.onMs * k]); t += item.paceMs * k; }
    var ask = (item.leadMs + (n - 1) * item.paceMs + item.onMs + item.holdMs) * k;
    return { moves: out, ask: ask };
  }
  function estMs(params) {
    var p = normParams(params), n = countOf(p);
    return LEAD_MS + (n - 1) * PACE[p.pace] + Math.round(PACE[p.pace] * ON) + HOLD_MS + ANSWER_MS[p.variant];
  }

  /* ------------------------------------------------------------ moves */
  function dirOf(m) { return m[0] > 0 ? 'E' : m[0] < 0 ? 'W' : m[1] > 0 ? 'S' : 'N'; }
  function lenOf(m) { return Math.abs(m[0]) + Math.abs(m[1]); }
  function axisOf(m) { return m[0] !== 0 ? 0 : 1; }
  function arrowOf(m) { return ARROW[dirOf(m)]; }
  function wordOf(m) { return WORD[dirOf(m)] + ' ' + lenOf(m); }
  function sameMove(a, b) { return a[0] === b[0] && a[1] === b[1]; }
  function copyMoves(ms) { return ms.map(function (m) { return [m[0], m[1]]; }); }

  /* ------------------------------------------------------------ the generator's walk (incremental) */
  // Unit edges: horizontal ones from (x, y) to (x + 1, y) at y·L + x, vertical ones from (x, y) to (x, y + 1) at L² + y·L + x.
  function edgeAt(L, x, y, ux, uy) {
    if (ux) return ux > 0 ? y * L + x : y * L + x - 1;
    return L * L + (uy > 0 ? y * L + x : (y - 1) * L + x);
  }
  // A random walk of n moves from a random dot, step by step uniform over the moves that stay on the lattice, draw no
  // edge twice and (the last) do not end on the start. lim (optional): { meet, rev } upper bounds, so a walk already
  // past them is left at once (the accepted walks' distribution is the same as rejecting them at the end).
  // → { start, moves, meet, rev } or null.
  function randomWalk(r, L, n, lim) {
    var sx = r.int(0, L - 1), sy = r.int(0, L - 1), ax = r.int(0, 1);
    var used = new Uint8Array(2 * L * L), vis = new Uint8Array(L * L), opts = [], moves = [];
    var x = sx, y = sy, meet = 0, rev = 0, last = [0, 0], i, s, len, k, j;
    vis[sy * L + sx] = 1;
    for (i = 0; i < n; i++) {
      opts.length = 0;
      for (s = -1; s <= 1; s += 2) {
        for (len = 1; len <= MAXLEN; len++) {
          var dx = ax === 0 ? s * len : 0, dy = ax === 1 ? s * len : 0, nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= L || ny >= L) break; // longer ones leave the lattice too
          if (i === n - 1 && nx === sx && ny === sy) continue;
          var ux = dx ? s : 0, uy = dy ? s : 0, clear = true;
          for (k = 0; k < len; k++) if (used[edgeAt(L, x + ux * k, y + uy * k, ux, uy)]) { clear = false; break; }
          if (!clear) break; // a longer move would run along the same edge
          opts.push(dx, dy);
        }
      }
      if (!opts.length) return null;
      j = r.int(0, opts.length / 2 - 1) * 2;
      var mx = opts[j], my = opts[j + 1], vx = mx ? (mx > 0 ? 1 : -1) : 0, vy = my ? (my > 0 ? 1 : -1) : 0, ml = Math.abs(mx + my);
      for (k = 0; k < ml; k++) {
        used[edgeAt(L, x, y, vx, vy)] = 1;
        x += vx; y += vy;
        if (vis[y * L + x]++) meet++;
      }
      var sg = vx + vy;
      if (last[ax] && last[ax] !== sg) rev++;
      last[ax] = sg;
      moves.push([mx, my]);
      ax = 1 - ax;
      if (lim && (meet > lim.meet || rev > lim.rev)) return null;
    }
    return { start: [sx, sy], moves: moves, meet: meet, rev: rev };
  }

  /* ------------------------------------------------------------ the validator's trace (independent) */
  // Walks the moves one dot at a time on its own grid: a visit count per dot and a mark per unit edge. → { ok, why,
  // pts (corner dots), end, meets (dots met twice, in the order the second visit comes), bbox [x0, y0, x1, y1],
  // total (dots moved), rev, disp (|Δx| + |Δy| from start to end), edges (sorted ids, for comparing drawings) }.
  function trace(L, start, moves) {
    var out = { ok: false, why: '', pts: [], end: null, meets: [], bbox: null, total: 0, rev: 0, disp: 0, edges: [] };
    if (!isInt(L) || L < 2 || L > 16) { out.why = 'lattice size'; return out; }
    if (!Array.isArray(start) || start.length !== 2 || !isInt(start[0]) || !isInt(start[1]) || start[0] < 0 || start[1] < 0 || start[0] >= L || start[1] >= L) { out.why = 'the start is not a dot of the lattice'; return out; }
    if (!Array.isArray(moves) || !moves.length) { out.why = 'no moves'; return out; }
    var grid = [], hEdge = [], vEdge = [], x = start[0], y = start[1], x0 = x, x1 = x, y0 = y, y1 = y, prevAxis = -1, lastSign = [0, 0];
    for (var q = 0; q < L * L; q++) { grid.push(0); hEdge.push(0); vEdge.push(0); }
    grid[y * L + x] = 1;
    out.pts.push([x, y]);
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      if (!Array.isArray(m) || m.length !== 2 || !isInt(m[0]) || !isInt(m[1])) { out.why = 'move ' + (i + 1) + ' is not a pair of whole numbers'; return out; }
      if ((m[0] !== 0) === (m[1] !== 0)) { out.why = 'move ' + (i + 1) + ' is not straight across or up-down'; return out; }
      var len = Math.abs(m[0]) + Math.abs(m[1]), axis = m[0] !== 0 ? 0 : 1, sx = axis === 0 ? (m[0] > 0 ? 1 : -1) : 0, sy = axis === 1 ? (m[1] > 0 ? 1 : -1) : 0;
      if (len < 1 || len > MAXLEN) { out.why = 'move ' + (i + 1) + ' is ' + len + ' dots long (1–' + MAXLEN + ')'; return out; }
      if (axis === prevAxis) { out.why = 'moves ' + i + ' and ' + (i + 1) + ' go the same way (they would be one move)'; return out; }
      if (lastSign[axis] && lastSign[axis] !== sx + sy) out.rev++;
      lastSign[axis] = sx + sy;
      prevAxis = axis;
      for (var k = 0; k < len; k++) {
        var nx = x + sx, ny = y + sy;
        if (nx < 0 || ny < 0 || nx >= L || ny >= L) { out.why = 'move ' + (i + 1) + ' leaves the lattice'; return out; }
        var ex = Math.min(x, nx), ey = Math.min(y, ny), eg = axis === 0 ? hEdge : vEdge;
        if (eg[ey * L + ex]) { out.why = 'move ' + (i + 1) + ' runs along the line already drawn'; return out; }
        eg[ey * L + ex] = 1;
        x = nx; y = ny;
        grid[y * L + x]++;
        if (grid[y * L + x] === 2) out.meets.push([x, y]);
        if (grid[y * L + x] > 2) { out.why = 'the dot (' + x + ', ' + y + ') is met three times'; return out; }
      }
      out.total += len;
      out.pts.push([x, y]);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x === start[0] && y === start[1]) { out.why = 'the line ends where it began'; return out; }
    for (q = 0; q < L * L; q++) { if (hEdge[q]) out.edges.push(q); if (vEdge[q]) out.edges.push(L * L + q); }
    out.end = [x, y];
    out.bbox = [x0, y0, x1, y1];
    out.disp = Math.abs(x - start[0]) + Math.abs(y - start[1]);
    out.ok = true;
    return out;
  }
  function sameEdges(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  // Unit edges in one drawing and not the other (both ways).
  function edgeDist(a, b) {
    var i = 0, j = 0, d = 0;
    while (i < a.length || j < b.length) {
      if (j >= b.length || (i < a.length && a[i] < b[j])) { d++; i++; }
      else if (i >= a.length || b[j] < a[i]) { d++; j++; }
      else { i++; j++; }
    }
    return d;
  }

  /* ------------------------------------------------------------ drawings: choice points */
  function exchanged(moves, pair) {
    var out = moves.slice();
    out[pair[0]] = moves[pair[1]];
    out[pair[1]] = moves[pair[0]];
    return out;
  }
  // 'flip' (opposite ways, equal length), 'length' (the same way, other lengths), or null (no change, or other axes).
  function kindOf(a, b) {
    if (axisOf(a) !== axisOf(b) || sameMove(a, b)) return null;
    if (a[0] === -b[0] && a[1] === -b[1]) return 'flip';
    if (dirOf(a) === dirOf(b)) return 'length';
    return null;
  }
  function areaOf(b) { return (b[2] - b[0] + 1) * (b[3] - b[1] + 1); }
  function sameBox(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]; }
  // The four drawings for base moves and two disjoint exchanges, or null when one of them is not a clean walk in the
  // base's box, or two of them draw the same figure.
  function quad(L, start, moves, A, B, box) {
    var ms = [moves, exchanged(moves, A), exchanged(moves, B), exchanged(exchanged(moves, A), B)], tr = [];
    for (var i = 0; i < 4; i++) {
      var t = trace(L, start, ms[i]);
      if (!t.ok || !sameBox(t.bbox, box)) return null;
      tr.push(t);
    }
    for (i = 0; i < 4; i++) for (var j = i + 1; j < 4; j++) if (sameEdges(tr[i].edges, tr[j].edges)) return null;
    return ms;
  }
  // Pairs of moves on one axis whose exchange keeps a clean walk in the same box: { flip: [[i, k]], length: [[i, k]] }.
  function candidates(L, start, moves, box) {
    var out = { flip: [], length: [] };
    for (var i = 0; i < moves.length; i++) {
      for (var k = i + 2; k < moves.length; k += 2) {
        var kind = kindOf(moves[i], moves[k]);
        if (!kind) continue;
        var t = trace(L, start, exchanged(moves, [i, k]));
        if (t.ok && sameBox(t.bbox, box)) out[kind].push([i, k]);
      }
    }
    return out;
  }
  function disjoint(a, b) { return a[0] !== b[0] && a[0] !== b[1] && a[1] !== b[0] && a[1] !== b[1]; }
  // The first and last moves in different choice points: remembering those two moves alone would pick the drawing.
  function splitsEnds(A, B, n) { return (A.indexOf(0) >= 0 && B.indexOf(n - 1) >= 0) || (A.indexOf(n - 1) >= 0 && B.indexOf(0) >= 0); }
  // Two choice points for a base walk: a flip and a length swap (the first and last moves never in different ones), or
  // null where the walk allows none in its box.
  function choicePoints(r, L, start, moves, box) {
    var c = candidates(L, start, moves, box), tries = [];
    c.flip.forEach(function (A) { c.length.forEach(function (B) { if (disjoint(A, B) && !splitsEnds(A, B, moves.length)) tries.push([A, B]); }); });
    tries = r.shuffle(tries);
    for (var t = 0; t < tries.length && t < 24; t++) {
      var ms = quad(L, start, moves, tries[t][0], tries[t][1], box);
      if (ms) return { pairs: [tries[t][0].slice(), tries[t][1].slice()], kinds: ['flip', 'length'], moves: ms };
    }
    return null;
  }

  /* ------------------------------------------------------------ build */
  function baseItem(rng, p, walk, L) {
    var paceMs = PACE[p.pace];
    return {
      ex: 'penmind', seed: rng.seed, params: { moves: p.moves, pace: p.pace, lattice: p.lattice, variant: p.variant },
      answer: p.variant === 'where' ? 'point' : 'choice', experimental: true, L: L,
      start: walk.start.slice(), moves: copyMoves(walk.moves),
      paceMs: paceMs, onMs: Math.round(paceMs * ON), leadMs: LEAD_MS, holdMs: HOLD_MS,
    };
  }
  function buildWhere(r, p) {
    var L = LATTICE[p.lattice], n = countOf(p);
    for (var t = 0; t < WALK_TRIES; t++) {
      var w = randomWalk(r, L, n);
      if (!w) continue;
      var tr = trace(L, w.start, w.moves);
      if (!tr.ok) continue;
      var item = baseItem(r, p, w, L);
      item.key = { x: tr.end[0], y: tr.end[1] };
      item.wrongResponse = { x: w.start[0], y: w.start[1] }; // the start: never the stop (tests and PX.debug answer with it)
      return item;
    }
    return null;
  }
  // The first walk that allows a flip and a length swap in its box (1–15 % of walks at 7–12 moves).
  function buildShape(r, p) {
    var L = LATTICE[p.lattice], n = countOf(p), got = null;
    for (var t = 0; t < WALK_TRIES && !got; t++) {
      var w = randomWalk(r, L, n);
      if (!w) continue;
      var base = trace(L, w.start, w.moves);
      if (!base.ok) continue;
      var cp = choicePoints(r, L, w.start, w.moves, base.bbox);
      if (cp) got = { w: w, cp: cp };
    }
    if (!got) return null;
    var bits = [[0, 0], [1, 0], [0, 1], [1, 1]], order = r.shuffle([0, 1, 2, 3]), keyCombo = r.int(0, 3), cpx = got.cp;
    var item = baseItem(r, p, { start: got.w.start, moves: cpx.moves[keyCombo] }, L);
    item.options = order.map(function (c) { return { moves: copyMoves(cpx.moves[c]) }; });
    item.key = order.indexOf(keyCombo);
    item.choice = { pairs: cpx.pairs, kinds: cpx.kinds, bits: order.map(function (c) { return bits[c].slice(); }) };
    return item;
  }
  function byWeight(r, cells) {
    var tot = 0, i;
    for (i = 0; i < cells.length; i++) tot += cells[i][5];
    var u = r.int(0, tot - 1);
    for (i = 0; i < cells.length; i++) { if (u < cells[i][5]) return cells[i]; u -= cells[i][5]; }
    return cells[cells.length - 1];
  }
  function cellsFor(n, L) {
    var t = CELLS && CELLS[n] && CELLS[n][L];
    return Array.isArray(t) && t.length ? t : null;
  }
  function buildCross(r, p) {
    var L = LATTICE[p.lattice], n = countOf(p), k = r.int(0, 3), cells = cellsFor(n, L), cell = cells ? byWeight(r, cells) : null;
    var lim = { meet: k, rev: cell ? cell[0] : n };
    for (var t = 0; t < 12 * WALK_TRIES; t++) {
      var w = randomWalk(r, L, n, lim);
      if (!w || w.meet !== k) continue;
      var tr = trace(L, w.start, w.moves);
      if (!tr.ok) continue;
      var area = areaOf(tr.bbox);
      if (cell && (tr.rev !== cell[0] || tr.disp < cell[1] || tr.disp > cell[2] || area < cell[3] || area > cell[4])) continue;
      var item = baseItem(r, p, w, L);
      item.options = [0, 1, 2, 3];
      item.key = k;
      item.cell = [tr.rev, tr.disp, area];
      return item;
    }
    return null;
  }
  function build(r, p) {
    return p.variant === 'shape' ? buildShape(r, p) : p.variant === 'cross' ? buildCross(r, p) : buildWhere(r, p);
  }

  // Never throws: up to 50 forked attempts, then a valid item from a fixed-seed search (the node test checks every
  // combination), marked fallback.
  function generate(rng, params) {
    var p = normParams(params), item = null;
    for (var i = 0; i < MAX_TRIES; i++) {
      try { item = build(i === 0 ? rng : rng.fork('retry' + i), p); } catch (e) { item = null; }
      if (item && validate(item) === true) { item.seed = rng.seed; return item; }
    }
    item = fallbackFor(p);
    item.seed = rng.seed;
    return item;
  }
  var fallbackCache = {};
  function fallbackFor(params) {
    var p = normParams(params), pk = PX.ex.paramsKey(p);
    for (var i = 0; i < 200 && !fallbackCache[pk]; i++) {
      var it = null;
      try { it = build(PX.rng(PX.rng.hash('penmind-fallback', pk, i)), p); } catch (e) { it = null; }
      if (it && validate(it) === true) fallbackCache[pk] = it;
    }
    var out = fallbackCache[pk] ? JSON.parse(JSON.stringify(fallbackCache[pk])) : null;
    if (out) out.fallback = true;
    return out || { ex: 'penmind', params: p, fallback: 'unvalidated' };
  }

  /* ------------------------------------------------------------ validation */
  function eqMoves(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (!Array.isArray(a[i]) || !Array.isArray(b[i]) || !sameMove(a[i], b[i])) return false;
    return true;
  }
  // Positions where two move lists differ.
  function diffAt(a, b) { var out = []; for (var i = 0; i < a.length; i++) if (!sameMove(a[i], b[i])) out.push(i); return out; }
  // The 2 × 2 structure from the four move lists alone: two disjoint exchanges of two moves on one axis (a flip or a
  // length swap), every drawing one exchange from two others and both from the third.
  // → { pairs [P, Q], bits (per option: [differs from option 0 at P, at Q]) } or a reason.
  function structure(opts) {
    var D = [], P = null, Q = null, i, j, d;
    for (i = 0; i < 4; i++) { D.push([]); for (j = 0; j < 4; j++) D[i].push(i === j ? [] : diffAt(opts[i], opts[j])); }
    for (i = 0; i < 4; i++) {
      var twos = 0, fours = 0;
      for (j = 0; j < 4; j++) if (j !== i) { if (D[i][j].length === 2) twos++; else if (D[i][j].length === 4) fours++; }
      if (twos !== 2 || fours !== 1) return 'drawing ' + (i + 1) + ' is not one exchange from two others and two from the third';
    }
    for (i = 0; i < 4; i++) for (j = i + 1; j < 4; j++) {
      d = D[i][j];
      if (d.length !== 2) continue;
      if (P === null || P.join() === d.join()) P = d;
      else if (Q === null || Q.join() === d.join()) Q = d;
      else return 'more than two choice points';
      if (!sameMove(opts[j][d[0]], opts[i][d[1]]) || !sameMove(opts[j][d[1]], opts[i][d[0]])) return 'a choice point is not an exchange of two moves';
    }
    if (!P || !Q || !disjoint(P, Q)) return 'the drawings need two separate choice points';
    var both = P.concat(Q).sort(function (a, b) { return a - b; }).join();
    for (i = 0; i < 4; i++) for (j = i + 1; j < 4; j++) {
      if (D[i][j].length !== 4) continue;
      if (D[i][j].join() !== both || diffAt(exchanged(exchanged(opts[i], P), Q), opts[j]).length) return 'two drawings differ by more than the two choice points';
    }
    for (var q = 0; q < 2; q++) {
      var pr = q ? Q : P;
      if (pr[0] % 2 !== pr[1] % 2 || !kindOf(opts[0][pr[0]], opts[0][pr[1]])) return 'a choice point exchanges moves that are not a flip or a length swap on one axis';
    }
    var bits = opts.map(function (o, k) { return [D[0][k].indexOf(P[0]) >= 0 ? 1 : 0, D[0][k].indexOf(Q[0]) >= 0 ? 1 : 0]; });
    return { pairs: [P, Q], bits: bits };
  }
  function check(item) {
    if (!item || typeof item !== 'object') return 'not an item';
    if (item.ex !== 'penmind') return 'ex must be "penmind"';
    var p = item.params;
    if (!p || typeof p !== 'object') return 'params missing';
    if (!isInt(p.moves) || p.moves < 0 || p.moves >= MOVES.length || !isInt(p.pace) || p.pace < 0 || p.pace >= PACE.length
      || !isInt(p.lattice) || p.lattice < 0 || p.lattice >= LATTICE.length || VARIANTS.indexOf(p.variant) < 0) return 'params out of range';
    var L = LATTICE[p.lattice], n = countOf(p);
    if (item.L !== L) return 'the lattice does not match the level';
    if (item.experimental !== true) return 'an experimental item says so';
    if (item.answer !== (ANSWERS[p.variant] || 'choice')) return 'the answer type does not match the question';
    if (!Array.isArray(item.moves) || item.moves.length !== n) return 'the item has ' + (item.moves && item.moves.length) + ' moves, the level ' + n;
    if (item.paceMs !== PACE[p.pace] || item.onMs !== Math.round(PACE[p.pace] * ON) || item.leadMs !== LEAD_MS || item.holdMs !== HOLD_MS) return 'the timing does not match the level';
    var tr = trace(L, item.start, item.moves);
    if (!tr.ok) return tr.why;
    if (p.variant === 'where') {
      if (!item.key || item.key.x !== tr.end[0] || item.key.y !== tr.end[1]) return 'the key is not the dot the pen stops on';
      if (!item.wrongResponse || item.wrongResponse.x !== item.start[0] || item.wrongResponse.y !== item.start[1]) return 'the end point\'s wrong response is the start';
      return true;
    }
    if (p.variant === 'cross') {
      if (!Array.isArray(item.options) || item.options.join() !== '0,1,2,3') return 'the options are 0, 1, 2 and 3';
      if (tr.meets.length > 3) return 'the line meets itself ' + tr.meets.length + ' times';
      if (item.key !== tr.meets.length) return 'the key is not the number of times the line meets itself (' + tr.meets.length + ')';
      if (!Array.isArray(item.cell) || item.cell[0] !== tr.rev || item.cell[1] !== tr.disp || item.cell[2] !== areaOf(tr.bbox)) return 'the cell is not the walk\'s reversals, displacement and area';
      return true;
    }
    // shape
    var O = item.options;
    if (!Array.isArray(O) || O.length !== 4) return 'four drawings';
    if (!isInt(item.key) || item.key < 0 || item.key > 3) return 'the key is an index from 0 to 3';
    var ms = [], trs = [];
    for (var i = 0; i < 4; i++) {
      if (!O[i] || !Array.isArray(O[i].moves) || O[i].moves.length !== n) return 'drawing ' + (i + 1) + ' has another number of moves';
      var t = trace(L, item.start, O[i].moves);
      if (!t.ok) return 'drawing ' + (i + 1) + ': ' + t.why;
      ms.push(O[i].moves);
      trs.push(t);
    }
    if (!eqMoves(O[item.key].moves, item.moves)) return 'the key is not the drawing the moves make';
    for (i = 0; i < 4; i++) {
      if (trs[i].end[0] !== tr.end[0] || trs[i].end[1] !== tr.end[1]) return 'drawing ' + (i + 1) + ' ends elsewhere: an end-point tally would tell it';
      if (!sameBox(trs[i].bbox, tr.bbox)) return 'drawing ' + (i + 1) + ' fills another box: a tally of the extent would tell it';
      if (trs[i].total !== tr.total || trs[i].pts.length !== tr.pts.length) return 'drawing ' + (i + 1) + ' has another length or number of lines';
      for (var j = i + 1; j < 4; j++) if (sameEdges(trs[i].edges, trs[j].edges)) return 'drawings ' + (i + 1) + ' and ' + (j + 1) + ' are the same figure';
    }
    var s = structure(ms);
    if (typeof s === 'string') return s;
    var kinds = s.pairs.map(function (pr) { return kindOf(ms[0][pr[0]], ms[0][pr[1]]); }).sort().join();
    if (kinds !== 'flip,length') return 'the drawings need one flip and one length swap (' + kinds + ')';
    if (splitsEnds(s.pairs[0], s.pairs[1], n)) return 'the first and last moves sit in different choice points (together they would pick the drawing)';
    // The record show me reads (item.choice) must be the drawings' own structure.
    var C = item.choice;
    if (!C || !Array.isArray(C.pairs) || C.pairs.length !== 2 || !Array.isArray(C.bits) || C.bits.length !== 4 || !Array.isArray(C.kinds) || C.kinds.length !== 2) return 'the choice points are not recorded';
    var pk = function (pr) { return Array.isArray(pr) ? pr.slice().sort(function (a, b) { return a - b; }).join() : ''; };
    for (var q = 0; q < 2; q++) {
      var pr = C.pairs[q], at = pk(pr) === pk(s.pairs[0]) ? 0 : pk(pr) === pk(s.pairs[1]) ? 1 : -1;
      if (at < 0 || pk(C.pairs[1 - q]) !== pk(s.pairs[1 - at])) return 'the recorded choice points are not the drawings\' own';
      if (C.kinds[q] !== kindOf(ms[0][pr[0]], ms[0][pr[1]])) return 'a recorded choice point has the wrong kind';
      for (i = 0; i < 4; i++) {
        if (!Array.isArray(C.bits[i]) || ((C.bits[i][q] ^ C.bits[0][q]) !== s.bits[i][at])) return 'the recorded choices do not match drawing ' + (i + 1);
      }
    }
    return true;
  }
  function validate(item) {
    try { return check(item); } catch (e) { return 'validate threw: ' + (e && e.message); }
  }

  /* ------------------------------------------------------------ scoring */
  function score(item, response) {
    var bad = { correct: false, value: null, detail: { invalid: true } };
    if (!item || !item.params) return bad;
    if (item.answer === 'point') {
      if (!response || typeof response !== 'object' || !isNum(response.x) || !isNum(response.y) || !item.key) return bad;
      var x = Math.round(response.x), y = Math.round(response.y);
      if (x < 0 || y < 0 || x >= item.L || y >= item.L) return bad;
      var dx = x - item.key.x, dy = y - item.key.y;
      return { correct: dx === 0 && dy === 0, value: Math.abs(dx) + Math.abs(dy), detail: { dx: dx, dy: dy } };
    }
    if (!isInt(response) || response < 0 || response > 3) return bad;
    return { correct: response === item.key, value: response, detail: item.params.variant === 'cross' ? { said: item.options[response], count: item.key } : null };
  }

  /* ------------------------------------------------------------ cheap solvers (rule 5; tests bound them) */
  function share(ok) { var n = ok.filter(Boolean).length; return ok.map(function (b) { return n ? (b ? 1 / n : 0) : 0.25; }); }
  function argBest(vals, better) {
    var best = null;
    vals.forEach(function (v) { if (best === null || better(v, best)) best = v; });
    return share(vals.map(function (v) { return v === best; }));
  }
  function optTraces(item) { return item.options.map(function (o) { return trace(item.L, item.start, o.moves); }); }
  function distSums(item) {
    var T = optTraces(item);
    return T.map(function (a, i) { var s = 0; T.forEach(function (b, j) { if (i !== j) s += edgeDist(a.edges, b.edges); }); return s; });
  }
  var shapeSolvers = {
    // stem-blind: the four drawings alone
    oddOneOut: function (item) { return argBest(distSums(item), function (a, b) { return a > b; }); },
    mostAlike: function (item) { return argBest(distSums(item), function (a, b) { return a < b; }); },
    closestPair: function (item) {
      var T = optTraces(item), best = Infinity, w = [0, 0, 0, 0], n = 0, i, j, d;
      for (i = 0; i < 4; i++) for (j = i + 1; j < 4; j++) { d = edgeDist(T[i].edges, T[j].edges); if (d < best) best = d; }
      for (i = 0; i < 4; i++) for (j = i + 1; j < 4; j++) if (edgeDist(T[i].edges, T[j].edges) === best) { w[i]++; w[j]++; n += 2; }
      return w.map(function (x) { return x / n; });
    },
    // stem-based: one cheap summary of the moves, compared with each drawing's
    endpoint: function (item) { var t = trace(item.L, item.start, item.moves); return share(optTraces(item).map(function (o) { return o.end[0] === t.end[0] && o.end[1] === t.end[1]; })); },
    box: function (item) { var t = trace(item.L, item.start, item.moves); return share(optTraces(item).map(function (o) { return sameBox(o.bbox, t.bbox); })); },
    lines: function (item) { var t = trace(item.L, item.start, item.moves); return share(optTraces(item).map(function (o) { return o.pts.length === t.pts.length; })); },
    total: function (item) { var t = trace(item.L, item.start, item.moves); return share(optTraces(item).map(function (o) { return o.total === t.total; })); },
    // partial memories, a scoped exception (not cheap cues: each holds part of the moves and settles one choice point
    // of two; tests/node/penmind.test.mjs caps them at 55 %; DECISIONS)
    dirsOnly: function (item) { var d = item.moves.map(dirOf).join(); return share(item.options.map(function (o) { return o.moves.map(dirOf).join() === d; })); },
    lensOnly: function (item) { var d = item.moves.map(lenOf).join(); return share(item.options.map(function (o) { return o.moves.map(lenOf).join() === d; })); },
    firstLast: function (item) {
      var m = item.moves, n = m.length;
      return share(item.options.map(function (o) { return sameMove(o.moves[0], m[0]) && sameMove(o.moves[n - 1], m[n - 1]); }));
    },
  };
  // Where: candidate dots (each equally likely); the hit is the key's share.
  function dotsOf(item, test) { var out = []; for (var y = 0; y < item.L; y++) for (var x = 0; x < item.L; x++) if (test(x, y)) out.push([x, y]); return out; }
  var whereSolvers = {
    nearStart: function (item) { var s = item.start; return dotsOf(item, function (x, y) { return Math.abs(x - s[0]) + Math.abs(y - s[1]) === 1; }); },
    centre: function (item) { var c = (item.L - 1) / 2; return dotsOf(item, function (x, y) { return Math.abs(x - c) <= 0.5 && Math.abs(y - c) <= 0.5; }); },
    largestSide: function (item) {
      var big = item.moves.reduce(function (b, m) { return lenOf(m) > lenOf(b) ? m : b; }, item.moves[0]), d = dirOf(big), e = item.L - 1;
      return dotsOf(item, function (x, y) {
        var corner = (x === 0 || x === e) && (y === 0 || y === e);
        return corner && (d === 'E' ? x === e : d === 'W' ? x === 0 : d === 'S' ? y === e : y === 0);
      });
    },
    lastMove: function (item) { var s = item.start, m = item.moves[item.moves.length - 1], x = s[0] + m[0], y = s[1] + m[1]; return x >= 0 && y >= 0 && x < item.L && y < item.L ? [[x, y]] : []; },
  };
  function whereHit(item, dots) {
    if (!dots.length) return 1 / (item.L * item.L);
    return dots.filter(function (d) { return d[0] === item.key.x && d[1] === item.key.y; }).length / dots.length;
  }
  // Cross: the cheap features of the moves (the test learns each one's best count on a separate pool).
  function features(item) {
    var t = trace(item.L, item.start, item.moves);
    return { moves: item.moves.length, rev: t.rev, disp: t.disp, area: areaOf(t.bbox), total: t.total };
  }

  PX.ex.define({
    id: 'penmind', version: 1, code: 'EX-24', name: 'Pen in mind (experimental)', short: 'Pen in mind', experimental: true,
    abilities: ['IM'], cell: 'intrinsic-dynamic', role: 'train', answer: 'choice', nOptions: 4, answers: ANSWERS,
    bet: 'load', // docs/research/v1.2/T1-transfer-portfolio.md (M1, adaptive load); R3 §4.4 grades it D
    format: { shape: 'penmind:moves-to-figure', cross: 'penmind:moves-to-crossings', where: 'penmind:moves-to-endpoint' },
    variants: VARIANTS.slice(), trainVariants: TRAIN_VARIANTS.slice(),
    dims: [
      // one more line to place and hold per move (hand-set; R3 §4.4 proposes 3–9: seven is the fewest where a flip and
      // a length swap keep one end and box, and crossings need more than four); the end point three fewer (WHERE_LESS)
      { key: 'moves', label: 'Moves', levels: MOVES.slice(), step: MODEL.moves },
      // R3 §4.4's paces: less time to place each line (hand-set)
      { key: 'pace', label: 'Pace', levels: PACE.map(function (ms) { return ms / 1000; }), unit: ' s a move', step: MODEL.pace },
      // dots a side: more room, positions less pinned by the edges (hand-set, small)
      { key: 'lattice', label: 'Lattice', levels: LATTICE.slice(), step: MODEL.lattice },
    ],
    base: MODEL.base, difficulty: difficulty, chance: chance, estMs: estMs,
    starter: { dim: 'moves', levels: 1 },
    generate: generate, validate: validate, score: score,
    lib: {
      MOVES: MOVES, WHERE_LESS: WHERE_LESS, PACE: PACE, LATTICE: LATTICE, VARIANTS: VARIANTS, TRAIN_VARIANTS: TRAIN_VARIANTS,
      ON: ON, LEAD_MS: LEAD_MS, HOLD_MS: HOLD_MS, MAXLEN: MAXLEN, MODEL: MODEL, ANSWER_MS: ANSWER_MS, CELLS: CELLS, DIR: DIR, ARROW: ARROW, WORD: WORD,
      normParams: normParams, countOf: countOf, timeline: timeline,
      dirOf: dirOf, lenOf: lenOf, axisOf: axisOf, arrowOf: arrowOf, wordOf: wordOf, sameMove: sameMove,
      randomWalk: randomWalk, trace: trace, edgeDist: edgeDist, sameEdges: sameEdges, exchanged: exchanged, kindOf: kindOf,
      diffAt: diffAt, structure: structure, candidates: candidates, choicePoints: choicePoints, splitsEnds: splitsEnds, cellsFor: cellsFor, areaOf: areaOf,
      build: build, fallbackFor: fallbackFor,
      shapeSolvers: shapeSolvers, whereSolvers: whereSolvers, whereHit: whereHit, features: features,
    },
  });
})(window.PX);
