/* Rotate's picture solvers (CLAUDE.md rule 5; DECISIONS 2026-12-18, Rotate version 2): one set for every form, shared
   by tests/node/rotate.test.mjs (the cube forms), tests/node/rotate-kinds.test.mjs (the figure kinds) and
   tests/node/elite-items.test.mjs (the elite levels). Not a test file itself (run.mjs runs *.test.mjs).

   Two picture metrics over the cell centres on screen (lib.project, the generator's camera), written here rather
   than taken from the generator:
     H  the Hausdorff distance (the worst-placed cell; the generator's picDistance reads the same);
     M  the mean nearest-neighbour distance, both ways (overall likeness, as RV-items-1.4 read it).
   Both in the figure's units (cube units at the figure's centre; balls and sticks at the tetrahedral angle: sticks
   √3 long, so their distances are divided by √3 to stay comparable with the other figures).

   Pick items (two copies among four): under each metric, the two options nearest the reference and the two farthest,
   the most alike pair and the most unlike pair, and the two options whose pictures sit nearer the reference than
   their own left–right flips would, and the two farther. Same or mirror: the right picture's distance from the left
   one, and that distance less its flip's, each as a threshold cue (best threshold, two-fold cross-validated).

   Cells (judge): items from 60° on as one pool and per level of every dim, and per axis × angle; items at 20° and 40°
   per angle, per axis × angle and per cubes × angle. Pick cells the generator does not deal (lib.excluded) are left
   out. Bound: chance + 10 points; a cell over by less than two standard errors is sampling noise; a cell at 20° or 40°
   may use a cap of its solver's own (a scoped exception: DECISIONS names each with its measured reading). */

export const BOUND = 0.10;
export const MIN_CELL = 200;

function hausdorff(a, b) {
  const half = (p, q) => {
    let worst = 0;
    for (const x of p) {
      let best = Infinity;
      for (const y of q) { const dx = x[0] - y[0], dy = x[1] - y[1], d = dx * dx + dy * dy; if (d < best) best = d; }
      if (best > worst) worst = best;
    }
    return worst;
  };
  return Math.sqrt(Math.max(half(a, b), half(b, a)));
}
function meanNN(a, b) {
  const half = (p, q) => {
    let sum = 0;
    for (const x of p) {
      let best = Infinity;
      for (const y of q) { const dx = x[0] - y[0], dy = x[1] - y[1], d = dx * dx + dy * dy; if (d < best) best = d; }
      sum += Math.sqrt(best);
    }
    return sum / p.length;
  };
  return (half(a, b) + half(b, a)) / 2;
}
export const METRICS = { H: hausdorff, M: meanNN };

// The figure's unit: balls and sticks on the tetrahedral lattice have sticks √3 long (the generator scales "looks the
// same" and its tolerances with it).
export const unitOf = (item) => (item.kind === 'balls' && item.bond2 === 3 ? Math.sqrt(3) : 1);

// One shown figure's picture: cell centres on screen in figure units, and its left–right flip (about the frame's
// middle, as the generator flips pictures).
export function picture(L, item, cells, M) {
  const pr = L.project(cells, M, item.radius), u = pr.unit * unitOf(item), w = L.RASTER;
  return { c: pr.c2.map((p) => [p[0] / u, p[1] / u]), f: pr.c2.map((p) => [(w - p[0]) / u, p[1] / u]) };
}
export function pictures(L, item) {
  const of = (g) => picture(L, item, item.shapes[g.s], L.fromQuat(g.q));
  return { ref: of(item.ref), opts: item.figs.map(of) };
}

function lowK(scores, k, rng) {
  return scores.map((x, i) => [x, rng(), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, k).map((x) => x[2]).sort((a, b) => a - b);
}
function pairBy(n, d, rng, sign) {
  let best = null;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const x = sign * d(a, b) + rng() * 1e-9; if (!best || x < best[0]) best = [x, a, b]; }
  return [best[1], best[2]];
}
const sameSet = (a, b) => Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);

// Per item: { solver: { hit } } for a pick item (the pair each names against the key), or { solver: { score, label } }
// for a same-or-mirror item.
export function pictureCues(L, item, rng) {
  const P = pictures(L, item), out = {};
  for (const [m, d] of Object.entries(METRICS)) {
    const toRef = P.opts.map((o) => d(P.ref.c, o.c)), lean = P.opts.map((o, i) => toRef[i] - d(P.ref.c, o.f));
    if (item.answer === 'yesno') {
      const label = item.key === true;
      out[`distance from the left picture (${m})`] = { score: toRef[0], label };
      out[`distance less its flip's (${m})`] = { score: lean[0], label };
      continue;
    }
    const n = P.opts.length, hit = (set) => ({ hit: sameSet(set, item.key) ? 1 : 0 });
    out[`the two nearest the reference (${m})`] = hit(lowK(toRef, 2, rng));
    out[`the two farthest from the reference (${m})`] = hit(lowK(toRef.map((x) => -x), 2, rng));
    out[`the most alike pair (${m})`] = hit(pairBy(n, (a, b) => d(P.opts[a].c, P.opts[b].c), rng, 1));
    out[`the most unlike pair (${m})`] = hit(pairBy(n, (a, b) => d(P.opts[a].c, P.opts[b].c), rng, -1));
    out[`the two nearer than their flips (${m})`] = hit(lowK(lean, 2, rng));
    out[`the two farther than their flips (${m})`] = hit(lowK(lean.map((x) => -x), 2, rng));
  }
  return out;
}

