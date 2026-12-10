/* EX-24 Pen in mind (experimental): the walk's rules, generator, validator (its own trace), scorer, the drawings' 2 × 2
   structure, the crossings' cells, shortcut solvers, learn data, timing, and the Daily's, the Climb's and the Spatial
   Check's pools (ARCHITECTURE.md §12; docs/dev/v1.3/PART3.md, P3-I; design: docs/research/v1.3/R3-new-exercises.md §4.4).
   Loads only the manifest and js/ex/penmind/{gen,learn}.js, so other exercises' work cannot break it (the pool check at
   the end loads every pure file). Prints one summary line per question with the shortcut accuracies.
   Shortcut solvers (CLAUDE.md rule 5), bounded at chance + 10 points over the pool and, in cells of 200 items or more,
   at every level of every dim (a cell over the bound by less than two standard errors is printed as noise, as in
   tests/node/shortcut-levels.test.mjs):
   - drawings (chance 1/4): stem-blind odd one out, most like the others and the most alike pair (edge-set distance);
     stem-based the end point, the box, the number of lines and the total length (a tally of each, compared with the
     drawings'). Partial memories are reported, not bounded: the directions alone, the lengths alone, the first and last
     moves (each holds part of the moves themselves, not a cheap cue; DECISIONS line proposed in docs/dev/progress/P3-I.md).
   - crossings (chance 1/4): the number of moves, the reversals, the net displacement, the box's area, the total length
     and reversals with displacement, each the modal count for its value at that length and lattice, learned on a
     separate pool.
   - end point (chance 1/dots): the dots next to the start, the centre, the corners on the largest move's side, the dot
     the last move alone would reach. */
import { performance } from 'node:perf_hooks';
import { MANIFEST } from './run.mjs';

const FILES = [...MANIFEST, 'js/ex/penmind/gen.js', 'js/ex/penmind/learn.js'];
const QUICK = +(process.env.PX_TEST_ITEMS || 0);
const SEEDS_PER_COMBO = QUICK ? Math.max(1, Math.ceil(QUICK / 216)) : 47; // × 216 combinations = 10 152 items
const TRAIN_PER_COMBO = QUICK ? 10 : 60;                                   // × 72 crossings combinations
const FORBIDDEN = /\bIQ\b|smarter|master(ed|y)|brain age|genius|intelligen|guarantee|will (improve|raise|make)/i;
const pct = (x) => (100 * x).toFixed(1) + ' %';
const SHAPE_BOUNDED = ['oddOneOut', 'mostAlike', 'closestPair', 'endpoint', 'box', 'lines', 'total'];
const SHAPE_REPORTED = ['dirsOnly', 'lensOnly', 'firstLast'];
const CROSS_FEATURES = ['moves', 'rev', 'disp', 'area', 'total', 'revDisp'];
const WHERE_SOLVERS = ['nearStart', 'centre', 'largestSide', 'lastMove'];
const CAPTIONS = ['start', 'watch', 'hidden', 'line', 'shape', 'notThis', 'cross0', 'cross1', 'crossN', 'said', 'where', 'replay', 'assist'];

export async function run(t) {
  const PX = t.context({ files: FILES }).PX;
  const def = PX.ex.get('penmind');
  t.ok(def, 'penmind is defined');
  if (!def) return;
  definition(t, PX, def);
  walkRules(t, PX, def);
  learnData(t, PX, def);
  const items = pool(t, PX, def);
  shortcuts(t, PX, def, items);
  mutations(t, PX, def, items);
  cellsTable(t, PX, def);
  fallbacks(t, PX, def);
  timing(t, PX, def);
  pools(t);
}

