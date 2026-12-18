/* Rotate's figure kinds (1.4 part C; docs/dev/v1.4/VARIETY.md; research docs/research/v1.4/R-items.md §2, §9.4, §9.7).
   Run: node tests/node/run.mjs rotate-kinds        (PX_KIND_ITEMS=n items per kind and variant; default 10 000)
   1. definition: each kind's two variants come after the cube forms (the cube forms' codes and every ordinary
      difficulty unchanged), out of trainVariants; a kind item's difficulty and guessing rate are its cube twin's; the
      formats name the kind; def.kinds for js/engine/trainmix.js
   2. items, per kind and variant (≥ 10 000 over every level combination): generate never throws, validate passes, the
      key scores right and every other response wrong, malformed responses wrong, determinism, a JSON round trip, no
      fallbacks; checked again here without the validator: chirality and symmetry by brute force over the 48 signed
      permutations, the copies found again from the cells, the mirror shape a mirror image of the figure, every arm
      readable, every option's picture apart from the others at a phone's option size, the role-blind picture rule
      (a turn's copy and mirror pictures equally far from the reference); per kind its own structure (tubes: the
      centreline samples, ≤ 0.1 apart, through every cell in order)
   3. balance: same and mirror equally often, copies spread over the four positions, copies and mirrors turned alike
   4. shortcut solvers per kind, variant and level (every level of every dim; cells of ≥ 200 items; yes/no cues by the
      best threshold, two-fold cross-validated): stem-based (the options most like the reference by silhouette area,
      clearly visible parts, box aspect, and by the 2D picture itself), stem-blind (odd ones out, the options most like
      the others, the most alike pair) and each kind's own cues (tubes: the end arms' angle on screen, the sharp bends
      on screen): each ≤ chance + 10 points; a cell over by less than two standard errors is printed as sampling noise
   5. the fallback construction for every params combination; generation time (CPU, p95 < 20 ms at the hardest level)
   6. learn data: each kind's goals, parts, demo seeds, its own Try (practice entries with forVariant), tips */
import { MANIFEST, deepDiff } from './run.mjs';

const FILES = [...MANIFEST, 'js/ex/rotate/gen.js', 'js/ex/rotate/learn.js'];
const N_ITEMS = +(process.env.PX_KIND_ITEMS || 10000);
const MIN_CELL = 200;
const BOUND = 0.10;
const OPT_PX = 150; // an option's picture on a 360-px phone (two columns)
const MALFORMED = [null, undefined, 1, '1', 'same', [], [0], [0, 0], [0, 1, 2], [-1, 2], [0, 9], { 0: 1 }];

export async function run(t) {
  const PX = t.context({ files: FILES }).PX;
  const def = PX.ex.get('rotate');
  t.ok(def && Array.isArray(def.kinds) && def.kinds.length >= 1, 'rotate declares its figure kinds');
  if (!def) return;
  definition(t, PX, def);
  for (const K of def.kinds) {
    for (const base of ['samediff', 'pick']) {
      const v = K.of[base], pool = items(t, PX, def, K, v);
      balance(t, v, pool);
      solvers(t, PX, def, K, v, pool);
    }
    fallbacks(t, PX, def, K);
    timing(t, PX, def, K);
  }
  learn(t, PX, def);
}

/* ---------- 1. definition ---------- */

