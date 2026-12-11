/* EX-22 Glimpse: icon set, generator, validator (the ideal observer), scorer, shortcut solvers, learn data, timing, and
   the Daily's and the Climb's frozen pools (ARCHITECTURE.md §12; docs/dev/v1.3/PART3.md, P3-G).
   Loads only the manifest and js/ex/glimpse/{gen,learn}.js, so other exercises' work cannot break it (the pool check
   at the end loads every pure file). Prints one summary line with the shortcut accuracies.
   Shortcut solvers (CLAUDE.md rule 5). Bounded at chance + 10 points over the pool and in every level of every dim
   at each `options` level, cells of 200 items or more: the stem-blind ones (longest, shortest, first and last name;
   each name's key rate learned on a separate pool; the last eight keys, avoided or followed, in pool order as one
   long session). The shape-statistics solvers read the gist of the drawn object from the ink (aspect, ink length,
   and a nearest-centroid classifier over all of lib.features trained on a separate pool):
   - different shapes (options 0): reported per cell under GIST_CAP, a scoped exception (the lead's decision of
     10 Dec; DECISIONS line proposed in docs/dev/progress/P3-G.md): there the object's overall shape is part of
     seeing it;
   - similar shapes (options 1, the sets of lib.SETS): aspect and ink are bounded at chance + 10 on plates with stray
     lines; on plates without stray lines (the ink is then the object's own, its amount and extent) and for the
     centroid classifier (whose edge is the directions and curvature of the visible pieces) they are reported under
     SIMILAR_CAP, cells the lead decides on (docs/dev/progress/P3-G.md gives the numbers and the reason).
   The honest solver (the ideal observer's fits) must find the key on every item it is run on. */
import { performance } from 'node:perf_hooks';
import { MANIFEST, deepDiff } from './run.mjs';

const FILES = [...MANIFEST, 'js/ex/glimpse/gen.js', 'js/ex/glimpse/learn.js'];
const QUICK = +(process.env.PX_TEST_ITEMS || 0);
const SEEDS_PER_COMBO = QUICK ? Math.max(1, Math.ceil(QUICK / 450)) : 23; // × 450 combinations = 10 350 items
const TRAIN_ITEMS = QUICK ? 600 : 3000;
const pct = (x) => (100 * x).toFixed(1) + ' %';
const FORBIDDEN = /\bIQ\b|smarter|master(ed|y)|brain age|genius|intelligen|guarantee|will (improve|raise|make)/i;
const BLIND = ['longestName', 'shortestName', 'firstName', 'lastName'];
const FEATURE_SOLVERS = ['aspect', 'ink'];
const STRICT = [...BLIND, 'baseRate', 'avoidRecent', 'followRecent'];   // bounded: chance + 10
const GIST = [...FEATURE_SOLVERS, 'centroid'];                             // shape statistics (see the header)
// Caps with a few points of room over the worst cells seen (71.4 % and 62.8 % on 10 Dec, cells of 575 to 1,725 items;
// an independent classifier reached 74.2 % and 64.8 %, RV-items-1.3 M4): a fresh pool must not fail by noise.
const GIST_CAP = 0.78, SIMILAR_CAP = 0.70;
// Where a shape-statistics solver is reported rather than bounded (the header; tests/node/shortcut-levels.test.mjs
// reads the same rule through shortcutScores).
const gistReported = (k, p) => p.options === 0 || k === 'centroid' || p.clutter === 0;

export async function run(t) {
  const PX = t.context({ files: FILES }).PX;
  const def = PX.ex.get('glimpse');
  t.ok(def, 'glimpse is defined');
  if (!def) return;
  definition(t, PX, def);
  icons(t, PX, def);
  learnData(t, PX, def);
  const items = pool(t, PX, def);
  crossContext(t, PX, def, items);
  mutations(t, PX, def, items);
  observerBranch(t, PX, def);
  fallbacks(t, PX, def);
  timing(t, PX, def);
  pools(t);
}