function definition(t, PX, def) {
  t.section('penmind: definition');
  const L = def.lib;
  t.eq([def.id, def.version, def.code, def.role, def.answer, def.cell, def.nOptions, def.bet], ['penmind', 1, 'EX-24', 'train', 'choice', 'intrinsic-dynamic', 4, 'load'], 'id, version, code, role, answer, cell, options, bet');
  t.eq([...def.abilities], ['IM'], 'ability IM (visual imagery)');
  t.ok(def.experimental === true && def.pat === false && def.perDisplay === false && /experimental/.test(def.name), 'experimental (and says so in its name), not DAT-style, one rating for every screen');
  t.eq([...def.variants], ['shape', 'cross', 'where'], 'variants: drawings, crossings, end point');
  t.eq([...def.trainVariants], ['shape', 'cross'], 'automatic choices deal drawings and crossings; the end point is taught in Try and picked in Free play');
  t.eq(def.answers && def.answers.where, 'point', 'the end point answers a dot');
  t.eq(Object.assign({}, def.format), { shape: 'penmind:moves-to-figure', cross: 'penmind:moves-to-crossings', where: 'penmind:moves-to-endpoint' }, 'a format per question');
  t.eq(def.dims.map((d) => [d.key, d.levels.length]), [['moves', 6], ['pace', 4], ['lattice', 3]], 'dims: moves, pace, lattice');
  t.eq([...def.dims[0].levels], [4, 5, 6, 7, 8, 9], 'four to nine moves (crossings: three more)');
  t.eq([...def.dims[1].levels], [2, 1.5, 1.1, 0.8], 'R3 §4.4\'s paces: 2.0, 1.5, 1.1, 0.8 s a move');
  t.eq([...def.dims[2].levels], [5, 6, 7], 'five to seven dots a side');
  t.eq(def.starter, { dim: 'moves', levels: 1 }, 'the four-move items are the starter band');
  t.eq(PX.ex.count(def), 216, '216 combinations');
  const at = (v, l) => ({ moves: 0, pace: 0, lattice: l || 0, variant: v });
  t.ok(def.chance(at('shape')) === 0.25 && def.chance(at('cross')) === 0.25 && def.chance(at('where', 0)) === 1 / 25 && def.chance(at('where', 2)) === 1 / 49, 'chance: 1/4 for four options, 1/dots for the end point');
  const lo = PX.ex.minDifficulty(def), hi = PX.ex.maxDifficulty(def);
  t.ok(hi - lo >= 4, `difficulty range ≥ 4 logits (${lo.toFixed(2)} to ${hi.toFixed(2)})`);
  const pEasy = 0.25 + (1 - 0.25 - 0.03) / (1 + Math.exp(lo));
  t.ok(pEasy > 0.86 && pEasy < 0.94, `the easiest item is right about 90 % of the time at θ = 0 (${pct(pEasy)})`);
  let mono = true;
  for (const v of ['shape', 'cross']) for (const d of def.dims) for (let i = 1; i < d.levels.length; i++) {
    const p0 = { moves: 0, pace: 0, lattice: 0, variant: v }, p1 = { ...p0 };
    p0[d.key] = i - 1; p1[d.key] = i;
    if (!(def.difficulty(p1) > def.difficulty(p0))) mono = false;
  }
  t.ok(mono, 'every dim level adds difficulty, in both trained questions');
  t.ok(def.difficulty(at('cross')) > def.difficulty(at('shape')) && def.difficulty(at('where')) === def.difficulty(at('shape')), 'crossings harder than drawings at one setting; the end point as the drawings');
  t.ok(L.countOf({ moves: 0, variant: 'shape' }) === 4 && L.countOf({ moves: 0, variant: 'where' }) === 4 && L.countOf({ moves: 5, variant: 'cross' }) === 12, 'moves: the setting\'s count, three more for crossings (7–12)');
  // the timeline the view plays
  const it = def.generate(PX.rng(5), { moves: 2, pace: 1, lattice: 0, variant: 'shape' }), tl = L.timeline(it);
  const steps = tl.moves.slice(1).map((m, i) => m[0] - tl.moves[i][0]);
  t.ok(tl.moves.length === 6 && tl.moves[0][0] === L.LEAD_MS && steps.every((s) => s === it.paceMs) && tl.moves.every((m) => m[1] - m[0] === it.onMs), 'the timeline: a lead-in, then a move every pace, each shown for onMs');
  t.ok(tl.ask === L.LEAD_MS + 5 * it.paceMs + it.onMs + L.HOLD_MS && it.onMs === Math.round(0.8 * it.paceMs), 'the question comes a hold after the last move ends; a move shows for 80 % of its slot');
  t.ok(it.paceMs - it.onMs >= 160, 'a blank of at least 160 ms between moves: changes come at most every 0.8 s, under 3 Hz (rule 8)');
  t.eq(def.estMs({ moves: 0, pace: 0, lattice: 0, variant: 'shape' }), L.LEAD_MS + 3 * 2000 + 1600 + L.HOLD_MS + L.ANSWER_MS.shape, 'estMs: the moves and an answer');
}

