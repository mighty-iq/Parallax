/* Elite levels (1.4; docs/dev/v1.4/ELITE.md, docs/research/v1.4/R-items.md §9.1–9.2): the items of every elite level
   of Rotate and Spin (CLAUDE.md rules 4 and 5). Run: node tests/node/run.mjs elite-items
   1. ladders: each definition's elite block (E.elite.info); every ordinary combination's difficulty equals the
      registry's default formula to the bit, and the ranges with it; elite difficulty = its base combination + the
      steps up to its level; five options guess at 1/25; the candidates lie above the ordinary top, their codes past the
      ordinary ones (decode and encode undo each other; PX.ex.decodeParams refuses them, so ordinary readers skip them)
   2. items: at least 10 000 per elite level over the cells the engine deals (its candidates): generate never throws,
      validate passes, the key is right and every other response wrong (five options: every other set), malformed
      responses wrong, determinism, a JSON round trip, no fallbacks; the elite settings checked again here: Rotate's
      double-oblique axes against the reference's lattice axes, the line of sight, the horizontal and the scene's
      vertical, 14 and 16 cubes, fifth arms, equal end arms, copies found from the cells; Spin's 10 and 11 cells and
      mirrors at least two cells off the figure; balance (same/mirror, positions, the 5 : 10 : 10 copies of five, copies
      and mirrors turned alike); every angle of every level once; the fallbacks; p95 CPU < 30 ms at the hardest level
   3. shortcut solvers per elite cell (rule 5): the exercises' own (their tests' shortcutScores: samediff cues by the
      best two-fold threshold, pick pairs) and the ones R-items names for elite items (projected arm lengths, visible
      cubes, how far the picture moved: the angle cue), and for five options the sets they name (the k most and least
      like the reference, most like the others, odd ones out, the most alike k; k = 1, 2, 3): each ≤ chance + 10
      points on every elite level and on every cell of ≥ 200 items (a cell over by less than two standard errors is
      printed as sampling noise). */
import { MANIFEST, deepDiff } from './run.mjs';
import { shortcutScores as rotateScores } from './rotate.test.mjs';
import { shortcutScores as spinScores } from './spin.test.mjs';
import * as CUES from './rotate-cues.mjs';

const FILES = [...MANIFEST, 'js/ex/rotate/gen.js', 'js/ex/rotate/learn.js', 'js/ex/spin/gen.js', 'js/ex/spin/learn.js'];
const PER_LEVEL = +(process.env.PX_ELITE_ITEMS || 10000);
const SOLVER_CAP = 600; // items per cell the solvers judge
const MIN_CELL = 200;
const BOUND = 0.10;
const COS30 = Math.cos(Math.PI / 6);
const MALFORMED = [null, undefined, 1, '1', 'same', [], [0, 0], [-1], [0, 9], [0, 1, 2, 3], { 0: 1 }];

export async function run(t) {
  const PX = t.context({ files: FILES }).PX;
  for (const id of ['rotate', 'spin']) {
    const def = PX.ex.get(id);
    t.ok(def && PX.engine.elite.available(def), id + ' has elite levels');
    if (!def) continue;
    ladder(t, PX, def);
    const cells = items(t, PX, def);
    solvers(t, PX, def, cells);
    sweep(t, PX, def);
  }
}

/* ---------- 1. the ladder ---------- */