function definition(t, PX, def) {
  t.section('glimpse: definition');
  t.eq([def.id, def.version, def.code, def.role, def.answer, def.cell, def.nOptions, def.bet, def.format], ['glimpse', 1, 'EX-22', 'train', 'choice', 'intrinsic-static', 4, 'variety', 'glimpse:fragments-to-name'], 'id, version, code, role, answer, cell, options, bet, format');
  t.eq([...def.abilities], ['CS'], 'ability CS (closure speed)');
  t.eq(def.variants, null, 'no variants');
  t.eq(def.dims.map((d) => [d.key, d.levels.length]), [['kept', 5], ['glimpse', 5], ['clutter', 3], ['turn', 3], ['options', 2]], 'dims: kept, glimpse, stray lines, turn, names');
  t.eq(def.starter, { dim: 'glimpse', levels: 1 }, 'the untimed glimpse is the starter band');
  t.eq(PX.ex.count(def), 450, '450 combinations');
  t.eq(def.chance({ kept: 0, glimpse: 0, clutter: 0, turn: 0, options: 0 }), 0.25, 'chance 1/4');
  t.ok(def.experimental === false && def.pat === false && def.perDisplay === false, 'not experimental, not DAT-style, one rating for every screen');
  const lo = PX.ex.minDifficulty(def), hi = PX.ex.maxDifficulty(def);
  t.ok(hi - lo >= 4, `difficulty range ≥ 4 logits (${lo.toFixed(2)} to ${hi.toFixed(2)})`);
  const pEasy = 0.25 + (1 - 0.25 - 0.03) / (1 + Math.exp(lo));
  t.ok(pEasy > 0.86 && pEasy < 0.94, `the easiest item is right about 90 % of the time at θ = 0 (${pct(pEasy)})`);
  t.ok(def.difficulty({ kept: 0, glimpse: 1, clutter: 0, turn: 0, options: 0 }) > lo && def.difficulty({ kept: 4, glimpse: 4, clutter: 2, turn: 2, options: 1 }) === hi, 'every dim adds difficulty; the hardest corner is the top');
  t.eq(typeof def.lib.sigOf, 'undefined', 'no lib.sigOf: no session guard on categories (DECISIONS)');
  t.eq([def.estMs({ glimpse: 0 }), def.estMs({ glimpse: 1 }), def.estMs({ glimpse: 4 })], [5500, 6000, 3500], 'estMs: the exposure (2.5 s untimed) plus 3 s');
}

// The icon set: 40 objects in 10 drawing families of four (and 10 similar-shapes sets); every telling part drawn in every exemplar; finite geometry.
function icons(t, PX, def) {
  t.section('glimpse: the icon set');
  const L = def.lib, I = L.ICONS;
  t.eq([I.length, L.NCAT, L.NGROUP, L.NU], [40, 40, 10, 16], '40 objects, 10 drawing families, 16 drawing numbers');
  t.ok(L.SETS.length === 10 && L.SETS.every((st) => st.length === 4) && L.SETS.flat().sort().join() === L.CATS.slice().sort().join(), 'the similar-shapes sets: ten sets of four, every object in one');
  t.ok(L.CATS.every((id, ci) => L.setIds(L.setOf(ci)).includes(ci)), 'lib.setOf and lib.setIds agree');
  t.eq(new Set(I.map((d) => d.id)).size, 40, 'ids are unique');
  t.eq(new Set(I.map((d) => d.name)).size, 40, 'names are unique');
  t.ok(I.every((d) => /^[a-z]+( [a-z]+)?$/.test(d.name) && ['a', 'an', 'the'].includes(d.a)), 'names are one or two lower-case words with an article');
  t.ok(I.every((d) => Array.isArray(d.tell) && d.tell.length >= 1 && typeof d.tellText === 'string' && d.tellText.length > 6), 'each names its telling parts, in words too');
  let bad = null, maxSide = 0, minSide = Infinity, paths = Infinity;
  for (let ci = 0; ci < 40 && !bad; ci++) {
    for (let s = 0; s < 60 && !bad; s++) {
      const r = PX.rng(PX.rng.hash('glimpse-icons', ci, s)), u = Array.from({ length: 16 }, () => Math.round(r.next() * 1000) / 1000);
      const nm = L.normalized(ci, u), parts = new Set(nm.map((p) => p.part));
      paths = Math.min(paths, nm.length);
      for (const tp of I[ci].tell) if (!parts.has(tp)) bad = `${I[ci].id} seed ${s} has no ${tp}`;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of nm) for (const q of p.pts) {
        if (!Number.isFinite(q[0]) || !Number.isFinite(q[1])) bad = `${I[ci].id} seed ${s} has a point that is not finite`;
        x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
      }
      const side = Math.max(x1 - x0, y1 - y0);
      maxSide = Math.max(maxSide, side); minSide = Math.min(minSide, side);
    }
  }
  t.ok(bad === null, 'every telling part is drawn in every exemplar (60 per object), every point finite' + (bad ? ` (${bad})` : ''));
  t.ok(Math.abs(maxSide - 200) < 1e-6 && Math.abs(minSide - 200) < 1e-6, `every drawing is scaled to a longer side of 200 units (${minSide}–${maxSide})`);
  t.ok(paths >= 2, 'every drawing has two paths or more');
  // the deterministic sine and cosine
  let err = 0;
  for (let d = -720; d <= 720; d += 7.5) err = Math.max(err, Math.abs(L.sinD(d) - Math.sin(d * Math.PI / 180)), Math.abs(L.cosD(d) - Math.cos(d * Math.PI / 180)));
  t.ok(err < 1e-10, `sinD and cosD agree with Math.sin and Math.cos (largest gap ${err.toExponential(1)})`);
}

