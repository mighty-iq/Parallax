/* Form's elite levels (1.4; docs/dev/v1.4/ELITE.md, docs/research/v1.4/R-items.md §9.0 and §9.3): the ladder and the
   items of levels 1–3 (the fold chains); levels 4–6 run in elite-form-b.test.mjs (split so that no file holds up a CI
   shard, as Knots is). Same pattern as elite-items.test.mjs (Rotate and Spin); CLAUDE.md rules 4 and 5.
   1. the ladder: the elite block (E.elite.info); every ordinary combination's difficulty equals the registry's default
      formula to the bit (Form's marks carry their own values, `at`), and the range with it; elite difficulty = its base
      combination (L-, T- and U-prisms, one shaded and two half-shaded faces, its pictures and foils) + the steps up to
      its level; four options guess at 1/4; the candidates lie above the ordinary top, their codes past the ordinary ones
      (decode and encode undo each other; PX.ex.decodeParams refuses them); ordinary params never reach the elite builder
   2. items: at least 10 000 per elite level over the cells the engine deals (its candidates): generate never throws,
      validate passes, the key is right and every other answer wrong, malformed answers wrong, determinism, a JSON round
      trip, no fallbacks; every elite promise checked again here with this file's own code: the level's kinds of solid
      and at most 10 faces; one shaded face and two half-shaded on the pattern and every option; the chain (a shaded and
      a half-shaded face that meet on the solid exactly 3, 4 or 5 fold lines apart in the pattern, the path turning at
      least once, both in clear view on the right solid; every two marked faces that meet on the solid that far apart or
      more with a turn; no two marks on pieces joined by a fold line); one camera, from below at level 6 only,
      isometric at quarter turns exactly where a solid of other proportions is dealt; the pattern's shortest edge on a
      phone; the lure (exactly one wrong solid shows no two marks meeting: at foil level 0 the one in other
      proportions); balance (the key's place, the kinds of solid, compound solids every other item from level 5); p95
      CPU < 20 ms at the hardest elite level
   3. shortcut solvers per elite cell (rule 5): Form's own (form.test.mjs shortcutScores) and the cues elite items add
      (marks seen meeting, a shaded face seen meeting a half-shaded one, the marked area drawn, the solid's drawn size):
      each ≤ chance + 10 points over every elite level and on every cell of ≥ 200 items (a cell over by less than two
      standard errors is printed as sampling noise)
   4. every elite level × pictures × foils once (cells the engine never deals included): valid; the fallback valid. */
import { MANIFEST, deepDiff } from './run.mjs';
import { shortcutScores as formScores, SHORTCUT_EXEMPT } from './form.test.mjs';

const FILES = [...MANIFEST, 'js/ex/form/gen.js', 'js/ex/form/learn.js'];
const PER_LEVEL = +(process.env.PX_ELITE_ITEMS || 10000);
const SOLVER_CAP = 600; // items per cell the solvers judge
const MIN_CELL = 200;
const BOUND = 0.10;
const CHANCE = 0.25;
const MALFORMED = [null, undefined, '1', 1.5, -1, 4, [0], { 0: 1 }, true];
const KINDS = { 1: ['L', 'T', 'U'], 2: ['L', 'T', 'U'], 3: ['L', 'T', 'U'], 4: ['hex', 'oct', 'step', 'zig'], 5: ['hex', 'oct', 'step', 'zig', 'tower', 'hip'], 6: ['hex', 'oct', 'step', 'zig', 'tower', 'hip'] };
const COMPOUND = ['tower', 'hip'];
const chainOf = (e) => (e >= 3 ? 5 : e + 2);

export async function run(t) {
  const PX = t.context({ files: FILES }).PX, def = PX.ex.get('form');
  t.ok(def && PX.engine.elite.available(def), 'form has elite levels');
  if (!def) return;
  ladder(t, PX, def);
  await runLevels(t, PX, def, [1, 2, 3]);
}

