/* EX-23 Routes: definition, generator, validator, scorer, shortcut solvers, learn data, timing, and the Daily's and the
   Climb's frozen pools (ARCHITECTURE.md §12; docs/dev/v1.3/PART3.md, P3-S; design docs/research/v1.3/R3-new-exercises.md
   §3.4). Loads only the manifest and js/ex/routes/{gen,learn}.js, so other exercises' work cannot break it (the pool
   check at the end loads every pure file). Prints one summary line per form with the shortcut accuracies.
   Shortcut solvers (CLAUDE.md rule 5), each bounded at chance + 10 points over the pool and in every level of every dim
   with 200 items or more (two standard errors of noise allowed in a level cell, as tests/node/shortcut-levels.test.mjs):
   - maps (lib.solvers, R3 §3.4's list and more): for each feature of the four letters (distance to the straight line
     from the dot to the flag; distance outside the rectangle they span, i.e. ignoring the barriers; distance to the dot;
     to the flag; to the map's centre, stem-blind; barriers on the letter's side of that line; barriers near the letter;
     and since the item review of 11 Dec, docs/dev/reviews/RV-items-1.3.md H3: the nearest closed street, closed
     streets within one block, the nearer of the dot and the flag, open streets at the letter's crossings) the letter at
     each rank of it (the lowest, the second, the third and the highest: the middle ranks are "most like
     the others" on that feature); and over the letters alone, the one most like the others and the odd one out, in the
     features and by position on the map.
   - wires: straight across (the same rank), the end the wire heads for a quarter of the way along, the end whose wire
     arrives pointing back at the asked start, where the wire is halfway across, and straight across from its first
     crossing.
   The honest solver (breadth-first search on the drawn map; following the asked wire) must find the key on every item. */
import { performance } from 'node:perf_hooks';
import { MANIFEST, deepDiff } from './run.mjs';

const FILES = [...MANIFEST, 'js/ex/routes/gen.js', 'js/ex/routes/learn.js'];
const QUICK = +(process.env.PX_TEST_ITEMS || 0);
const SEEDS_PER_COMBO = QUICK ? Math.max(1, Math.ceil(QUICK / 24)) : 417; // × 24 combinations = 10 008 items
const pct = (x) => (100 * x).toFixed(1) + ' %';
const FORBIDDEN = /\bIQ\b|smarter|master(ed|y)|brain age|genius|intelligen|guarantee|will (improve|raise|make)/i;
const LETTERS = 'ABCDE';

export async function run(t) {
  const PX = t.context({ files: FILES }).PX;
  const def = PX.ex.get('routes');
  t.ok(def, 'routes is defined');
  if (!def) return;
  definition(t, PX, def);
  learnData(t, PX, def);
  const items = pool(t, PX, def);
  crossContext(t, PX, def, items);
  mutations(t, PX, def, items);
  fallbacks(t, PX, def);
  timing(t, PX, def);
  pools(t);
}