const CAPTIONS = ['whole', 'fade', 'names', 'tell', 'fill', 'notThis', 'stray', 'only', 'assist'];
function learnData(t, PX, def) {
  t.section('glimpse: learn data');
  const L = PX.ex.learn('glimpse'), lib = def.lib;
  t.ok(L && typeof L.goal === 'string' && L.goal.length > 20, 'a one-line goal');
  if (!L) return;
  t.ok(Array.isArray(L.parts) && L.parts.length >= 3 && L.parts.every((p) => p.id && p.label && p.text), 'labelled parts');
  t.ok(Array.isArray(L.rules) && L.rules.length >= 2 && L.rules.length <= 4 && L.rules.every((r) => r.text && ['pieces', 'names', 'stray'].includes(r.fig)), 'a rules card of 2–4 lines with the figures the view draws');
  t.ok((L.strategies || []).some((s) => s.id === L.strategyFirst), 'strategyFirst names a strategy card');
  const sids = (L.strategies || []).map((s) => s.id);
  t.ok(['imagery', 'analytic', 'switch'].every((id) => sids.includes(id)) && L.strategies.every((s) => s.title && s.text && s.steps.length >= 2 && s.when), 'imagery, analytic and switch strategy cards');
  t.ok(L.demo.length === 1 && L.demo.every((d) => {
    const it = def.generate(PX.rng(d.seed), d.params);
    return PX.ex.validParams(def, d.params) === true && def.validate(it) === true && it.cat === d.kind && lib.catOfSeed(d.seed) === d.kind && !it.glimpseMs && def.difficulty(d.params) === PX.ex.minDifficulty(def);
  }), 'the Watch: its seed gives the object it names, untimed, at the easiest settings');
  const prac = L.practice || [], slots = [];
  t.ok(prac.length >= 3 && prac.length <= 5, '3–5 Try items');
  let ok = true, why = '';
  prac.forEach((p, i) => {
    const it = def.generate(PX.rng(p.seed), p.params), v = def.validate(it);
    if (PX.ex.validParams(def, p.params) !== true || v !== true || it.fallback) { ok = false; why = `Try ${i + 1}: ${v}`; }
    slots.push(it.key);
  });
  t.ok(ok, 'every Try seed gives a valid item' + (why ? ` (${why})` : ''));
  t.ok(prac[0].assist && prac[0].assist.tell === true && !def.generate(PX.rng(prac[0].seed), prac[0].params).glimpseMs, 'Try 1: untimed, its telling parts ringed (assist)');
  t.ok(def.generate(PX.rng(prac[2].seed), prac[2].params).glimpseMs === 3000, 'Try 3: a 3-second glimpse');
  t.ok(def.difficulty(prac[0].params) <= def.difficulty(prac[1].params) && def.difficulty(prac[1].params) <= def.difficulty(prac[2].params), 'Try items get harder, the easiest first');
  const demoSlot = def.generate(PX.rng(L.demo[0].seed), L.demo[0].params).key;
  t.ok(new Set([demoSlot, ...slots]).size === 4, `the answer's slot varies (Watch ${demoSlot + 1}, Try ${slots.map((s) => s + 1).join(', ')})`);
  t.ok(Array.isArray(L.tips) && L.tips.every((tip) => tip.id && tip.text && tip.when && def.dims.some((dm) => dm.key === tip.when.dim &&
    tip.when.levels.every((lv) => Number.isInteger(lv) && lv >= 0 && lv < dm.levels.length))), 'tips name real dim levels');
  t.ok(prac.every((p) => !p.tip || L.tips.some((tip) => tip.id === p.tip)), 'a Try item\'s tip exists');
  t.ok(CAPTIONS.every((k) => typeof (L.captions || {})[k] === 'string' && L.captions[k].length > 3), 'every caption the view reads');
  t.ok(typeof L.bridge === 'string' && /not been tested/.test(L.bridge), 'the bridge says what has not been tested');
  t.ok(L.checkin && L.checkin.whole && L.checkin.parts && L.checkin.unsure, 'strategy check-in words');
  t.ok(!FORBIDDEN.test(JSON.stringify(L)), 'no IQ, smarter, mastered or promise wording');
  t.ok(L.minutes === 2, 'a two-minute start');
}