// Levels `levels` of Form's ladder: items, solvers, the sweep (elite-form-b.test.mjs runs 4–6).
export async function runLevels(t, PX, def, levels) {
  const cells = items(t, PX, def, levels);
  solvers(t, PX, def, cells, levels);
  sweep(t, PX, def, levels);
  if (levels.includes(6)) timing(t, PX, def);
}

/* ---------- 1. the ladder ---------- */

function ladder(t, PX, def) {
  t.section('form: the ladder');
  const EL = PX.engine.elite, I = EL.info(def), M = PX.engine.model;
  t.eq(EL.problem(def), null, 'the elite block is well formed');
  t.eq(I.base, { solid: 3, marks: 6 }, 'it grows from L-, T- and U-prisms with one shaded and two half-shaded faces (pictures and foils free)');
  t.eq([I.n, I.levels.map((L) => L.step)], [6, [0.5, 0.5, 0.5, 0.5, 0.5, 0.4]], 'six levels, the steps of R-items §9.3 (fold chains of 3, 4, 5; more faces; compound solids; pictures from below)');
  t.ok((def.extraParams || []).includes('elite') && def.extraParams.includes('task'), 'elite is an extra param beside task, so codes and the pool stay as they were');
  let same = true, firstBad = null;
  for (const p of PX.ex.enumerate(def)) {
    let b = def.base;
    for (const d of def.dims) b += d.at ? d.at[p[d.key]] : d.step * p[d.key];
    if (def.difficulty(p) !== b) { same = false; if (!firstBad) firstBad = PX.ex.paramsKey(p); }
  }
  t.ok(same, 'every ordinary combination keeps the default difficulty to the last bit' + (firstBad ? ' (not ' + firstBad + ')' : ''));
  let lo = def.base, hi = def.base;
  for (const d of def.dims) {
    if (d.at) { lo += Math.min(...d.at); hi += Math.max(...d.at); continue; }
    const s = d.step * (d.levels.length - 1); lo += Math.min(0, s); hi += Math.max(0, s);
  }
  t.eq([PX.ex.minDifficulty(def), PX.ex.maxDifficulty(def)], [lo, hi], 'the range is the default formula\'s (-3.7 to 2.3), so levels 1–100 keep their meaning');
  t.ok(PX.ex.enumerate(def).every((p) => def.chance(p) === CHANCE) && def.chance({ solid: 3, marks: 6, view: 2, foil: 1, elite: 6 }) === CHANCE, 'four options guess at 1/4, elite or not');
  const cands = EL.candidates(def), max = M.range(def).max, count = PX.ex.count(def);
  t.ok(cands.length > 0 && cands.every((c) => c.b > max), `${cands.length} elite candidates, all above the ordinary top (${max.toFixed(2)})`);
  const perLevel = I.levels.map((_, i) => cands.filter((c) => c.e === i + 1).map((c) => `v${c.params.view}f${c.params.foil}`).sort().join(' '));
  t.eq(perLevel, ['v2f1', 'v1f1 v2f0 v2f1', 'v0f1 v1f0 v1f1 v2f0 v2f1', 'v0f0 v0f1 v1f0 v1f1 v2f0 v2f1', 'v0f0 v0f1 v1f0 v1f1 v2f0 v2f1', 'v0f0 v0f1 v1f0 v1f1 v2f0 v2f1'],
    'the cells past the top: level 1 only upside down with close foils; from level 4 every picture and foil level');
  let stepOk = true, codeOk = true, rt = true, refused = 0;
  for (const c of cands) {
    const base = {};
    for (const k of Object.keys(c.params)) if (k !== 'elite') base[k] = c.params[k];
    if (Math.abs(def.difficulty(c.params) - def.difficulty(base) - I.cum[c.e]) > 1e-12 || c.g !== CHANCE) stepOk = false;
    if (c.code !== PX.ex.paramsCode(def, base) + count * c.e || c.code < count) codeOk = false;
    if (deepDiff(EL.decode(def, c.code), c.params) !== null || EL.encode(def, c.params) !== c.code) rt = false;
    try { PX.ex.decodeParams(def, c.code); } catch (e) { refused++; }
  }
  t.ok(stepOk, 'an elite difficulty is its base combination\'s plus the steps up to its level');
  t.ok(codeOk && rt, 'elite codes lie past the ordinary ones (base + count × level) and decode back');
  t.eq(refused, cands.length, 'PX.ex.decodeParams refuses every elite code (ordinary readers skip those rows)');
  t.near(EL.levelOf(def, max), 100, 1e-9, 'the hardest ordinary item is level 100 on the elite scale too');
  t.ok(EL.topLevel(def) > 100, `the scale ends at the hardest elite item (level ${EL.fmt(EL.topLevel(def))})`);
  const show = def.elite.show({ solid: 3, marks: 6, view: 2, foil: 1, elite: 6 });
  t.ok(show && show.extra.map((x) => x.text).join('; ') === 'marks 5 folds apart; pictures from below' && /compound/.test(show.solid), 'the settings an elite level shows (js/engine/elite.js settingsAt): the fold chain, the camera, the solids');
  // ordinary params never reach the elite builder (players with elite off see today's items)
  const L = def.lib;
  let ordinary = 0, leak = 0;
  for (const p of PX.ex.enumerate(def)) {
    const it = def.generate(PX.rng(PX.rng.hash('elite-form-ord', PX.ex.paramsKey(p))), p);
    ordinary++;
    if (it.elite || L.ELITE_DIMS[it.solid.kind] || it.options.some((o) => o.view.el > L.ISO)) leak++;
  }
  t.eq(leak, 0, `${ordinary} ordinary items (one per combination): none carries an elite setting, solid or camera`);
}

