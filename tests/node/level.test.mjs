/* PR-5 Level: definition, geometry conventions, validator negatives, 10 000+ seeds re-measured from the
   drawn segments, cheap rules bounded per level from the drawings alone, alternate forms and the spread of the
   item model. Version 2 (v1.3, RV-items-1.3 H1): the round flask (one length and one amount of water for every
   line) and the balanced foil choice. Run through tests/node/run.mjs. */
import { MANIFEST } from './run.mjs';
import { probeUpgrade } from './probe-upgrade.mjs';

const FILE = 'js/ex/level/gen.js';
const LEARN = 'js/ex/level/learn.js';
const SEEDS_TOTAL = 10000;
const RULE_ITEMS = 24000; // the cheap rules' items (1/3 floors need the larger sample: 3,000+ items per dimension level)
// The core and the registry only (all a generator needs), so engine files being edited never break these checks.
const CORE = MANIFEST.filter((f) => f.startsWith('js/core/') || f === 'js/ex/registry.js');
const KINDS = ['frame', 'near', 'over', 'between', 'past'];
// Captions js/ex/level/view.js reads (kind_<kind> for every foil kind the generator uses).
const CAPTIONS = ['uprightWater', 'uprightPlumb', 'tiltedWater', 'tiltedPlumb', 'options', 'guideWater', 'guidePlumb', 'matchWater', 'matchPlumb',
  'answer', 'tagLevel', 'tagDown', 'verdictWater', 'verdictPlumb'].concat(KINDS.map((k) => 'kind_' + k));

export async function run(t) {
  // This probe alone (plus the core), so another exercise being edited never breaks these checks.
  const PX = t.context({ files: [...CORE, FILE, LEARN] }).PX;
  const X = PX.ex, def = X.get('level'), L = def && def.lib;
  t.ok(def && L, 'level is defined with its lib');
  if (!def) return;
  testDefinition(t, X, def, L);
  testLearn(t, PX, def, (it, kind) => kind === it.task, ['task']);
  t.ok([null, undefined, -1, 4, 1.5, '0', [0], {}].every((r) => [0, 1, 2, 3].every((k) => def.score({ key: k }, r).correct === false)), 'malformed responses score wrong');
  testValidator(t, PX, def, L);
  testSeeds(t, PX, X, def, L);
  testRules(t, PX, X, def);
  // version 2 under the probe-upgrade convention, on a record whose checks ran version 1 (every probe and the engine loaded)
  probeUpgrade(t, t.context({}).PX, 'level');
}

const DEG = 180 / Math.PI;
// Deviation (degrees, counterclockwise) of a drawn option from the true direction, measured with Math.
function measured(it, o) {
  const [a, b] = o.p, dx = b[0] - a[0], dy = b[1] - a[1];
  return it.task === 'water' ? Math.atan2(dy, dx) * DEG : Math.atan2(dx, -dy) * DEG;
}
// The container's turn on the page, measured from the drawn outline: the flask's base edge (its first two
// points), or the frame's left side.
function tiltOf(it) {
  const O = it.outline;
  return it.task === 'water' ? Math.atan2(O[1][1] - O[0][1], O[1][0] - O[0][0]) * DEG : Math.atan2(O[0][0] - O[3][0], -(O[0][1] - O[3][1])) * DEG;
}

