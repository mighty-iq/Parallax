/* Parallax tool (v1.3, P3-K; docs/research/v1.3/R3-knots-3d.md §3.4): Knots' "pull tight" clips for the Watch.
   Starts from the pull Watch demo's own rope (learn.js demo[0], a knot) and its minimal-pair copy (one crossing
   switched, which falls open), each lifted to 3D as the tube look draws it (lib.tubesOf), and pulls both ends apart:
   a bead chain of fixed segment lengths, with the ends moved outward, non-adjacent beads kept a tube's width apart,
   and every bead's move in a step capped below half the smallest distance between non-adjacent segments (R2 §4.6:
   then no strand can pass through another). Keyframes are kept where the linear motion between two of them stays
   clear of every other strand; tests/node/knots.test.mjs replays the stored keyframes at fine steps and checks that
   rule and the knot (the Jones polynomial of the drawing) at every keyframe, so the clips are checked data whatever
   computed them. Numbers are stored in quarters of a plate unit. The clip's tube is twice as thick as the tube look's
   (R below), so the knot that remains is drawn large enough to read.

   Run: node tools/knots-clips.mjs > /tmp/clips.json   (then paste the "clips" value into js/ex/knots/learn.js)
   Prints a report on stderr. Deterministic (no random draws). */
import { createContext, MANIFEST } from '../tests/node/run.mjs';

const ctx = createContext({ files: [...MANIFEST, 'js/ex/knots/gen.js', 'js/ex/knots/learn.js'] });
if (ctx.loadErrors.length) { console.error(ctx.loadErrors.join('\n')); process.exit(1); }
const PX = ctx.window.PX, def = PX.ex.get('knots'), H = def.lib, L = PX.ex.learn('knots');

const N = 116;               // beads per rope (about 10 plate units apart)
const R = 2 * H.TUBE_R;      // the clip's tube radius: twice the tube look's, so that the tightened knot reads (view: CLIP)
const KEEP = 2 * R + 1.5;    // segments that share no bead are kept this far apart (a tube's width and a little)
const STEPS = 6000;          // relaxation steps at most
const PULL = 0.3;            // how far each end moves out per step, plate units
const ITER = 14;             // constraint rounds per step
const FINE = 32;             // fine steps between two keyframes in the clearance check (the node test uses the same)

const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], len: (a) => Math.hypot(a[0], a[1], a[2]),
};
// Smallest distance between segments p1p2 and q1q2 (3D), and where (s on p1p2, t on q1q2).
function segNear(p1, p2, q1, q2) {
  const d1 = v3.sub(p2, p1), d2 = v3.sub(q2, q1), r = v3.sub(p1, q1);
  const a = d1[0] * d1[0] + d1[1] * d1[1] + d1[2] * d1[2], e = d2[0] * d2[0] + d2[1] * d2[1] + d2[2] * d2[2];
  const f = d2[0] * r[0] + d2[1] * r[1] + d2[2] * r[2], c = d1[0] * r[0] + d1[1] * r[1] + d1[2] * r[2], b = d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2];
  const den = a * e - b * b;
  let s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  const w = v3.sub(v3.add(p1, v3.mul(d1, s)), v3.add(q1, v3.mul(d2, t)));
  return { d: v3.len(w), s, t, w };
}
function segDist(p1, p2, q1, q2) { return segNear(p1, p2, q1, q2).d; }
// The smallest distance between segments that share no bead (|i − j| ≥ 2).
export function dmin(p) {
  let m = Infinity;
  for (let i = 0; i + 1 < p.length; i++) for (let j = i + 2; j + 1 < p.length; j++) m = Math.min(m, segDist(p[i], p[i + 1], p[j], p[j + 1]));
  return m;
}
// A polyline resampled to n points evenly by length (its ends kept).
function resample(P, n) {
  const pts = P.x.map((x, i) => [x, P.y[i], P.z[i]]), acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + v3.len(v3.sub(pts[i], pts[i - 1])));
  const out = [], tot = acc[acc.length - 1];
  for (let k = 0, j = 0; k < n; k++) {
    const s = tot * k / (n - 1);
    while (j < pts.length - 2 && acc[j + 1] < s) j++;
    const f = (s - acc[j]) / ((acc[j + 1] - acc[j]) || 1);
    out.push(v3.add(pts[j], v3.mul(v3.sub(pts[j + 1], pts[j]), Math.min(1, Math.max(0, f)))));
  }
  return out;
}