/* ---------- own geometry (not the generator's bookkeeping) ---------- */

const dist2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
// The pattern as a tree: piece index per face, neighbours from the stored parents.
function treeOf(net) {
  const at = {}, nb = net.map(() => []);
  net.forEach((n, i) => { at[n.face] = i; });
  net.forEach((n, i) => { if (n.parent >= 0) { nb[i].push(at[n.parent]); nb[at[n.parent]].push(i); } });
  return { at, nb };
}
// The path between two faces in the pattern (piece indices), by breadth-first search.
function pathOf(net, T, f, g) {
  const s = T.at[f], e = T.at[g], prev = { [s]: -1 }, q = [s];
  while (q.length) { const x = q.shift(); for (const y of T.nb[x]) if (!(y in prev)) { prev[y] = x; q.push(y); } }
  if (!(e in prev)) return null;
  const out = [e];
  while (out[0] !== s) out.unshift(prev[out[0]]);
  return out;
}
// The edge of piece i lying on an edge of piece j (corners matched within 0.002 units): its direction, or null.
function sharedDir(net, i, j) {
  const P = net[i].poly, Q = net[j].poly;
  for (let a = 0; a < P.length; a++) for (let b = 0; b < Q.length; b++) {
    const p0 = P[a], p1 = P[(a + 1) % P.length], q0 = Q[b], q1 = Q[(b + 1) % Q.length];
    if ((dist2(p0, q1) < 2e-3 && dist2(p1, q0) < 2e-3) || (dist2(p0, q0) < 2e-3 && dist2(p1, q1) < 2e-3)) return [p1[0] - p0[0], p1[1] - p0[1]];
  }
  return null;
}
function turns(net, path) {
  for (let m = 1; m + 1 < path.length; m++) {
    const u = sharedDir(net, path[m], path[m - 1]), w = sharedDir(net, path[m], path[m + 1]);
    if (u && w && Math.abs(u[0] * w[1] - u[1] * w[0]) > 1e-3 * Math.hypot(...u) * Math.hypot(...w)) return true;
  }
  return false;
}
// Faces sharing an edge, from the corner lists.
function edgeSet(S) {
  const first = {}, out = new Set();
  S.faces.forEach((F, f) => F.forEach((a, i) => { const b = F[(i + 1) % F.length], k = Math.min(a, b) + '-' + Math.max(a, b); if (k in first) out.add(Math.min(first[k], f) + ',' + Math.max(first[k], f)); else first[k] = f; }));
  return out;
}
const pk = (x, y) => Math.min(x, y) + ',' + Math.max(x, y);
// Faces in clear view on an option (the validator's cosines and, on non-convex solids, its rays; kept per option: the
// items are not changed here).
const VIEWED = new WeakMap(), RAYS = new WeakMap();
function raysOf(L, o) { if (!RAYS.has(o)) RAYS.set(o, L.isNC(o.solid) ? L.shownShare(o.solid, o.view) : null); return RAYS.get(o); }
function inView(L, o) {
  if (VIEWED.has(o)) return VIEWED.get(o);
  const c = L.faceCos(o.solid, o.view), sh = raysOf(L, o), f = (g) => c[g] >= L.SEEN && (!sh || sh[g] >= 0.8);
  VIEWED.set(o, f);
  return f;
}
// Marked faces in view that meet: every pair (all), or the half-shaded faces meeting the shaded one (shadeHalf).
function meetCount(L, o, all) {
  const v = inView(L, o), E = edgeSet(o.solid), f = [], w = o.marks.indexOf(1);
  o.marks.forEach((x, g) => { if (x && v(g)) f.push(g); });
  let n = 0;
  for (let a = 0; a < f.length; a++) for (let b = a + 1; b < f.length; b++) if (E.has(pk(f[a], f[b])) && (all || f[a] === w || f[b] === w)) n++;
  return n;
}
// The pattern's shortest edge in px at its drawn size on the two phones (the view's fit: 8 % to spare, 60 px a unit
// at most; the stage boxes measured 18 Dec, as gen.js states them).
function phonePx(net, stages) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, me = Infinity;
  for (const n of net) n.poly.forEach((p, i) => { const q = n.poly[(i + 1) % n.poly.length]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); me = Math.min(me, dist2(p, q)); });
  return stages.map(([W, H]) => me * Math.min(W / ((x1 - x0) * 1.08), H / ((y1 - y0) * 1.08), 60));
}