function definition(t, PX, def) {
  t.section('routes: definition');
  const L = def.lib;
  t.eq([def.id, def.version, def.code, def.role, def.answer, def.cell, def.nOptions, def.bet, def.format], ['routes', 1, 'EX-23', 'train', 'choice', 'intrinsic-static', 4, 'strategy', 'routes:shortest-route-marker'], 'id, version, code, role, answer, cell, options, bet, format');
  t.eq([...def.abilities], ['SS'], 'ability SS (spatial scanning)');
  t.eq(def.variants, null, 'no variants: the two forms are levels of one ladder');
  t.eq(def.dims.map((d) => [d.key, d.levels.length]), [['field', 8], ['traps', 3]], 'dims: field (wires, then maps) and near misses');
  t.eq(def.starter, { dim: 'field', levels: 2 }, 'the wires are the starter band');
  t.eq(PX.ex.count(def), 24, '24 combinations');
  t.eq(def.ignores, null, 'no dim is ignored anywhere (near misses mean something on wires and maps), so the Atlas pair field × near misses is dealt whole');
  t.eq([0, 1, 2, 7].map((f) => def.chance({ field: f, traps: 0 })), [1 / 3, 1 / 5, 0.25, 0.25], 'chance: one in the number of wires, one in four letters');
  t.ok(def.experimental === false && def.pat === false && def.perDisplay === false, 'not experimental, not DAT-style, one rating for every screen');
  t.eq(L.FIELD.map((x) => x.form), ['trace', 'trace', 'route', 'route', 'route', 'route', 'route', 'route'], 'the field ladder: two wire levels, then six maps');
  // RV-items-1.3 H3: the nearest closed street and the nearer end are balanced rules (every rank bounded per level below)
  t.ok(['bar', 'barN', 'ends', 'open'].every((f) => L.FEATURES.includes(f)) && ['bar', 'barFar', 'ends', 'endsFar', 'barN', 'barNFar', 'open', 'openFar'].every((k) => L.BAL_RULES.includes(k)), 'the review\'s rules are balanced: nearest closed street, closed streets within a block, nearer end, open streets at the crossings');
  const lo = PX.ex.minDifficulty(def), hi = PX.ex.maxDifficulty(def);
  t.ok(hi - lo >= 4, `difficulty range ≥ 4 logits (${lo.toFixed(2)} to ${hi.toFixed(2)})`);
  const g = 1 / 3, pEasy = g + (1 - g - 0.03) / (1 + Math.exp(lo));
  t.ok(pEasy > 0.86 && pEasy < 0.94, `three wires are right about 90 % of the time at θ = 0 (${pct(pEasy)})`);
  let mono = true;
  for (let f = 1; f < 8; f++) for (let tr = 0; tr < 3; tr++) if (!(def.difficulty({ field: f, traps: tr }) > def.difficulty({ field: f - 1, traps: tr }))) mono = false;
  t.ok(mono, 'every step up the field ladder adds difficulty');
  t.ok([0, 3, 7].every((f) => def.difficulty({ field: f, traps: 2 }) > def.difficulty({ field: f, traps: 1 }) && def.difficulty({ field: f, traps: 1 }) > def.difficulty({ field: f, traps: 0 })), 'near misses add difficulty on wires and on maps');
  t.ok(def.difficulty({ field: 1, traps: 2 }) < def.difficulty({ field: 3, traps: 0 }), 'the hardest wires stay below the first map with a detour');
  t.eq(def.difficulty({ field: 7, traps: 2 }), hi, 'the hardest corner is the top');
  t.ok(def.estMs({ field: 0 }) < def.estMs({ field: 2 }) && def.estMs({ field: 2 }) < def.estMs({ field: 7 }), 'estMs: wires are quicker than maps, small maps than big ones');
}

