/* EX-08 Orient: generator, validator, scorer and shortcut solvers (ARCHITECTURE.md §5, §12; PLAN.md §3, §12).
   Geometry here is written independently of gen.js (Math.atan2 on the stored positions). */
import { deepDiff } from './run.mjs';
import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';

const CHANCE_MARGIN = 0.10;

// Generation time per item: CPU time (what generation costs; wall time on a shared test machine mostly
// measures its load) and wall time, both as p95 in ms.
function timeP95(fn, n) {
  const cpu = [], wall = [];
  for (let i = 0; i < n; i++) {
    const c0 = process.cpuUsage(), w0 = performance.now();
    fn(i);
    const w1 = performance.now(), c1 = process.cpuUsage(c0);
    wall.push(w1 - w0); cpu.push((c1.user + c1.system) / 1000);
  }
  const p95 = (a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
  return { cpu: p95(cpu), wall: p95(wall) };
}
const norm360 = (a) => ((a % 360) + 360) % 360;
const adiff = (a, b) => { const d = norm360(a - b); return d > 180 ? 360 - d : d; };
const bearing = (dx, dy) => Math.atan2(dx, -dy) * 180 / Math.PI; // clockwise from map up, y down
const pct = (x) => (100 * x).toFixed(0) + ' %';

export async function run(t) {
  const PX = t.PX, X = PX.ex, def = X.get('orient');
  t.section('orient: definition');
  if (!t.ok(def, 'orient is defined')) return;
  const L = def.lib;
  t.eq([def.code, def.version, def.abilities, def.cell, def.role, def.answer], ['EX-08', 1, ['PT'], 'extrinsic-dynamic', 'train', 'angle'], 'code, version, abilities, cell, role, answer');
  t.eq(def.dims.map((d) => [d.key, d.levels]), [['shift', ['0–45°', '45–90°', '90–135°', '135–180°']], ['objects', [5, 7, 9]], ['tolerance', [40, 30, 20]],
    ['view', ['straight down, with a figure', '60° up, with a figure', '45° up', '32° up']]], 'dims: shift bins, objects 5/7/9, tolerance 40/30/20°, then (v1.3) the scene\'s view');
  t.eq([def.variants, def.trainVariants], [['map', 'scene'], ['map']], 'variants map and scene (v1.3; map first, so stored codes keep their items); the scene is an explicit pick for now');
  t.eq(def.format, { map: 'orient:map-point-from-viewpoint', scene: 'orient:scene-point-from-viewpoint' }, 'a format token per look (pooled exports count scene exposure)');
  t.eq([X.ignored(def, { shift: 0, objects: 0, tolerance: 0, view: 2, variant: 'map' }), X.ignored(def, { shift: 0, objects: 0, tolerance: 0, view: 2, variant: 'scene' })], [['view'], []], 'map items ignore the view');
  // the range and every map difficulty as in 1.2 (base − 2.25 + steps), so levels, Path stages and the Daily's aims stay
  t.eq([X.minDifficulty(def), X.maxDifficulty(def)], [-2.25, -2.25 + 0.8 * 3 + 0.3 * 2 + 0.8 * 2], 'the range is 1.2\'s: −2.25 … 2.35');
  let bOff = 0, capOk = true;
  for (const p of X.enumerate(def)) {
    const m = (((-2.25 + 0.8 * p.shift) + 0.3 * p.objects) + 0.8 * p.tolerance);
    if (p.variant === 'map' && X.difficulty(def, p) !== m) bOff++;
    if (p.variant === 'scene' && Math.abs(X.difficulty(def, p) - Math.min(L.B_MAX, m + L.V_OFFSET.scene + L.VIEW_STEP * p.view)) > 1e-12) capOk = false;
  }
  t.eq(bOff, 0, 'every map combination keeps its 1.2 difficulty, whatever its (ignored) view');
  t.ok(capOk, `a scene item: the map's difficulty + ${L.V_OFFSET.scene} + ${L.VIEW_STEP} a view level, capped at the map's hardest (${X.enumerate(def).filter((p) => p.variant === 'scene' && X.difficulty(def, p) === L.B_MAX).length} of 144 capped)`);
  const range = X.maxDifficulty(def) - X.minDifficulty(def);
  t.ok(range >= 4, `difficulty range ≥ 4 logits (${range.toFixed(2)})`);
  t.eq([0, 1, 2].map((k) => def.chance({ shift: 0, objects: 0, tolerance: k })), [80 / 360, 60 / 360, 40 / 360], 'chance = 2 × tolerance / 360');
  t.eq([0, 1, 2].map((k) => def.chance({ shift: 0, objects: 0, tolerance: k, view: 3, variant: 'scene' })), [80 / 360, 60 / 360, 40 / 360], 'the same chance on the scene');
  const g0 = def.chance({ shift: 0, objects: 0, tolerance: 0 }), pB = g0 + (1 - g0 - 0.03) / (1 + Math.exp(X.minDifficulty(def)));
  t.ok(pB > 0.87 && pB < 0.93, `easiest ≈ 90 % for a beginner (${pct(pB)})`);
  const bS = X.difficulty(def, { shift: 0, objects: 0, tolerance: 0, view: 0, variant: 'scene' }), pS = g0 + (1 - g0 - 0.03) / (1 + Math.exp(bS));
  t.ok(pS > 0.85 && pS < 0.92, `the easiest scene item ≈ 88 % for a beginner (${pct(pS)})`);

  // Two pools: ≥ 10,000 map items over the map's 36 combinations (view 0: the others are the same items) and
  // ≥ 10,000 scene items over the scene's 144.
  const mapCombos = X.enumerate(def).filter((p) => p.variant === 'map' && p.view === 0), sceneCombos = X.enumerate(def).filter((p) => p.variant === 'scene');
  const report = [];
  L.stats.fallbacks = 0;
  const mapItems = pool(t, PX, def, 'map', mapCombos, Math.ceil(10000 / mapCombos.length));
  const mapFallbacks = L.stats.fallbacks;
  const sceneItems = pool(t, PX, def, 'scene', sceneCombos, Math.ceil(10000 / sceneCombos.length));
  t.ok(L.stats.fallbacks <= (mapItems.length + sceneItems.length) / 1000, `fallback construction rarely needed (map ${mapFallbacks}, scene ${sceneItems.filter((x) => x.it.fallback).length})`);
  t.eq(mapItems.filter((x) => 'variant' in x.it.params || 'view' in x.it.params || 'scene' in x.it).length, 0, 'map items carry no variant, view or scene (1.2.0\'s items)');
  t.eq(sceneItems.filter((x) => x.it.params.variant !== 'scene' || x.it.params.view !== x.p.view || !x.it.scene).length, 0, 'scene items carry their variant, view and scene');

  // Determinism (both pools).
  const fresh = t.context().PX;
  let same = true, sameFresh = true;
  mapItems.concat(sceneItems).filter((_, i) => i % 25 === 0).forEach(({ p, seed, it }) => {
    if (deepDiff(def.generate(PX.rng(seed), p), it) !== null) same = false;
    if (deepDiff(fresh.ex.get('orient').generate(fresh.rng(seed), p), it) !== null) sameFresh = false;
  });
  t.ok(same, 'generation is deterministic (same seed → same item)');
  t.ok(sameFresh, 'generation is deterministic across contexts');
  let robust = true;
  for (const bad of [undefined, {}, { shift: 7, objects: -1, tolerance: 0.5 }, { variant: 'scene', view: 9 }, { variant: 'nope', view: 2 }]) {
    try { if (def.validate(def.generate(PX.rng(3), bad)) !== true) robust = false; } catch { robust = false; }
  }
  t.ok(robust, 'generate clamps malformed params instead of throwing');
  let fbOk = true, fbFirst = null;
  for (const p of mapCombos) for (let s = 0; s < 4; s++) {
    const v = def.validate(Object.assign(L.fallback(PX.rng(s), L.normParams(p)), { seed: s }));
    if (v !== true) { fbOk = false; fbFirst = fbFirst || `${X.paramsKey(p)}: ${v}`; }
  }
  for (const p of sceneCombos) for (let s = 0; s < 2; s++) {
    const v = def.validate(Object.assign(L.sceneFallback(PX.rng(s), L.normParams(p)), { seed: s }));
    if (v !== true) { fbOk = false; fbFirst = fbFirst || `${X.paramsKey(p)}: ${v}`; }
  }
  t.ok(fbOk, 'the fallback construction is valid at every combination, map and scene' + (fbFirst ? ` (${fbFirst})` : ''));
  L.stats.fallbacks = 0;
  const tm = timeP95((s) => def.generate(PX.rng(7000 + s), { shift: 3, objects: 2, tolerance: 2 }), 500);
  t.ok(tm.cpu < 20, `map generation p95 < 20 ms at the hardest level (CPU ${tm.cpu.toFixed(2)} ms, wall ${tm.wall.toFixed(2)} ms)`);
  report.push(`map p95 ${tm.cpu.toFixed(2)} ms CPU`);
  for (const p of [{ shift: 3, objects: 2, tolerance: 2, view: 3, variant: 'scene' }, { shift: 3, objects: 2, tolerance: 2, view: 0, variant: 'scene' }, { shift: 1, objects: 2, tolerance: 2, view: 1, variant: 'scene' }]) {
    const ts = timeP95((s) => def.generate(PX.rng(7100 + s), p), 300);
    t.ok(ts.cpu < 20, `scene generation p95 < 20 ms at ${X.paramsKey(p)} (CPU ${ts.cpu.toFixed(2)} ms, wall ${ts.wall.toFixed(2)} ms)`);
    report.push(`scene view ${p.view} p95 ${ts.cpu.toFixed(2)} ms`);
  }

  rejectsBroken(t, def, L, mapItems.find((x) => x.p.objects === 2).it);
  sceneChecks(t, PX, def, L, sceneItems, mapItems, report);
  shortcuts(t, def, 'map', mapItems, report, (x) => x.p.shift + '/' + x.p.tolerance);
  shortcuts(t, def, 'scene', sceneItems, report, (x) => x.p.view + '/' + x.p.shift + '/' + x.p.tolerance);
  checkLearn(t, PX, def, 'orient', (it) => (it.key < 180 ? 'right' : 'left'));
  console.log('       EX-08 orient: ' + mapItems.length + ' map and ' + sceneItems.length + ' scene items; ' + report.join('; '));
}

// ≥ n items per combination of one variant, with the checks every item gets: validate, the key scores right and
// nothing else does, JSON, and the geometry recomputed here (Math.atan2 on the stored positions).
function pool(t, PX, def, name, combos, per) {
  const X = PX.ex, items = [];
  t.section(`orient: ${name} items (${combos.length} combinations × ${per})`);
  let thrown = 0, invalid = 0, firstInvalid = null, keyWrong = 0, edgeWrong = 0, overRight = 0, junkRight = 0, notJson = 0, geoBad = 0, firstGeo = null;
  for (const p of combos) {
    const code = X.paramsCode(def, p);
    for (let s = 0; s < per; s++) {
      const seed = PX.rng.hash('orient-test', code, s);
      let it;
      try { it = def.generate(PX.rng(seed), p); } catch (e) { thrown++; continue; }
      const v = def.validate(it);
      if (v !== true) { invalid++; firstInvalid = firstInvalid || `${X.paramsKey(p)} seed ${seed}: ${v}`; continue; }
      if (deepDiff(JSON.parse(JSON.stringify(it)), it) !== null) notJson++;
      const tol = it.tolerance, k = it.key, sc = def.score(it, k);
      if (!sc.correct || sc.value !== 0) keyWrong++;
      if (!def.score(it, k + 360).correct || !def.score(it, k - 720).correct) keyWrong++; // wrap-around
      if (!def.score(it, k + tol).correct || !def.score(it, k - tol).correct) edgeWrong++;
      for (const off of [tol + 5, -(tol + 5), tol + 0.5, 180]) {
        const r = def.score(it, k + off);
        if (r.correct || Math.abs(r.value - adiff(k + off, k)) > 0.011) overRight++;
      }
      if ([NaN, Infinity, null, undefined, '90', [k]].some((x) => def.score(it, x).correct)) junkRight++;
      const A = it.objects[it.at], B = it.objects[it.facing], C = it.objects[it.target];
      const h = bearing(B.x - A.x, B.y - A.y), key = norm360(bearing(C.x - A.x, C.y - A.y) - h);
      const lo = 45 * p.shift, okGeo = adiff(key, k) < 0.02 && Math.abs(h) >= lo - 0.01 && Math.abs(h) <= lo + 45.01
        && adiff(key, 0) >= 20 && adiff(key, 180) >= 20 && new Set([it.at, it.facing, it.target]).size === 3
        && it.objects.every((o, i) => o.x >= 8 && o.x <= 92 && o.y >= 8 && o.y <= 92 && it.objects.every((q, j) => i === j || Math.hypot(o.x - q.x, o.y - q.y) >= 14.8))
        && new Set(it.objects.map((o) => o.id)).size === it.objects.length && new Set(it.objects.map((o) => o.name)).size === it.objects.length
        && it.text.includes(A.name) && it.text.includes(B.name) && it.text.includes(C.name);
      if (!okGeo) { geoBad++; firstGeo = firstGeo || `${X.paramsKey(p)} seed ${seed}`; }
      items.push({ p, seed, it, h, key });
    }
  }
  t.ok(items.length + invalid + thrown >= 10000, `at least 10 000 ${name} items over all ${combos.length} combinations (${items.length + invalid + thrown})`);
  t.eq(thrown, 0, 'generate never throws');
  t.ok(invalid === 0, 'validate passes on every item' + (firstInvalid ? ` (${invalid}; first: ${firstInvalid})` : ''));
  t.eq(keyWrong, 0, 'the key scores right with value 0 (also ± 360°)');
  t.eq(edgeWrong, 0, 'key ± tolerance scores right');
  t.eq(overRight, 0, 'key ± (tolerance + 5°), ± (tolerance + 0.5°) and the opposite direction score wrong, value = the error');
  t.eq(junkRight, 0, 'non-numeric responses score wrong');
  t.eq(notJson, 0, 'items survive a JSON round trip unchanged');
  t.ok(geoBad === 0, 'independent geometry agrees: key, shift bin, never collinear, in the map, spaced, distinct, named in the text' + (firstGeo ? ` (first bad: ${firstGeo})` : ''));
  // The key is spread over the allowed directions: each 35° sector of [20, 160] ∪ [200, 340] gets about 1/8.
  const sectors = new Array(8).fill(0);
  items.forEach(({ key }) => { const u = key < 180 ? key - 20 : key - 200 + 140; sectors[Math.min(7, Math.floor(u / 35))]++; });
  t.ok(sectors.every((c) => Math.abs(c / items.length - 1 / 8) < 0.02), `answers spread evenly over the allowed directions (${sectors.map((c) => pct(c / items.length)).join(' ')})`);
  const rightTurns = items.filter((x) => x.h > 0).length / items.length;
  t.ok(Math.abs(rightTurns - 0.5) < 0.03, `heading left or right of the board's up ≈ 50 % (${pct(rightTurns)})`);
  const atFirst = items.filter((x) => x.it.at === 0).length / items.length, meanN = items.reduce((s, x) => s + 1 / x.it.objects.length, 0) / items.length;
  t.ok(Math.abs(atFirst - meanN) < 0.02, 'A is not always the first object');
  return items;
}

function rejectsBroken(t, def, L, base) {
  t.section('orient: validate rejects broken items');
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const rejects = (what, it, pattern) => {
    const v = def.validate(it);
    t.ok(typeof v === 'string' && (!pattern || pattern.test(v)), `validate rejects: ${what}` + (typeof v === 'string' ? (pattern && !pattern.test(v) ? ` (said: ${v})` : '') : ' (it passed)'));
  };
  let m = clone(base); m.key = norm360(m.key + 30); rejects('a key that does not match the map', m, /key/);
  m = clone(base); m.facing = m.at; rejects('A and B the same object', m, /different/);
  m = clone(base); m.objects[3].x = m.objects[4].x + 3; m.objects[3].y = m.objects[4].y; rejects('two objects too close', m, /close/);
  m = clone(base); m.objects[m.target].x = 99; rejects('an object outside the map', m, /outside/);
  m = clone(base); m.objects[1].id = m.objects[0].id; rejects('two objects with the same glyph', m, /glyph/);
  m = clone(base); m.params.shift = (m.params.shift + 2) % 4; rejects('a shift outside its bin', m, /bin/);
  m = clone(base); m.tolerance = 25; rejects('a tolerance that does not match the level', m, /tolerance/);
  m = clone(base); m.params.variant = 'map'; rejects('a map item with a variant (1.2.0\'s items carry none)', m, /variant/);
  { // A hand-made map that is valid except that C is 5° off straight behind (A, B, C nearly collinear).
    const objs = [{ x: 50, y: 50 }, { x: 50, y: 20 }, { x: 52.2, y: 74.9 }, { x: 20, y: 20 }, { x: 80, y: 80 }]
      .map((q, i) => Object.assign({ id: L.GLYPHS[i].id, name: L.GLYPHS[i].name }, q));
    const h = bearing(0, -30), tb = bearing(2.2, 24.9);
    const hand = { ex: 'orient', seed: 1, params: { shift: 0, objects: 0, tolerance: 0 }, key: Math.round(norm360(tb - h) * 100) / 100, tolerance: 40,
      map: { w: 100, h: 100, margin: 8 }, objects: objs, at: 0, facing: 1, target: 2, heading: h, shift: Math.abs(h), targetBearing: Math.round(norm360(tb) * 100) / 100, text: '' };
    rejects('a target 5° from straight behind (A, B, C nearly collinear)', hand, /collinear/);
    const ok = clone(hand), tb2 = bearing(25, 0); // the same map with C moved to the right: valid
    ok.objects[2].x = 75; ok.objects[2].y = 50; ok.key = Math.round(norm360(tb2 - h) * 100) / 100; ok.targetBearing = Math.round(norm360(tb2) * 100) / 100;
    t.eq(def.validate(ok), true, 'the same hand-made map with C to the right of A passes');
  }
}

// The test's own camera (Math.sin/cos, written apart from gen.js's): a scene item's camera looks up the board
// (bearing 0) at its centre; plate x = cx + k·xc/zc, plate y = cy − k·yc/zc.
function myProject(cam, x, y, z) {
  const e = cam.elev * Math.PI / 180, s = Math.sin(e), c = Math.cos(e);
  const P = [0, cam.dist * s, cam.dist * c], d = [x - P[0], y - P[1], z - P[2]];
  const xc = d[0], yc = d[1] * c - d[2] * s, zc = -d[1] * s - d[2] * c;
  return [cam.cx + cam.k * xc / zc, cam.cy - cam.k * yc / zc, zc];
}
const ground = (cam, o) => myProject(cam, o.x - 50, 0, o.y - 50);
function screenAngle(a, b, c) { // clockwise on the screen (y down) from a→b to a→c
  const bx = b[0] - a[0], by = b[1] - a[1], cx = c[0] - a[0], cy = c[1] - a[1];
  return norm360(Math.atan2(bx * cy - by * cx, bx * cx + by * cy) * 180 / Math.PI);
}

function sceneChecks(t, PX, def, L, items, mapItems, report) {
  t.section('orient: the scene, from the projection');
  // the models: every part convex, its faces planar and facing out (checked placed at a corner and turned)
  let notConvex = 0, notPlanar = 0;
  for (const id of [...Object.keys(L.MODELS), null]) {
    const pl = L.placed(id, 12.5, -31, 37);
    for (const sol of pl.parts) {
      for (const pq of sol.planes) for (const v of sol.vs) if (pq.n[0] * v[0] + pq.n[1] * v[1] + pq.n[2] * v[2] > pq.d + 1e-6) notConvex++;
      for (const f of sol.faces) for (const v of f.vs) if (Math.abs(f.n[0] * v[0] + f.n[1] * v[1] + f.n[2] * v[2] - (f.n[0] * f.vs[0][0] + f.n[1] * f.vs[0][1] + f.n[2] * f.vs[0][2])) > 1e-6) notPlanar++;
    }
  }
  t.eq([notConvex, notPlanar], [0, 0], 'every landmark (and the figure) is built of convex parts with planar faces');
  t.ok(Object.keys(L.MODELS).length === 12 && L.GLYPHS.every((g) => L.MODELS[g.id]), 'a model for each of the twelve landmarks');
  // the stored camera, the plate and the figure per view
  let camBad = 0, figBad = 0, projBad = 0, flatBad = 0, downBad = 0, inPlate = 0, maxProj = 0;
  for (const { p, it } of items) {
    const sc = it.scene, F = L.viewFit(p.view);
    if (sc.elev !== L.VIEWS[p.view].elev || sc.cam.k !== F.cam.k || sc.plate.h !== F.h || sc.plate.w !== 320) camBad++;
    const A = it.objects[it.at], B = it.objects[it.facing], C = it.objects[it.target];
    if (L.VIEWS[p.view].figure ? !(sc.figure && sc.figure.x === A.x && sc.figure.y === A.y && adiff(sc.figure.heading, bearing(B.x - A.x, B.y - A.y)) <= 1) : sc.figure !== null) figBad++;
    const cam = sc.cam, c = L.camFrame(cam);
    for (const o of [A, B, C]) {
      const mine = ground(cam, o), theirs = L.project(c, L.worldOf(o.x, o.y)), d = Math.hypot(mine[0] - theirs[0], mine[1] - theirs[1]);
      maxProj = Math.max(maxProj, d);
      if (d > 1e-6) projBad++;
      if (mine[0] < 0 || mine[0] > sc.plate.w || mine[1] < 0 || mine[1] > sc.plate.h) inPlate++;
    }
    const flat = screenAngle(ground(cam, A), ground(cam, B), ground(cam, C));
    if (adiff(flat, sc.flat) > 0.05) flatBad++;
    if (p.view === 0 && adiff(flat, it.key) > 0.05) downBad++;
  }
  t.eq(camBad, 0, 'each scene item\'s camera and plate are its view\'s (320 wide; ' + [0, 1, 2, 3].map((v) => L.viewFit(v).h).join(', ') + ' high)');
  t.eq(figBad, 0, 'straight down and at 60° a figure stands at A facing B (within 1°); at 45° and 32° none');
  // the figure as drawn: its arrow's head (the solids drawList draws), projected by this test's own camera, points
  // from A along the screen line to B, and lies wholly ahead of the figure's foot (fresh-player run, 10 Dec)
  let arrowBad = 0, arrowWorst = 0, arrowFirst = null;
  for (const { p, it } of items) {
    const sc = it.scene;
    if (!sc.figure) continue;
    const W = L.worldOf(sc.figure.x, sc.figure.y), parts = L.placed(null, W[0], W[2], sc.figure.heading).parts;
    const head = parts[1].vs.slice(0, 3).map((v) => myProject(sc.cam, v[0], v[1], v[2])), shaft = parts[0].vs.slice(0, 4).map((v) => myProject(sc.cam, v[0], v[1], v[2]));
    const A = ground(sc.cam, it.objects[it.at]), B = ground(sc.cam, it.objects[it.facing]);
    const toB = Math.atan2(B[0] - A[0], -(B[1] - A[1])) * 180 / Math.PI;
    const tip = head.reduce((m, q) => (Math.hypot(q[0] - A[0], q[1] - A[1]) > Math.hypot(m[0] - A[0], m[1] - A[1]) ? q : m));
    const near = shaft.slice().sort((q, r) => Math.hypot(q[0] - A[0], q[1] - A[1]) - Math.hypot(r[0] - A[0], r[1] - A[1])).slice(0, 2);
    const back = [(near[0][0] + near[1][0]) / 2, (near[0][1] + near[1][1]) / 2]; // the middle of the shaft's back edge
    const dir = Math.atan2(tip[0] - back[0], -(tip[1] - back[1])) * 180 / Math.PI, err = adiff(dir, toB);
    const ahead = [...head, ...shaft].every((q) => (q[0] - A[0]) * (B[0] - A[0]) + (q[1] - A[1]) * (B[1] - A[1]) > 0);
    arrowWorst = Math.max(arrowWorst, err);
    if (err > 2 || !ahead) { arrowBad++; arrowFirst = arrowFirst || `view ${p.view} seed ${it.seed}: ${err.toFixed(1)}°`; }
  }
  t.eq(arrowBad, 0, `the figure's arrow, as drawn, points along the screen line from A to B (within 2°; largest ${arrowWorst.toFixed(2)}°) and lies wholly ahead of A` + (arrowFirst ? ` (first bad: ${arrowFirst})` : ''));
  t.eq(projBad, 0, `the projection is the camera's own (this test's, from Math.sin and Math.cos: largest difference ${maxProj.toExponential(1)} plate units)`);
  t.eq(inPlate, 0, 'A, B and C stand inside the plate');
  t.eq(flatBad, 0, 'the stored flat reading is the angle at A between the screen lines to B and C');
  t.eq(downBad, 0, 'straight down the flat reading is the key (the board seen as a map)');
  // landmarks' places: A's beside the figure, on the side away from C
  let sideBad = 0;
  for (const { p, it } of items) {
    if (!L.VIEWS[p.view].figure) { if (it.scene.models.some((m, i) => m.x !== it.objects[i].x || m.y !== it.objects[i].y)) sideBad++; continue; }
    const A = it.objects[it.at], m = it.scene.models[it.at], cross = (it.objects[it.facing].x - A.x) * (m.y - A.y) - (it.objects[it.facing].y - A.y) * (m.x - A.x);
    const cRight = it.key < 180, mRight = cross > 0;
    if (cRight === mRight || Math.abs(Math.hypot(m.x - A.x, m.y - A.y) - (L.FOOT_R[A.id] + L.FIG_GAP)) > 0.02) sideBad++;
  }
  t.eq(sideBad, 0, 'with the figure, A\'s landmark stands beside it on the side away from C; without, every landmark at its object');
  // visibility and sizes, recomputed with rays
  let visLow = 0, minVis = 1, sizeLow = 0, minSize = Infinity, painter = 0;
  const sizeBy = [Infinity, Infinity, Infinity, Infinity];
  for (const { p, it } of items.filter((_, i) => i % 3 === 0)) {
    const c = L.camFrame(it.scene.cam), stand = L.standing(it, it.scene), list = L.screenSolids(c, stand);
    [it.at, it.facing, it.target].concat(it.scene.figure ? [list.length - 1] : []).forEach((o) => { const v = L.visible(c, list, o); minVis = Math.min(minVis, v); if (v < L.VIS_MIN) visLow++; });
    list.forEach((l) => { if (l.o < 0) return; const hh = l.box.y1 - l.box.y0; minSize = Math.min(minSize, hh); sizeBy[p.view] = Math.min(sizeBy[p.view], hh); if (hh < L.SIZE_MIN) sizeLow++; });
    painter += L.painterErrors(c, list, stand);
  }
  t.eq(visLow, 0, `A, B, C and the figure at least ${100 * L.VIS_MIN} % visible (rays; least ${pct(minVis)})`);
  t.eq(sizeLow, 0, `every landmark at least ${L.SIZE_MIN} units tall on the 320-unit plate (least by view: ${sizeBy.map((x) => x.toFixed(1)).join(', ')})`);
  t.eq(painter, 0, 'the painter\'s order agrees with the rays wherever two landmarks overlap');
  // name tags: inside the plate, apart, three of them
  let tagBad = 0;
  for (const { it } of items) {
    const g = it.scene.tags, pw = it.scene.plate.w, ph = it.scene.plate.h;
    if (!Array.isArray(g) || g.length !== 3 || g.map((x) => x.o).join() !== [it.at, it.facing, it.target].join()) { tagBad++; continue; }
    if (g.some((a) => a.x < 0 || a.y < 0 || a.x + a.w > pw || a.y + a.h > ph)) tagBad++;
    if (g.some((a, i) => g.some((b, j) => j > i && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h))) tagBad++;
  }
  t.eq(tagBad, 0, 'the name tags of A, B and C sit inside the plate and apart');
  // drawing: the list the view draws has the board, every landmark and the figure
  const ex = items.find((x) => x.p.view === 1).it, dl = L.drawList(ex, ex.scene, ex.scene.cam);
  t.ok(dl.some((d) => d.cls === 'b-top') && ex.objects.every((_, i) => dl.some((d) => d.o === i)) && dl.some((d) => d.o === -1) && dl.filter((d) => d.line).length === 18,
    `the drawing holds the board, its 18 grid lines, every landmark and the figure (${dl.length} shapes)`);
  // the same layout as the map item of the same seed and settings, where the first layout passes
  const bySeed = new Map(mapItems.map((x) => [x.seed, x.it]));
  let shared = 0, pairs = 0;
  for (const { p, it } of items.filter((x) => x.p.view === 0)) {
    const m = def.generate(PX.rng(it.seed), { shift: p.shift, objects: p.objects, tolerance: p.tolerance });
    pairs++;
    if (m.objects.every((o, i) => o.x === it.objects[i].x && o.y === it.objects[i].y) && m.key === it.key) shared++;
    void bySeed;
  }
  report.push(`scene items straight down with the map item's layout ${pct(shared / pairs)}`);

  t.section('orient: the scene\'s error models (note §4.5)');
  // the flat reading per view and tolerance: within the tolerance (straight down always: it is the key)
  const rows = [];
  for (let v = 0; v < 4; v++) {
    const cells = [0, 1, 2].map((tl) => { const l = items.filter((x) => x.p.view === v && x.p.tolerance === tl); return l.filter((x) => adiff(x.it.scene.flat, x.it.key) <= x.it.tolerance).length / l.length; });
    rows.push(`${L.VIEWS[v].elev}°: ${cells.map(pct).join(' / ')}`);
    if (v === 3) t.ok(cells[2] <= 0.55, `at 32° with 20° tolerance the flat reading lands within the tolerance on about half the items or fewer (${pct(cells[2])})`);
    if (v >= 2) {
      const errs = items.filter((x) => x.p.view === v).map((x) => adiff(x.it.scene.flat, x.it.key)).sort((a, b) => a - b);
      rows.push(`median miss ${errs[errs.length >> 1].toFixed(1)}°, largest ${errs[errs.length - 1].toFixed(1)}°`);
    }
  }
  report.push('[info] flat reading within the tolerance at 40/30/20° by view: ' + rows.join('; '));
  // screen depth for front and behind: "C is behind me when it is farther from the camera than A"
  const fb = [0, 1, 2, 3].map((sh) => {
    const l = items.filter((x) => x.p.view >= 1 && x.p.shift === sh);
    return l.filter((x) => { const c = x.it.scene.cam, za = ground(c, x.it.objects[x.it.at])[2], zc = ground(c, x.it.objects[x.it.target])[2], k = x.it.key; return (zc > za) === (k > 90 && k < 270); }).length / l.length;
  });
  const fbAll = items.filter((x) => x.p.view >= 1).filter((x) => { const c = x.it.scene.cam; return (ground(c, x.it.objects[x.it.target])[2] > ground(c, x.it.objects[x.it.at])[2]) === (x.it.key > 90 && x.it.key < 270); }).length / items.filter((x) => x.p.view >= 1).length;
  t.ok(Math.abs(fbAll - 0.5) < 0.1, `"farther from the camera means behind me" decides front or behind about half the time over the pool (${pct(fbAll)}; by shift bin ${fb.map(pct).join(' ')}: it holds only when you face the camera)`);
}

// The shortcut solvers of one pool, per cell (the key function), bounded at chance + 10.
function shortcuts(t, def, name, items, report, cellOf) {
  t.section(`orient: shortcut solvers (${name})`);
  const solvers = {
    'egocentric (C as drawn on the map)': ({ it }) => bearing(it.objects[it.target].x - it.objects[it.at].x, it.objects[it.target].y - it.objects[it.at].y),
    'straight ahead': () => 0,
    'straight behind': () => 180,
  };
  if (name === 'scene') solvers['screen egocentric (C from A on the screen, its top as ahead)'] = ({ it }) => screenEgo(it);
  for (const [sname, fn] of Object.entries(solvers)) {
    let worst = -1, worstCell = '';
    const cells = {};
    for (const x of items) {
      const k = cellOf(x), c = (cells[k] = cells[k] || { n: 0, hit: 0, chance: def.chance(x.p) });
      c.n++;
      if (def.score(x.it, fn(x)).correct) c.hit++;
    }
    for (const [k, c] of Object.entries(cells)) if (c.hit / c.n - c.chance > worst) { worst = c.hit / c.n - c.chance; worstCell = `${k} ${pct(c.hit / c.n)} vs chance ${pct(c.chance)}`; }
    const pooled = items.filter((x) => def.score(x.it, fn(x)).correct).length / items.length;
    t.ok(worst <= CHANCE_MARGIN, `${sname}: ≤ chance + 10 points in every ${name === 'scene' ? 'view × ' : ''}shift × tolerance cell` + (worstCell ? ` (worst: ${worstCell})` : ''));
    report.push(`${name} ${sname} ${pct(pooled)}`);
  }
  let bestConst = 0;
  for (let a = 0; a < 360; a += 5) {
    const hit = items.filter((x) => def.score(x.it, a).correct).length / items.length;
    if (hit > bestConst) bestConst = hit;
  }
  const meanChance = items.reduce((s, x) => s + def.chance(x.p), 0) / items.length;
  t.ok(bestConst <= meanChance + CHANCE_MARGIN, `${name}: the best fixed answer: ${pct(bestConst)} ≤ chance + 10 (${pct(meanChance)})`);
  const side = [0, 1, 2].map((ti) => { const l = items.filter((x) => x.p.tolerance === ti); return pct(l.filter((x) => def.score(x.it, x.key < 180 ? 90 : 270).correct).length / l.length); });
  report.push(`[info] ${name} side only, answered ±90°: ${side.join(' ')} at tolerance 40/30/20`);
}
// The direction of C from A on the screen, clockwise from the screen's up (the camera's own picture taken as ahead).
function screenEgo(it) {
  if (!it.scene) return bearing(it.objects[it.target].x - it.objects[it.at].x, it.objects[it.target].y - it.objects[it.at].y);
  const a = ground(it.scene.cam, it.objects[it.at]), c = ground(it.scene.cam, it.objects[it.target]);
  return norm360(Math.atan2(c[0] - a[0], -(c[1] - a[1])) * 180 / Math.PI);
}

/* ---------- learn data (js/ex/orient/learn.js): shape, valid params, demo kinds, captions the view uses ---------- */

// Caption keys the view asks for: string literals that start the first argument of cap(…) or follow
// a ? or : inside it (cap(ok ? 'a' : 'b', …)).
function viewCaptionKeys(id) {
  let src = '';
  try { src = readFileSync(new URL('../../js/ex/' + id + '/view.js', import.meta.url), 'utf8'); } catch (e) { return null; }
  const keys = new Set();
  for (const m of src.matchAll(/\bcap\(([^{})]*)[{)]/g)) for (const k of m[1].matchAll(/(?:^|\?|:)\s*'(\w+)'/g)) keys.add(k[1]);
  return [...keys];
}

function checkLearn(t, PX, def, id, kindOf) {
  t.section(id + ': learn');
  const L = PX.ex.learn(id);
  if (!t.ok(L && typeof L === 'object', 'learn data is registered')) return;
  t.ok(typeof L.goal === 'string' && L.goal.length > 10 && L.goal.length <= 120, 'a one-line goal');
  if (def.variants) t.ok(L.goals && def.variants.every((v) => typeof L.goals[v] === 'string'), 'a goal per variant');
  t.ok(Array.isArray(L.parts) && L.parts.length >= 2 && L.parts.every((p) => p.id && p.label && p.text), 'labelled parts');
  const valid = (p) => PX.ex.validParams(def, p) === true;
  t.ok(Array.isArray(L.demo) && L.demo.length >= 1 && L.demo.every((d) => valid(d.params) && Number.isInteger(d.seed) && d.kind), 'demo items with valid params, seeds and kinds');
  t.ok(L.demo.every((d) => PX.ex.difficulty(def, d.params) <= PX.ex.minDifficulty(def) + 0.61), 'demos are at the easiest levels');
  for (const d of L.demo) {
    const item = def.generate(PX.rng(d.seed), d.params);
    t.eq(kindOf(item), d.kind, `demo seed ${d.seed} gives a ${d.kind} item`);
    t.ok(!item.fallback && def.validate(item) === true, `demo seed ${d.seed} is a regular, valid item`);
  }
  // v1.3: entries { params, forVariant } make a variant's own Try (play.js practiceFor); the rest make every other Try
  const entries = (L.practice || []).map((x) => (x && x.params ? x : { params: x })), common = entries.filter((x) => typeof x.forVariant !== 'string');
  t.ok(common.length >= 3 && common.length <= 5 && common.every((x) => valid(x.params)), '3–5 practice params');
  t.ok(PX.ex.difficulty(def, common[0].params) <= PX.ex.minDifficulty(def) + 1e-9, 'practice starts at the easiest level');
  for (const v of def.variants || []) {
    const own = entries.filter((x) => x.forVariant === v);
    if (!own.length) continue;
    const tipIds = (L.tips || []).map((x) => x.id);
    t.ok(own.length >= 3 && own.length <= 5 && own.every((x) => valid(x.params) && x.params.variant === v && (!x.tip || tipIds.includes(x.tip))), `${v}: 3–5 Try entries of its own, its variant, with known tips`);
    t.ok(own.every((x, i) => i === 0 || PX.ex.difficulty(def, x.params) >= PX.ex.difficulty(def, own[i - 1].params)), `${v}: its Try goes from easier to harder`);
  }
  t.ok(Array.isArray(L.tips) && L.tips.length >= 3, 'just-in-time tips');
  for (const tip of L.tips || []) {
    const tr = tip.when || {};
    const dimOk = !tr.dim || def.dims.some((d) => d.key === tr.dim && (tr.levels || []).every((l) => l >= 0 && l < d.levels.length));
    const varOk = !tr.variant || (def.variants || []).indexOf(tr.variant) >= 0;
    t.ok(tip.id && tip.text && dimOk && varOk && (tr.dim || tr.variant), `tip ${tip.id} has a valid trigger`);
  }
  t.eq((L.strategies || []).map((s) => s.id), ['imagery', 'analytic', 'switch'], 'strategy cards: imagery, analytic, when to switch');
  t.ok((L.strategies || []).every((s) => s.title && s.text && Array.isArray(s.steps) && s.steps.length >= 2 && s.when), 'every card has a title, a text, steps and when to use it');
  t.ok(typeof L.bridge === 'string' && /has not been shown to improve/.test(L.bridge), 'the "where it is used" card carries its limitation line');
  const all = JSON.stringify(L).toLowerCase();
  t.ok(!/\biq\b|smarter|intelligence|brain age|mastered|genius/.test(all), 'no IQ, intelligence or "mastered" claims (CLAUDE.md rules 2 and 12)');
  const keys = viewCaptionKeys(id);
  if (keys) {
    const missing = keys.filter((k) => !(L.captions && typeof L.captions[k] === 'string' && L.captions[k].length));
    t.ok(keys.length > 5 && missing.length === 0, `every caption the view uses exists (${keys.length} keys${missing.length ? '; missing ' + missing.join(', ') : ''})`);
  }
}

/* v1.2 wave 2 (W2-progress): per-item shortcut scores for tests/node/shortcut-levels.test.mjs (the three
   solvers of 'orient: shortcut solvers' above, per item) */
export function shortcutScores(PX, def, it, params) {
  const chance = def.chance(params || it.params || {}), hit = (a) => ({ hit: def.score(it, a).correct ? 1 : 0, chance });
  const ego = bearing(it.objects[it.target].x - it.objects[it.at].x, it.objects[it.target].y - it.objects[it.at].y);
  // v1.3: the scene's screen version of the egocentric answer (a map's screen is the map) and the flat reading,
  // reported only: straight down it is the key itself (the analytic card's way), tilted an error to undo
  const out = { 'egocentric (C as drawn on the map)': hit(ego), 'straight ahead': hit(0), 'straight behind': hit(180), 'screen egocentric': hit(screenEgo(it)) };
  if (it.scene) out['flat reading'] = Object.assign(hit(it.scene.flat), { info: true });
  return out;
}
export const SHORTCUT_EXEMPT = [];