function testDefinition(t, X, def, L) {
  t.section('definition');
  t.eq([def.id, def.version, def.code, def.role, def.answer, def.nOptions, def.cell], ['level', 2, 'PR-5', 'probe', 'choice', 4, 'extrinsic-static'], 'id, version 2, code, role, answer, options, cell');
  t.eq([...def.abilities], ['Vz'], 'abilities');
  t.eq(def.chance({}), 0.25, 'chance 1/4');
  t.eq(def.dims.map((d) => d.key), ['tilt', 'task', 'gap'], 'dims');
  // the probe-upgrade convention (DECISIONS 18–19 Nov): the earlier version's range stays in def.past, for the trend's summaries
  t.eq(JSON.parse(JSON.stringify(def.past)), { 1: { min: -2.2, max: 1.95 } }, 'def.past keeps version 1\'s range (−2.2 … 1.95)');
  const lo = X.minDifficulty(def), hi = X.maxDifficulty(def);
  t.ok(hi - lo >= 4, `difficulty range ≥ 4 logits (${lo.toFixed(2)} … ${hi.toFixed(2)})`);
  let err = 0;
  for (let a = -400; a <= 400; a += 0.29) {
    const [s, c] = L.sincos(a);
    err = Math.max(err, Math.abs(s - Math.sin(a * Math.PI / 180)), Math.abs(c - Math.cos(a * Math.PI / 180)));
  }
  t.ok(err < 1e-12, `polynomial sincos matches Math.sin/cos (max error ${err.toExponential(1)})`);
  t.ok([0.05, 0.2, 0.5].every((x) => Math.abs(L.asinDeg(x) - Math.asin(x) * DEG) < 1e-9), 'asinDeg matches Math.asin');
  t.ok(L.TILT_BINS[0][0] >= Math.max(...L.GAPS), 'the smallest tilt is at least the largest gap, so the frame foil is never nearer than the gap');
  // The flask: the base's and the neck's corners lie beyond XMAX, so every line within XMAX of the frame foil ends on the round wall.
  const F = L.FLASK, corner = (w) => 90 - Math.asin(w / F.r) * DEG;
  t.ok(corner(F.base) >= L.XMAX + 2 && corner(F.neck) >= L.XMAX + 2, `the base and neck corners at ${corner(F.base).toFixed(1)}° and ${corner(F.neck).toFixed(1)}° lie beyond XMAX ${L.XMAX}° (+2°)`);
  const up = L.outlineOf('water', 0), wall = up.filter((p) => Math.abs(p[0]) > F.neck + F.lip + 1e-6 || p[1] < -F.r + 0.05);
  t.ok(wall.length > 60 && wall.every((p) => Math.abs(Math.hypot(p[0], p[1]) - F.r) < 1e-3 || Math.abs(p[1] + Math.sqrt(F.r * F.r - F.base * F.base)) < 1e-3), `the round wall: ${wall.length} points at radius ${F.r} (the base's corners on it too)`);
  const o = L.outlineOf('water', 20);
  t.ok(o[1][1] > o[0][1], 'a positive tilt turns the flask counterclockwise (the right end of the base rises)');
  t.near(Math.atan2(o[1][1] - o[0][1], o[1][0] - o[0][0]) * DEG, 20, 0.02, 'the drawn base lies at the tilt (coordinates rounded to 1e-4)');
  // Plumb: a string up to XMAX from the frame's own down direction keeps the weight inside the frame, at every tilt.
  let fits = true;
  for (const bin of L.TILT_BINS) for (let tl = bin[0]; tl <= bin[1]; tl++) for (const s of [1, -1]) for (const x of [-L.XMAX, -40, 0, 40, L.XMAX]) {
    if (!L.bobAt([0, L.FRAME.size / 2 - L.FRAME.pin], s * tl, s * tl + x)) fits = false;
  }
  t.ok(fits, `plumb: every string within ${L.XMAX}° of the frame's sides keeps its weight inside the frame`);
}