// The walk's rules, from the validator's trace, against the generator's own bookkeeping.
function walkRules(t, PX, def) {
  t.section('penmind: the walk and its trace');
  const L = def.lib, r = PX.rng(PX.rng.hash('penmind-walks'));
  let n = 0, agree = 0, clean = 0, twoAtMost = true;
  for (let i = 0; i < 6000; i++) {
    const lat = L.LATTICE[i % 3], m = 4 + (i % 9), w = L.randomWalk(r, lat, m);
    if (!w) continue;
    n++;
    const tr = L.trace(lat, w.start, w.moves);
    if (tr.ok) clean++;
    if (tr.ok && tr.meets.length === w.meet && tr.rev === w.rev) agree++;
    if (tr.ok && tr.pts.length !== m + 1) twoAtMost = false;
  }
  t.ok(n > 3000 && clean === n, `every walk the generator draws passes the validator's trace (${clean}/${n})`);
  t.ok(agree === n, `the trace's crossings and reversals agree with the generator's count (${agree}/${n})`);
  t.ok(twoAtMost, 'a corner per move');
  const tr = (moves, start, lat) => L.trace(lat || 5, start || [0, 0], moves);
  t.ok(/straight/.test(tr([[1, 1]]).why), 'a diagonal move is refused');
  t.ok(/same way/.test(tr([[1, 0], [2, 0]]).why), 'two moves the same way are refused (they would be one)');
  t.ok(/1–3/.test(tr([[4, 0]]).why), 'a move of four dots is refused');
  t.ok(/leaves/.test(tr([[-1, 0]]).why), 'a move off the lattice is refused');
  t.ok(/along/.test(tr([[3, 0], [0, 1], [-1, 0], [0, -1], [1, 0]], [0, 0]).why), 'a move along the line already drawn is refused');
  t.ok(/began/.test(tr([[1, 0], [0, 1], [-1, 0], [0, -1]]).why), 'a line that ends where it began is refused');
  const x = tr([[2, 0], [0, 1], [-1, 0], [0, -2]], [0, 1]);
  t.ok(x.ok && x.meets.length === 1 && x.meets[0].join() === '1,1', 'a + where the line crosses itself is one crossing, at the dot');
  const tee = tr([[2, 0], [0, 1], [-1, 0], [0, -1]], [0, 1]);
  t.ok(tee.ok && tee.meets.length === 1 && tee.meets[0].join() === '1,1', 'a T where the pen stops on the line is one crossing too');
  const miss = tr([[2, 0], [0, 2], [-1, 0], [0, -1]], [0, 0]);
  t.ok(miss.ok && miss.meets.length === 0, 'a near miss (the end a dot from the line) is no crossing');
  t.ok(x.rev === 2 && x.disp === 2 && x.total === 6 && x.bbox.join() === '0,0,2,2', 'reversals (one on each axis), displacement, length and box');
  const a = tr([[2, 0], [0, 1]]), b = tr([[1, 0], [0, 1], [1, 0]]);
  t.ok(L.edgeDist(a.edges, b.edges) === L.edgeDist(b.edges, a.edges) && L.edgeDist(a.edges, a.edges) === 0 && L.edgeDist(a.edges, b.edges) === 4, 'the edge distance between two drawings is symmetric');
}

function learnData(t, PX, def) {
  t.section('penmind: learn data');
  const L = PX.ex.learn('penmind'), lib = def.lib;
  t.ok(L && typeof L.goal === 'string' && L.goal.length > 20, 'a one-line goal');
  if (!L) return;
  t.ok(['shape', 'cross', 'where'].every((v) => typeof L.goals[v] === 'string' && typeof L.questions[v] === 'string' && L.questions[v].endsWith(v === 'where' ? '.' : '?')), 'a goal and a question per question kind');
  t.ok(Array.isArray(L.parts) && L.parts.length >= 4 && L.parts.every((p) => p.id && p.label && p.text && (!p.variant || def.variants.includes(p.variant))), 'labelled parts (some per question)');
  t.ok(Array.isArray(L.rules) && L.rules.length === 3 && L.rules.every((r) => r.text && ['start', 'move', 'line'].includes(r.fig)), 'a rules card of three lines with the figures the view draws');
  t.ok(/invisible/.test(L.rules[0].text) && /picture/.test(L.rules[2].text), 'the rules say the pen is invisible and to picture its line (R3 §4.4)');
  const sids = (L.strategies || []).map((s) => s.id);
  t.ok(['imagery', 'analytic', 'switch'].every((id) => sids.includes(id)) && L.strategies.every((s) => s.title && s.text && s.steps.length === 3 && s.when), 'the three strategy cards: draw it in your mind, keep a tally, when to switch');
  t.eq(L.strategyFirst, 'imagery', 'Draw it in your mind opens before Try 1');
  t.ok(L.demo.length === 3 && ['shape', 'cross', 'where'].every((v) => L.demo.some((d) => d.kind === v && d.params.variant === v)), 'a Watch per question');
  let demoOk = true, why = '';
  for (const d of L.demo) {
    const it = def.generate(PX.rng(d.seed), d.params), v = def.validate(it);
    if (v !== true || it.fallback || PX.ex.validParams(def, d.params) !== true || d.params.moves || d.params.pace || d.params.lattice) { demoOk = false; why = d.kind + ': ' + v; }
  }
  t.ok(demoOk, 'every Watch item is valid, at the first level' + (why ? ` (${why})` : ''));
  const cd = L.demo.find((d) => d.kind === 'cross'), cdi = def.generate(PX.rng(cd.seed), cd.params);
  t.ok(cdi.key >= 1, `the crossings Watch has a crossing to ring (${cdi.key})`);
  const prac = L.practice || [];
  t.ok(prac.length === 4, 'four Try items');
  t.eq(prac.map((p) => p.params.variant), ['where', 'where', 'shape', 'cross'], 'Try: the end point twice, then a drawing, then the crossings');
  t.ok(prac[0].assist && prac[0].assist.first === true && !prac.slice(1).some((p) => p.assist), 'Try 1: the first move is drawn for the player (assist)');
  let ok = true;
  const its = prac.map((p, i) => {
    const it = def.generate(PX.rng(p.seed), p.params), v = def.validate(it);
    if (PX.ex.validParams(def, p.params) !== true || v !== true || it.fallback) { ok = false; why = `Try ${i + 1}: ${v}`; }
    return it;
  });
  t.ok(ok, 'every Try seed gives a valid item' + (why ? ` (${why})` : ''));
  t.ok(prac.every((p) => !p.params.moves && !p.params.pace && !p.params.lattice), 'every Try item at the first level');
  t.ok(its[2].key !== def.generate(PX.rng(L.demo[0].seed), L.demo[0].params).key && its[3].key >= 1, `the drawing Try's slot differs from the Watch's, and its crossings item has a crossing (${its[2].key}, ${its[3].key})`);
  t.ok(its[0].key.x !== its[1].key.x || its[0].key.y !== its[1].key.y, 'the two end-point Try items stop on different dots');
  const tipIds = (L.tips || []).map((x) => x.id);
  t.ok(new Set(tipIds).size === tipIds.length && L.tips.every((tip) => tip.text && tip.when && (tip.when.variant ? def.variants.includes(tip.when.variant)
    : def.dims.some((dm) => dm.key === tip.when.dim && tip.when.levels.every((lv) => Number.isInteger(lv) && lv >= 0 && lv < dm.levels.length)))), 'tips name real variants or dim levels');
  t.ok(prac.every((p) => !p.tip || tipIds.includes(p.tip)), 'a Try item\'s tip exists');
  t.ok(CAPTIONS.every((k) => typeof (L.captions || {})[k] === 'string' && L.captions[k].length > 3), 'every caption the view reads');
  t.ok(typeof L.bridge === 'string' && /not been tested/.test(L.bridge) && /experimental/.test(L.bridge), 'the bridge says what has not been tested');
  t.ok(L.checkin && L.checkin.whole && L.checkin.parts && L.checkin.unsure, 'strategy check-in words (picture or count)');
  t.ok(!FORBIDDEN.test(JSON.stringify(L)), 'no IQ, smarter, mastered or promise wording');
  t.ok(L.minutes === 2, 'a two-minute start');
  t.ok(lib.arrowOf([2, 0]) === '→' && lib.arrowOf([0, -1]) === '↑' && lib.wordOf([0, 3]) === 'down 3' && lib.wordOf([-1, 0]) === 'left 1', 'arrows and words: x right, y down');
}