function ladder(t, PX, def) {
  t.section(def.id + ': the ladder');
  const EL = PX.engine.elite, I = EL.info(def), M = PX.engine.model;
  t.eq(EL.problem(def), null, 'the elite block is well formed');
  t.ok((def.extraParams || []).includes('elite'), 'elite is an extra param, so codes and the pool stay as they were');
  let same = true, firstBad = null;
  for (const p of PX.ex.enumerate(def)) {
    let b = def.base;
    for (const d of def.dims) b += d.step * p[d.key];
    if (def.difficulty(p) !== b) { same = false; if (!firstBad) firstBad = PX.ex.paramsKey(p); }
  }
  t.ok(same, 'every ordinary combination keeps the default difficulty to the last bit' + (firstBad ? ' (not ' + firstBad + ')' : ''));
  let lo = def.base, hi = def.base;
  for (const d of def.dims) { const s = d.step * (d.levels.length - 1); lo += Math.min(0, s); hi += Math.max(0, s); }
  t.eq([PX.ex.minDifficulty(def), PX.ex.maxDifficulty(def)], [lo, hi], 'the range is the default formula\'s, so levels 1–100 keep their meaning');
  t.eq([def.chance({ variant: 'pick' }), def.chance({ variant: 'samediff' })], [1 / 6, 0.5], 'ordinary guessing rates');
  const cands = EL.candidates(def), max = M.range(def).max, count = PX.ex.count(def);
  t.ok(cands.length > 0 && cands.every((c) => c.b > max), `${cands.length} elite candidates, all above the ordinary top (${max.toFixed(2)})`);
  for (let e = 1; e <= I.n; e++) t.ok(cands.some((c) => c.e === e), `level ${e} (${I.levels[e - 1].label}) has candidates`);
  if (def.elite.skip) {
    const skipped = cands.filter((c) => def.elite.skip(c.params));
    t.eq(skipped.length, 0, 'no candidate the exercise skips' + (def.id === 'spin' ? ' (Spin: no four-option pick; its picks are the five-option ones)' : ''));
    if (def.id === 'spin') {
      t.ok(cands.some((c) => c.params.variant === 'samediff' && c.params.angle === def.dims[0].levels.length - 1), 'Spin\'s same-or-mirror items reach the top angle level');
      t.ok(cands.filter((c) => c.params.variant === 'pick').every((c) => c.e >= 3), 'Spin\'s elite picks are the five-option ones (level 3)');
    }
  }
  let stepOk = true, codeOk = true, rt = true, refused = 0;
  for (const c of cands) {
    const base = {};
    for (const k of Object.keys(c.params)) if (k !== 'elite') base[k] = c.params[k];
    if (Math.abs(def.difficulty(c.params) - def.difficulty(base) - I.cum[c.e]) > 1e-12) stepOk = false;
    if (c.code !== PX.ex.paramsCode(def, base) + count * c.e || c.code < count) codeOk = false;
    if (deepDiff(EL.decode(def, c.code), c.params) !== null || EL.encode(def, c.params) !== c.code) rt = false;
    try { PX.ex.decodeParams(def, c.code); } catch (e) { refused++; }
    const five = I.levels.slice(0, c.e).some((L) => L.key === 'five');
    if (Math.abs(c.g - (five ? 1 / 25 : c.params.variant === 'pick' ? 1 / 6 : 0.5)) > 1e-15) stepOk = false;
  }
  t.ok(stepOk, 'an elite difficulty is its base combination\'s plus the steps up to its level; five options guess at 1/25');
  t.ok(codeOk && rt, 'elite codes lie past the ordinary ones (base + count × level) and decode back');
  t.eq(refused, cands.length, 'PX.ex.decodeParams refuses every elite code (ordinary readers skip those rows)');
  t.near(EL.levelOf(def, max), 100, 1e-9, 'the hardest ordinary item is level 100 on the elite scale too');
  t.ok(EL.topLevel(def) > 100 && EL.levelOf(def, max + 99) === EL.levelOf(def, EL.topB(def)), `the scale ends at the hardest elite item (level ${EL.fmt(EL.topLevel(def))})`);
  t.eq([EL.fmt(100), EL.fmt(112.4), EL.fmt(7)], ['100', '100 + 12', '7'], 'levels past 100 read "100 + n"');
}

/* ---------- 2. items ---------- */

function subsets(n, k, start = 0, pre = [], out = []) {
  if (pre.length === k) { out.push(pre); return out; }
  for (let i = start; i < n; i++) subsets(n, k, i + 1, pre.concat([i]), out);
  return out;
}
const ALL5 = [1, 2, 3, 4, 5].reduce((a, k) => a.concat(subsets(5, k)), []);
function others(item) {
  if (item.answer === 'yesno') return [!item.key];
  const all = item.nOptions === 5 ? ALL5 : subsets(4, 2);
  return all.filter((s) => s.length !== item.key.length || s.some((x, i) => x !== item.key[i]));
}

