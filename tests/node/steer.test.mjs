/* EX-21 Steer (experimental): generator, validator, scorer, shortcut answers, learn data and the engine's lists
   (ARCHITECTURE.md §5, §12; EXERCISE-GUIDE.md §8; design docs/research/v1.2/N1-reckon.md §4.3, §6 #9 and #14).
   The geometry is re-derived here with Math.sin/cos/hypot (the generator uses Homing's polynomial maths).
   Shortcut answers (CLAUDE.md rule 5): the answer that uses nothing of the flag, one fixed stop for every item, stays
   within chance + 10 at every level (two-fold cross-validated over a grid of stops, and per item at three stops for
   tests/node/shortcut-levels.test.mjs). Answers that use half of the flag are reported, not bounded, as Reckon's
   turn-only answers are: they integrate the way walked (straight ahead to the true distance; the true bearing to one
   distance for every flag), as does counting seconds at the mean top speed with the flag's distance known exactly
   (the top speed changes from item to item, N1 §6 #9). */
import { deepDiff } from './run.mjs';
import { readFileSync } from 'node:fs';

const FILES = ['js/core/px.js', 'js/core/util.js', 'js/core/rng.js', 'js/core/bus.js', 'js/ex/registry.js',
  'js/ex/homing/gen.js', 'js/ex/reckon/gen.js', 'js/ex/reckon/learn.js', 'js/ex/steer/gen.js', 'js/ex/steer/learn.js'];
const TOL = [0.25, 0.2, 0.15, 0.1], DENS = [0.6, 0.3, 0.15];
const rad = (d) => d * Math.PI / 180;
const at = (a, r) => ({ x: r * Math.sin(rad(a)), z: r * Math.cos(rad(a)) });
const pct = (x) => (100 * x).toFixed(0) + ' %';
const chanceOf = (tau) => 2 * Math.asin(tau) * 180 / Math.PI / 360;
const MEAN_V = (2.4 - 1.2) / Math.log(2);

function timeP95(fn, n) {
  const cpu = [];
  for (let i = 0; i < n; i++) { const c0 = process.cpuUsage(); fn(i); const c1 = process.cpuUsage(c0); cpu.push((c1.user + c1.system) / 1000); }
  return cpu.sort((x, y) => x - y)[Math.floor(n * 0.95)];
}

/* Per-item shortcut scores for tests/node/shortcut-levels.test.mjs: three fixed stops straight ahead (bounded), and
   the half-flag answers as information. */
export function shortcutScores(PX, def, it, params) {
  const chance = def.chance(params || it.params || {}), hit = (q, info) => ({ hit: def.score(it, q).correct ? 1 : 0, chance, info: !!info });
  return {
    'fixed stop 3 m ahead': hit(at(0, 3)), 'fixed stop 4 m ahead': hit(at(0, 4)), 'fixed stop 5 m ahead': hit(at(0, 5)),
    'straight ahead, true distance': hit(at(0, it.distance), true), 'true bearing, 4 m': hit(at(it.target.b, 4), true),
  };
}
export const SHORTCUT_EXEMPT = [];