function testValidator(t, PX, def, L) {
  t.section('validator');
  for (const task of [0, 1]) {
    const p = { tilt: 2, task, gap: 2 };
    const it = def.generate(PX.rng(PX.rng.hash('lv-neg', task)), p), name = L.TASKS[task];
    t.ok(def.validate(it) === true, `${name}: a generated item passes`);
    const copy = () => JSON.parse(JSON.stringify(it));
    const k = it.key, foil = (k + 1) % 4, cases = [];
    let b = copy(); b.key = foil; cases.push(['the key on a foil', b]);
    b = copy(); b.options[foil].dev += 5; cases.push(['a foil drawn at another angle than its dev', b]);
    b = copy();
    const g = L.GAPS[p.gap], local = it.task === 'water' ? [0, 0] : [0, L.FRAME.size / 2 - L.FRAME.pin];
    const seg = L.segment(it.task, it.tilt, local, g / 2);
    if (seg) { b.options[foil] = { dev: g / 2, kind: 'near', p: seg }; cases.push(['a foil closer than the gap', b]); }
    b = copy(); b.options[foil] = JSON.parse(JSON.stringify(b.options[(foil + 1) % 4 === k ? (foil + 2) % 4 : (foil + 1) % 4])); cases.push(['two identical options', b]);
    b = copy(); b.outline[2][0] += 0.2; cases.push(['another container shape', b]);
    b = copy(); b.outline.pop(); cases.push(['an outline with a point missing', b]);
    b = copy(); b.tilt = b.tilt > 0 ? 60 : -60; cases.push(['a tilt outside its level', b]);
    b = copy(); b.task = it.task === 'water' ? 'plumb' : 'water'; cases.push(['the other task', b]);
    b = copy(); b.options[k].p = b.options[k].p.map(([x, y]) => [x, y + 0.1]); cases.push(['a key line moved off the anchor (or the pin)', b]);
    // a foil more than XMAX from the container's own direction (water: past the neck or the base; plumb: a string turned up)
    {
      const dev = it.tilt + Math.sign(it.tilt) * -(L.XMAX + 3), r = dev * Math.PI / 180;
      const pp = it.task === 'water' ? [[-Math.cos(r), -Math.sin(r)], [Math.cos(r), Math.sin(r)]]
        : [it.anchor, [it.anchor[0] + L.FRAME.string * Math.sin(r), it.anchor[1] - L.FRAME.string * Math.cos(r)]];
      b = copy(); b.options[foil] = { dev, kind: 'over', p: pp.map((q) => q.map((v) => Math.round(v * 1e4) / 1e4)) }; cases.push(['a line more than XMAX from the container\'s direction', b]);
    }
    if (it.task === 'water') { b = copy(); b.options[foil].p = b.options[foil].p.map(([x, y]) => [x * 0.8, y * 0.8]); cases.push(['a water line shorter than the round body\'s diameter', b]); }
    else { b = copy(); b.options[foil].p[1] = [it.anchor[0] + (b.options[foil].p[1][0] - it.anchor[0]) * 0.8, it.anchor[1] + (b.options[foil].p[1][1] - it.anchor[1]) * 0.8]; cases.push(['a shorter string', b]); }
    for (const [what, item] of cases) t.ok(def.validate(item) !== true, `${name}: validate() rejects ${what}`);
  }
}

/* ---------------------------------------------------------------- 10 000+ seeds */