// Spin: how many cells a mirror image differs in at best (four reflections, every shift), reimplemented here.
function mirrorDiff(cells) {
  let best = 0;
  const refl = [(x, y) => [-x, y], (x, y) => [x, -y], (x, y) => [y, x], (x, y) => [-y, -x]];
  for (const f of refl) {
    const m = cells.map(([x, y]) => f(x, y)), cnt = new Map();
    for (const a of cells) for (const b of m) { const k = (a[0] - b[0]) + ',' + (a[1] - b[1]); const v = (cnt.get(k) || 0) + 1; cnt.set(k, v); if (v > best) best = v; }
  }
  return cells.length - best;
}
function armLens(L, cells) { return L.arms(cells).map((a) => a.to - a.from); }

function items(t, PX, def) {
  t.section(def.id + ': elite items');
  const EL = PX.engine.elite, I = EL.info(def), L = def.lib, cells = {};
  const tally = { n: 0, thrown: 0, invalid: 0, keyWrong: 0, otherRight: 0, malformed: 0, nondet: 0, json: 0, fallbacks: 0, feat: 0, blind: 0, blindN: 0 };
  const firstBad = [];
  for (let e = 1; e <= I.n; e++) {
    const cs = EL.candidates(def).filter((c) => c.e === e), per = Math.ceil(PER_LEVEL / cs.length);
    const bal = { same: 0, sd: 0, pos: [0, 0, 0, 0, 0], picks: 0, copies: [0, 0, 0, 0], turnC: [], turnM: [], arms5: 0, figs: 0, twoWay: 0, twoWayN: 0 };
    let n = 0;
    for (const c of cs) {
      const cell = cells[c.key] = { e, params: c.params, items: [] };
      for (let s = 0; s < per; s++) {
        // (1.4 part C: seeded by the code the candidate had before Rotate's figure kinds appended variants, base + the
        // cube forms' count × e, so these stay the items measured for the elite band; RK, requests.md)
        const seed = PX.rng.hash('elite-items', def.id, c.base + (PX.ex.count(def) / def.variants.length) * def.trainVariants.length * c.e, s) >>> 0;
        let item;
        try { item = def.generate(PX.rng(seed), c.params); } catch (x) { tally.thrown++; continue; }
        n++; tally.n++;
        const v = def.validate(item);
        if (v !== true) { tally.invalid++; if (firstBad.length < 3) firstBad.push(`${c.key} seed ${seed}: ${v}`); continue; }
        if (item.fallback) tally.fallbacks++;
        if (!def.score(item, item.key).correct) tally.keyWrong++;
        for (const r of others(item)) if (def.score(item, r).correct) tally.otherRight++;
        if (s === 0) for (const r of MALFORMED) { try { if (def.score(item, r).correct) tally.malformed++; } catch (x) { tally.malformed++; } }
        if (s % 13 === 0 && deepDiff(def.generate(PX.rng(seed), c.params), item) !== null) tally.nondet++;
        if (s % 13 === 5 && deepDiff(JSON.parse(JSON.stringify(item)), item) !== null) tally.json++;
        if (!featureCheck(def, L, item, e, bal)) { tally.feat++; if (firstBad.length < 3) firstBad.push(`${c.key} seed ${seed}: an elite feature is off`); }
        // Rotate version 2: the role-blind rule checked again from the item (tests/node/rotate-cues.mjs), on a fifth
        if (def.id === 'rotate' && s % 5 === 0) { tally.blindN++; const why = CUES.roleBlind(L, item, L.SIMILAR); if (why !== true) { tally.blind++; if (firstBad.length < 3) firstBad.push(`${c.key} seed ${seed}: ${why}`); } }
        if (cell.items.length < SOLVER_CAP) cell.items.push(item);
      }
    }
    t.ok(n >= PER_LEVEL, `level ${e} (${I.levels[e - 1].label}): ${n} items over ${cs.length} cells`);
    balance(t, def, e, bal);
  }
  for (const m of firstBad) t.fail('elite item: ' + m);
  t.eq(tally.thrown, 0, 'generate never throws');
  t.eq(tally.invalid, 0, 'validate passes for every elite item');
  t.eq(tally.keyWrong, 0, 'the key always scores right');
  t.eq(tally.otherRight, 0, 'every other response scores wrong (five options: every other set of options)');
  t.eq(tally.malformed, 0, 'malformed responses score wrong and never throw');
  t.eq(tally.nondet, 0, 'same seed → same item');
  t.eq(tally.json, 0, 'items survive a JSON round trip');
  t.eq(tally.fallbacks, 0, 'no item needed the fallback construction');
  t.eq(tally.feat, 0, 'every elite setting holds, checked again from the item');
  if (def.id === 'rotate') t.eq(tally.blind, 0, `every shown turn's copy and flip sit about equally far from the reference by both picture metrics, the metrics agreeing which is nearer (${tally.blindN} items checked again)`);
  timing(t, PX, def, I);
  return cells;
}