function definition(t, PX, def) {
  t.section('definition: the figure kinds');
  const L = def.lib, cube = ['samediff', 'pick'];
  t.eq(def.variants.slice(0, 2), cube, 'the cube forms keep the first two variants (their codes are 1.3\'s)');
  t.eq(def.trainVariants.slice(), cube, 'automatic choices keep to the cube forms (kinds come from js/engine/trainmix.js)');
  const want = [].concat(...def.kinds.map((K) => [K.id, K.id + '-pick']));
  t.eq(def.variants.slice(2), want, 'each kind appends its same-or-mirror variant and its pick variant, in build order');
  t.ok(def.kinds.every((K) => K.of.samediff === K.id && K.of.pick === K.id + '-pick' && typeof K.label === 'string' && K.label.length > 3), 'def.kinds: id, label and the two variants');
  let twins = true, codes = true;
  for (const p of PX.ex.enumerate(def)) {
    const tw = Object.assign({}, p, { variant: L.baseOf(p.variant) });
    if (def.difficulty(p) !== def.difficulty(tw) || def.chance(p) !== def.chance(tw)) twins = false;
    if (cube.includes(p.variant) && PX.ex.paramsCode(def, p) >= 288) codes = false;
  }
  t.ok(twins, 'every kind combination has its cube twin\'s difficulty and guessing rate (one rating)');
  t.ok(codes, 'the cube forms\' codes stay below 288, as in 1.3');
  t.eq([PX.ex.minDifficulty(def), PX.ex.maxDifficulty(def)], [-1.75, 2.45], 'the range does not move (levels 1–100 keep their meaning)');
  t.near(PX.engine.model.refChance(def), 1 / 3, 1e-12, 'the reference guessing rate stays the median 1/3');
  for (const K of def.kinds) {
    t.eq([def.format[K.of.samediff], def.format[K.of.pick]], ['rotate:same-or-mirror-' + K.id, 'rotate:pick-two-turned-' + K.id], K.id + ': formats name the kind');
    t.eq([def.answers[K.of.samediff], def.answers[K.of.pick]], ['yesno', 'multi'], K.id + ': answer types');
  }
  const el = PX.engine.elite.candidates(def);
  t.ok(el.length > 0 && el.every((c) => cube.includes(c.params.variant)), 'no elite candidate is a figure kind (kinds join elite only after their own validation)');
}

/* ---------- 2. items ---------- */

// The 48 signed permutation matrices, apart from lib (an independent check of chirality and symmetry).
const SIGNED = [];
for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
  for (let sg = 0; sg < 8; sg++) {
    const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let r = 0; r < 3; r++) m[r * 3 + p[r]] = (sg >> r) & 1 ? -1 : 1;
    const det = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
    SIGNED.push({ m, proper: det > 0 });
  }
}
function keyOf(cells, m) {
  const pts = cells.map((c) => [m[0] * c[0] + m[1] * c[1] + m[2] * c[2], m[3] * c[0] + m[4] * c[1] + m[5] * c[2], m[6] * c[0] + m[7] * c[1] + m[8] * c[2]]);
  const mn = [0, 1, 2].map((k) => Math.min(...pts.map((q) => q[k])));
  return pts.map((q) => (q[0] - mn[0]) + ',' + (q[1] - mn[1]) + ',' + (q[2] - mn[2])).sort().join(';');
}
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// { chiral, sym } of a cell set by brute force; congruent(a, b): a proper rotation maps a onto b
function shapeFacts(cells) {
  const k0 = keyOf(cells, I3), mir = cells.map((c) => [-c[0], c[1], c[2]]), km = keyOf(mir, I3);
  let sym = 0, chiral = true;
  for (const R of SIGNED) {
    if (!R.proper) continue;
    const k = keyOf(cells, R.m);
    if (k === k0) sym++;
    if (k === km) chiral = false;
  }
  return { chiral, sym };
}
function congruent(a, b) { const kb = keyOf(b, I3); return SIGNED.some((R) => R.proper && keyOf(a, R.m) === kb); }
function others(item) {
  if (item.answer === 'yesno') return [!item.key];
  const out = [];
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) if (a !== item.key[0] || b !== item.key[1]) out.push([a, b]);
  return out;
}
function hausdorff(a, b) {
  const half = (p, q) => Math.max(...p.map((x) => Math.min(...q.map((y) => Math.hypot(x[0] - y[0], x[1] - y[1])))));
  return Math.max(half(a, b), half(b, a));
}