// Every elite promise of one item, from its own data; bal collects balance figures. A reason, or null.
function featureCheck(PX, L, item, e, bal) {
  const S = item.solid, k = chainOf(e), p = item.params;
  if (item.elite !== e || p.elite !== e || p.solid !== 3 || p.marks !== 6) return 'the item\'s level and base settings';
  if (!KINDS[e].includes(S.kind) || S.faces.length > 10 || item.net.length !== S.faces.length) return 'the kind of solid or its faces';
  bal.kinds[S.kind] = (bal.kinds[S.kind] || 0) + 1;
  bal.pos[item.key]++;
  const shade = [], halves = [];
  item.marks.forEach((x, f) => { if (x === 1) shade.push(f); else if (x && typeof x === 'object') halves.push(f); });
  if (shade.length !== 1 || halves.length !== 2) return 'one shaded and two half-shaded faces';
  for (const o of item.options) { const w = o.marks.filter((x) => x === 1).length, h = o.marks.filter((x) => x && typeof x === 'object').length; if (w !== 1 || h !== 2) return 'an option\'s marks'; }
  // the chain
  const T = treeOf(item.net), E = edgeSet(S), marked = shade.concat(halves);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    const path = pathOf(item.net, T, marked[i], marked[j]);
    if (!path || path.length - 1 < 2) return 'two marks on pieces joined by a fold line';
    if (E.has(pk(marked[i], marked[j])) && (path.length - 1 < k || !turns(item.net, path))) return 'two marks that meet on the solid too close in the pattern, or in a straight run';
  }
  const K = item.options[item.key], seenK = inView(L, K);
  const deciding = halves.filter((h) => E.has(pk(shade[0], h)) && pathOf(item.net, T, shade[0], h).length - 1 === k && seenK(shade[0]) && seenK(h));
  if (!deciding.length) return `no shaded and half-shaded faces that meet on the solid ${k} fold lines apart in the right solid's view`;
  // the camera
  const els = new Set(item.options.map((o) => o.view.el)), el = item.options[0].view.el;
  if (els.size !== 1 || (el >= 3) !== (e >= 6) || [2, 5].includes(el) !== (p.foil === 0)) return 'the camera';
  if ([2, 5].includes(el) && item.options.some((o) => o.view.yaw % 3)) return 'isometric pictures at quarter turns';
  bal.el[el] = (bal.el[el] || 0) + 1;
  // the phone
  const px = phonePx(item.net, L.STAGES);
  if (px[0] < L.LEGIBLE[0] - 1e-9 || px[1] < L.LEGIBLE[1] - 1e-9) return 'the pattern drawn too small on a phone';
  bal.px30 += px[0] >= 30 ? 1 : 0; bal.pxN++;
  // the lure (its shaded face meeting no half-shaded one in view), and the solid in other proportions
  const other = item.options.map((o, i) => (i !== item.key && o.solid.dims.join() !== S.dims.join() ? i : -1)).filter((i) => i >= 0);
  if (other.length !== (p.foil === 0 ? 1 : 0)) return 'the solid in other proportions';
  const lures = item.options.map((o, i) => (i !== item.key && meetCount(L, o) === 0 ? i : -1)).filter((i) => i >= 0);
  if (lures.length !== 1 || (other.length && lures[0] !== other[0]) || meetCount(L, K) < 1) return 'the lure';
  // version 5 (RV-items-1.4 H2): the solid in other proportions carries the marking of exactly one other option, the right solid's in a
  // third of items
  // the item names its kind of elite item for the goal line (from below first), and the goal exists (1.4, a fresh player)
  const task = e >= 6 ? 'elite-below' : COMPOUND.includes(S.kind) ? 'elite-compound' : e >= 4 ? 'elite-faces' : 'elite-chain';
  if (item.task !== task || !(PX.ex.learn('form').goals || {})[task]) return 'the kind of elite item and its goal line';
  if (other.length) {
    // a wrong size changes the solid's extent along an axis by at least 40 %, so it reads as other proportions (a fresh player
    // read an elite staircase's wrong size as the same solid drawn smaller)
    const ext = (s) => [0, 1, 2].map((i) => Math.max(...s.verts.map((v) => v[i])) - Math.min(...s.verts.map((v) => v[i])));
    const ea = ext(S), eb = ext(item.options[other[0]].solid), far = Math.max(...ea.map((x, i) => Math.max(x / eb[i], eb[i] / x)));
    if (far < 1.4 - 1e-9) return 'the wrong size changes no extent of the solid by 40 %';
    bal.far.push(far);
    const om = JSON.stringify(item.options[other[0]].marks), tw = item.options.map((o, i) => (i !== other[0] && JSON.stringify(o.marks) === om ? i : -1)).filter((i) => i >= 0);
    if (tw.length !== 1) return 'the solid in other proportions marked like exactly one other option';
    bal.twinKey += tw[0] === item.key ? 1 : 0; bal.twinN++;
  }
  return null;
}