// The elite settings of one item, from its own data (not the generator's bookkeeping); bal collects balance figures.
function featureCheck(def, L, item, e, bal) {
  const five = item.nOptions === 5, pick = item.variant === 'pick';
  if (item.elite !== e || (five && !(pick && item.key.length >= 1 && item.key.length <= 3 && item.nCorrect === item.key.length))) return false;
  // Rotate: the item names what is new about its level (item.task: the goal line, and once the new-kind line)
  if (def.id === 'rotate' && (five ? 'task' in item : item.task !== ['elite-axis', 'elite-cubes', 'elite-cubes', 'elite-ends'][e - 1] + (pick ? '-pick' : ''))) return false;
  if (pick) {
    const pos = item.key;
    pos.forEach((k) => { bal.pos[k]++; });
    bal.picks++;
    if (five) bal.copies[pos.length]++;
  } else { bal.sd++; if (item.key) bal.same++; }
  if (def.id === 'rotate') {
    const want = e >= 3 ? 16 : e >= 2 ? 14 : 12, cellsA = item.shapes[0], lens = armLens(L, cellsA);
    if (cellsA.length !== want || item.n !== want) return false;
    if (!(lens.length === 4 || (e >= 3 && lens.length === 5))) return false;
    bal.figs++; if (lens.length === 5) bal.arms5++;
    if (e >= 4 && lens[0] !== lens[lens.length - 1]) return false;
    const Mr = L.fromQuat(item.ref.q), canon0 = L.canon(cellsA);
    const dirs = [[Mr[0], Mr[3], Mr[6]], [Mr[1], Mr[4], Mr[7]], [Mr[2], Mr[5], Mr[8]], [1, 0, 0], [0, 0, 1]];
    for (const deg of [25, 30, 35]) { const a = deg * Math.PI / 180; dirs.push([0, Math.cos(a), Math.sin(a)]); }
    for (let i = 0; i < item.figs.length; i++) {
      const f = item.figs[i], u = f.ax;
      if (dirs.some((d) => Math.abs(u[0] * d[0] + u[1] * d[1] + u[2] * d[2]) > COS30 + 1e-9)) return false;
      const copy = L.canon(item.shapes[f.s]) === canon0;
      if (pick && copy !== item.key.includes(i)) return false;
      (copy ? bal.turnC : bal.turnM).push(f.deg - item.angle);
    }
    return true;
  }
  // spin
  const want = e >= 2 ? 11 : 10;
  if (item.shape.n !== want || item.shape.cells.length !== want || mirrorDiff(item.shape.cells) < 2) return false;
  const opts = pick ? item.options : [item.probe];
  opts.forEach((o) => (o.mirror ? bal.turnM : bal.turnC).push(Math.abs(o.turn) - item.angle));
  if (pick) {
    // fix round 2: the options turn both ways, each within 20° of the item angle whichever way, 6° apart at least
    const tw = opts.map((o) => o.turn), n180 = (a) => { a = ((a % 360) + 360) % 360; return a >= 180 ? a - 360 : a; };
    if (tw.some((x) => Math.abs(Math.abs(n180(x)) - item.angle) > 20.01)) return false;
    for (let i = 0; i < tw.length; i++) for (let j = i + 1; j < tw.length; j++) if (Math.abs(n180(tw[i] - tw[j])) < 6) return false;
    if (item.angle >= 15 && item.angle <= 165) { bal.twoWayN++; if (tw.some((x) => x > 0) && tw.some((x) => x < 0)) bal.twoWay++; }
  }
  return true;
}