export async function run(t) {
  const PX = t.context({ files: FILES }).PX, X = PX.ex, def = X.get('steer');
  t.section('steer: definition');
  if (!t.ok(def, 'steer is defined')) return;
  const L = def.lib;
  t.eq([def.code, def.version, def.abilities, def.cell, def.role, def.answer, def.perDisplay, def.experimental, def.bet, def.format, def.requires],
    ['EX-21', 1, ['NAV'], 'extrinsic-dynamic', 'train', 'position', true, true, 'calibrate', 'steer:flag-steer-stop', ['reckon']],
    'code, version, abilities, cell, role, answer, perDisplay (as Reckon and Homing), experimental, the calibrate bet, its format, requires Reckon');
  t.ok(/experimental/i.test(def.name) && def.short === 'Steer' && !def.variants && !def.pat && !def.layers, 'named "Steer (experimental)", short "Steer"; no variants, not a PAT format, no add-on layers');
  t.eq(def.dims.map((d) => [d.key, d.levels.length, d.step]), [['ground', 3, 0.3], ['tolerance', 4, 0.9]], 'dims: ground (3 levels, 0.3 each), tolerance (4 levels, 0.9 each)');
  t.eq([L.TOL, L.GROUNDS.map((g) => g.density), L.STEER], [TOL, DENS, { d: [2, 8], b: 30, ms: 1000, v: [1.2, 2.4], w: 60, tau: 0.3, dead: 0.1 }],
    'τ 0.25, 0.2, 0.15, 0.1; dots 0.6, 0.3, 0.15 per m²; the flag 2–8 m within ±30°, 1 s; top speed 1.2–2.4 m/s; 60°/s; lag 0.3 s; dead zone 10 %');
  t.eq(def.dims[1].levels, ['within 25 % of the flag\'s distance', 'within 20 % of the flag\'s distance', 'within 15 % of the flag\'s distance', 'within 10 % of the flag\'s distance'], 'the tolerance levels\' words carry the code\'s numbers');
  t.eq(X.count(def), 12, '12 combinations');
  t.near(def.base, -2.45, 1e-9, 'base −2.45');
  const rg = { min: X.minDifficulty(def), max: X.maxDifficulty(def) };
  t.near(rg.max - rg.min, 3.3, 1e-9, 'a range of 3.3 logits (DECISIONS: no honest third dim)');
  const g0 = def.chance({ ground: 0, tolerance: 0 }), p0 = g0 + (1 - g0 - 0.03) / (1 + Math.exp(def.base));
  t.ok(Math.abs(p0 - 0.9) < 0.005, `about 90 % right at θ = 0 on the easiest cell (${(100 * p0).toFixed(1)} %, chance ${(100 * g0).toFixed(1)} %)`);
  t.ok(TOL.every((tau, i) => Math.abs(def.chance({ tolerance: i, ground: i % 3 }) - chanceOf(tau)) < 1e-9), 'chance 2·asin(τ)/360 at every tolerance');
  const est = def.estMs({});
  t.ok(est > 5000 && est < 8000, `estMs about 6 s (${est} ms)`);
  t.ok([0, 0.3, 0.7, 1.0, 1.386].every((y) => Math.abs(L.expDet(y) / Math.exp(y) - 1) < 1e-13), 'the deterministic exp agrees with Math.exp');

  t.section('steer: items (12 000 seeds)');
  {
    const combos = X.enumerate(def), N = 1000;
    let n = 0, valid = true, firstBad = null, key = true, ranges = true, law = true, ground = true, edges = true, far = true, junk = true, rl = true, det = true, json = true, wrong = true;
    const ds = [], bs = [], vs = [];
    for (let ci = 0; ci < combos.length; ci++) {
      const p = combos[ci], tau = TOL[p.tolerance];
      for (let s = 0; s < N; s++) {
        const seed = PX.rng.hash('steer-items', ci, s) >>> 0, it = def.generate(PX.rng(seed), p);
        n++;
        const v = def.validate(it);
        if (v !== true) { valid = false; firstBad = firstBad || v; continue; }
        if (s < 40) {
          if (deepDiff(it, def.generate(PX.rng(seed), p)) !== null) det = false;
          if (deepDiff(JSON.parse(JSON.stringify(it)), it) !== null || def.validate(JSON.parse(JSON.stringify(it))) !== true) json = false;
        }
        const d = it.target.d, b = it.target.b, T = at(b, d);
        ds.push(d); bs.push(b); vs.push(it.control.v);
        if (Math.hypot(T.x - it.key.x, T.z - it.key.z) > 0.003 || Math.abs(it.distance - d) > 1e-12 || Math.abs(((it.keyDeg - b) % 360 + 540) % 360 - 180) > 0.02) key = false;
        if (d < 2 || d > 8 || Math.abs(b) > 30 || it.tolerance !== tau || it.target.ms !== 1000 || it.fallback || it.ex !== 'steer' || it.params.ground !== p.ground || it.params.tolerance !== p.tolerance) ranges = false;
        if (it.control.v < 1.2 || it.control.v > 2.4 || it.control.w !== 60 || it.control.tau !== 0.3 || it.control.dead !== 0.1) law = false;
        if (it.ground.kind !== 'dots' || it.ground.density !== DENS[p.ground] || it.landmarks !== undefined || it.objects !== undefined || it.legs.length || it.turns.length) ground = false;
        if (!def.score(it, it.key).correct || !def.score(it, { x: T.x, z: T.z }).correct) key = false;
        for (const ang of [0, 90, 180, 270]) {
          if (!def.score(it, { x: T.x + 0.99 * tau * d * Math.sin(rad(ang)), z: T.z + 0.99 * tau * d * Math.cos(rad(ang)) }).correct) edges = false;
          if (def.score(it, { x: T.x + 1.02 * tau * d * Math.sin(rad(ang)), z: T.z + 1.02 * tau * d * Math.cos(rad(ang)) }).correct) far = false;
        }
        if (def.score(it, { x: 0, z: 0 }).correct) far = false; // staying put is never right
        if (def.score(it, { x: -it.key.x, z: -it.key.z }).correct) wrong = false; // the player's own wrong answer (play.js responseFor)
        if ([NaN, null, undefined, 3, { x: 1 }, { x: NaN, z: 1 }, '1', [1, 2]].some((q) => def.score(it, q).correct)) junk = false;
        const over1 = def.score(it, at(b, d + 1)).detail, right1 = def.score(it, { x: T.x + Math.cos(rad(b)), z: T.z - Math.sin(rad(b)) }).detail;
        if (Math.abs(over1.radial - 1) > 0.011 || Math.abs(over1.lateral) > 0.011 || Math.abs(right1.lateral - 1) > 0.011 || Math.abs(right1.radial) > 0.011) rl = false;
      }
    }
    t.ok(n >= 10000 && valid, `${n} items, all valid` + (firstBad ? ` (first: ${firstBad})` : ''));
    t.ok(key, 'the key is the flag, re-derived from its bearing and distance; it scores right');
    t.ok(ranges, 'the flag 2–8 m away within ±30°, shown 1 s; τ by level; no fallback');
    t.ok(law, 'the control law is the fixed one; only the top speed changes (1.2–2.4 m/s)');
    t.ok(ground, 'the ground is short-lived dots of the level\'s density; no route, no landmarks, no objects');
    t.ok(edges && far, 'just inside τ × the distance round the flag is right; just outside and staying put are wrong');
    t.ok(wrong && junk, 'the mirrored stop and malformed responses score wrong');
    t.ok(rl, 'detail.radial is the overshoot along the way to the flag, detail.lateral the miss to its right (m)');
    t.ok(det && json, 'a seed gives the same item; items survive a JSON round trip');
    const share = (a, f) => a.filter(f).length / a.length;
    const dLow = share(ds, (d) => d < 4), bAbs = bs.reduce((s, b) => s + Math.abs(b), 0) / bs.length, vLow = share(vs, (v) => v < 1.2 * Math.SQRT2);
    t.ok(Math.abs(dLow - 0.5) < 0.02 && Math.abs(bAbs - 15) < 0.5 && Math.abs(vLow - 0.5) < 0.02, `log-uniform distances (${pct(dLow)} under 4 m) and top speeds (${pct(vLow)} under 1.70 m/s); bearings uniform (mean |b| ${bAbs.toFixed(1)}°)`);
    const p95 = timeP95((i) => def.generate(PX.rng(i + 1), { ground: 2, tolerance: 3 }), 400);
    t.ok(p95 < 20, `generate: p95 CPU ${p95.toFixed(2)} ms < 20 ms`);
  }

  t.section('steer: the validator rejects');
  {
    const base = def.generate(PX.rng(77), { ground: 1, tolerance: 2 });
    const bad = {
      'the key moved': (x) => { x.key.x += 0.5; },
      'a far flag': (x) => { x.target.d = 9; x.distance = 9; },
      'a flag out of view': (x) => { x.target.b = 40; },
      'a longer flag': (x) => { x.target.ms = 1500; },
      'a faster top speed': (x) => { x.control.v = 3; },
      'another time constant': (x) => { x.control.tau = 0.6; },
      'a faster turn': (x) => { x.control.w = 90; },
      'another tolerance': (x) => { x.tolerance = 0.25; },
      'denser dots': (x) => { x.ground.density = 0.6; },
      'lasting marks': (x) => { delete x.ground.life; },
      'a landmark': (x) => { x.landmarks = [{ x: 1, z: 1 }]; },
      'a route': (x) => { x.legs = [5]; },
      'another exercise': (x) => { x.ex = 'reckon'; },
      'params out of range': (x) => { x.params.tolerance = 4; },
      'no ground seed': (x) => { delete x.ground.seed; },
      'an angle answer': (x) => { x.answer = 'angle'; },
    };
    const missed = Object.keys(bad).filter((k) => { const x = JSON.parse(JSON.stringify(base)); bad[k](x); return def.validate(x) === true; });
    t.ok(def.validate(base) === true && missed.length === 0, 'every broken item is rejected' + (missed.length ? ': missed ' + missed.join(', ') : ''));
  }

  t.section('steer: shortcut answers (CLAUDE.md rule 5)');
  {
    // 1 200 items per cell; the fixed stop (one place for every flag) two-fold cross-validated over a grid ahead
    const cells = [];
    for (let tl = 0; tl < 4; tl++) for (let gl = 0; gl < 3; gl++) {
      const list = [];
      for (let s = 0; s < 1200; s++) list.push(def.generate(PX.rng(PX.rng.hash('steer-shortcut', tl, gl, s) >>> 0), { ground: gl, tolerance: tl }));
      cells.push({ tl, gl, list });
    }
    const grid = []; for (let a = -12; a <= 12; a += 3) for (let r = 2; r <= 8; r += 0.25) grid.push(at(a, r));
    const hits = (l, q) => l.filter((it) => def.score(it, q).correct).length;
    const best = (l) => grid.reduce((m, q) => { const h = hits(l, q); return h > m.h ? { h, q } : m; }, { h: -1, q: null }).q;
    const rows = [0, 1, 2, 3].map((tl) => {
      const list = cells.filter((c) => c.tl === tl).flatMap((c) => c.list), A = list.filter((_, i) => i % 2 === 0), B = list.filter((_, i) => i % 2 === 1);
      const cv = (hits(B, best(A)) + hits(A, best(B))) / list.length, ch = chanceOf(TOL[tl]);
      const straight = list.filter((it) => def.score(it, at(0, it.distance)).correct).length / list.length;
      const bestR = (l) => { let m = { h: -1, r: 0 }; for (let r = 2; r <= 8; r += 0.1) { const h = l.filter((it) => def.score(it, at(it.target.b, r)).correct).length; if (h > m.h) m = { h, r }; } return m.r; };
      const rA = bestR(A), rB = bestR(B), bearing = (B.filter((it) => def.score(it, at(it.target.b, rA)).correct).length + A.filter((it) => def.score(it, at(it.target.b, rB)).correct).length) / list.length;
      const seconds = list.filter((it) => def.score(it, at(it.target.b, it.distance * it.control.v / MEAN_V)).correct).length / list.length;
      return { tl, cv, ch, straight, bearing, seconds };
    });
    console.log('       [info] steer, best fixed stop (CV) by tolerance: ' + rows.map((r) => `τ ${TOL[r.tl]} ${pct(r.cv)} vs ${pct(r.ch + 0.1)}`).join(', '));
    t.ok(rows.every((r) => r.cv <= r.ch + 0.10), 'one fixed stop for every flag stays within chance + 10 at every tolerance (cross-validated)');
    const fixed = [3, 4, 5].map((r) => at(0, r)), byCell = cells.map((c) => ({ c, worst: Math.max(...fixed.map((q) => hits(c.list, q) / c.list.length)) }));
    const over = byCell.filter((x) => x.worst > chanceOf(TOL[x.c.tl]) + 0.10);
    t.ok(over.length === 0, 'stops 3, 4 and 5 m straight ahead stay within chance + 10 in every ground × tolerance cell' + (over.length ? ': ' + over.map((x) => `τ ${TOL[x.c.tl]} ground ${x.c.gl} ${pct(x.worst)}`).join(', ') : ''));
    console.log('       [info] steer, reported (half the flag used, the way still walked): straight ahead to the true distance ' + rows.map((r) => pct(r.straight)).join(' / ')
      + '; the true bearing to one distance (CV) ' + rows.map((r) => pct(r.bearing)).join(' / ') + '; counting seconds at the mean top speed with the distance known ' + rows.map((r) => pct(r.seconds)).join(' / ') + ' (τ 0.25 / 0.2 / 0.15 / 0.1)');
  }

  t.section('steer: learn data');
  {
    const Ln = X.learn('steer'), Lr = X.learn('reckon') || {};
    if (t.ok(Ln && typeof Ln === 'object', 'learn data is registered')) {
      t.ok(typeof Ln.goal === 'string' && Ln.goal.length > 10 && Ln.goal.length <= 120, 'a one-line goal');
      t.ok(Array.isArray(Ln.parts) && Ln.parts.length >= 2 && Ln.parts.every((p) => p.id && p.label && p.text) && Ln.parts.some((p) => p.id === 'comfort'), 'labelled parts, a comfort card among them');
      t.ok(typeof Ln.motionNotice === 'string' && /Gentle motion/.test(Ln.motionNotice), 'a motion notice that names Gentle motion');
      const valid = (p) => X.validParams(def, p) === true;
      const paramsOf = (e) => (e && e.params ? e.params : e);
      t.ok(Array.isArray(Ln.demo) && Ln.demo.length === 1 && Ln.demo.every((d) => valid(d.params) && Number.isInteger(d.seed) && d.kind === 'right' && X.difficulty(def, d.params) === rg.min), 'one demo at the easiest cell');
      const di = def.generate(PX.rng(Ln.demo[0].seed), Ln.demo[0].params);
      t.ok(def.validate(di) === true && di.target.d === 4.18 && di.target.b === 20, `the demo's flag: ${di.target.d} m, ${di.target.b}° (the comment in learn.js says 4.18 m, 20° right)`);
      t.ok(Array.isArray(Ln.practice) && Ln.practice.length >= 3 && Ln.practice.length <= 5 && Ln.practice.every((e) => valid(paramsOf(e))) && X.difficulty(def, paramsOf(Ln.practice[0])) === rg.min, '3–5 practice params, the first at the easiest');
      const p0 = Ln.practice[0];
      t.ok(p0.assist && p0.assist.flag === true && p0.tip === 'calibrate' && Ln.tips.some((x) => x.id === 'calibrate') && Ln.practice.slice(1).every((e) => !(e && e.assist)),
        'Try 1 keeps the flag in view (assist { flag: true }, its own tip); the items after it hide the flag as scored items do (fresh-player run g8)');
      const tipOk = (tip) => tip.id && tip.text && tip.when && def.dims.some((d) => d.key === tip.when.dim && tip.when.levels.every((l) => l >= 0 && l < d.levels.length));
      t.ok(Array.isArray(Ln.tips) && Ln.tips.length >= 3 && Ln.tips.every(tipOk), 'tips with valid triggers');
      t.ok(/a fifth/.test(Ln.tips.find((x) => x.id === 'fifth').text) && TOL[1] === 0.2 && /15 %, then 10 %/.test(Ln.tips.find((x) => x.id === 'tight').text), 'the tips\' numbers are the code\'s');
      t.ok(Array.isArray(Ln.strategies) && Ln.strategies.length === 3 && Ln.strategies.every((s) => s.id && s.title && s.text && Array.isArray(s.steps) && s.steps.length >= 2 && s.when), 'three strategy cards with steps and when to use them');
      t.ok(typeof Ln.bridge === 'string' && /improves this task; whether it helps real wayfinding has not been tested in any study we found/.test(Ln.bridge), 'the bridge card carries its limitation line');
      t.ok(!/\biq\b|smarter|intelligence|brain age|mastered|genius/.test(JSON.stringify(Ln).toLowerCase()), 'no IQ, intelligence or "mastered" claims (CLAUDE.md rules 2 and 12)');
      // every caption the shared view (js/ex/reckon/view.js) and the kit ask for resolves: Steer's own, then Reckon's
      const vsrc = readFileSync(new URL('../../js/ex/reckon/view.js', import.meta.url), 'utf8'), ksrc = readFileSync(new URL('../../js/ex/homing/view.js', import.meta.url), 'utf8');
      const keys = [...new Set([...vsrc.matchAll(/\bs?cap\((?:[^'()]*\? )?'(\w+)'/g), ...vsrc.matchAll(/\bs?cap\([^()]*: '(\w+)'/g), ...ksrc.matchAll(/\bkc\('(\w+)'/g)].map((m) => m[1]))];
      const has = (k) => (Ln.captions && typeof Ln.captions[k] === 'string') || (Lr.captions && typeof Lr.captions[k] === 'string');
      const missing = keys.filter((k) => !has(k));
      t.ok(keys.length > 50 && missing.length === 0, `every caption key of the view and the kit resolves (${keys.length} keys${missing.length ? '; missing ' + missing.join(', ') : ''})`);
      const steerKeys = ['describeSteer', 'describeSteerAssist', 'phaseSteerLook', 'phaseSteer', 'phaseSteerAssist', 'phaseRevealSteer', 'padLabel', 'hereFirst', 'steerRight', 'steerWrong', 'steerWas', 'mapSteerAll', 'demoSteerLook', 'demoSteerGone', 'demoSteerTurn', 'demoSteerWalk', 'demoSteerHere', 'demoSteerMap'];
      t.ok(steerKeys.every((k) => Ln.captions && Ln.captions[k]) && steerKeys.every((k) => !(Lr.captions && k in Lr.captions)), 'the steering captions are Steer\'s alone (Reckon\'s learn.js has none)');
      const scapKeys = [...new Set([...vsrc.matchAll(/\bscap\((?:[^'()]*\? )?'(\w+)'/g), ...vsrc.matchAll(/\bscap\([^()]*: '(\w+)'/g)].map((m) => m[1]))];
      t.ok(scapKeys.length >= 20 && scapKeys.every((k) => Ln.captions && typeof Ln.captions[k] === 'string'), `the view's Steer-only captions (scap, ${scapKeys.length} keys) are all in Steer's learn.js`);
      t.ok(/function makeView\(ID\)/.test(vsrc) && /view\.make = makeView/.test(vsrc) && /ID === 'reckon' && !st\.voided[^\n]*remember\(/.test(vsrc), 'Reckon\'s view is a factory (make); a Steer answer never enters Reckon\'s own-error record');
      // the Watch (fresh-player run g8): the turn waits for a tap, so the walk is a step of its own whose caption names
      // the cue; the map after an answer is one step (one tap ends it)
      const demo = vsrc.slice(vsrc.indexOf('function demoSteer('), vsrc.indexOf('/* ---------- v1.3: stops'));
      const maps = vsrc.slice(vsrc.indexOf('function steerMapSteps('), vsrc.indexOf('function skyCaption('));
      t.ok(/ms: turnMs, motion: false/.test(demo) && /scap\('demoSteerWalk', \{ d: /.test(demo) && /faster the faster you go/.test(Ln.captions.demoSteerWalk) && /skyCaption\(true\)/.test(demo),
        'the Watch waits after the turn, walks in a step of its own naming the cue, and puts its captions over the sky');
      t.ok((maps.match(/\bms: /g) || []).length === 1, 'show me is one step (one tap ends it after an answer)');
      // a near flag's ring and a far flag's cloth both stay in view (fresh-player run g8: a 2.1 m flag's ring was cut)
      const m = /var STEER_STAGE = \{ pitch: (-?[\d.]+), vfovMin: ([\d.]+), flag: \{ scale: ([\d.]+), foot: \[([\d.]+), ([\d.]+)\] \} \}/.exec(vsrc);
      if (t.ok(!!m, 'the view names Steer\'s stage: pitch, vertical field, flag')) {
        const [pitch, vf, k, , foot] = m.slice(1).map(Number), half = vf / 2, eye = 1.6, deg = (r) => r * 180 / Math.PI;
        const nearRing = deg(Math.atan(eye / (2 - foot))), farCloth = deg(Math.atan(((2.9 + 0.475) * k - eye) / 8));
        t.ok(nearRing <= -pitch + half && farCloth <= half + pitch && Math.abs(L.STEER.b) <= 35,
          `a 2 m flag's ring ${nearRing.toFixed(1)}° below eye level, inside the view's ${(-pitch + half).toFixed(1)}°; an 8 m flag's cloth ${farCloth.toFixed(1)}° above it, inside ${(half + pitch).toFixed(1)}°`);
      }
      // fresh-player run g9: a ready moment before the flag (the flag's second unchanged), the pad shown and resting
      const pres = vsrc.slice(vsrc.indexOf('function presentSteer('), vsrc.indexOf('function padInput('));
      t.ok(L.READY_MS === 700 && def.estMs({}) - L.READY_MS > 5000 && /lib0\(\)\.READY_MS/.test(pres) && /S\.showFlag\(!readyMs\)/.test(pres) && /flagT \+= dt/.test(pres)
        && /if \(!held\) t \+= dt/.test(pres) && /st\.el\.pad\.classList\.toggle\('is-idle', steer\)/.test(vsrc) && /classList\.remove\('is-idle'\)/.test(vsrc),
        'a ready moment of 0.7 s before the flag (a pause holds it; the flag keeps its second, counted from its own frame); the pad shows, resting, from the start');
      const ksrc2 = readFileSync(new URL('../../js/ex/homing/view.js', import.meta.url), 'utf8');
      t.ok(/Math\.max\(o\.vfovMin \|\| 0, vf\)/.test(ksrc2) && /function flagGroup\(mat, f\)/.test(ksrc2), 'the kit keeps a vertical field floor (o.vfovMin) and takes the flag\'s size (o.flag)');
      const ssrc = readFileSync(new URL('../../js/ex/steer/view.js', import.meta.url), 'utf8');
      t.ok(/PX\.ex\.view\('steer', R\.make\('steer'\)\)/.test(ssrc), 'Steer\'s view is Reckon\'s, made for Steer');
    }
  }

  t.section('steer: the engine\'s lists');
  {
    const Y = t.context({}).PX, E = Y.engine, C = E.config, sd = Y.ex.get('steer');
    t.ok(sd && sd.code === 'EX-21', 'Steer loads with every exercise');
    t.ok(C.stages.groups.some((g) => g.includes('steer') && g.includes('reckon') && g.includes('homing')), 'it alternates with Reckon and Homing (a group of similar-looking exercises)');
    const bo = C.session.beginner;
    t.ok(bo.indexOf('steer') === bo.indexOf('reckon') + 1, 'untried, it comes right after Reckon in the beginner order');
    t.ok(!E.daily.pool().some((d) => d.id === 'steer') && !E.daily.poolFor('2026-12-10').some((d) => d.id === 'steer'), 'never in the Daily (rated per screen class), so never in the Climb either (the Daily\'s pool)');
    t.ok(Y.ex.list('probe').every((d) => d.id !== 'steer') && sd.role === 'train', 'not a Spatial Check task');
  }
}