// Training pools for the learned solvers: each name's key rate, and per-category feature centroids.
function trainModels(PX, def, n) {
  const L = def.lib, combos = PX.ex.enumerate(def), shown = new Array(40).fill(0), keyed = new Array(40).fill(0);
  const sums = Array.from({ length: 40 }, () => null), counts = new Array(40).fill(0), all = [];
  for (let s = 0; s < n; s++) {
    const p = combos[s % combos.length], it = def.generate(PX.rng(PX.rng.hash('glimpse-train', s)), p);
    it.options.forEach((id) => { shown[L.catIndex(id)]++; });
    keyed[L.catIndex(it.cat)]++;
    const f = L.features(it), c = L.catIndex(it.cat);
    sums[c] = sums[c] ? sums[c].map((x, i) => x + f[i]) : f.slice();
    counts[c]++;
    all.push([c, f]);
  }
  const cent = sums.map((v, c) => v ? v.map((x) => x / counts[c]) : null);
  const sd = cent[0].map((_, i) => {
    let ss = 0;
    for (const [c, f] of all) ss += (f[i] - cent[c][i]) ** 2;
    return Math.sqrt(ss / all.length) || 1;
  });
  return { rate: keyed.map((k, i) => (shown[i] ? k / shown[i] : 0.25)), cent, sd };
}
function weights(scores, higher) {
  let best = scores[0];
  for (const s of scores) if (higher ? s > best + 1e-12 : s < best - 1e-12) best = s;
  const ties = scores.filter((s) => Math.abs(s - best) <= 1e-12).length;
  return scores.map((s) => (Math.abs(s - best) <= 1e-12 ? 1 / ties : 0));
}
function learnedSolvers(def, M, item) {
  const L = def.lib, f = L.features(item), ci = item.options.map((id) => L.catIndex(id));
  return {
    baseRate: weights(ci.map((c) => M.rate[c]), true),
    centroid: weights(ci.map((c) => M.cent[c].reduce((s, x, i) => s + ((f[i] - x) / M.sd[i]) ** 2, 0)), false),
  };
}