function balance(t, def, e, b) {
  const tag = `level ${e}`;
  if (b.sd > 200) t.near(b.same / b.sd, 0.5, 0.03, `${tag}: same and mirror equally often (${(100 * b.same / b.sd).toFixed(1)} % same)`);
  if (b.picks > 200) {
    const per = b.pos.slice(0, b.copies.some((x) => x > 0) ? 5 : 4), tot = per.reduce((a, x) => a + x, 0);
    t.ok(per.every((x) => Math.abs(x / tot - 1 / per.length) < 0.03), `${tag}: every option position holds a copy as often (${per.map((x) => (100 * x / tot).toFixed(1)).join(' / ')} %)`);
  }
  const nc = b.copies[1] + b.copies[2] + b.copies[3];
  if (nc > 200) {
    const f = [1, 2, 3].map((k) => b.copies[k] / nc);
    t.ok(Math.abs(f[0] - 0.2) < 0.03 && Math.abs(f[1] - 0.4) < 0.03 && Math.abs(f[2] - 0.4) < 0.03, `${tag}: one, two or three copies as 5 : 10 : 10, every set equally likely (${f.map((x) => (100 * x).toFixed(1)).join(' / ')} %)`);
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  if (b.turnC.length > 200 && b.turnM.length > 200) t.near(mean(b.turnC), mean(b.turnM), 2, `${tag}: copies and mirrors are turned alike (${mean(b.turnC).toFixed(1)}° vs ${mean(b.turnM).toFixed(1)}° from the level angle)`);
  if (def.id === 'rotate' && e >= 3) t.ok(b.arms5 / b.figs > 0.2 && b.arms5 / b.figs < 0.8, `${tag}: a fifth arm joins some 16-cube figures (${(100 * b.arms5 / b.figs).toFixed(0)} %)`);
  if (def.id === 'spin' && b.twoWayN > 200) t.ok(b.twoWay / b.twoWayN > 0.99, `${tag}: pick options turn both ways (${(100 * b.twoWay / b.twoWayN).toFixed(1)} % of items turned 15–165°)`);
}

function timing(t, PX, def, I) {
  const hard = PX.engine.elite.candidates(def).filter((c) => c.e === I.n).sort((a, b) => b.b - a.b)[0], cpu = [];
  for (let s = 0; s < 300; s++) {
    const c0 = process.cpuUsage();
    def.generate(PX.rng(PX.rng.hash('elite-timing', def.id, s)), hard.params);
    const c = process.cpuUsage(c0);
    cpu.push((c.user + c.system) / 1000);
  }
  const p95 = PX.util.quantile(cpu, 0.95);
  // 30 ms where the other exercises keep 20: only Rotate's last elite level comes near it (20 to 23 ms on test machines, about
  // 0.1 s on a phone four times slower), and it is made while the last answer's strip is still up
  t.ok(p95 < 30, `hardest elite level (${PX.ex.paramsKey(hard.params)}): p95 CPU ${p95.toFixed(1)} ms < 30 ms`);
}

// Every angle of every elite level and variant once: never a throw, always a valid item (the engine deals only the
// cells above the ordinary top, but the generator takes any).
function sweep(t, PX, def) {
  t.section(def.id + ': every elite setting once');
  const I = PX.engine.elite.info(def), L = def.lib, base = Object.assign({}, I.base);
  let n = 0, bad = 0, fb = 0;
  for (let e = 1; e <= I.n; e++) for (const variant of def.variants) for (let a = 0; a < def.dims[0].levels.length; a++) {
    const p = Object.assign({ angle: a, variant, elite: e }, base);
    for (let s = 0; s < 3; s++) {
      let it = null;
      try { it = def.generate(PX.rng(PX.rng.hash('elite-sweep', def.id, e, variant, a, s)), p); } catch (x) { it = null; }
      n++;
      if (!it || def.validate(it) !== true) bad++;
    }
    const f = def.id === 'rotate' ? L.fallback(L.norm(p)) : L.fallbackElite(PX.rng(7), L.normParams(p));
    if (!f || def.validate(f) !== true) fb++;
  }
  t.eq(bad, 0, `${n} items over every angle, level and form: all valid`);
  t.eq(fb, 0, 'the fallback construction is valid for every elite setting');
}

/* ---------- 3. shortcut solvers (rule 5) ---------- */

function lcg(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
// Two-fold cross-validated accuracy of the best single threshold (either direction) on a yes/no cue, as
// tests/node/shortcut-levels.test.mjs fits it.
function cvThreshold(s, y) {
  const fit = (I) => {
    const v = I.map((i) => [s[i], y[i]]).sort((a, b) => a[0] - b[0]), N = v.length, Y = v.filter((x) => x[1]).length;
    let best = { acc: Y / N, tau: -Infinity, flip: false }, noBelow = 0, yesBelow = 0;
    if (1 - Y / N > best.acc) best = { acc: 1 - Y / N, tau: -Infinity, flip: true };
    for (let i = 0; i < N; i++) {
      if (v[i][1]) yesBelow++; else noBelow++;
      if (i + 1 < N && v[i + 1][0] === v[i][0]) continue;
      const tau = i + 1 < N ? (v[i][0] + v[i + 1][0]) / 2 : Infinity, up = (noBelow + Y - yesBelow) / N;
      if (up > best.acc) best = { acc: up, tau, flip: false };
      if (1 - up > best.acc) best = { acc: 1 - up, tau, flip: true };
    }
    return best;
  };
  const all = s.map((_, i) => i), A = all.filter((i) => i % 2 === 0), B = all.filter((i) => i % 2 === 1);
  const test = (I, m) => I.filter((i) => ((s[i] > m.tau) !== m.flip) === y[i]).length;
  return (test(B, fit(A)) + test(A, fit(B))) / all.length;
}
const sameSet = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
function topK(sc, k, rng) { return sc.map((v, i) => [v, rng(), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, k).map((x) => x[2]).sort((a, b) => a - b); }

// One cue's solvers on one item. dRef[i]: option i's distance from the reference on the cue (null: a stem-blind cue
// only); dPair(i, j): two options' distance. Pick (4 options): the two most like the reference, the two odd ones out,
// the two most like the others, the most alike pair; five options: the k most and least like the reference, most like
// the others, odd ones out and the most alike k, for k = 1, 2, 3; same or mirror: the distance as a threshold cue.
function cueEntries(item, name, dRef, dPair, rng, out) {
  const n = item.answer === 'yesno' ? 1 : item.nOptions, ch = item.nOptions === 5 ? 1 / 25 : item.answer === 'yesno' ? 0.5 : 1 / 6;
  if (item.answer === 'yesno') { out[name + ' (threshold)'] = { score: -dRef[0], label: item.key === true, chance: ch }; return; }
  const idx = [...Array(n).keys()], mo = idx.map((i) => idx.reduce((s, j) => s + (j === i ? 0 : dPair(i, j)), 0) / (n - 1));
  const ks = n === 5 ? [1, 2, 3] : [2];
  for (const k of ks) {
    const hit = (set) => ({ hit: sameSet(set, item.key) ? 1 : 0, chance: ch });
    if (dRef) {
      out[`${name}: the ${k} most like the reference`] = hit(topK(dRef.map((x) => -x), k, rng));
      out[`${name}: the ${k} least like the reference`] = hit(topK(dRef, k, rng));
    }
    out[`${name}: the ${k} most like the others`] = hit(topK(mo.map((x) => -x), k, rng));
    out[`${name}: the ${k} odd ones out`] = hit(topK(mo, k, rng));
    let best = null;
    for (const s of subsets(n, k)) {
      let d = rng() * 1e-9;
      for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) d += dPair(s[a], s[b]);
      if (k === 1) d = mo[s[0]] + rng() * 1e-9;
      if (!best || d < best[0]) best = [d, s];
    }
    out[`${name}: the most alike ${k}`] = hit(best[1]);
    if (k >= 2) { // Rotate version 2's solver set: the most unlike pair (or three)
      let worst = null;
      for (const s of subsets(n, k)) {
        let d = rng() * 1e-9;
        for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) d += dPair(s[a], s[b]);
        if (!worst || d > worst[0]) worst = [d, s];
      }
      out[`${name}: the most unlike ${k}`] = hit(worst[1]);
    }
  }
}

// Rotate's cheap picture features per shown figure: silhouette area, clearly visible cubes (the cube count a glance
// gives), bounding-box aspect (lib.features), the projected arm lengths sorted, and the cube centres on screen (how far
// a picture moved from the reference's: the angle cue).
function rotateFigs(L, item) {
  const one = (f) => {
    const cells = item.shapes[f.s], M = L.fromQuat(f.q), ft = L.features(cells, M, item.radius), sh = L.armShares(cells, M, item.radius);
    const lens = L.arms(cells).map((a, i) => (a.to - a.from) * sh[i]).sort((a, b) => a - b);
    return { area: ft.area, visible: ft.visible, aspect: Math.log(ft.aspect), lens, pic: L.project(cells, M, item.radius) };
  };
  return { ref: one(item.ref), opts: item.figs.map(one) };
}
const vecDist = (a, b) => { let s = 0; for (let i = 0; i < Math.max(a.length, b.length); i++) s += Math.abs((a[i] || 0) - (b[i] || 0)); return s; };

// Spin's pictures as the item review reads likeness (fix round 2; RV-items-1.4): the mean nearest-neighbour distance
// between two drawn outlines, both ways, and the same between their corners. Written here, apart from gen.js.
function outlinePts(poly, step) {
  const pts = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return pts;
}
function meanNN(A, B) {
  let s = 0;
  for (const p of A) { let m = Infinity; for (const q of B) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < m) m = d; } s += Math.sqrt(m); }
  return s / A.length;
}
const nnBoth = (A, B) => (meanNN(A, B) + meanNN(B, A)) / 2;