const CAPTIONS = ['route0', 'drop', 'reroute', 'letters', 'grow', 'every', 'corridor', 'notThis', 'follow', 'smooth', 'ends', 'otherWire', 'assist', 'askRoute', 'askWire'];
function learnData(t, PX, def) {
  t.section('routes: learn data');
  const Ln = PX.ex.learn('routes'), lib = def.lib;
  t.ok(Ln && typeof Ln.goal === 'string' && Ln.goal.length > 20, 'a one-line goal');
  if (!Ln) return;
  t.ok(Ln.goals && typeof Ln.goals.route === 'string' && typeof Ln.goals.trace === 'string', 'a goal line per form (the item carries its form as task: play.js goalOf)');
  t.ok(Array.isArray(Ln.parts) && Ln.parts.length >= 4 && Ln.parts.every((p) => p.id && p.label && p.text), 'labelled parts');
  t.ok(Array.isArray(Ln.rules) && Ln.rules.length >= 2 && Ln.rules.length <= 4 && Ln.rules.every((r) => r.text && ['map', 'route', 'letters', 'wires'].includes(r.fig)), 'a rules card of 2–4 lines with the figures the view draws');
  const sids = (Ln.strategies || []).map((s) => s.id);
  t.ok(['imagery', 'analytic', 'switch'].every((id) => sids.includes(id)) && Ln.strategies.every((s) => s.title && s.text && s.steps.length >= 2 && s.when), 'imagery, analytic and switch strategy cards');
  t.ok(sids.includes(Ln.strategyFirst), 'strategyFirst names a strategy card');
  t.ok(Ln.demo.length === 1 && Ln.demo.every((d) => {
    const it = def.generate(PX.rng(d.seed), d.params);
    return PX.ex.validParams(def, d.params) === true && def.validate(it) === true && !it.fallback && it.form === d.kind && d.kind === 'route' && d.params.field === lib.NTRACE && !!lib.demoDrop(it);
  }), 'the Watch: a map at the first map level whose seed has a barrier to drop (lib.demoDrop)');
  const prac = Ln.practice || [], keys = [];
  t.ok(prac.length >= 3 && prac.length <= 5, '3–5 Try items');
  let ok = true, why = '';
  prac.forEach((p, i) => {
    const it = def.generate(PX.rng(p.seed), p.params), v = def.validate(it);
    if (PX.ex.validParams(def, p.params) !== true || v !== true || it.fallback) { ok = false; why = `Try ${i + 1}: ${v}`; }
    keys.push(LETTERS[it.key]);
  });
  t.ok(ok, 'every Try seed gives a valid item' + (why ? ` (${why})` : ''));
  const forms = prac.map((p) => def.generate(PX.rng(p.seed), p.params).form);
  t.eq(forms, ['route', 'route', 'trace'], 'Try 1 and 2 on the first map, Try 3 three wires (the starter band the first scored items come from)');
  t.ok(prac[0].assist && prac[0].assist.first === true && prac[0].params.field === lib.NTRACE, 'Try 1: the first map with the route\'s first block drawn (assist)');
  const demoKey = LETTERS[def.generate(PX.rng(Ln.demo[0].seed), Ln.demo[0].params).key];
  t.ok(new Set([demoKey, ...keys]).size === 4, `the answer's letter varies (Watch ${demoKey}, Try ${keys.join(', ')})`);
  t.ok(Array.isArray(Ln.tips) && Ln.tips.every((tip) => tip.id && tip.text && tip.when && def.dims.some((dm) => dm.key === tip.when.dim &&
    tip.when.levels.every((lv) => Number.isInteger(lv) && lv >= 0 && lv < dm.levels.length))), 'tips name real dim levels');
  t.ok(prac.every((p) => !p.tip || Ln.tips.some((tip) => tip.id === p.tip)), 'a Try item\'s tip exists');
  t.ok(CAPTIONS.every((k) => typeof (Ln.captions || {})[k] === 'string' && Ln.captions[k].length > 3), 'every caption the view reads');
  t.ok(typeof Ln.bridge === 'string' && /not been tested/.test(Ln.bridge) && /not yet known/.test(Ln.bridge), 'the bridge says what has not been tested, and the caveat about real places');
  t.ok(Ln.checkin && Ln.checkin.whole && Ln.checkin.parts && Ln.checkin.unsure, 'strategy check-in words');
  t.ok(!FORBIDDEN.test(JSON.stringify(Ln)), 'no IQ, smarter, mastered or promise wording');
  t.ok(Ln.minutes === 2, 'a two-minute start');
}

// Per-rule bookkeeping: each solver's expected hit on the key, overall and per level of each dim.
function tally(def, acc, cells, item, hits) {
  const ch = def.chance(item.params);
  for (const [k, h] of Object.entries(hits)) {
    const a = acc[k] || (acc[k] = { n: 0, hit: 0, ch: 0 });
    a.n++; a.hit += h; a.ch += ch;
    for (const d of def.dims) {
      const key = k + '|' + d.key + '=' + item.params[d.key], c = cells.get(key) || { n: 0, hit: 0, ch: 0 };
      c.n++; c.hit += h; c.ch += ch; cells.set(key, c);
    }
  }
}