function pool(t, PX, def) {
  t.section('glimpse: pool');
  const L = def.lib, M = trainModels(PX, def, TRAIN_ITEMS), combos = PX.ex.enumerate(def), items = [];
  const names = [...BLIND, ...FEATURE_SOLVERS, 'baseRate', 'centroid', 'avoidRecent', 'followRecent'];
  const sol = Object.fromEntries(names.map((k) => [k, 0])), cells = new Map();
  const keyAt = [0, 0, 0, 0], catN = new Array(40).fill(0), shown = new Array(40).fill(0), keyed = new Array(40).fill(0), recent = [];
  let n = 0, threw = 0, invalid = 0, firstBad = null, keyWrong = 0, wrongRight = 0, nondet = 0, roundTrip = 0, fb = 0, catBad = 0, keptBad = 0, levelBad = 0, value2Bad = 0;
  let obsN = 0, obsHit = 0;
  const t0 = performance.now(), fb0 = L.STATS.fallbacks;
  for (const p of combos) {
    for (let s = 0; s < SEEDS_PER_COMBO; s++) {
      const seed = PX.rng.hash('glimpse-test', PX.ex.paramsCode(def, p), s);
      let item;
      try { item = def.generate(PX.rng(seed), p); } catch (e) { threw++; if (!firstBad) firstBad = 'threw: ' + e.message; continue; }
      n++;
      const v = def.validate(item);
      if (v !== true) { invalid++; if (!firstBad) firstBad = PX.ex.paramsKey(p) + ' seed ' + s + ': ' + v; continue; }
      if (item.fallback) fb++;
      if (L.catOfSeed(seed) !== item.cat) catBad++;
      const sc = def.score(item, item.key);
      if (!sc.correct) keyWrong++;
      if (sc.value2 !== L.catIndex(item.cat)) value2Bad++;
      for (let i = 0; i < 4; i++) if (i !== item.key && def.score(item, i).correct) wrongRight++;
      for (const w of [-1, 4, null, undefined, String(item.key), [item.key], item.key + 0.5]) if (def.score(item, w).correct) wrongRight++;
      if (Math.abs(item.kept - L.KEPT[p.kept] / 100) > 0.0206) keptBad++;
      const rg = L.TURN_RANGE[p.turn];
      if (Math.abs(item.rot) < rg[0] || Math.abs(item.rot) > rg[1] || item.glimpseMs !== L.GLIMPSE_MS[p.glimpse] || (p.clutter === 0) !== (item.clutter.length === 0)) levelBad++;
      if (s % 10 === 0 && deepDiff(def.generate(PX.rng(seed), p), item) !== null) nondet++;
      if (s % 10 === 5) {
        const back = JSON.parse(JSON.stringify(item));
        if (deepDiff(back, item) !== null || def.validate(back) !== true || !def.score(back, back.key).correct) roundTrip++;
      }
      keyAt[item.key]++;
      catN[L.catIndex(item.cat)]++;
      item.options.forEach((id) => { shown[L.catIndex(id)]++; });
      keyed[L.catIndex(item.cat)]++;
      // solvers
      const hits = {};
      for (const k of [...BLIND, ...FEATURE_SOLVERS]) hits[k] = L.solvers[k](item)[item.key];
      const ls = learnedSolvers(def, M, item);
      hits.baseRate = ls.baseRate[item.key];
      hits.centroid = ls.centroid[item.key];
      const inRecent = item.options.map((id) => recent.includes(id));
      hits.avoidRecent = inRecent.some((x) => !x) ? (inRecent[item.key] ? 0 : 1 / inRecent.filter((x) => !x).length) : 0.25;
      hits.followRecent = inRecent.some((x) => x) ? (inRecent[item.key] ? 1 / inRecent.filter((x) => x).length : 0) : 0.25;
      recent.push(item.cat);
      if (recent.length > 8) recent.shift();
      for (const k of names) {
        sol[k] += hits[k];
        const scope = !GIST.includes(k) ? 'bounded' : !gistReported(k, p) ? 'bounded' : p.options === 0 ? 'reported' : 'similar';
        for (const d of def.dims) {
          if (d.key === 'options') continue;
          const key = [k, scope, p.options, d.key + '=' + p[d.key]].join('|'), c = cells.get(key) || { n: 0, hit: 0 };
          c.n++; c.hit += hits[k]; cells.set(key, c);
        }
        const ko = [k, scope, p.options, 'all'].join('|'), co = cells.get(ko) || { n: 0, hit: 0 };
        co.n++; co.hit += hits[k]; cells.set(ko, co);
      }
      if (s % 6 === 0) { obsN++; obsHit += L.solvers.observer(item)[item.key]; }
      if (s < 1) items.push(item);
    }
  }
  t.ok(n + threw >= Math.min(10000, QUICK || 10000), `at least 10 000 seeds (${n + threw}, ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  t.eq(threw, 0, 'generate never throws' + (firstBad && threw ? ` (${firstBad})` : ''));
  t.eq(invalid, 0, 'validate passes on every item' + (firstBad && invalid ? ` (${firstBad})` : ''));
  t.eq(keyWrong, 0, 'the key scores right');
  t.eq(wrongRight, 0, 'every other option (and junk) scores wrong');
  t.eq(value2Bad, 0, 'score logs the category (value2: its index in lib.CATS)');
  t.eq(catBad, 0, 'lib.catOfSeed reads the category of every seed');
  t.eq(keptBad, 0, 'the kept share is within 2 % of its level on every item');
  t.eq(levelBad, 0, 'turn, glimpse and stray lines match their levels');
  t.eq(nondet, 0, 'the same seed gives the same item (every 10th regenerated)');
  t.eq(roundTrip, 0, 'items survive a JSON round trip (every 10th)');
  t.eq(fb + L.STATS.fallbacks - fb0, 0, 'generate never needed the fallback');
  // tolerances: the full pool's, or about four standard errors on a short run (PX_TEST_ITEMS)
  t.ok(keyAt.every((c) => Math.abs(c / n - 0.25) <= Math.max(0.02, 4 * Math.sqrt(0.25 * 0.75 / n))), `the key is spread evenly over the four slots (${keyAt.map((c) => (100 * c / n).toFixed(1)).join(' / ')} %)`);
  const catTol = Math.max(0.009, 4 * Math.sqrt(0.025 * 0.975 / n)), rateTol = Math.max(0.05, 3.5 * Math.sqrt(0.25 * 0.75 / (n / 10)));
  t.ok(catN.every((c) => Math.abs(c / n - 0.025) <= catTol), `every object is the key about 2.5 % of the time (${(100 * Math.min(...catN) / n).toFixed(2)}–${(100 * Math.max(...catN) / n).toFixed(2)} %)`);
  const rates = keyed.map((k, i) => k / shown[i]);
  t.ok(rates.every((r) => Math.abs(r - 0.25) <= rateTol), `each name is the key on about a quarter of its showings (${Math.min(...rates).toFixed(3)}–${Math.max(...rates).toFixed(3)})`);
  t.ok(obsN > 0 && obsHit === obsN, `the honest solver (the ideal observer's fits) finds the key on every item it is run on (${obsHit}/${obsN})`);
  const r = (k) => sol[k] / n;
  for (const k of STRICT) {
    t.ok(r(k) <= 0.35, `${k} ≤ chance + 10 points over the pool (${pct(r(k))})`);
    t.ok(Math.abs(r(k) - 0.25) <= 0.03, `${k} stays at chance (${pct(r(k))})`);
  }
  const over = [], rep = {};
  let boundedGist = 0;
  for (const [key, c] of cells) {
    if (c.n < 200) continue;
    const [name, scope, o, cell] = key.split('|'), acc = c.hit / c.n, se = Math.sqrt(0.35 * 0.65 / c.n);
    if (scope === 'bounded' && acc > 0.35 + 2 * se) over.push(`${name} at options ${o}, ${cell}: ${pct(acc)} (${c.n})`);
    if (scope === 'bounded' && GIST.includes(name)) boundedGist++;
    if (scope === 'reported' && acc > GIST_CAP) over.push(`${name} at options ${o}, ${cell}: ${pct(acc)} (${c.n}, over the different-shapes cap)`);
    if (scope === 'similar' && acc > SIMILAR_CAP) over.push(`${name} at options ${o}, ${cell}: ${pct(acc)} (${c.n}, over the similar-shapes cap)`);
    if (GIST.includes(name)) (rep[name + ' ' + scope + ' (options ' + o + ')'] = rep[name + ' ' + scope + ' (options ' + o + ')'] || []).push(cell + ' ' + pct(acc));
  }
  t.ok(over.length === 0, 'in every level of every dim at each options level (two standard errors of noise allowed): the stem-blind solvers, and aspect and ink on similar-shape plates with stray lines, within chance + 10; the reported shape statistics under ' + pct(GIST_CAP) + ' (different shapes) and ' + pct(SIMILAR_CAP) + ' (similar shapes)' + (over.length ? ': ' + over.join('; ') : ''));
  t.ok(boundedGist >= (QUICK ? 0 : 20), `aspect and ink are bounded in the similar-shape cells with stray lines (${boundedGist} cells)`);
  for (const k of GIST) t.ok(r(k) <= 0.6, `${k} (shape statistics) over the pool: ${pct(r(k))}`);
  console.log(`       glimpse: ${n} items; shortcuts (chance 25 %): ` + names.map((k) => `${k} ${pct(r(k))}`).join(', '));
  for (const [nm, list] of Object.entries(rep)) console.log(`       glimpse shape statistics, ${nm}: ` + list.join(', '));
  return items;
}

function crossContext(t, PX, def, items) {
  t.section('glimpse: determinism across contexts');
  const def2 = t.context({ files: FILES }).PX.ex.get('glimpse');
  let diff = null;
  for (let i = items.length - 1; i >= 0 && !diff; i -= 9) diff = deepDiff(def2.generate(PX.rng(items[i].seed), items[i].params), items[i]);
  t.ok(diff === null, 'another context regenerates the same items' + (diff ? ` (${diff})` : ''));
}

function mutations(t, PX, def, items) {
  t.section('glimpse: validate rejects broken items');
  const U = PX.util, L = def.lib;
  const it = items.find((x) => x.params.options === 1 && x.params.clutter === 1 && x.params.turn === 1 && x.frags.length > 8);
  const it0 = items.find((x) => x.params.options === 0 && x.params.clutter === 0);
  const copy = (x) => U.deepCopy(x || it);
  const cases = [];
  cases.push(['a fragment moved off the outline', (() => { const c = copy(); c.frags[3] = c.frags[3].map((v, i) => (i % 2 ? v + 9 : v)); return c; })(), /outline|stray/]);
  cases.push(['half the fragments taken away', (() => { const c = copy(); c.frags = c.frags.filter((f, i) => i % 2); return c; })(), /keep|share|stray/]);
  cases.push(['the key index moved', (() => { const c = copy(); c.key = (c.key + 1) % 4; return c; })(), /key/]);
  cases.push(['two names the same', (() => { const c = copy(); const j = (c.key + 1) % 4; c.options[(j + 1) % 4 === c.key ? (j + 2) % 4 : (j + 1) % 4] = c.options[j]; return c; })(), /same/]);
  cases.push(['a name from another set at the similar-shapes level', (() => { const c = copy(); const j = (c.key + 1) % 4, g = L.setOf(L.catIndex(c.cat)); c.options[j] = L.CATS[L.setIds((g + 1) % 10)[0]]; return c; })(), /one set/]);
  cases.push(['names from one drawing family at the different-shapes level', (() => { const c = copy(it0); const g = L.groupOf(L.catIndex(c.cat)); c.options = L.groupIds(g).map((x) => L.CATS[x]); c.key = c.options.indexOf(c.cat); return c; })(), /four drawing families/]);
  cases.push(['a glimpse time off its level', (() => { const c = copy(); c.glimpseMs = c.glimpseMs ? c.glimpseMs + 100 : 500; return c; })(), /glimpse/]);
  cases.push(['a stray line on the object', (() => { const c = copy(); c.clutter[0] = c.frags[0].map((v, i) => v + (i % 2 ? 1 : 0)); return c; })(), /touches|outline/]);
  cases.push(['the drawing numbers changed', (() => { const c = copy(); c.u = c.u.map((v) => Math.round((1 - v) * 1000) / 1000); return c; })(), /outline/]);
  cases.push(['a turn outside its level', (() => { const c = copy(); c.rot = 60; return c; })(), /turn/]);
  cases.push(['an unknown object', (() => { const c = copy(); c.cat = 'teapot'; return c; })(), /unknown/]);
  cases.push(['a fragment that jumps', (() => { const c = copy(); const f = c.frags[2]; c.frags[2] = f.concat([f[0], f[1]]); return c; })(), /jumps|outline/]);
  cases.push(['stray lines at the no-stray level', (() => { const c = copy(it0); c.clutter = [[10, 10, 20, 10]]; return c; })(), /stray/]);
  cases.push(['not an item', null, /not a glimpse item/]);
  for (const [what, item, pattern] of cases) {
    const v = def.validate(item);
    t.ok(typeof v === 'string' && pattern.test(v), `validate rejects ${what}` + (typeof v === 'string' && !pattern.test(v) ? ` (said: ${v})` : v === true ? ' (it passed)' : ''));
  }
}

// The observer's branch of validate: fragments that a set-mate also reads (the generator never keeps such an item)
// are refused when that set-mate is among the names; and readings of the object's own bank usually fit.
function observerBranch(t, PX, def) {
  t.section('glimpse: the ideal observer');
  const L = def.lib;
  let found = null, own = 0, ownN = 0;
  for (const cat of ['car', 'truck', 'clock', 'sun', 'spoon', 'fork', 'jug', 'kettle', 'bottle', 'vase']) {
    const ci = L.catIndex(cat);
    for (let s = 0; s < 40 && !found; s++) {
      const P = { kept: 3, glimpse: 0, clutter: 0, turn: 0, options: 0 }, it = L.attempt(PX.rng(PX.rng.hash('glimpse-obs', cat, s)), P, ci);
      if (!it) continue;
      const pts = L.samplePts(it.frags), FD = L.fragGrid(it.frags), k = L.KEPT[3] / 100;
      ownN++;
      if (L.bestFit(ci, pts, 0, FD, k, true, undefined, true)) own++; // the plain fit (no margins)
      for (const m of L.setIds(L.setOf(ci))) {
        if (m === ci || found || !L.bestFit(m, pts, 0, FD, k, true)) continue;
        const c = JSON.parse(JSON.stringify(it));
        c.params = Object.assign({}, c.params, { options: 1 });
        c.options = L.setIds(L.setOf(ci)).map((x) => L.CATS[x]);
        c.key = c.options.indexOf(c.cat);
        found = { c, mate: L.CATS[m] };
      }
    }
  }
  t.ok(!!found, 'a set-mate that reads some fragments was found' + (found ? ` (${found.c.cat} read as ${found.mate})` : ''));
  if (found) { const v = def.validate(found.c); t.ok(typeof v === 'string' && /read as/.test(v), `validate refuses the item when that set-mate is a name (${v})`); }
  t.ok(own / ownN >= 0.7, `readings of the object's own bank fit its fragments most of the time (${own}/${ownN})`);
}

function fallbacks(t, PX, def) {
  t.section('glimpse: fallback construction');
  let bad = null;
  const combos = PX.ex.enumerate(def);
  for (let i = 0; i < combos.length && !bad; i += QUICK ? 15 : 1) {
    const p = combos[i];
    let it;
    try { it = def.lib.fallback(p, i % 40, 7); } catch (e) { bad = PX.ex.paramsKey(p) + ': ' + e.message; break; }
    const v = it ? def.validate(it) : 'none';
    if (v !== true || it.seed !== 7 || it.fallback !== true || it.cat !== def.lib.CATS[i % 40]) bad = PX.ex.paramsKey(p) + ': ' + v;
  }
  t.ok(bad === null, 'the fallback is valid for every combination (one object each)' + (bad ? ` (${bad})` : ''));
  t.throws(() => def.generate(PX.rng(1), { kept: 5, glimpse: 0, clutter: 0, turn: 0, options: 0 }), /kept/, 'invalid params are refused');
}

// p95 of the generation time per item at the hardest settings, best of three runs, banks built first.
function timing(t, PX, def) {
  t.section('glimpse: generation time');
  const L = def.lib, b0 = performance.now();
  for (let c = 0; c < 40; c++) L.bankOf(c);
  const bankMs = (performance.now() - b0) / 40;
  t.ok(bankMs < 60, `a category's bank builds in ${bankMs.toFixed(1)} ms (wall, the first time it is needed)`);
  for (const p of [{ kept: 4, glimpse: 4, clutter: 2, turn: 2, options: 1 }, { kept: 4, glimpse: 4, clutter: 2, turn: 2, options: 0 }, { kept: 0, glimpse: 0, clutter: 2, turn: 2, options: 1 }]) {
    let wall = Infinity, cpu = Infinity;
    for (let run = 0; run < 3; run++) {
      const w = [], c = [];
      for (let s = 0; s < 150; s++) {
        const c0 = process.cpuUsage(), t0 = performance.now();
        def.generate(PX.rng(PX.rng.hash('glimpse-time', run, s)), p);
        w.push(performance.now() - t0);
        const d = process.cpuUsage(c0);
        c.push((d.user + d.system) / 1000);
      }
      const q = (a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
      wall = Math.min(wall, q(w));
      cpu = Math.min(cpu, q(c));
    }
    t.ok(Math.min(wall, cpu) < 20, `p95 under 20 ms at ${PX.ex.paramsKey(p)} (wall ${wall.toFixed(2)} ms, CPU ${cpu.toFixed(2)} ms)`);
  }
}

// A new exercise stays out of the Daily and the Climb (their epochs' pools are frozen lists) and out of the Spatial
// Check (a training exercise is never a probe). The whole set of pure files is loaded here.
function pools(t) {
  t.section('glimpse: Daily, Climb and Spatial Check');
  const PX = t.context().PX, E = PX.engine;
  t.ok(!!PX.ex.get('glimpse'), 'glimpse loads with every other exercise');
  const days = ['2026-11-01', '2026-11-27', '2026-12-10', '2027-03-01', '2030-01-01'];
  const inDaily = days.filter((d) => E.daily.poolFor(d).some((x) => x.id === 'glimpse'));
  t.eq(inDaily, [], 'not in the Daily\'s pool on any date from the first epoch on');
  const C = E.config;
  t.ok((C.daily2.epochs || []).every((ep) => !ep.pool.includes('glimpse')), 'no epoch lists glimpse (the Climb deals from these pools too)');
  t.ok(!C.assess.composite.includes('glimpse') && C.assess.control !== 'glimpse' && !(C.assess.optional || []).includes('glimpse'), 'not a Spatial Check task');
  t.ok(PX.ex.list('probe').every((d) => d.id !== 'glimpse'), 'not a probe');
}

/* ---------- for tests/node/shortcut-levels.test.mjs (rule 5 per dimension level) ---------- */
let SHORTCUT_MODEL = null;
export function shortcutScores(PX, def, item) {
  if (!SHORTCUT_MODEL || SHORTCUT_MODEL.PX !== PX) SHORTCUT_MODEL = { PX, M: trainModels(PX, def, 2000) };
  const L = def.lib, ch = def.chance(item.params || {}), out = {};
  for (const k of [...BLIND, ...FEATURE_SOLVERS]) out[k] = { hit: L.solvers[k](item)[item.key], chance: ch };
  const ls = learnedSolvers(def, SHORTCUT_MODEL.M, item);
  out.baseRate = { hit: ls.baseRate[item.key], chance: ch };
  out.centroid = { hit: ls.centroid[item.key], chance: ch };
  for (const k of GIST) if (gistReported(k, item.params || {})) out[k].info = true; // reported, not bounded: see the header
  return out;
}
export const SHORTCUT_EXEMPT = [];