// Spin's per figure: area, box width and height, box aspect, the lean of the area (its xy moment's sign).
function polyFeats(poly) {
  let A = 0, XY = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [xa, ya] = poly[i], [xb, yb] = poly[(i + 1) % poly.length], c = xa * yb - xb * ya;
    A += c / 2; XY += (xa * yb + 2 * xa * ya + 2 * xb * yb + xb * ya) * c / 24;
    x0 = Math.min(x0, xa); x1 = Math.max(x1, xa); y0 = Math.min(y0, ya); y1 = Math.max(y1, ya);
  }
  return { area: Math.abs(A), w: x1 - x0, h: y1 - y0, asp: Math.log((x1 - x0) / (y1 - y0)), lean: Math.sign(XY * Math.sign(A)) };
}

function scoresOf(PX, def, item, rng) {
  const out = {}, L = def.lib;
  // the exercise's own solvers for the forms they cover (same or mirror; four options)
  if (item.nOptions !== 5) Object.assign(out, (def.id === 'rotate' ? rotateScores : spinScores)(PX, def, item, item.params));
  if (def.id === 'rotate') {
    const F = rotateFigs(L, item);
    const cues = {
      'area': (a, b) => Math.abs(a.area - b.area), 'visible cubes': (a, b) => Math.abs(a.visible - b.visible), 'aspect': (a, b) => Math.abs(a.aspect - b.aspect),
      'projected arm lengths': (a, b) => vecDist(a.lens, b.lens), 'picture moved (angle cue)': (a, b) => L.picDistance(a.pic, b.pic),
    };
    for (const [name, d] of Object.entries(cues)) {
      if (item.nOptions !== 5 && ['area', 'visible cubes', 'aspect'].includes(name)) continue; // the exercise's own solvers have them
      cueEntries(item, 'elite ' + name, F.opts.map((o) => d(o, F.ref)), (i, j) => d(F.opts[i], F.opts[j]), rng, out);
    }
    // Rotate version 2's picture solvers (tests/node/rotate-cues.mjs): both metrics, and how much nearer the reference each
    // option's picture is than its own left-right flip (lower: nearer)
    const P = CUES.pictures(L, item);
    for (const [m, d] of Object.entries(CUES.METRICS)) {
      const toRef = P.opts.map((o) => d(P.ref.c, o.c)), lean = P.opts.map((o, i) => toRef[i] - d(P.ref.c, o.f));
      cueEntries(item, `elite picture (${m})`, toRef, (i, j) => d(P.opts[i].c, P.opts[j].c), rng, out);
      cueEntries(item, `elite nearer than its flip (${m})`, lean, (i, j) => Math.abs(lean[i] - lean[j]), rng, out);
    }
  } else {
    const R = polyFeats(item.ref.poly), O = (item.answer === 'yesno' ? [item.probe] : item.options).map((o) => polyFeats(o.poly));
    const cues = {
      'area': (a, b) => Math.abs(a.area - b.area), 'box aspect': (a, b) => Math.abs(a.asp - b.asp),
      'box size': (a, b) => Math.abs(a.w - b.w) + Math.abs(a.h - b.h), 'lean': (a, b) => (a.lean === b.lean ? 0 : 1),
    };
    for (const [name, d] of Object.entries(cues)) {
      if (item.nOptions !== 5) continue; // the exercise's own solvers cover same-or-mirror and four options
      cueEntries(item, 'elite ' + name, O.map((o) => d(o, R)), (i, j) => d(O[i], O[j]), rng, out);
    }
    // the review's likeness, on every form: outlines and corners
    const polys = [item.ref.poly].concat((item.answer === 'yesno' ? [item.probe] : item.options).map((o) => o.poly));
    const outl = polys.map((p) => outlinePts(p, 0.1));
    const memo = (f) => { const m = new Map(); return (i, j) => { const k = Math.min(i, j) * 8 + Math.max(i, j); let v = m.get(k); if (v === undefined) m.set(k, v = f(i, j)); return v; }; };
    const pic = { 'picture (outlines)': memo((i, j) => nnBoth(outl[i], outl[j])), 'picture (corners)': memo((i, j) => nnBoth(polys[i], polys[j])) };
    for (const [name, d] of Object.entries(pic)) cueEntries(item, name, polys.slice(1).map((_, i) => d(0, i + 1)), (i, j) => d(i + 1, j + 1), rng, out);
  }
  return out;
}