function items(t, PX, def, K, v) {
  t.section(K.id + ' (' + v + '): items');
  const L = def.lib, combos = PX.ex.enumerate(def).filter((p) => p.variant === v), per = Math.ceil(N_ITEMS / combos.length);
  const tally = { n: 0, thrown: 0, invalid: 0, keyWrong: 0, otherRight: 0, malformed: 0, nondet: 0, json: 0, fallbacks: 0, shape: 0, chiral: 0, keyAgain: 0, mirror: 0, arms: 0, apart: 0, blind: 0, own: 0 };
  const firstBad = [], pool = [], pxApart = [];
  let minShare = Infinity, maxBend = 0;
  for (const params of combos) {
    for (let s = 0; s < per; s++) {
      const seed = PX.rng.hash('rotate-kinds', v, PX.ex.paramsCode(def, params), s) >>> 0;
      let item;
      try { item = def.generate(PX.rng(seed), params); } catch (e) { tally.thrown++; continue; }
      tally.n++;
      const ok = def.validate(item);
      if (ok !== true) { tally.invalid++; if (firstBad.length < 3) firstBad.push(`${PX.ex.paramsKey(params)} seed ${seed}: ${ok}`); continue; }
      if (item.fallback) tally.fallbacks++;
      if (!def.score(item, item.key).correct) tally.keyWrong++;
      for (const r of others(item)) if (def.score(item, r).correct) tally.otherRight++;
      if (s === 0) for (const r of MALFORMED) { try { if (def.score(item, r).correct) tally.malformed++; } catch (e) { tally.malformed++; } }
      if (s % 11 === 0 && deepDiff(def.generate(PX.rng(seed), params), item) !== null) tally.nondet++;
      if (s % 11 === 5 && deepDiff(JSON.parse(JSON.stringify(item)), item) !== null) tally.json++;
      if (item.kind !== K.id) tally.shape++;
      // independent checks on a third of the items (they cost more than the validator's own)
      if (s % 3 === 0) {
        const f = shapeFacts(item.shapes[0]);
        if (!f.chiral || f.sym !== 1) tally.chiral++;
        if (!congruent(item.shapes[1], item.shapes[0].map((c) => [-c[0], c[1], c[2]]))) tally.mirror++;
        const key = item.figs.map((g, i) => (congruent(item.shapes[g.s], item.shapes[0]) ? i : -1)).filter((i) => i >= 0);
        if (item.answer === 'yesno' ? item.key !== (key.length === 1) : deepDiff(key, item.key) !== null) tally.keyAgain++;
        const shown = [item.ref].concat(item.figs), M = shown.map((g) => L.fromQuat(g.q));
        shown.forEach((g, i) => {
          const dirs = [], sh = L.armShares(item.shapes[g.s], M[i], item.radius, dirs), b = Math.max(...L.bendCos(dirs));
          minShare = Math.min(minShare, ...sh); maxBend = Math.max(maxBend, b);
          if (Math.min(...sh) < 0.5 || b > L.BEND_COS) tally.arms++;
        });
        // pictures at a phone's option size: the options share one scale (lib.frameTan over their outlines)
        const pics = shown.map((g, i) => L.project(item.shapes[g.s], M[i], item.radius));
        const boxes = item.figs.map((g) => L.outlineOf(item, g.s, g.q)), tanV = L.frameTan(boxes, 1), D = L.distance(item.radius);
        const pxPerUnit = OPT_PX / (2 * D * tanV);
        for (let a = 0; a < shown.length; a++) {
          for (let b = a + 1; b < shown.length; b++) {
            if (a === 0 && shown[b].s === 0) continue;
            const d = hausdorff(pics[a].c2, pics[b].c2) / pics[a].unit;
            if (d < L.SIMILAR - 1e-9) tally.apart++;
            pxApart.push(d * pxPerUnit); // a mirror and the reference, or two options
          }
        }
        // the role-blind rule: each shown turn's copy and mirror pictures equally far from the reference (within 0.3,
        // same-or-mirror 0.15), neither within SIMILAR of it
        const bal = item.answer === 'yesno' ? 0.15 : 0.3;
        for (const g of item.figs) {
          const pr = L.project(item.shapes[0], L.mul(L.rotAxis(g.ax, g.deg), M[0]), item.radius), fl = pr.c2.map((q) => [L.RASTER - q[0], q[1]]);
          const dc = hausdorff(pics[0].c2, pr.c2) / pr.unit, df = hausdorff(pics[0].c2, fl) / pr.unit;
          if (dc < L.SIMILAR - 1e-9 || df < L.SIMILAR - 1e-9 || Math.abs(dc - df) > bal + 1e-9) tally.blind++;
        }
        if (!ownStructure(L, K.id, item)) tally.own++;
      }
      pool.push(item);
    }
  }
  for (const m of firstBad) t.fail('invalid item: ' + m);
  t.ok(tally.n >= Math.min(N_ITEMS, 10000), `${v}: at least ${Math.min(N_ITEMS, 10000)} items over ${combos.length} combinations (got ${tally.n})`);
  t.eq(tally.thrown, 0, `${v}: generate never throws`);
  t.eq(tally.invalid, 0, `${v}: validate passes for every item`);
  t.eq(tally.keyWrong, 0, `${v}: the key always scores right`);
  t.eq(tally.otherRight, 0, `${v}: every other response scores wrong`);
  t.eq(tally.malformed, 0, `${v}: malformed responses score wrong and never throw`);
  t.eq(tally.nondet, 0, `${v}: same seed → same item`);
  t.eq(tally.json, 0, `${v}: items survive a JSON round trip`);
  t.eq(tally.fallbacks, 0, `${v}: no item needed the fallback construction`);
  t.eq(tally.shape, 0, `${v}: every item names its kind`);
  t.eq(tally.chiral, 0, `${v}: every figure is chiral and has no rotational symmetry (brute force over the 48 signed permutations)`);
  t.eq(tally.mirror, 0, `${v}: the second shape is the mirror image of the figure`);
  t.eq(tally.keyAgain, 0, `${v}: the key found again from the cells alone`);
  t.eq(tally.arms, 0, `${v}: every arm keeps ≥ 50 % of its length and every bend ≥ 40° from parallel on screen (smallest share ${(100 * minShare).toFixed(1)} %, closest bend ${(Math.acos(maxBend) * 180 / Math.PI).toFixed(1)}°)`);
  t.eq(tally.apart, 0, `${v}: options and the reference look different (Hausdorff ≥ ${def.lib.SIMILAR} cube units; a copy may resemble the reference)`);
  const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
  t.ok(pxApart.length > 0 && q(pxApart, 0) >= 4, `${v}: pictures apart at a phone's option size (${OPT_PX} px; options pairwise, mirrors and the reference): smallest ${pxApart.length ? q(pxApart, 0).toFixed(1) : '–'} px, 1st percentile ${pxApart.length ? q(pxApart, 0.01).toFixed(1) : '–'} px, median ${pxApart.length ? q(pxApart, 0.5).toFixed(1) : '–'} px`);
  t.eq(tally.blind, 0, `${v}: every shown turn's copy and mirror pictures sit about equally far from the reference (role-blind)`);
  console.log(`       ${v} readability: smallest arm share ${(100 * minShare).toFixed(1)} %, closest bend ${(Math.acos(maxBend) * 180 / Math.PI).toFixed(1)}°; pictures apart at ${OPT_PX} px: smallest ${pxApart.length ? q(pxApart, 0).toFixed(1) : '–'} px, 1st percentile ${pxApart.length ? q(pxApart, 0.01).toFixed(1) : '–'} px, median ${pxApart.length ? q(pxApart, 0.5).toFixed(1) : '–'} px (${tally.n} items)`);
  t.eq(tally.own, 0, `${v}: the kind's own structure holds (${OWN_TEXT[K.id] || '—'})`);
  return pool;
}