function pool(t, PX, def) {
  t.section('penmind: pool');
  const L = def.lib, combos = PX.ex.enumerate(def), items = { shape: [], cross: [], where: [] };
  let n = 0, threw = 0, invalid = 0, firstBad = null, keyWrong = 0, wrongRight = 0, malformedRight = 0, nondet = 0, roundTrip = 0, fb = 0, count = 0, startKey = 0;
  const keyAt = [0, 0, 0, 0], crossKeys = {}, kinds = {};
  const t0 = performance.now();
  for (const p of combos) {
    for (let s = 0; s < SEEDS_PER_COMBO; s++) {
      const seed = PX.rng.hash('penmind-test', PX.ex.paramsCode(def, p), s);
      let item;
      try { item = def.generate(PX.rng(seed), p); } catch (e) { threw++; if (!firstBad) firstBad = 'threw: ' + e.message; continue; }
      n++;
      const v = def.validate(item);
      if (v !== true) { invalid++; if (!firstBad) firstBad = PX.ex.paramsKey(p) + ' seed ' + s + ': ' + v; continue; }
      if (item.fallback) fb++;
      if (item.moves.length !== L.countOf(p)) count++;
      if (def.score(item, item.key).correct !== true) keyWrong++;
      if (p.variant === 'where') {
        const k = item.key;
        if (k.x === item.start[0] && k.y === item.start[1]) startKey++;
        for (let y = 0; y < item.L; y++) for (let x = 0; x < item.L; x++) if ((x !== k.x || y !== k.y) && def.score(item, { x, y }).correct) wrongRight++;
        for (const bad of [null, 3, { x: NaN, y: 1 }, { x: -1, y: 0 }, { x: item.L, y: 0 }, { x: '1', y: 1 }]) if (def.score(item, bad).correct) malformedRight++;
      } else {
        for (let i = 0; i < 4; i++) if (i !== item.key && def.score(item, i).correct) wrongRight++;
        for (const bad of [null, -1, 4, 1.5, '1', [item.key], { x: 0, y: 0 }]) if (def.score(item, bad).correct) malformedRight++;
      }
      if (p.variant === 'shape') { keyAt[item.key]++; const k = 'm' + L.MOVES[p.moves] + ' ' + item.choice.kinds.join('+'); kinds[k] = (kinds[k] || 0) + 1; }
      if (p.variant === 'cross') { const a = crossKeys[p.moves] || (crossKeys[p.moves] = [0, 0, 0, 0]); a[item.key]++; }
      if (s % 7 === 0) {
        const again = def.generate(PX.rng(seed), p);
        if (JSON.stringify(again) !== JSON.stringify(item)) nondet++;
        if (def.validate(JSON.parse(JSON.stringify(item))) !== true) roundTrip++;
      }
      items[p.variant].push({ p, item });
    }
  }
  t.ok(n >= (QUICK ? 216 : 10000), `${n} items over every combination (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  t.ok(threw === 0 && invalid === 0, `generate never throws and every item validates (${threw} threw, ${invalid} invalid)` + (firstBad ? ` — ${firstBad}` : ''));
  t.ok(fb === 0, `no fallback items in the pool (${fb})`);
  t.ok(count === 0, 'every item has the setting\'s number of moves (three more for crossings)');
  t.ok(keyWrong === 0 && wrongRight === 0 && malformedRight === 0, `the key scores right, every other answer wrong, malformed answers wrong (${keyWrong}, ${wrongRight}, ${malformedRight})`);
  t.ok(nondet === 0 && roundTrip === 0, `deterministic per seed, and valid after a JSON round trip (${nondet}, ${roundTrip})`);
  t.ok(startKey === 0, 'the pen never stops on its start');
  const ks = keyAt.reduce((a, b) => a + b, 0), slack = QUICK ? 0.06 : 0;
  t.ok(keyAt.every((k) => k / ks > 0.22 - slack && k / ks < 0.28 + slack), `the key drawing's slot is spread evenly (${keyAt.map((k) => pct(k / ks)).join(', ')})`);
  t.ok(Object.values(crossKeys).every((a) => { const s = a.reduce((x, y) => x + y, 0); return a.every((k) => k / s > 0.18 - slack && k / s < 0.32 + slack); }),
    `the crossings count is spread evenly at every length (${Object.entries(crossKeys).map(([m, a]) => (L.MOVES[m] + 3) + ': ' + a.join('/')).join('; ')})`);
  const mixed = {};
  for (const [k, c] of Object.entries(kinds)) { const [m, kind] = k.split(' '); const e = mixed[m] || (mixed[m] = [0, 0]); e[1] += c; if (kind === 'flip+length') e[0] += c; }
  t.ok(['m4', 'm5', 'm6'].every((m) => mixed[m][0] === 0) && ['m7', 'm8', 'm9'].every((m) => mixed[m][0] / mixed[m][1] > 0.25), 'a flip with a length swap from seven moves on (below it no flip keeps the box)');
  console.log('       penmind: drawings with a flip and a length swap, by moves: ' + Object.entries(mixed).map(([m, e]) => m.slice(1) + ' ' + pct(e[0] / e[1])).join(', '));
  return items;
}

/* ---------- shortcut solvers ---------- */

// The learned cues for crossings: per length and lattice, each feature value's modal count on a separate pool.
function crossFeature(f, k) { return k === 'revDisp' ? f.rev * 100 + f.disp : f[k]; }
function trainCross(PX, def, per) {
  const L = def.lib, tab = new Map();
  for (const p of PX.ex.enumerate(def).filter((x) => x.variant === 'cross')) {
    for (let s = 0; s < per; s++) {
      const it = def.generate(PX.rng(PX.rng.hash('penmind-train', PX.ex.paramsCode(def, p), s)), p), f = L.features(it);
      for (const k of CROSS_FEATURES) {
        const key = p.moves + '|' + p.lattice + '|' + k + '|' + crossFeature(f, k), a = tab.get(key) || [0, 0, 0, 0];
        a[it.key]++;
        tab.set(key, a);
      }
    }
  }
  return tab;
}
function crossHit(def, tab, item, k) {
  const a = tab.get(item.params.moves + '|' + item.params.lattice + '|' + k + '|' + crossFeature(def.lib.features(item), k));
  if (!a) return 0.25;
  const m = Math.max(...a), ties = a.filter((x) => x === m).length;
  return a[item.key] === m ? 1 / ties : 0;
}
// accuracy per level of each dim: [{ dim, level, n, acc, chance }]
function byLevel(def, rows) {
  const out = [];
  for (const d of def.dims) for (let lv = 0; lv < d.levels.length; lv++) {
    const sel = rows.filter((r) => r.p[d.key] === lv);
    if (!sel.length) continue;
    out.push({ dim: d.key, level: lv, n: sel.length, acc: sel.reduce((a, r) => a + r.hit, 0) / sel.length, chance: sel.reduce((a, r) => a + r.chance, 0) / sel.length });
  }
  return out;
}
function bound(t, name, rows, def, what) {
  const all = rows.reduce((a, r) => a + r.hit, 0) / rows.length, ch = rows.reduce((a, r) => a + r.chance, 0) / rows.length;
  t.ok(all <= ch + 0.10, `${what}: ${name} ${pct(all)} over the pool (bound ${pct(ch + 0.1)})`);
  for (const c of byLevel(def, rows)) {
    if (c.n < 200) continue;
    const se = Math.sqrt(Math.max(c.acc * (1 - c.acc), 1e-6) / c.n);
    if (c.acc > c.chance + 0.10 + 2 * se) t.ok(false, `${what}: ${name} ${pct(c.acc)} at ${c.dim} level ${c.level} (bound ${pct(c.chance + 0.1)}, ${c.n} items)`);
    else if (c.acc > c.chance + 0.10) console.log(`       penmind ${what}: ${name} ${pct(c.acc)} at ${c.dim} level ${c.level}: within two standard errors of the bound (noise)`);
  }
  return all;
}

function shortcuts(t, PX, def, items) {
  t.section('penmind: shortcut solvers');
  const L = def.lib, line = [];
  // drawings
  const S = {};
  for (const k of [...SHAPE_BOUNDED, ...SHAPE_REPORTED]) S[k] = items.shape.map(({ p, item }) => ({ p, hit: L.shapeSolvers[k](item)[item.key], chance: 0.25 }));
  for (const k of SHAPE_BOUNDED) line.push(k + ' ' + pct(bound(t, k, S[k], def, 'drawings')));
  const rep = SHAPE_REPORTED.map((k) => k + ' ' + byLevel(def, S[k]).filter((c) => c.dim === 'moves').map((c) => L.MOVES[c.level] + ':' + Math.round(100 * c.acc)).join(' '));
  console.log('       penmind drawings (chance 25 %): ' + line.join(', '));
  console.log('       penmind drawings, partial memories by moves (reported, not bounded): ' + rep.join('; '));
  // crossings
  const tab = trainCross(PX, def, TRAIN_PER_COMBO), cl = [];
  for (const k of CROSS_FEATURES) {
    const rows = items.cross.map(({ p, item }) => ({ p, hit: crossHit(def, tab, item, k), chance: 0.25 }));
    cl.push(k + ' ' + pct(bound(t, k, rows, def, 'crossings')));
  }
  console.log('       penmind crossings (chance 25 %, learned on a separate pool): ' + cl.join(', '));
  // the end point
  const wl = [];
  for (const k of WHERE_SOLVERS) {
    const rows = items.where.map(({ p, item }) => ({ p, hit: L.whereHit(item, L.whereSolvers[k](item)), chance: def.chance(p) }));
    wl.push(k + ' ' + pct(bound(t, k, rows, def, 'end point')));
  }
  console.log('       penmind end point (chance 2–4 %): ' + wl.join(', '));
}

/* ---------- the validator refuses broken items ---------- */

function mutations(t, PX, def, items) {
  t.section('penmind: validation');
  const L = def.lib, copy = (x) => JSON.parse(JSON.stringify(x));
  const sh = items.shape.find((x) => x.p.moves === 3).item, cr = items.cross.find((x) => x.item.key === 2).item, wh = items.where[5].item;
  const other = (it) => (it.key + 1) % 4;
  const cases = [
    ['not an item', null, /not an item/],
    ['another exercise', Object.assign(copy(wh), { ex: 'span' }), /penmind/],
    ['a lattice off its level', Object.assign(copy(wh), { L: 9 }), /lattice/],
    ['a timing off its level', Object.assign(copy(wh), { paceMs: 1234 }), /timing/],
    ['an item that does not say it is experimental', Object.assign(copy(wh), { experimental: false }), /experimental/],
    ['the end point answering a choice', Object.assign(copy(wh), { answer: 'choice' }), /answer type/],
    ['a move too many', (() => { const c = copy(wh); c.moves.push([0, 1]); return c; })(), /moves/],
    ['a diagonal move', (() => { const c = copy(wh); c.moves[1] = [1, 1]; return c; })(), /straight/],
    ['the end point moved', (() => { const c = copy(wh); c.key = { x: (c.key.x + 1) % c.L, y: c.key.y }; return c; })(), /stops on/],
    ['the start off the lattice', Object.assign(copy(wh), { start: [-1, 0] }), /start/],
    ['a crossings key off by one', Object.assign(copy(cr), { key: 1 }), /number of times/],
    ['a crossings cell that is not the walk\'s', (() => { const c = copy(cr); c.cell[1]++; return c; })(), /cell/],
    ['crossings options other than 0–3', Object.assign(copy(cr), { options: [1, 2, 3, 4] }), /options/],
    ['the drawing key moved', Object.assign(copy(sh), { key: other(sh) }), /key/],
    ['two drawings the same', (() => { const c = copy(sh); c.options[other(c)] = copy(c.options[c.key]); return c; })(), /same|exchange|2 × 2/],
    ['a third change in one drawing', (() => {
      const c = copy(sh), j = other(c), ms = c.options[j].moves, i = ms.findIndex((m, q) => q > 0 && L.lenOf(m) < 3);
      ms[i] = ms[i][0] ? [ms[i][0] + Math.sign(ms[i][0]), 0] : [0, ms[i][1] + Math.sign(ms[i][1])];
      return c;
    })(), /ends elsewhere|box|length|leaves|along|began|exchange|2 × 2|choice/],
    ['a drawing ending elsewhere', (() => { const c = copy(sh), j = other(c), ms = c.options[j].moves, last = ms[ms.length - 1]; ms[ms.length - 1] = last[0] ? [-last[0], 0] : [0, -last[1]]; return c; })(), /elsewhere|leaves|along|began/],
    ['the recorded choice points swapped for others', (() => { const c = copy(sh); c.choice.pairs = [[0, 2], [1, 3]].filter((x) => x.join() !== c.choice.pairs[0].join()).slice(0, 2); return c; })(), /recorded/],
    ['the recorded choices of one drawing flipped', (() => { const c = copy(sh); c.choice.bits[other(c)][0] ^= 1; return c; })(), /recorded/],
    ['the recorded kinds swapped', (() => { const c = copy(sh); c.choice.kinds = c.choice.kinds[0] === c.choice.kinds[1] ? [c.choice.kinds[0] === 'flip' ? 'length' : 'flip', c.choice.kinds[1]] : c.choice.kinds.slice().reverse(); return c; })(), /kind/],
  ];
  for (const [what, item, pattern] of cases) {
    const v = def.validate(item);
    t.ok(typeof v === 'string' && pattern.test(v), `validate refuses ${what}` + (typeof v === 'string' && !pattern.test(v) ? ` (said: ${v})` : v === true ? ' (it passed)' : ''));
  }
  // a walk that meets itself where a drawing's box differs: built by hand, refused for the box
  const st = L.structure([[[1, 0], [0, 1], [2, 0], [0, 2]], [[2, 0], [0, 1], [1, 0], [0, 2]], [[1, 0], [0, 2], [2, 0], [0, 1]], [[2, 0], [0, 2], [1, 0], [0, 1]]]);
  t.ok(st && typeof st === 'object' && st.pairs.length === 2 && st.bits.map((b) => b.join('')).join(' ') === '00 10 01 11', 'the 2 × 2 structure is read from the four move lists alone');
  t.ok(typeof L.structure([[[1, 0], [0, 1], [2, 0], [0, 2]], [[2, 0], [0, 1], [1, 0], [0, 2]], [[1, 0], [0, 2], [2, 0], [0, 1]], [[1, 0], [0, 1], [2, 0], [0, 3]]]) === 'string', 'four lists that are not two exchanges apart are refused');
}

/* ---------- the crossings' cells ---------- */

function cellsTable(t, PX, def) {
  t.section('penmind: crossings cells');
  const L = def.lib, C = L.CELLS;
  let shape = true, disjoint = true;
  for (let n = 7; n <= 12; n++) for (const lat of L.LATTICE) {
    const cells = L.cellsFor(n, lat);
    if (!cells || !cells.length || !cells.every((c) => c.length === 6 && c.every(Number.isInteger) && c[1] <= c[2] && c[3] <= c[4] && c[5] > 0)) { shape = false; continue; }
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
      const a = cells[i], b = cells[j];
      if (a[0] === b[0] && a[1] <= b[2] && b[1] <= a[2] && a[3] <= b[4] && b[3] <= a[4]) disjoint = false;
    }
  }
  t.ok(C && shape, 'a list of cells for every length (7–12) and lattice: [reversals, displacement span, area span, weight]');
  t.ok(disjoint, 'no two cells of one length and lattice overlap');
  // the table's claim, spot-checked with fresh walks: every count occurs in every cell
  let miss = [];
  for (const [n, lat] of [[7, 5], [9, 6], [11, 7]]) {
    const r = PX.rng(PX.rng.hash('penmind-cells-check', n, lat)), seen = new Map();
    for (let i = 0; i < (QUICK ? 20000 : 60000); i++) {
      const w = L.randomWalk(r, lat, n);
      if (!w || w.meet > 3) continue;
      const tr = L.trace(lat, w.start, w.moves), area = L.areaOf(tr.bbox);
      L.cellsFor(n, lat).forEach((c, ci) => {
        if (tr.rev === c[0] && tr.disp >= c[1] && tr.disp <= c[2] && area >= c[3] && area <= c[4]) { const s = seen.get(ci) || new Set(); s.add(w.meet); seen.set(ci, s); }
      });
    }
    L.cellsFor(n, lat).forEach((c, ci) => { const s = seen.get(ci); if (!s || s.size < 4) miss.push(`${n}/${lat} cell ${ci}: ${s ? [...s].join('') : 'none'}`); });
  }
  t.ok(miss.length <= 2, `in fresh walks every count from 0 to 3 occurs in (nearly) every cell of three lengths and lattices (${miss.length ? miss.join('; ') : 'all'})`);
}