function testSeeds(t, PX, X, def, L) {
  t.section('seeds');
  const combos = X.enumerate(def), per = Math.ceil(SEEDS_TOTAL / combos.length);
  const other = t.context({ files: [...CORE, FILE] }).PX.ex.get('level');
  const c = { n: 0, threw: 0, invalid: 0, keyWrong: 0, otherRight: 0, nondet: 0, crossdet: 0, json: 0, meta: 0, within1: 0, gapLow: 0, gapHigh: 0, sepLow: 0, xmax: 0, len: 0 };
  let firstBad = null;
  const times = [], hardTimes = [], keyPos = [0, 0, 0, 0], perCombo = {};
  const forms = [0, 1, 2].map(() => ({ n: 0, tilt: 0, gap: 0, kinds: {} }));
  for (const p of combos) {
    const code = X.paramsCode(def, p), g = L.GAPS[p.gap], tol = L.tolOf(g), sep = L.sepOf(g);
    const hardest = p.tilt === 3 && p.task === 1 && p.gap === 3;
    for (let s = 0; s < per; s++) {
      const seed = PX.rng.hash('level', code, s);
      let it;
      const t0 = process.cpuUsage();
      try { it = def.generate(PX.rng(seed), p); } catch (e) { c.threw++; firstBad = firstBad || 'threw: ' + e.message; continue; }
      const cpu = process.cpuUsage(t0), ms = (cpu.user + cpu.system) / 1000;   // CPU time: robust when other jobs load the machine
      times.push(ms);
      if (hardest) hardTimes.push(ms);
      c.n++;
      perCombo[code] = (perCombo[code] || 0) + 1;
      const ok = def.validate(it);
      if (ok !== true) { c.invalid++; firstBad = firstBad || `invalid (${JSON.stringify(p)} seed ${seed}): ${ok}`; }
      if (!def.score(it, it.key).correct) c.keyWrong++;
      for (let i = 0; i < 4; i++) if (i !== it.key && def.score(it, i).correct) c.otherRight++;
      if (it.seed !== seed || JSON.stringify(it.params) !== JSON.stringify(p)) c.meta++;
      const text = JSON.stringify(it);
      if (JSON.stringify(JSON.parse(text)) !== text) c.json++;
      if (s % 4 === 0 && JSON.stringify(def.generate(PX.rng(seed), p)) !== text) c.nondet++;
      if (s % 20 === 0 && JSON.stringify(other.generate(PX.rng(seed), p)) !== text) c.crossdet++;
      keyPos[it.key]++;
      // Re-measured with Math.atan2 from the drawn segments, independently of validate().
      const devs = it.options.map((o) => measured(it, o)), tl = tiltOf(it);
      if (devs.filter((d) => Math.abs(d) <= 1).length !== 1 || Math.abs(devs[it.key]) > 1) c.within1++;
      const foils = devs.filter((_, i) => i !== it.key).map(Math.abs), nearest = Math.min(...foils);
      if (nearest < g - 0.05) c.gapLow++;
      if (nearest > g + tol + 0.05) c.gapHigh++;
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (Math.abs(devs[i] - devs[j]) < sep - 0.05) c.sepLow++;
      if (devs.some((d) => Math.abs(d - tl) > L.XMAX + 0.05)) c.xmax++;
      // one length for every line: the flask's diameter, or the string's length
      const lens = it.options.map((o) => Math.hypot(o.p[1][0] - o.p[0][0], o.p[1][1] - o.p[0][1]));
      if (Math.max(...lens) - Math.min(...lens) > 1e-3) c.len++;
      const f = forms[s % 3];
      f.n++; f.tilt += Math.abs(it.tilt); f.gap += nearest;
      it.options.forEach((o) => { f.kinds[o.kind] = (f.kinds[o.kind] || 0) + 1; });
    }
  }
  t.ok(c.n >= SEEDS_TOTAL, `at least ${SEEDS_TOTAL} seeds across all ${combos.length} combinations (${c.n})`);
  t.eq(Object.keys(perCombo).length, combos.length, 'every combination generated');
  t.eq(c.threw, 0, 'generate never throws' + (firstBad ? ' — ' + firstBad : ''));
  t.eq(c.invalid, 0, 'validate passes on every item' + (firstBad ? ' — ' + firstBad : ''));
  t.eq(c.keyWrong, 0, 'the key scores right');
  t.eq(c.otherRight, 0, 'every other option scores wrong');
  t.eq(c.within1, 0, 'measured: exactly one line within 1° of the true direction, the key');
  t.eq(c.gapLow, 0, 'measured: every foil at least the level\'s gap away');
  t.eq(c.gapHigh, 0, 'measured: the nearest foil within 15 % of the gap');
  t.eq(c.sepLow, 0, 'measured: options at least max(3°, gap / 3) apart');
  t.eq(c.xmax, 0, `measured: every line within ${L.XMAX}° of the container's own direction`);
  t.eq(c.len, 0, 'measured: every option\'s line has one length (the flask\'s diameter, the string)');
  t.eq(c.meta, 0, 'items carry their seed and params');
  t.eq(c.json, 0, 'items are JSON round-trip safe');
  t.eq(c.nondet, 0, 'same seed and params give the same item');
  t.eq(c.crossdet, 0, 'the same item in a separately loaded context');
  const p95 = quant(times, 0.95), hardP95 = quant(hardTimes, 0.95);
  t.ok(p95 < 20 && hardP95 < 20, `generation p95 under 20 ms of CPU time (all ${p95.toFixed(3)} ms, hardest level ${hardP95.toFixed(3)} ms)`);
  t.eq(L.stats.fallbacks, 0, 'no item needed the fallback');
  t.ok(L.stats.unbalanced <= c.n * 0.01, `at most 1 % of items without a balanced choice of foil types (${L.stats.unbalanced})`);
  for (const p of combos) { const fb = L.fallback(p); if (fb.fallback !== true || def.validate(Object.assign(fb, { params: p })) !== true) t.fail('fallback invalid or not marked for ' + JSON.stringify(p)); }

  keyPos.forEach((k, i) => t.ok(Math.abs(k / c.n - 0.25) < 0.02, `the key is option ${i} ${pct(k / c.n)} of the time`));
  const spread = (fn) => { const v = forms.map(fn); return Math.max(...v) - Math.min(...v); };
  t.ok(spread((f) => f.tilt / f.n) < 0.5, 'forms: the same mean tilt (within 0.5°)');
  t.ok(spread((f) => f.gap / f.n) < 0.3, 'forms: the same mean gap to the nearest foil (within 0.3°)');
  for (const kind of KINDS) t.ok(spread((f) => (f.kinds[kind] || 0) / f.n) < 0.04, `forms: the same share of "${kind}" foils`);
  t.ok(Object.keys(forms[0].kinds).every((k) => k === 'true' || KINDS.includes(k)), 'every foil carries one of the version-2 kinds');
  console.log(`       PR-5 level: ${c.n} items, p95 ${p95.toFixed(3)} ms; unbalanced ${L.stats.unbalanced}; spread: ${spreadLine(X, def)}`);
}