const OWN_TEXT = { tubes: 'the tube\'s centreline runs through every cell in order, samples ≤ 0.1 apart, four arms' };
// Each kind's own structure, from the item (not the generator's bookkeeping).
function ownStructure(L, kind, item) {
  if (kind === 'tubes') {
    for (const cells of item.shapes) {
      if (L.checkShape(cells, L.CUBES[item.params.cubes]) !== true) return false;
      const sm = L.tubeSamples(cells);
      for (let i = 1; i < sm.length; i++) {
        if (Math.hypot(sm[i].p[0] - sm[i - 1].p[0], sm[i].p[1] - sm[i - 1].p[1], sm[i].p[2] - sm[i - 1].p[2]) > 0.1 + 1e-9) return false;
        if (sm[i].c < sm[i - 1].c || sm[i].c > sm[i - 1].c + 1) return false;
      }
      if (sm[0].c !== 0 || sm[sm.length - 1].c !== cells.length - 1) return false;
      // every cell's centre lies on the centreline (a sample at it) unless it is a bend cell (the arc rounds it)
      const A = L.arms(cells), bends = new Set(A.slice(1).map((a) => a.from));
      for (let i = 0; i < cells.length; i++) {
        if (bends.has(i)) continue;
        if (!sm.some((x) => x.c === i && Math.hypot(x.p[0] - cells[i][0], x.p[1] - cells[i][1], x.p[2] - cells[i][2]) < 1e-9)) return false;
      }
    }
    return true;
  }
  return true;
}