// The rope from where it enters the plate (less a margin) to where it leaves it: the pulled tails start there.
function trim(P, margin) {
  const inn = P.x.map((x, i) => x >= -margin && x <= H.PLATE + margin && P.y[i] >= -margin && P.y[i] <= H.PLATE + margin);
  const a = inn.indexOf(true), b = inn.lastIndexOf(true);
  return { x: P.x.slice(a, b + 1), y: P.y.slice(a, b + 1), z: P.z.slice(a, b + 1), closed: false };
}

function relax(start) {
  let p = start.map((q) => q.slice());
  const len = [];
  for (let i = 0; i + 1 < N; i++) len.push(v3.len(v3.sub(p[i + 1], p[i])));
  const total = len.reduce((a, b) => a + b, 0);
  const u0 = v3.mul(v3.sub(p[0], p[1]), 1 / len[0]), u1 = v3.mul(v3.sub(p[N - 1], p[N - 2]), 1 / len[N - 2]);
  const frames = [p.map((q) => q.slice())];
  let pulling = true, quiet = 0, taut = 0;
  for (let step = 0; step < STEPS; step++) {
    const old = p.map((q) => q.slice()), dm = dmin(old), cap = 0.45 * dm;
    if (pulling) { p[0] = v3.add(p[0], v3.mul(u0, PULL)); p[N - 1] = v3.add(p[N - 1], v3.mul(u1, PULL)); }
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i + 1 < N; i++) {                         // segment lengths (the ends are moved, not moved back)
        const d = v3.sub(p[i + 1], p[i]), l = v3.len(d) || 1e-9, k = (l - len[i]) / l;
        const wa = i === 0 ? 0 : i + 1 === N - 1 ? 1 : 0.5, wb = i + 1 === N - 1 ? 0 : i === 0 ? 1 : 0.5;
        p[i] = v3.add(p[i], v3.mul(d, k * wa)); p[i + 1] = v3.sub(p[i + 1], v3.mul(d, k * wb));
      }
      for (let i = 1; i + 1 < N; i++) {                         // a little stiffness: no kinks
        const mid = v3.mul(v3.add(p[i - 1], p[i + 1]), 0.5);
        p[i] = v3.add(p[i], v3.mul(v3.sub(mid, p[i]), 0.04));
      }
      for (let i = 0; i + 1 < N; i++) for (let j = i + 4; j + 1 < N; j++) { // segments 40 units of rope apart or more: a tube's width apart
        const c = segNear(p[i], p[i + 1], p[j], p[j + 1]);
        if (c.d >= KEEP || c.d < 1e-9) continue;
        const push = v3.mul(c.w, (KEEP - c.d) / c.d / 4);   // w points from segment j to segment i
        const mv = (k, f) => { if (k > 0 && k < N - 1) p[k] = v3.add(p[k], v3.mul(push, f)); };
        mv(i, 1 - c.s); mv(i + 1, c.s); mv(j, -(1 - c.t)); mv(j + 1, -c.t);
      }
    }
    for (let i = 0; i < N; i++) {                               // the cap: no bead moves half the clearance
      const d = v3.sub(p[i], old[i]), l = v3.len(d);
      if (l > cap) p[i] = v3.add(old[i], v3.mul(d, cap / l));
    }
    const now = p.reduce((a, q, i) => (i ? a + v3.len(v3.sub(q, p[i - 1])) : 0), 0);
    taut = now > total * 1.05 ? taut + 1 : 0;
    const span = v3.len(v3.sub(p[N - 1], p[0]));
    if (pulling && (taut > 40 || span > 0.92 * total)) pulling = false;   // tight or straight: stop pulling and let it settle
    if (!pulling && ++quiet > 160) { frames.push(p.map((q) => q.slice())); break; }
    frames.push(p.map((q) => q.slice()));
  }
  return frames;
}