/* ---------- 2. items ---------- */

function items(t, PX, def, levels) {
  const EL = PX.engine.elite, I = EL.info(def), L = def.lib, cells = {};
  for (const e of levels) {
    t.section(`form: elite level ${e} (${I.levels[e - 1].label}), items`);
    const cs = EL.candidates(def).filter((c) => c.e === e), per = Math.ceil(PER_LEVEL / cs.length);
    const tally = { n: 0, thrown: 0, invalid: 0, keyWrong: 0, otherRight: 0, malformed: 0, nondet: 0, json: 0, fallbacks: 0, feat: 0 };
    const bal = { pos: [0, 0, 0, 0], kinds: {}, el: {}, px30: 0, pxN: 0, twinKey: 0, twinN: 0, far: [] }, firstBad = [];
    for (const c of cs) {
      const cell = cells[c.key] = { e, params: c.params, items: [] };
      for (let s = 0; s < per; s++) {
        const seed = PX.rng.hash('elite-form', c.code, s) >>> 0;
        let item;
        try { item = def.generate(PX.rng(seed), c.params); } catch (x) { tally.thrown++; if (firstBad.length < 3) firstBad.push(`${c.key} seed ${seed}: threw ${x && x.message}`); continue; }
        tally.n++;
        const v = def.validate(item);
        if (v !== true) { tally.invalid++; if (firstBad.length < 3) firstBad.push(`${c.key} seed ${seed}: ${v}`); continue; }
        if (item.fallback) tally.fallbacks++;
        if (!def.score(item, item.key).correct) tally.keyWrong++;
        for (let r = 0; r < 4; r++) if (r !== item.key && def.score(item, r).correct) tally.otherRight++;
        if (s === 0) for (const r of MALFORMED) { try { if (def.score(item, r).correct) tally.malformed++; } catch (x) { tally.malformed++; } }
        if (s % 17 === 0 && deepDiff(def.generate(PX.rng(seed), c.params), item) !== null) tally.nondet++;
        if (s % 17 === 5 && deepDiff(JSON.parse(JSON.stringify(item)), item) !== null) tally.json++;
        const why = featureCheck(PX, L, item, e, bal);
        if (why) { tally.feat++; if (firstBad.length < 3) firstBad.push(`${c.key} seed ${seed}: ${why}`); }
        if (cell.items.length < SOLVER_CAP) cell.items.push(item);
      }
    }
    for (const m of firstBad) t.fail('elite item: ' + m);
    t.ok(tally.n >= PER_LEVEL, `${tally.n} items over ${cs.length} cells`);
    t.eq(tally.thrown, 0, 'generate never throws');
    t.eq(tally.invalid, 0, 'validate passes for every elite item');
    t.eq(tally.keyWrong + tally.otherRight, 0, 'the key scores right, every other answer wrong');
    t.eq(tally.malformed, 0, 'malformed answers score wrong and never throw');
    t.eq(tally.nondet + tally.json, 0, 'same seed, same item; items survive a JSON round trip');
    t.eq(tally.fallbacks, 0, 'no item needed the fallback construction');
    t.eq(tally.feat, 0, 'every elite promise holds, checked again from the item');
    const tot = bal.pos.reduce((a, x) => a + x, 0);
    t.ok(bal.pos.every((x) => Math.abs(x / tot - 0.25) < 0.03), `the key's place is spread (${bal.pos.map((x) => (100 * x / tot).toFixed(1)).join(' / ')} %)`);
    const kinds = KINDS[e], kn = kinds.map((k) => bal.kinds[k] || 0), floor = e >= 5 ? 0.06 : 0.1;
    t.ok(kn.every((x) => x / tot >= floor), `every kind of the level comes up (${kinds.map((k, i) => k + ' ' + (100 * kn[i] / tot).toFixed(0) + '%').join(', ')})`);
    if (e >= 5) { const cmp = COMPOUND.reduce((a, k) => a + (bal.kinds[k] || 0), 0) / tot; t.ok(cmp > 0.4 && cmp < 0.6, `compound solids about every other item (${(100 * cmp).toFixed(0)} %)`); }
    if (bal.twinN) { const q = bal.twinKey / bal.twinN, se = Math.sqrt(q * (1 - q) / bal.twinN); t.ok(Math.abs(q - 1 / 3) <= 3 * se, `foil level 0: the solid in other proportions is marked like the right solid in a third of items (${(100 * q).toFixed(1)} % of ${bal.twinN}), like a wrong one in the rest`); }
    const fs = bal.far.slice().sort((a, b) => a - b), med = fs.length ? fs[fs.length >> 1] : 0;
    console.log(`       form elite level ${e}: cameras ${JSON.stringify(bal.el)}; shortest pattern edge at 390 × 844 ≥ 30 px (R3 §8.6) in ${(100 * bal.px30 / bal.pxN).toFixed(0)} % of items` +
      (fs.length ? `; wrong sizes change an extent by ${fs[0].toFixed(2)}–${fs[fs.length - 1].toFixed(2)} times (median ${med.toFixed(2)})` : ''));
  }
  return cells;
}