/* ---------- 3. balance ---------- */

function balance(t, v, pool) {
  t.section(v + ': balance');
  if (pool[0] && pool[0].answer === 'yesno') {
    const same = pool.filter((x) => x.key === true).length;
    t.near(same / pool.length, 0.5, 0.03, `${v}: same and mirror equally often (${(100 * same / pool.length).toFixed(1)} % same)`);
    return;
  }
  const pos = [0, 0, 0, 0], dc = [], dm = [];
  for (const it of pool) {
    it.key.forEach((k) => pos[k]++);
    it.figs.forEach((f) => (f.s === 0 ? dc : dm).push(f.deg - it.angle));
  }
  const tot = pos.reduce((a, b) => a + b, 0), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  pos.forEach((c, i) => t.near(c / tot, 0.25, 0.03, `${v}: option ${i + 1} is a copy as often as the others`));
  t.near(mean(dc), mean(dm), 2, `${v}: copies and mirrors are turned by the same angles on average (copies ${mean(dc).toFixed(1)}°, mirrors ${mean(dm).toFixed(1)}° from the level angle)`);
}

/* ---------- 4. shortcut solvers ---------- */

function lcg(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
// the two lowest scores (ties by a fixed pseudo-random order), sorted
function lowTwo(scores, rng) {
  const idx = scores.map((x, i) => [x, rng(), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return [idx[0][2], idx[1][2]].sort((a, b) => a - b);
}
function alikePair(vals, d, rng) {
  let best = null;
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const x = d(vals[a], vals[b]) + rng() * 1e-9; if (!best || x < best[0]) best = [x, a, b]; }
  return [best[1], best[2]];
}
// Two-fold cross-validated accuracy of the best single threshold (either direction) on a yes/no cue.
function cvThreshold(s, y) {
  const fit = (I) => {
    const v = I.map((i) => [s[i], y[i]]).sort((a, b) => a[0] - b[0]), N = v.length, Y = v.filter((x) => x[1]).length;
    let best = { acc: Y / N, tau: -Infinity, flip: false }, noB = 0, yesB = 0;
    if (1 - Y / N > best.acc) best = { acc: 1 - Y / N, tau: -Infinity, flip: true };
    for (let i = 0; i < N; i++) {
      if (v[i][1]) yesB++; else noB++;
      if (i + 1 < N && v[i + 1][0] === v[i][0]) continue;
      const tau = i + 1 < N ? (v[i][0] + v[i + 1][0]) / 2 : Infinity, up = (noB + Y - yesB) / N;
      if (up > best.acc) best = { acc: up, tau, flip: false };
      if (1 - up > best.acc) best = { acc: 1 - up, tau, flip: true };
    }
    return best;
  };
  const all = s.map((_, i) => i), A = all.filter((i) => i % 2 === 0), B = all.filter((i) => i % 2 === 1);
  const test = (I, m) => I.filter((i) => ((s[i] > m.tau) !== m.flip) === y[i]).length;
  return (test(B, fit(A)) + test(A, fit(B))) / all.length;
}

// The picture features of one shown figure: the kind raster's silhouette area, clearly visible parts and box aspect;
// the 2D picture (cell centres); each kind's own cues.
function pictureOf(L, item, g) {
  const M = L.fromQuat(g.q), f = L.featuresK(item, g.s, M), pic = L.project(item.shapes[g.s], M, item.radius);
  const out = { area: f.area, visible: f.visible, aspect: f.aspect, pic };
  if (item.kind === 'tubes') {
    // the end arms' angle on screen (the global shape: are the ends parallel?) and the bends that look sharp on screen
    const dirs = [], cells = item.shapes[g.s];
    L.armShares(cells, M, item.radius, dirs);
    const a = dirs[0], b = dirs[dirs.length - 1], la = Math.hypot(a[0], a[1]), lb = Math.hypot(b[0], b[1]);
    out.ends = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / (la * lb))));
    out.sharp = L.bendCos(dirs).filter((c) => c < 0.5).length;
  }
  return out;
}
const CUES = { tubes: ['ends', 'sharp'] };
function dist(f, a, b) { return f === 'aspect' ? Math.abs(Math.log(a[f] / b[f])) : Math.abs(a[f] - b[f]); }