// Keyframes: from the last one kept, the next is the last step whose straight-line motion from it stays clear of the
// other strands at 24 fine steps (each fine step moves every bead less than half the clearance there).
function clearMotion(a, b, fine, share) {
  for (let s = 0; s < fine; s++) {
    const t0 = s / fine, t1 = (s + 1) / fine, at = (t) => a.map((q, i) => v3.add(q, v3.mul(v3.sub(b[i], q), t)));
    const A = at(t0), B = at(t1), d = dmin(A);
    let mv = 0;
    for (let i = 0; i < A.length; i++) mv = Math.max(mv, v3.len(v3.sub(B[i], A[i])));
    if (!(mv < d * (share || 0.5)) || d < 1) return false;   // (the node test replays the rule, at a half, at FINE steps)
  }
  return true;
}
function keyframes(frames, most) {
  const keep = [0];
  let i = 0;
  while (i < frames.length - 1) {
    let lo = i + 1, hi = Math.min(frames.length - 1, i + Math.ceil((frames.length - 1) / (most - 1)) * 2), best = lo;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (clearMotion(frames[i], frames[mid], FINE, 0.4)) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    keep.push(best);
    i = best;
  }
  return keep.map((k) => frames[k]);
}

// The demo rope and its minimal pair (as view.js's demo picks it: the first crossing whose switch lets it fall open).
const d = L.demo.find((x) => x.params.variant === 'pull'), it = def.generate(PX.rng(d.seed), d.params);
const cv = H.curvesOf(it), dg = H.diagramOf(cv, it.over);
let c0 = -1;
for (let c = 0; c < dg.X.length && c0 < 0; c++) {
  const o2 = it.over.slice(); o2[c] = !o2[c];
  const cl = H.classify(H.switched(dg.D, c)), R2 = H.replay(cv, o2, {});
  if (!cl.knot && R2 && R2.reached) c0 = c;
}
const o2 = it.over.slice(); o2[c0] = !o2[c0];
const clips = {};
for (const [name, over] of [['knot', it.over], ['copy', o2]]) {
  // the tube look's heights (± TUBE_LIFT at crossings) raised to the clip's thicker tube: 1.25 × its radius
  const T0 = trim(H.tubesOf(cv, over)[0], 24), T = { x: T0.x, y: T0.y, z: T0.z.map((z) => z * 1.25 * R / H.TUBE_LIFT), closed: false }, start = resample(T, N);
  console.error(`${name}: clearance at the start ${dmin(start).toFixed(2)}, segment ${(v3.len(v3.sub(start[1], start[0]))).toFixed(2)}`);
  const frames = relax(start), keys = keyframes(frames, 16);
  const q4 = keys.map((f) => f.map((q) => q.map((v) => Math.round(v * 4))));
  const back = q4.map((f) => f.map((q) => q.map((v) => v / 4)));
  for (let k = 0; k + 1 < back.length; k++) if (!clearMotion(back[k], back[k + 1], FINE)) console.error(`${name}: keyframes ${k} and ${k + 1} fail the clearance check after rounding`);
  clips[name] = { seed: d.seed, params: d.params, crossing: name === 'copy' ? c0 : null, frames: q4 };
  console.error(`${name}: ${frames.length} steps, ${keys.length} keyframes, clearance at the end ${dmin(frames[frames.length - 1]).toFixed(2)}`);
}
console.log(JSON.stringify(clips));