function timing(t, PX, def) {
  t.section('form: elite timing');
  const hard = PX.engine.elite.candidates(def).filter((c) => c.e === 6).sort((a, b) => b.b - a.b)[0], cpu = [];
  for (let s = 0; s < 300; s++) {
    const c0 = process.cpuUsage();
    def.generate(PX.rng(PX.rng.hash('elite-form-timing', s)), hard.params);
    const c = process.cpuUsage(c0);
    cpu.push((c.user + c.system) / 1000);
  }
  const p95 = PX.util.quantile(cpu, 0.95);
  t.ok(p95 < 20, `hardest elite level (${PX.ex.paramsKey(hard.params)}): p95 CPU ${p95.toFixed(1)} ms < 20 ms`);
  console.log(`       form elite timing: hardest level p50 ${PX.util.quantile(cpu, 0.5).toFixed(1)} ms, p95 ${p95.toFixed(1)} ms CPU`);
}

// Every elite level × pictures × foils once (the engine deals only the cells past the top, but the generator takes
// any): never a throw, always a valid item; the fallback construction valid for each.
function sweep(t, PX, def, levels) {
  t.section('form: every elite setting once (levels ' + levels.join(', ') + ')');
  const L = def.lib;
  let n = 0, bad = 0, fb = 0;
  for (const e of levels) for (let view = 0; view < 3; view++) for (let foil = 0; foil < 2; foil++) {
    const p = { solid: 3, marks: 6, view, foil, elite: e };
    for (let s = 0; s < 3; s++) {
      let it = null;
      try { it = def.generate(PX.rng(PX.rng.hash('elite-form-sweep', e, view, foil, s)), p); } catch (x) { it = null; }
      n++;
      if (!it || def.validate(it) !== true) bad++;
    }
    let f = null;
    try { f = L.fallbackElite(L.eliteParams(p)); } catch (x) { f = null; }
    if (!f || def.validate(f) !== true || f.elite !== e) fb++;
  }
  t.eq(bad, 0, `${n} items over every level, picture and foil level: all valid`);
  t.eq(fb, 0, 'the fallback construction is valid for every elite setting');
  // params naming another base still give the level's own settings (the ladder's base, the item's pictures and foils)
  const it = def.generate(PX.rng(5), { solid: 0, marks: 0, view: 1, foil: 0, elite: levels[0] });
  t.ok(def.validate(it) === true && it.params.solid === 3 && it.params.marks === 6 && it.params.view === 1 && it.params.foil === 0, 'elite params keep the ladder\'s base whatever the other dims say');
}