/* ---------------------------------------------------------------- cheap rules, from the drawings alone */

// Each rule scores the four options (higher = picked); its credit on an item is 1 / (number tied at the top) when
// the key is among them. Ties: angles within 0.05° (the drawings are rounded to 1e-4), lengths and areas within 1e-3.
// Names starting with '=' are the task itself (reported, never bounded).
function rank(v, i, eps) { let r = 0; for (let j = 0; j < v.length; j++) if (j !== i && v[j] < v[i] - eps) r++; return r; }
function polyArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
function below(poly, a, d) {
  let n = [-d[1], d[0]]; if (n[1] > 0) n = [-n[0], -n[1]];
  const side = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1], out = [];
  for (let i = 0; i < poly.length; i++) {
    const c = poly[i], e = poly[(i + 1) % poly.length], sc = side(c), se = side(e);
    if (sc >= 0) out.push(c);
    if ((sc >= 0) !== (se >= 0)) { const k = sc / (sc - se); out.push([c[0] + k * (e[0] - c[0]), c[1] + k * (e[1] - c[1])]); }
  }
  return out;
}
function segDist(p, a, b) { const e = [b[0] - a[0], b[1] - a[1]], L2 = e[0] * e[0] + e[1] * e[1]; const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / L2)); return Math.hypot(p[0] - a[0] - k * e[0], p[1] - a[1] - k * e[1]); }
function rules(it) {
  const a = it.options.map((o) => measured(it, o)), tl = tiltOf(it), sg = Math.sign(tl) || 1, T = Math.abs(tl);
  const d = a.map((v) => sg * v), x = d.map((v) => Math.abs(v - T)), E = 0.05;
  const frame = x.indexOf(Math.min(...x)), rest = [0, 1, 2, 3].filter((i) => i !== frame);
  const m4 = d.reduce((u, v) => u + v, 0) / 4, m3 = rest.reduce((u, i) => u + d[i], 0) / 3;
  const nn = d.map((v, i) => Math.min(...d.filter((_, j) => j !== i).map((w) => Math.abs(v - w))));
  const nn3 = d.map((v, i) => (i === frame ? null : Math.min(...rest.filter((j) => j !== i).map((j) => Math.abs(v - d[j])))));
  const NF = (f) => d.map((v, i) => (i === frame ? -1e9 : f(v, i)));
  const R = { scores: {}, eps: {} };
  const add = (name, sc, eps = E) => { R.scores[name] = sc; R.eps[name] = eps; };
  const LEAN = ['turned furthest against the container\'s lean', 'second against the lean', 'second with the lean', 'turned furthest with the lean'];
  for (let k = 0; k < 4; k++) add(LEAN[k], d.map((_, i) => (rank(d, i, E) === k ? 1 : 0)));
  for (let k = 0; k < 4; k++) add('page angle rank ' + k, a.map((_, i) => (rank(a, i, E) === k ? 1 : 0)));
  add('nearest the mean angle', d.map((v) => -Math.abs(v - m4)));
  add('odd one out (farthest from the mean)', d.map((v) => Math.abs(v - m4)));
  add('most like the others', d.map((v) => -d.reduce((u, w) => u + Math.abs(v - w), 0)));
  add('least like the others', d.map((v) => d.reduce((u, w) => u + Math.abs(v - w), 0)));
  add('one of the closest pair', nn.map((v) => -v));
  add('the most isolated', nn);
  add('least parallel to the container', x);
  add('second least parallel', x.map((_, i) => (rank(x, i, E) === 2 ? 1 : 0)));
  add('second most parallel', x.map((_, i) => (rank(x, i, E) === 1 ? 1 : 0)));
  add('most parallel to the container', x.map((v) => -v));
  add('not the frame foil: the middle one', NF((v, i) => (rank(rest.map((j) => d[j]), rest.indexOf(i), E) === 1 ? 1 : 0)));
  add('not the frame foil: the odd one out', NF((v) => Math.abs(v - m3)));
  add('not the frame foil: one of the closest pair', NF((v, i) => -nn3[i]));
  add('not the frame foil: nearest the mean of all four', NF((v) => -Math.abs(v - m4)));
  add('not the frame foil: farthest from the mean of all four', NF((v) => Math.abs(v - m4)));
  add('leaning against the container, else the rest', d.map((v) => (v < -E ? 1 : v > E ? -1 : 0)));
  add('one of a mirror pair about the frame foil', d.map((v, i) => (i !== frame && d.some((w, j) => j !== i && j !== frame && Math.abs(v + w - 2 * d[frame]) < 0.6) ? 1 : 0)));
  add('the midpoint of two others', d.map((v, i) => { for (let j = 0; j < 4; j++) for (let k = j + 1; k < 4; k++) if (j !== i && k !== i && Math.abs((d[j] + d[k]) / 2 - v) < 0.6) return 1; return 0; }));
  add('an end of an evenly spaced triple', d.map((v, i) => { for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) if (j !== i && k !== i && j !== k && Math.abs((v + d[k]) / 2 - d[j]) < 0.6) return 1; return 0; }));
  add('most turned on the page', a.map((v) => Math.abs(v)));
  add('=nearest the true direction (the task)', a.map((v) => -Math.abs(v)));
  // lengths, positions, water
  const len = it.options.map((o) => Math.hypot(o.p[1][0] - o.p[0][0], o.p[1][1] - o.p[0][1]));
  add('longest line', len, 1e-3); add('shortest line', len.map((v) => -v), 1e-3);
  add('second longest', len.map((_, i) => (rank(len, i, 1e-3) === 2 ? 1 : 0)), 1e-3); add('second shortest', len.map((_, i) => (rank(len, i, 1e-3) === 1 ? 1 : 0)), 1e-3);
  const my = it.options.map((o) => (o.p[0][1] + o.p[1][1]) / 2), mx = it.options.map((o) => sg * (o.p[0][0] + o.p[1][0]) / 2);
  add(it.task === 'plumb' ? '=lowest midpoint (the task)' : 'lowest midpoint', my.map((v) => -v), 1e-3);
  add('highest midpoint', my, 1e-3); add('midpoint toward the lean', mx, 1e-3); add('midpoint against the lean', mx.map((v) => -v), 1e-3);
  if (it.task === 'water') {
    const area = it.options.map((o) => polyArea(below(it.outline, o.p[0], [o.p[1][0] - o.p[0][0], o.p[1][1] - o.p[0][1]])));
    add('most water', area, 1e-3); add('least water', area.map((v) => -v), 1e-3);
    // the corners of the base and the neck, where a line would leave the round wall
    const O = it.outline, corners = [O[0], O[1]].concat(O.filter((q, i) => i > 1 && Math.abs(Math.hypot(q[0], q[1]) - 1) > 0.02).slice(0, 1), O.filter((q, i) => i > 1 && Math.abs(Math.hypot(q[0], q[1]) - 1) > 0.02).slice(-1));
    const gap = it.options.map((o) => Math.min(...o.p.map((q) => Math.min(...corners.map((c) => Math.hypot(q[0] - c[0], q[1] - c[1]))))));
    add('ends nearest a corner of the base or neck', gap.map((v) => -v), 1e-3); add('ends farthest from those corners', gap, 1e-3);
  } else {
    const O = it.outline, cen = O.reduce((u, q) => [u[0] + q[0] / 4, u[1] + q[1] / 4], [0, 0]);
    const bc = it.options.map((o) => Math.hypot(o.p[1][0] - cen[0], o.p[1][1] - cen[1]));
    add('weight nearest the frame\'s centre', bc.map((v) => -v), 1e-3); add('weight farthest from the frame\'s centre', bc, 1e-3);
    const bw = it.options.map((o) => Math.min(...O.map((q, i) => segDist(o.p[1], q, O[(i + 1) % 4]))));
    add('weight nearest a side', bw.map((v) => -v), 1e-3); add('weight farthest from the sides', bw, 1e-3);
    add('=lowest weight (the task)', it.options.map((o) => -o.p[1][1]), 1e-3); add('highest weight', it.options.map((o) => o.p[1][1]), 1e-3);
  }
  return R;
}
function credit(sc, key, eps) {
  let m = -Infinity; for (const s of sc) if (s > m) m = s;
  let n = 0, hit = false; sc.forEach((s, i) => { if (s >= m - eps) { n++; if (i === key) hit = true; } });
  return hit ? 1 / n : 0;
}