// The generator's role-blind rule, checked again from the item: each shown turn's copy picture and its flip both at
// least "looks the same" from the reference under H, about equally far by both metrics (pick 0.3 under H and 0.15
// under M, same or mirror 0.15 and 0.08, twice that at 20° and 40°; in the figure's units), and the two metrics
// agreeing which of the two is nearer. sim: lib.SIMILAR. true or a reason.
export function roleBlind(L, item, sim) {
  const one = item.figs.length === 1, relax = item.angle <= 40 ? 2 : 1;
  const bh = (one ? 0.15 : 0.3) * relax + 1e-9, bm = (one ? 0.08 : 0.15) * relax + 1e-9;
  const Mref = L.fromQuat(item.ref.q), ref = picture(L, item, item.shapes[0], Mref).c;
  for (const g of item.figs) {
    const pic = picture(L, item, item.shapes[0], L.mul(L.rotAxis(g.ax, g.deg), Mref));
    const hp = hausdorff(ref, pic.c), hf = hausdorff(ref, pic.f), mp = meanNN(ref, pic.c), mf = meanNN(ref, pic.f);
    if (hp < sim - 1e-9 || hf < sim - 1e-9) return 'a copy or its flip looks like the reference';
    if (Math.abs(hp - hf) > bh || Math.abs(mp - mf) > bm) return 'a copy and its flip sit unequally far from the reference';
    if ((hp < hf) !== (mp < mf) && Math.abs(hp - hf) > 1e-9 && Math.abs(mp - mf) > 1e-9) return 'the two metrics disagree which of a copy and its flip is nearer';
  }
  return true;
}

// Two-fold cross-validated accuracy of the best single threshold (either direction) on a yes/no cue.
export function cvThreshold(s, y) {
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

export function lcg(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

// The cells an item belongs to (see the header): from 60° on, the pool and every level and axis × angle; at 20° and
// 40°, the angle, axis × angle and cubes × angle cells (scoped: true).
export function cellsOf(p) {
  if (p.angle >= 2) return ['from 60°', 'angle=' + p.angle, 'axis=' + p.axis, 'cubes=' + p.cubes, 'axis=' + p.axis + ',angle=' + p.angle];
  return ['angle=' + p.angle, 'axis=' + p.axis + ',angle=' + p.angle, 'cubes=' + p.cubes + ',angle=' + p.angle];
}
const angleOfCell = (k) => { const m = /angle=(\d+)/.exec(k); return m ? +m[1] : null; };

// Accumulates entries ({ name: { hit } | { score, label } }) of one item into acc (Map 'name|cell' → tally).
export function add(acc, params, entries, extraCells) {
  const cells = cellsOf(params).concat(extraCells || []);
  for (const [name, e] of Object.entries(entries)) {
    for (const k of cells) {
      const key = name + '|' + k;
      let c = acc.get(key);
      if (!c) acc.set(key, (c = { n: 0, hit: 0, s: [], y: [] }));
      c.n++;
      if (e.score !== undefined) { c.s.push(e.score); c.y.push(e.label); } else c.hit += e.hit;
    }
  }
}

// Judges every cell of ≥ MIN_CELL items. caps: { solver: [cap at 20°, cap at 40°] } for scoped exceptions. Returns
// { over, near, scoped, broke, worst, worstScoped, cells, rows }.
export function judge(acc, chance, caps) {
  const out = { over: [], near: [], scoped: [], broke: [], worst: null, worstScoped: {}, cells: 0, rows: [] };
  for (const [key, c] of acc) {
    if (c.n < MIN_CELL) continue;
    const [name, cell] = key.split('|'), acc1 = c.s.length ? cvThreshold(c.s, c.y) : c.hit / c.n;
    const se = Math.sqrt(Math.max(acc1 * (1 - acc1), 0.01) / c.n), a = angleOfCell(cell), row = { name, cell, n: c.n, acc: acc1 };
    out.cells++;
    out.rows.push(row);
    const cap = a !== null && a <= 1 && caps && caps[name] ? caps[name][a] : null;
    if (acc1 <= chance + BOUND) {
      if (!out.worst || acc1 > out.worst.acc) out.worst = row;
      continue;
    }
    if (cap !== null && cap !== undefined) {
      (acc1 <= cap ? out.scoped : out.broke).push(row);
      const w = out.worstScoped[name + '@' + a];
      if (!w || acc1 > w.acc) out.worstScoped[name + '@' + a] = row;
      continue;
    }
    if (!out.worst || acc1 > out.worst.acc) out.worst = row;
    (acc1 > chance + BOUND + 2 * se ? out.over : out.near).push(row);
  }
  return out;
}
export const fmtRow = (r) => `${r.name}|${r.cell} ${(100 * r.acc).toFixed(1)} % (${r.n})`;

// The highest reading of each solver at 20° and at 40° (the scoped cells), for the caps and the report.
export function scopedReadings(rows) {
  const out = {};
  for (const r of rows) {
    const a = angleOfCell(r.cell);
    if (a === null || a > 1) continue;
    const e = out[r.name] || (out[r.name] = [null, null]);
    if (!e[a] || r.acc > e[a].acc) e[a] = r;
  }
  return out;
}
export const fmtScoped = (s) => Object.entries(s).map(([name, [a, b]]) => `${name} ${a ? (100 * a.acc).toFixed(1) : '–'} / ${b ? (100 * b.acc).toFixed(1) : '–'} %`).join('; ');