/* ---------- 3. shortcut solvers (rule 5) ---------- */

const shareOf = (scores, key, high) => {
  const best = high ? Math.max(...scores) : Math.min(...scores);
  return scores[key] === best ? 1 / scores.filter((x) => x === best).length : 0;
};
// A picture's drawn parts (the generator's projection of corners, its own areas): the marked area in view, the
// silhouette's box area.
function drawn(L, o) {
  const P = L.screenPts(o.solid, o.view), c = L.facing(o.solid, o.view), sh = raysOf(L, o);
  let mark = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  P.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
  o.solid.faces.forEach((F, g) => {
    if (!(c[g] > 0) || !o.marks[g]) return;
    const Q = typeof o.marks[g] === 'object' ? [0, 1, 2].map((i) => P[F[(o.marks[g].h + i) % 4]]) : F.map((i) => P[i]);
    let a = 0;
    Q.forEach((q, i) => { const r = Q[(i + 1) % Q.length]; a += q[0] * r[1] - r[0] * q[1]; });
    mark += Math.abs(a) / 2 * (sh ? sh[g] : 1);
  });
  return { mark, size: (x1 - x0) * (y1 - y0) };
}
// rules whose design value is a third (form.test's tol: markings compared at foil level 0), judged with two standard errors over the level too
const TOL = new Set();
function eliteScores(PX, def, item) {
  const L = def.lib, out = {}, key = item.key;
  for (const [name, x] of Object.entries(formScores(PX, def, item, item.params))) if (!SHORTCUT_EXEMPT.includes(name) && !x.info) { out[name] = x.hit; if (x.tol) TOL.add(name); }
  const meet = item.options.map((o) => meetCount(L, o, true));
  const fh = item.options.map((o) => (meetCount(L, o, false) ? 1 : 0));
  const D = item.options.map((o) => drawn(L, o));
  out['elite: most marks seen meeting'] = shareOf(meet, key, true);
  out['elite: fewest marks seen meeting'] = shareOf(meet, key, false);
  out['elite: a shaded face seen meeting a half-shaded one'] = shareOf(fh, key, true);
  out['elite: the largest marked area drawn'] = shareOf(D.map((d) => d.mark), key, true);
  out['elite: the smallest marked area drawn'] = shareOf(D.map((d) => d.mark), key, false);
  out['elite: the solid drawn largest'] = shareOf(D.map((d) => d.size), key, true);
  out['elite: the solid drawn smallest'] = shareOf(D.map((d) => d.size), key, false);
  return out;
}