function judge(entries) {
  const out = {};
  for (const [name, list] of Object.entries(entries)) {
    const chance = list.reduce((s, x) => s + x.chance, 0) / list.length;
    const acc = list[0].score !== undefined ? cvThreshold(list.map((x) => x.score), list.map((x) => x.label)) : list.reduce((s, x) => s + x.hit, 0) / list.length;
    out[name] = { acc, chance, n: list.length };
  }
  return out;
}

function solvers(t, PX, def, cells) {
  t.section(def.id + ': shortcut solvers per elite cell');
  const I = PX.engine.elite.info(def), rng = lcg(17), report = [];
  let cellsChecked = 0, noise = [];
  for (let e = 1; e <= I.n; e++) {
    const level = {}, keys = Object.keys(cells).filter((k) => cells[k].e === e);
    for (const k of keys) {
      const per = {};
      for (const item of cells[k].items) {
        const sc = scoresOf(PX, def, item, rng);
        for (const [name, x] of Object.entries(sc)) { (per[name] || (per[name] = [])).push(x); (level[name] || (level[name] = [])).push(x); }
      }
      if (cells[k].items.length < MIN_CELL) continue;
      cellsChecked++;
      for (const [name, r] of Object.entries(judge(per))) {
        const se = Math.sqrt(Math.max(r.acc * (1 - r.acc), 0.01) / r.n);
        if (r.acc > r.chance + BOUND + 2 * se) t.fail(`${k}, ${name}: ${(100 * r.acc).toFixed(1)} % > ${(100 * (r.chance + BOUND)).toFixed(1)} % (${r.n} items)`);
        else if (r.acc > r.chance + BOUND) noise.push(`${k}, ${name} ${(100 * r.acc).toFixed(1)} %`);
      }
    }
    // the level as a whole: every solver within chance + 10 points
    const lv = judge(level), names = Object.keys(lv);
    let worst = null, over = 0;
    for (const name of names) {
      const r = lv[name], gap = r.acc - r.chance;
      if (!worst || gap > worst.gap) worst = { name, gap, acc: r.acc, chance: r.chance };
      if (r.acc > r.chance + BOUND) { over++; t.fail(`level ${e}, ${name}: ${(100 * r.acc).toFixed(1)} % > chance ${(100 * r.chance).toFixed(1)} % + 10`); }
    }
    t.eq(over, 0, `level ${e} (${I.levels[e - 1].label}): ${names.length} solvers within chance + 10 points over the level`);
    report.push(`level ${e}: worst ${worst.name} ${(100 * worst.acc).toFixed(1)} % (chance ${(100 * worst.chance).toFixed(1)} %)`);
  }
  t.ok(cellsChecked > 0, `${cellsChecked} cells of ≥ ${MIN_CELL} items judged one by one`);
  if (noise.length) console.log(`       ${def.id} elite cells over the bound by less than two standard errors (sampling noise): ${noise.slice(0, 6).join('; ')}${noise.length > 6 ? ' …' : ''}`);
  console.log(`       ${def.id} elite shortcut solvers: ` + report.join('; '));
}