// Per item: { solver: { hit, chance } } for pick items (the pair each names) or { solver: { score, label } } for
// same-or-mirror items (a threshold cue).
function scoresOf(L, def, item, rng) {
  const ref = pictureOf(L, item, item.ref), opts = item.figs.map((g) => pictureOf(L, item, g)), out = {}, cues = CUES[item.kind] || [];
  const pd = (o) => L.picDistance(ref.pic, o.pic);
  if (item.answer === 'multi') {
    const ch = def.chance(item.params), hit = (pair) => ({ hit: pair[0] === item.key[0] && pair[1] === item.key[1] ? 1 : 0, chance: ch });
    for (const f of ['area', 'visible', 'aspect'].concat(cues)) {
      out['stem: most like the reference by ' + f] = hit(lowTwo(opts.map((o) => dist(f, o, ref)), rng));
      out['blind: most alike pair by ' + f] = hit(alikePair(opts, (a, b) => dist(f, a, b), rng));
    }
    for (const f of ['area', 'visible']) {
      const meanTo = (i) => opts.reduce((s, o, j) => s + (j === i ? 0 : dist(f, opts[i], o)), 0) / 3;
      out['blind: odd ones out by ' + f] = hit(lowTwo(opts.map((o, i) => -meanTo(i)), rng));
      out['blind: most like the others by ' + f] = hit(lowTwo(opts.map((o, i) => meanTo(i)), rng));
    }
    out['stem: most like the reference in 2D (picture distance)'] = hit(lowTwo(opts.map(pd), rng));
    out['stem: least like the reference in 2D'] = hit(lowTwo(opts.map((o) => -pd(o)), rng));
    out['blind: most alike pair in 2D'] = hit(alikePair(opts, (a, b) => L.picDistance(a.pic, b.pic), rng));
  } else {
    const label = item.key === true, o = opts[0];
    for (const f of ['area', 'visible', 'aspect'].concat(cues)) {
      out['stem by ' + f] = { score: dist(f, o, ref), label };
      out['blind by ' + f] = { score: o[f], label };
    }
    out['stem: picture distance (2D)'] = { score: pd(o), label };
  }
  return out;
}

// Scoped exception (DECISIONS 2026-12-18, RK): in the pick form two copies are turned about one axis by angles at most
// 40° apart, and so are the two mirrors, so the two most alike pictures are usually a same-role pair, and half of those
// are the copies. The cube form reads the same (about 30 % pooled, 40 % on horizontal turns: printed below from cube
// items); bounded here at a cap, not at chance + 10, until a format change (requests.md).
const SCOPED = { 'blind: most alike pair in 2D': 0.45 };
let CUBE_PAIR = null; // the cube form's own reading of that cue, once per run
function cubePair(PX, def) {
  if (CUBE_PAIR) return CUBE_PAIR;
  const L = def.lib, cells = {};
  for (const p of PX.ex.enumerate(def).filter((q) => q.variant === 'pick')) {
    for (let s = 0; s < 6; s++) {
      const it = def.generate(PX.rng(PX.rng.hash('rotate-kinds-cubepair', PX.ex.paramsCode(def, p), s)), p);
      const pics = it.figs.map((f) => L.project(it.shapes[f.s], L.fromQuat(f.q), it.radius));
      let best = null;
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const d = L.picDistance(pics[a], pics[b]); if (!best || d < best[0]) best = [d, a, b]; }
      const hit = best[1] === it.key[0] && best[2] === it.key[1] ? 1 : 0;
      for (const k of ['all', 'axis=' + p.axis]) { const c = cells[k] || (cells[k] = [0, 0]); c[0] += hit; c[1]++; }
    }
  }
  CUBE_PAIR = Object.entries(cells).map(([k, c]) => k + ' ' + (100 * c[0] / c[1]).toFixed(1) + ' %').join(', ');
  return CUBE_PAIR;
}