function testRules(t, PX, X, def) {
  t.section('cheap rules (rule 5: chance + 10 at every level)');
  const combos = X.enumerate(def), per = Math.ceil(RULE_ITEMS / combos.length), acc = {};
  let n = 0;
  for (const p of combos) {
    const code = X.paramsCode(def, p), cells = ['all', ...def.dims.map((d) => d.key + ' ' + d.levels[p[d.key]])];
    for (let s = 0; s < per; s++) {
      const it = def.generate(PX.rng(PX.rng.hash('level-rules', code, s)), p), R = rules(it);
      n++;
      for (const [name, sc] of Object.entries(R.scores)) {
        const c = credit(sc, it.key, R.eps[name]), a = acc[name] || (acc[name] = {});
        for (const cell of cells) { const e = a[cell] || (a[cell] = [0, 0, 0]); e[0] += c; e[1] += c * c; e[2]++; }
      }
    }
  }
  t.ok(n >= RULE_ITEMS, `${n} items over every combination`);
  const lines = [], task = [], bound = 0.35;
  for (const [name, a] of Object.entries(acc)) {
    const all = a.all, pooled = all[0] / all[2];
    let worst = null;
    const over = [];
    for (const [cell, e] of Object.entries(a)) {
      if (cell === 'all') continue;
      const m = e[0] / e[2], sd = Math.sqrt(Math.max(0, e[1] / e[2] - m * m)), se = sd / Math.sqrt(e[2]);
      if (!worst || m > worst.m) worst = { cell, m, se };
      // a level over the bound by less than two standard errors is sampling noise (tests/node/shortcut-levels.test.mjs)
      if (m > bound + 2 * se) over.push(`${cell} ${pct(m)}`);
    }
    if (name.startsWith('=')) { task.push(`${name.slice(1)} ${pct(pooled)}`); continue; }
    t.ok(pooled <= bound && !over.length, `"${name}": ${pct1(pooled)} pooled, worst level ${worst.cell} ${pct1(worst.m)} (bound 35 % + 2 SE at a level)` + (over.length ? '; over: ' + over.join(', ') : ''));
    lines.push([worst.m, `${name} ${pct1(pooled)} (worst ${pct1(worst.m)})`]);
  }
  lines.sort((u, v) => v[0] - u[0]);
  console.log(`       PR-5 rules over ${n} items, worst first: ${lines.slice(0, 8).map((x) => x[1]).join('; ')}; the task itself: ${task.join('; ')}`);
}