function fallbacks(t, PX, def) {
  t.section('penmind: fallback construction');
  let bad = null;
  for (const p of PX.ex.enumerate(def)) {
    const it = def.lib.fallbackFor(p), v = def.validate(it);
    if (v !== true || it.fallback !== true) { bad = PX.ex.paramsKey(p) + ': ' + v; break; }
  }
  t.ok(bad === null, 'the fallback is valid for every combination' + (bad ? ` (${bad})` : ''));
}

// p95 of the CPU time per item at each question's hardest settings, best of three runs.
function timing(t, PX, def) {
  t.section('penmind: generation time');
  for (const p of [{ moves: 5, pace: 3, lattice: 2, variant: 'shape' }, { moves: 5, pace: 3, lattice: 0, variant: 'shape' }, { moves: 5, pace: 3, lattice: 0, variant: 'cross' },
    { moves: 5, pace: 3, lattice: 2, variant: 'cross' }, { moves: 0, pace: 3, lattice: 2, variant: 'cross' }, { moves: 5, pace: 3, lattice: 2, variant: 'where' }]) {
    let wall = Infinity, cpu = Infinity;
    for (let run = 0; run < 3; run++) {
      const w = [], c = [];
      for (let s = 0; s < (QUICK ? 40 : 150); s++) {
        const c0 = process.cpuUsage(), t0 = performance.now();
        def.generate(PX.rng(PX.rng.hash('penmind-time', run, s)), p);
        w.push(performance.now() - t0);
        const d = process.cpuUsage(c0);
        c.push((d.user + d.system) / 1000);
      }
      const q = (a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
      wall = Math.min(wall, q(w));
      cpu = Math.min(cpu, q(c));
    }
    t.ok(cpu < 20, `p95 CPU under 20 ms at ${PX.ex.paramsKey(p)} (CPU ${cpu.toFixed(2)} ms, wall ${wall.toFixed(2)} ms)`);
  }
}

// A new exercise stays out of the Daily and the Climb (their epochs' pools are frozen lists) and out of the Spatial
// Check; its formats are its own (tests/node/formats.test.mjs keeps the reserved ones), and Pattern Memory's boundary
// holds: Pen in mind's items carry moves only, never a figure shown before the question.
function pools(t) {
  t.section('penmind: Daily, Climb and Spatial Check');
  const PX = t.context().PX, E = PX.engine, def = PX.ex.get('penmind');
  t.ok(!!def, 'penmind loads with every other exercise');
  const days = ['2026-11-01', '2026-11-27', '2026-12-10', '2027-03-01', '2030-01-01'];
  t.eq(days.filter((d) => E.daily.poolFor(d).some((x) => x.id === 'penmind')), [], 'not in the Daily\'s pool on any date from the first epoch on');
  const C = E.config;
  t.ok((C.daily2.epochs || []).every((ep) => !ep.pool.includes('penmind')), 'no epoch lists penmind (the Climb deals from these pools too)');
  t.ok(!C.assess.composite.includes('penmind') && C.assess.control !== 'penmind' && !(C.assess.optional || []).includes('penmind'), 'not a Spatial Check task');
  t.ok(PX.ex.list('probe').every((d) => d.id !== 'penmind'), 'not a probe');
  const pm = PX.ex.get('patterns');
  t.ok(!pm || Object.values(def.format).every((f) => !String(pm.format).includes(f) && !f.startsWith('patterns:')), 'its formats are not Pattern Memory\'s (grid patterns shown briefly, then recalled)');
  const it = def.generate(PX.rng(1), { moves: 0, pace: 0, lattice: 0, variant: 'shape' });
  t.ok(!['figure', 'cells', 'pattern', 'grid', 'lit'].some((k) => k in it) && Array.isArray(it.moves), 'an item carries moves, never a figure to show before the question');
}

/* ---------- for tests/node/shortcut-levels.test.mjs (rule 5 per dimension level) ---------- */
let SHORTCUT_MODEL = null;
export function shortcutScores(PX, def, item) {
  const L = def.lib, out = {}, v = item.params.variant;
  if (v === 'shape') {
    for (const k of SHAPE_BOUNDED) out[k] = { hit: L.shapeSolvers[k](item)[item.key], chance: 0.25 };
    for (const k of SHAPE_REPORTED) out[k] = { hit: L.shapeSolvers[k](item)[item.key], chance: 0.25, info: true }; // partial memories: reported
  } else if (v === 'cross') {
    if (!SHORTCUT_MODEL || SHORTCUT_MODEL.PX !== PX) SHORTCUT_MODEL = { PX, tab: trainCross(PX, def, 40) };
    for (const k of CROSS_FEATURES) out[k] = { hit: crossHit(def, SHORTCUT_MODEL.tab, item, k), chance: 0.25 };
  }
  return out;
}
export const SHORTCUT_EXEMPT = [];