function solvers(t, PX, def, K, v, pool) {
  if (pool[0] && pool[0].answer === 'multi') console.log('       the cube form, most alike pair in 2D (for comparison): ' + cubePair(PX, def));
  t.section(v + ': shortcut solvers per level');
  const L = def.lib, rng = lcg(7), cells = new Map(), totals = new Map();
  const yesno = pool[0] && pool[0].answer === 'yesno', chance = def.chance({ variant: v });
  for (const item of pool) {
    const sc = scoresOf(L, def, item, rng);
    for (const [name, e] of Object.entries(sc)) {
      const keys = ['all'].concat(def.dims.map((d) => d.key + '=' + item.params[d.key]));
      for (const k of keys) {
        const key = name + '|' + k, c = (k === 'all' ? totals : cells).get(key) || { n: 0, hit: 0, s: [], y: [] };
        c.n++;
        if (yesno) { c.s.push(e.score); c.y.push(e.label); } else c.hit += e.hit;
        (k === 'all' ? totals : cells).set(key, c);
      }
    }
  }
  const over = [], near = [], report = [], scoped = [], broke = [];
  let worst = null, nCells = 0;
  const judge = (key, c, into) => {
    if (c.n < MIN_CELL) return;
    const acc = yesno ? cvThreshold(c.s, c.y) : c.hit / c.n, gap = acc - chance, se = Math.sqrt(acc * (1 - acc) / c.n), name = key.split('|')[0];
    if (into) { into.push(name + ' ' + (100 * acc).toFixed(1) + ' %'); }
    if (Object.prototype.hasOwnProperty.call(SCOPED, name)) { // a scoped exception: its own cap (DECISIONS)
      (acc <= SCOPED[name] ? scoped : broke).push(key.split('|')[1] + ' ' + (100 * acc).toFixed(1) + ' %');
      return;
    }
    nCells++;
    if (!worst || gap > worst.gap) worst = { key, gap, acc, n: c.n };
    if (gap <= BOUND) return;
    (gap > BOUND + 2 * se ? over : near).push(key + ' ' + (100 * acc).toFixed(1) + ' % (' + c.n + ')');
  };
  for (const [key, c] of totals) judge(key, c, report);
  for (const [key, c] of cells) judge(key, c, null);
  console.log(`       ${v} shortcut solvers (all items): ` + report.join('; '));
  if (!yesno) {
    console.log(`       ${v}: scoped (cap ${Object.values(SCOPED).map((x) => (100 * x).toFixed(0) + ' %').join(', ')}): ${Object.keys(SCOPED).join(', ')}: ${scoped.join(', ')}`);
    t.ok(broke.length === 0, `${v}: the scoped cue (${Object.keys(SCOPED).join(', ')}, inherited from the cube form's pick format) stays within its cap at every level` + (broke.length ? '; over: ' + broke.join(', ') : ''));
  }
  if (near.length) console.log(`       ${v}: over chance + 10 by less than two standard errors (sampling noise, not failed): ` + near.join(', '));
  t.ok(over.length === 0, `${v}: every solver within chance + 10 points (${(100 * (chance + BOUND)).toFixed(1)} %) on the pool and at every level of every dim (${nCells} cells; closest ${worst ? worst.key + ' ' + (100 * worst.acc).toFixed(1) + ' % over ' + worst.n : '–'})` + (over.length ? '; over: ' + over.slice(0, 6).join(', ') : ''));
}