function spreadLine(X, def) {
  const bs = X.enumerate(def).map((p) => def.difficulty(p)).sort((a, b) => a - b);
  let gap = 0;
  for (let i = 1; i < bs.length; i++) gap = Math.max(gap, bs[i] - bs[i - 1]);
  const lo = bs[0], hi = bs[bs.length - 1], bins = [];
  for (let x = lo; x < hi + 1e-9; x += 1) bins.push(bs.filter((b) => b >= x - 1e-9 && (b < x + 1 - 1e-9 || (x + 1 > hi && b <= hi + 1e-9))).length);
  return `${bs.length} combinations over ${lo.toFixed(2)} … ${hi.toFixed(2)} (${(hi - lo).toFixed(2)} logits), largest gap ${gap.toFixed(2)}, per 1-logit bin ${bins.join(' ')}`;
}
function quant(a, q) { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; }
function pct(x) { return Math.round(100 * x) + ' %'; }
function pct1(x) { return (100 * x).toFixed(1) + ' %'; }

/* ---------------------------------------------------------------- learn data */

// The one-screen instruction, the worked examples (fixed seeds of the stated kind, easiest level)
// and every caption the view uses; probe wording (a short Try at the examples' settings, no praise, no IQ claims).
function testLearn(t, PX, def, kindOk, freeDims = []) {
  t.section('learn');
  const Ld = PX.ex.learn(def.id);
  t.ok(Ld && typeof Ld.goal === 'string' && Ld.goal.length > 10, 'learn.js registers a goal');
  if (!Ld) return;
  t.ok(Array.isArray(Ld.parts) && Ld.parts.length >= 3 && Ld.parts.every((p) => p.id && p.label && p.text), 'labelled parts');
  t.ok(Ld.instruction && Ld.instruction.title === def.name && Array.isArray(Ld.instruction.lines) && Ld.instruction.lines.length >= 2, 'a one-screen instruction titled with the probe name');
  t.ok(Array.isArray(Ld.demo) && Ld.demo.length >= 1, 'at least one worked example');
  (Ld.demo || []).forEach((d, i) => {
    t.ok(PX.ex.validParams(def, d.params) === true && Number.isInteger(d.seed), `example ${i}: valid params and a fixed seed`);
    t.ok(def.dims.every((dim) => freeDims.includes(dim.key) || d.params[dim.key] === 0), `example ${i} is at the easiest level`);
    const it = def.generate(PX.rng(d.seed), d.params);
    t.ok(def.validate(it) === true && kindOk(it, d.kind), `example ${i} (seed ${d.seed}) gives a valid "${d.kind}" item`);
  });
  const missing = CAPTIONS.filter((k) => !(Ld.captions && typeof Ld.captions[k] === 'string' && Ld.captions[k].length));
  t.eq(missing, [], 'every caption the view uses exists');
  t.ok(!/\bIQ\b|smarter|mastered|genius|brain age|well done|great job/i.test(JSON.stringify(Ld)), 'wording: no IQ, "smarter", "mastered" or praise');
  t.ok(!/glass/i.test(JSON.stringify(Ld)), 'version 2 wording: the water task shows a flask (no glass left in the texts)');
  // v1.3 (DECISIONS 1 Dec): check-only by default; practised from the Library after a warning, its Try is short and at
  // the worked example's settings (no tips or strategy cards; the Check itself gives no feedback)
  const tries = Ld.practice || [], ex = (Ld.demo || []).map((d) => JSON.stringify(PX.ex.validParams(def, d.params) === true ? d.params : null));
  t.ok(tries.length >= 1 && tries.length <= 3 && tries.every((p) => PX.ex.validParams(def, p) === true && ex.includes(JSON.stringify(p))),
    `a short Try (${tries.length} items) at the worked examples' settings`);
  t.ok(!(Ld.tips && Ld.tips.length) && !(Ld.strategies && Ld.strategies.length), 'no tips or strategy cards');
}