function pool(t, PX, def) {
  t.section('routes: pool');
  const L = def.lib, combos = PX.ex.enumerate(def), items = [];
  const acc = {}, cells = new Map(), keyAt = { route: [0, 0, 0, 0], 3: [0, 0, 0], 5: [0, 0, 0, 0, 0] };
  let n = 0, threw = 0, invalid = 0, firstBad = null, keyWrong = 0, wrongRight = 0, nondet = 0, roundTrip = 0, fb = 0, levelBad = 0, honestMiss = 0;
  const t0 = performance.now(), fb0 = L.STATS.fallbacks;
  for (const p of combos) {
    for (let s = 0; s < SEEDS_PER_COMBO; s++) {
      const seed = PX.rng.hash('routes-test', PX.ex.paramsCode(def, p), s);
      let item;
      try { item = def.generate(PX.rng(seed), p); } catch (e) { threw++; if (!firstBad) firstBad = 'threw: ' + e.message; continue; }
      n++;
      const v = def.validate(item);
      if (v !== true) { invalid++; if (!firstBad) firstBad = PX.ex.paramsKey(p) + ' seed ' + s + ': ' + v; continue; }
      if (item.fallback) fb++;
      const sc = def.score(item, item.key);
      if (!sc.correct) keyWrong++;
      for (let i = 0; i < item.nOptions; i++) if (i !== item.key && def.score(item, i).correct) wrongRight++;
      for (const w of [-1, item.nOptions, null, undefined, String(item.key), [item.key], item.key + 0.5, {}]) if (def.score(item, w).correct) wrongRight++;
      const Lv = L.FIELD[p.field];
      if (item.form !== Lv.form || (Lv.form === 'route' ? item.n !== Lv.n || item.detour < Lv.detour[0] || item.detour > Lv.detour[1] : item.n !== Lv.wires)) levelBad++;
      if (Lv.form === 'route' && sc.value !== 0) levelBad++;
      if (Lv.form === 'route') for (let i = 0; i < 4; i++) if (i !== item.key && def.score(item, i).value !== (item.best[i] - item.length)) levelBad++;
      if (s % 10 === 0 && deepDiff(def.generate(PX.rng(seed), p), item) !== null) nondet++;
      if (s % 10 === 5) {
        const back = JSON.parse(JSON.stringify(item));
        if (deepDiff(back, item) !== null || def.validate(back) !== true || !def.score(back, back.key).correct) roundTrip++;
      }
      if (L.honest(item)[item.key] !== 1) honestMiss++;
      (item.form === 'route' ? keyAt.route : keyAt[item.n])[item.key]++;
      tally(def, acc, cells, item, Object.fromEntries(Object.entries(L.solvers(item)).map(([k, w]) => [k, w[item.key]])));
      if (s < 2) items.push(item);
    }
  }
  t.ok(n + threw >= Math.min(10000, QUICK || 10000), `at least 10 000 seeds (${n + threw}, ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  t.eq(threw, 0, 'generate never throws' + (firstBad && threw ? ` (${firstBad})` : ''));
  t.eq(invalid, 0, 'validate passes on every item' + (firstBad && invalid ? ` (${firstBad})` : ''));
  t.eq(keyWrong, 0, 'the key scores right');
  t.eq(wrongRight, 0, 'every other option (and junk) scores wrong');
  t.eq(levelBad, 0, 'form, map size, wires and detour match the level on every item; a map answer logs its extra blocks');
  t.eq(nondet, 0, 'the same seed gives the same item (every 10th regenerated)');
  t.eq(roundTrip, 0, 'items survive a JSON round trip (every 10th)');
  t.eq(fb + L.STATS.fallbacks - fb0, 0, 'generate never needed the fallback');
  t.eq(honestMiss, 0, 'the honest solver (breadth-first search on the drawn map; following the asked wire) finds the key on every item');
  const spread = (a) => { const s = a.reduce((x, y) => x + y, 0); return a.map((c) => c / s); };
  const kr = spread(keyAt.route), k3 = spread(keyAt[3]), k5 = spread(keyAt[5]);
  t.ok(kr.every((x) => Math.abs(x - 0.25) <= 0.02), `the key's letter is even on maps (${kr.map((x) => (100 * x).toFixed(1)).join(' / ')} %)`);
  t.ok(k3.every((x) => Math.abs(x - 1 / 3) <= 0.05) && k5.every((x) => Math.abs(x - 0.2) <= 0.05), `the key's end is even on wires (3: ${k3.map((x) => (100 * x).toFixed(0)).join(' / ')} %; 5: ${k5.map((x) => (100 * x).toFixed(0)).join(' / ')} %)`);
  // the bounds
  const overall = [], over = [], near = [];
  for (const [k, a] of Object.entries(acc)) {
    const gap = (a.hit - a.ch) / a.n;
    if (gap > 0.10) overall.push(`${k} ${pct(a.hit / a.n)} against chance ${pct(a.ch / a.n)}`);
  }
  let worst = null;
  for (const [key, c] of cells) {
    if (c.n < 200) continue;
    const acc2 = c.hit / c.n, gap = (c.hit - c.ch) / c.n, se = Math.sqrt(acc2 * (1 - acc2) / c.n);
    if (!worst || gap > worst.gap) worst = { key, gap, n: c.n };
    if (gap > 0.10 + 2 * se) over.push(`${key} +${(100 * gap).toFixed(1)} (${c.n})`);
    else if (gap > 0.10) near.push(`${key} +${(100 * gap).toFixed(1)} (${c.n})`);
  }
  t.eq(overall, [], 'every shortcut solver within chance + 10 points over the pool');
  t.ok(over.length === 0, 'every shortcut solver within chance + 10 points at every level of every dim (two standard errors of noise allowed)' + (worst ? `; closest ${worst.key} +${(100 * worst.gap).toFixed(1)} over ${worst.n}` : '') + (over.length ? ': ' + over.slice(0, 8).join(', ') : ''));
  if (near.length) console.log('       routes: over chance + 10 by less than two standard errors (sampling noise): ' + near.join(', '));
  const line = (rules) => rules.filter((k) => acc[k]).map((k) => `${k} ${(100 * acc[k].hit / acc[k].n).toFixed(1)}`).join(', ');
  console.log(`       routes: ${n} items; wires (chance 33 % or 20 %): ${line(L.TRACE_RULES)}`);
  console.log(`       routes: maps (chance 25 %): ${line(L.ROUTE_RULES.concat(['barLine', 'sumEnds']))}`);
  return items;
}

function crossContext(t, PX, def, items) {
  t.section('routes: determinism across contexts');
  const def2 = t.context({ files: FILES }).PX.ex.get('routes');
  let diff = null;
  for (let i = items.length - 1; i >= 0 && !diff; i -= 3) diff = deepDiff(def2.generate(PX.rng(items[i].seed), items[i].params), items[i]);
  t.ok(diff === null, 'another context regenerates the same items' + (diff ? ` (${diff})` : ''));
}

function mutations(t, PX, def, items) {
  t.section('routes: validate rejects broken items');
  const U = PX.util, L = def.lib;
  const map = items.find((x) => x.form === 'route' && x.params.traps === 1 && x.params.field >= 4);
  const map0 = items.find((x) => x.form === 'route' && x.params.traps === 0);
  const wire = items.find((x) => x.form === 'trace' && x.n === 5);
  const copy = (x) => U.deepCopy(x);
  const cases = [];
  const other = (it) => (it.key + 1) % it.nOptions;
  cases.push(['the key moved to another letter', (() => { const c = copy(map); c.key = other(c); return c; })(), /key|stored|shortest/]);
  cases.push(['a marker on a closed street', (() => { const c = copy(map); c.marks[other(c)] = c.closed[0]; return c; })(), /closed|best|cannot/]);
  cases.push(['two markers on one street', (() => { const c = copy(map); const j = other(c); c.marks[(j + 1) % 4 === c.key ? (j + 2) % 4 : (j + 1) % 4] = c.marks[j]; return c; })(), /one segment|closer/]);
  cases.push(['a barrier taken away (a shorter route opens)', (() => {
    const c = copy(map0);
    for (let k = 0; k < c.closed.length; k++) { const d = copy(c); d.closed.splice(k, 1); if (L.analyse(d.n, d.closed, d.start, d.goal).L < c.length || !L.analyse(d.n, d.closed, d.start, d.goal).every[d.marks[d.key]]) return d; }
    return c;
  })(), /length|detour|avoids|key|best|route|crosses/]);
  cases.push(['the stored length changed', (() => { const c = copy(map); c.length += 2; return c; })(), /length/]);
  cases.push(['the stored route through a barrier', (() => { const c = copy(map); c.closed = c.closed.concat([L.segBetween(c.n, c.route[1], c.route[2])]).sort((a, b) => a - b); return c; })(), /barrier|length|stored|key|closed|avoids|shortest|detour|cannot|best/]);
  cases.push(['the stored route jumps', (() => { const c = copy(map); c.route[2] = c.route[0]; return c; })(), /jumps|route/]);
  cases.push(['the near misses changed', (() => { const c = copy(map); c.params = Object.assign({}, c.params, { traps: 2 }); return c; })(), /near misses/]);
  cases.push(['a map size off its level', (() => { const c = copy(map); c.params = Object.assign({}, c.params, { field: c.params.field === 7 ? 6 : 7 }); return c; })(), /size|detour|level/]);
  cases.push(['closed streets out of order', (() => { const c = copy(map); c.closed = c.closed.slice().reverse(); return c; })(), /ascending/]);
  cases.push(['three markers', (() => { const c = copy(map); c.marks = c.marks.slice(0, 3); return c; })(), /four/]);
  cases.push(['a letter on the dot\'s street', (() => { const c = copy(map); const s = L.segBetween(c.n, c.route[0], c.route[1]); c.marks[other(c)] = s; return c; })(), /touches|closed/]);
  cases.push(['two wires to one end', (() => { const c = copy(wire); c.wires[1].e = c.wires[0].e; return c; })(), /different end/]);
  cases.push(['the key not the asked wire\'s end', (() => { const c = copy(wire); c.key = other(c); return c; })(), /key/]);
  cases.push(['a wire point off the plate\'s range', (() => { const c = copy(wire); c.wires[2].ys[0] = 5; return c; })(), /range/]);
  cases.push(['the asked wire changed', (() => { const c = copy(wire); c.ask = (c.ask + 1) % c.n; return c; })(), /key|near misses|crosses/]);
  cases.push(['a wire set crossing shallowly or too close', (() => {
    // two wires made to run side by side: one's interior points copied onto another's, nudged by a few units
    const c = copy(wire); c.wires[1].ys = c.wires[0].ys.map((y) => Math.min(L.TRACE.inHi, y + 4)); return c;
  })(), /35|closer|crossing|third|key|near|plate/]);
  cases.push(['the wrong number of wires', (() => { const c = copy(wire); c.wires.pop(); return c; })(), /one wire|number/]);
  cases.push(['the form not the level\'s', (() => { const c = copy(wire); c.form = 'route'; c.task = 'route'; return c; })(), /form/]);
  cases.push(['not an item', null, /not a routes item/]);
  for (const [what, item, pattern] of cases) {
    const v = def.validate(item);
    t.ok(typeof v === 'string' && pattern.test(v), `validate rejects ${what}` + (typeof v === 'string' && !pattern.test(v) ? ` (said: ${v})` : v === true ? ' (it passed)' : ''));
  }
}

function fallbacks(t, PX, def) {
  t.section('routes: fallback construction');
  let bad = null;
  for (const p of PX.ex.enumerate(def)) {
    let it;
    try { it = def.lib.fallback(p, 7); } catch (e) { bad = PX.ex.paramsKey(p) + ': ' + e.message; break; }
    const v = it ? def.validate(it) : 'none';
    if (v !== true || it.seed !== 7 || it.fallback !== true) { bad = PX.ex.paramsKey(p) + ': ' + v; break; }
  }
  t.ok(bad === null, 'the fallback is valid for every combination' + (bad ? ` (${bad})` : ''));
  t.throws(() => def.generate(PX.rng(1), { field: 8, traps: 0 }), /field/, 'invalid params are refused');
}

// p95 of the generation time per item, best of three runs: the hardest map, the hardest wires, the funnel map.
function timing(t, PX, def) {
  t.section('routes: generation time');
  for (const p of [{ field: 7, traps: 2 }, { field: 1, traps: 2 }, { field: 1, traps: 0 }, { field: 2, traps: 0 }, { field: 3, traps: 0 }]) {
    let wall = Infinity, cpu = Infinity;
    for (let run = 0; run < 3; run++) {
      const w = [], c = [];
      for (let s = 0; s < 150; s++) {
        const c0 = process.cpuUsage(), t0 = performance.now();
        def.generate(PX.rng(PX.rng.hash('routes-time', run, s)), p);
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
  t.section('routes: Daily, Climb and Spatial Check');
  const PX = t.context().PX, E = PX.engine;
  t.ok(!!PX.ex.get('routes'), 'routes loads with every other exercise');
  const days = ['2026-11-01', '2026-11-27', '2026-12-10', '2027-03-01', '2030-01-01'];
  t.eq(days.filter((d) => E.daily.poolFor(d).some((x) => x.id === 'routes')), [], 'not in the Daily\'s pool on any date from the first epoch on');
  const C = E.config;
  t.ok((C.daily2.epochs || []).every((ep) => !ep.pool.includes('routes')), 'no epoch lists routes (the Climb deals from these pools too)');
  t.ok(!C.assess.composite.includes('routes') && C.assess.control !== 'routes' && !(C.assess.optional || []).includes('routes'), 'not a Spatial Check task');
  t.ok(PX.ex.list('probe').every((d) => d.id !== 'routes'), 'not a probe');
  const G = E.game, ad = G.atlasDims(PX.ex.get('routes'));
  t.eq(ad && ad.keys, ['field', 'traps'], 'the Atlas pair: field × near misses (every cell dealt, no ignored dim)');
}

/* ---------- for tests/node/shortcut-levels.test.mjs (rule 5 per dimension level) ---------- */
export function shortcutScores(PX, def, item) {
  const S = def.lib.solvers(item), ch = def.chance(item.params || {}), out = {};
  for (const [k, w] of Object.entries(S)) out[k] = { hit: w[item.key], chance: ch };
  return out;
}
export const SHORTCUT_EXEMPT = [];