/* ---------- 5. fallbacks and timing ---------- */

function fallbacks(t, PX, def, K) {
  t.section(K.id + ': fallbacks');
  const L = def.lib;
  let bad = 0;
  for (const params of PX.ex.enumerate(def).filter((p) => L.kindOf(p.variant) === K.id)) {
    const it = L.fallback(L.norm(params));
    if (!it || it.fallback !== true || def.validate(it) !== true || it.kind !== K.id) bad++;
  }
  t.eq(bad, 0, K.id + ': the fallback construction is a valid kind item for every params combination');
}

function timing(t, PX, def, K) {
  t.section(K.id + ': timing');
  const out = [];
  for (const v of [K.of.pick, K.of.samediff]) {
    for (const [name, params] of [['hardest', { angle: 8, axis: 3, cubes: 3, variant: v }], ['20° oblique, 12 cubes', { angle: 0, axis: 3, cubes: 3, variant: v }]]) {
      const cpu = [];
      for (let s = 0; s < 200; s++) {
        const c0 = process.cpuUsage();
        def.generate(PX.rng(PX.rng.hash('rotate-kinds-timing', v, s)), params);
        const c = process.cpuUsage(c0);
        cpu.push((c.user + c.system) / 1000);
      }
      const q = (p) => PX.util.quantile(cpu, p);
      out.push(`${v} ${name}: median ${q(0.5).toFixed(1)} ms, p95 ${q(0.95).toFixed(1)} ms`);
      if (name === 'hardest') t.ok(q(0.95) < 20, `${v}, hardest level: p95 CPU ${q(0.95).toFixed(1)} ms < 20 ms`);
    }
  }
  console.log('       ' + K.id + ' generation (CPU): ' + out.join('; '));
}

/* ---------- 6. learn data ---------- */

function learn(t, PX, def) {
  t.section('learn: the figure kinds');
  const L = PX.ex.learn('rotate'), valid = (p) => PX.ex.validParams(def, p) === true;
  for (const K of def.kinds) {
    t.ok(L.goals && typeof L.goals[K.of.samediff] === 'string' && typeof L.goals[K.of.pick] === 'string', K.id + ': a goal for each of its variants');
    t.ok((L.parts || []).some((p) => p.variant === K.of.samediff && p.label && p.text), K.id + ': a labelled part for its form');
    const demos = (L.demo || []).filter((d) => d.params && d.params.variant === K.of.samediff);
    t.ok(demos.length >= 1 && demos.every((d) => valid(d.params) && Number.isInteger(d.seed)), K.id + ': its own Watch demo (valid params, a seed)');
    for (const d of demos) {
      const it = def.generate(PX.rng(d.seed), d.params);
      if (d.kind) t.eq(it.key === true ? 'same' : it.key === false ? 'mirror' : 'pick', d.kind, `${K.id}: demo seed ${d.seed} gives a ${d.kind} item`);
      t.ok(PX.ex.difficulty(def, d.params) <= PX.ex.minDifficulty(def) + 0.61, K.id + ': its demo is at the easiest levels');
    }
    const own = (L.practice || []).filter((x) => x && x.forVariant === K.of.samediff);
    t.ok(own.length >= 3 && own.length <= 5 && own.every((x) => valid(x.params) && L.goals[x.params.variant]), K.id + ': its own Try, 3–5 practice items of its variants');
    t.ok(own.length > 0 && own[0].params.variant === K.of.samediff && PX.ex.difficulty(def, own[0].params) <= PX.ex.minDifficulty(def) + 0.31, K.id + ': Try 1 is its same-or-mirror form at the easiest settings');
    t.ok(own.some((x) => x.params.variant === K.of.pick), K.id + ': its Try reaches the pick form too');
    t.ok((L.tips || []).some((x) => x.when && [].concat(x.when.variant || []).includes(K.of.samediff)), K.id + ': a tip the first time its figures appear');
  }
  const all = JSON.stringify(L).toLowerCase();
  t.ok(!/\biq\b|smarter|intelligence|brain age|mastered/.test(all), 'no IQ, intelligence or "mastered" claims (CLAUDE.md rules 2 and 11)');
}