function solvers(t, PX, def, cells, levels) {
  const I = PX.engine.elite.info(def), report = [], noise = [];
  let cellsChecked = 0;
  for (const e of levels) {
    t.section(`form: elite level ${e}, shortcut solvers`);
    const level = {}, keys = Object.keys(cells).filter((k) => cells[k].e === e);
    let worstCell = null;
    for (const k of keys) {
      const per = {};
      for (const item of cells[k].items) for (const [name, hit] of Object.entries(eliteScores(PX, def, item))) { (per[name] || (per[name] = [])).push(hit); (level[name] || (level[name] = [])).push(hit); }
      if (cells[k].items.length < MIN_CELL) continue;
      cellsChecked++;
      for (const [name, list] of Object.entries(per)) {
        const acc = list.reduce((a, x) => a + x, 0) / list.length, se = Math.sqrt(Math.max(acc * (1 - acc), 0.01) / list.length);
        if (!worstCell || acc > worstCell.acc) worstCell = { acc, name, cell: `v${cells[k].params.view}f${cells[k].params.foil}` };
        if (acc > CHANCE + BOUND + 2 * se) t.fail(`${k}, ${name}: ${(100 * acc).toFixed(1)} % > ${(100 * (CHANCE + BOUND)).toFixed(0)} % (${list.length} items)`);
        else if (acc > CHANCE + BOUND) noise.push(`${k}, ${name} ${(100 * acc).toFixed(1)} %`);
      }
    }
    let worst = null, over = 0;
    for (const [name, list] of Object.entries(level)) {
      const acc = list.reduce((a, x) => a + x, 0) / list.length, tl = TOL.has(name) ? 2 * Math.sqrt(acc * (1 - acc) / list.length) : 0;
      if (!worst || acc > worst.acc) worst = { name, acc };
      if (acc > CHANCE + BOUND + tl) { over++; t.fail(`level ${e}, ${name}: ${(100 * acc).toFixed(1)} % > chance 25 % + 10${tl ? ' + two standard errors (a third by design)' : ''} (${list.length} items)`); }
    }
    t.eq(over, 0, `level ${e} (${I.levels[e - 1].label}): ${Object.keys(level).length} solvers within chance + 10 points over the level`);
    report.push(`level ${e}: worst ${worst.name} ${(100 * worst.acc).toFixed(1)} %` + (worstCell ? `, worst cell ${worstCell.cell} ${worstCell.name} ${(100 * worstCell.acc).toFixed(1)} %` : ''));
  }
  t.ok(cellsChecked > 0, `${cellsChecked} cells of ≥ ${MIN_CELL} items judged one by one`);
  if (noise.length) console.log(`       form elite cells over the bound by less than two standard errors (sampling noise): ${noise.slice(0, 6).join('; ')}${noise.length > 6 ? ' …' : ''}`);
  console.log('       form elite shortcut solvers (chance 25 %): ' + report.join('; '));
}
