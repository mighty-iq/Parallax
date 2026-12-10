// Central Point weighted targets: the simulation note C1 asks for before a build (docs/research/v1.2/C1-central-point.md
// §3.2, §9 #8). Plain Node (>= 18), no dependencies, no app code: the board, the layouts, the strict policy and the
// picks follow js/ex/centralpoint/gen.js (version 1), with a weight per target. Seeded and reproducible.
//
//   node docs/research/v1.3/spikes/cp-weights/spike.mjs [--n 1500] [--quick] [--out <dir>]
//
// Board: targets on a 7 × 7 lattice of dots, answers on the 13 × 13 half-step lattice (coordinates in half-steps).
// Weighted total S_w(p) = Σ w_j |p − t_j|; right within the band (1, 0.5, 0.25 % of the best answer point's total).
// Questions (C1 §9 #8 and PART2 P2-C item 1): can weighted items be generated under the strict policy, at what cost;
// which weight schemes; how well do cheap picks and simulated observers do (knowing the weights, ignoring them,
// half-weighting them); where they sit on the level scale; how Quick's partial credit reads them.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* ------------------------------------------------------------------ seeded RNG (cyrb128 → sfc32) */
function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}
function makeRng(seed) {
  const s = cyrb128(String(seed));
  let a = s[0], b = s[1], c = s[2], d = s[3];
  const next = () => { a |= 0; b |= 0; c |= 0; d |= 0; const t = (((a + b) | 0) + d) | 0; d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0; return (t >>> 0) / 4294967296; };
  for (let i = 0; i < 12; i++) next();
  return {
    next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    normal: () => { let u = 0; while (u === 0) u = next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next()); },
    shuffle: (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; },
  };
}

/* ------------------------------------------------------------------ the board (gen.js) */
const DOTS = 7, F = 2, N = 13, NP = 169, MID = 6, DENSE_R = 2, TIE = 1e-9, HALF = 1e-9, MARGIN = 2e-9;
const TARGETS = [4, 5, 6, 7, 8], BANDS = [0.01, 0.005, 0.0025];
const DT = new Float64Array(N * N);
for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) DT[a * N + b] = Math.sqrt(a * a + b * b);
const dtab = (dx, dz) => DT[(dx < 0 ? -dx : dx) * N + (dz < 0 ? -dz : dz)];
const clampN = (v) => (v < 0 ? 0 : v > N - 1 ? N - 1 : v);
const idx = (x, z) => z * N + x;
function rounds(v) { const f = Math.floor(v), d = v - f; return Math.abs(d - 0.5) < HALF ? [clampN(f), clampN(f + 1)] : [clampN(Math.round(v))]; }
function snapAll(x, z, out) { for (const a of rounds(x)) for (const b of rounds(z)) out.push(idx(a, b)); return out; }
const snap1 = (x, z) => idx(clampN(Math.round(x)), clampN(Math.round(z)));

/* ------------------------------------------------------------------ layouts (dots 0–6), as gen.js */
function addDot(T, used, cx, cz) { if (cx < 0 || cz < 0 || cx >= DOTS || cz >= DOTS) return false; const k = cz * DOTS + cx; if (used[k]) return false; used[k] = 1; T.push([cx, cz]); return true; }
function anyDot(r, T, used, k) { while (T.length < k) addDot(T, used, r.int(0, DOTS - 1), r.int(0, DOTS - 1)); }
function famUniform(r, k) { const T = [], used = {}; anyDot(r, T, used, k); return T; }
function famCluster(r, k) {
  const T = [], used = {}, m = Math.max(2, Math.min(k - 1, r.int(Math.ceil(k / 3), Math.floor(2 * k / 3))));
  const cx = r.int(0, DOTS - 1), cz = r.int(0, DOTS - 1); let g = 0, x, z;
  while (T.length < m && g++ < 1000) { x = cx + r.int(-2, 2); z = cz + r.int(-2, 2); if ((x - cx) ** 2 + (z - cz) ** 2 <= 2.25) addDot(T, used, x, z); }
  g = 0; while (T.length < k && g++ < 5000) { x = r.int(0, DOTS - 1); z = r.int(0, DOTS - 1); if ((x - cx) ** 2 + (z - cz) ** 2 >= 7.84) addDot(T, used, x, z); }
  anyDot(r, T, used, k); return T;
}
function famTwo(r, k) {
  const T = [], used = {}, ax = r.int(0, DOTS - 1), az = r.int(0, DOTS - 1); let bx, bz, g = 0;
  do { bx = r.int(0, DOTS - 1); bz = r.int(0, DOTS - 1); } while ((ax - bx) ** 2 + (az - bz) ** 2 < 9 && g++ < 100);
  const na = Math.max(1, Math.floor(k / 3));
  g = 0; while (T.length < na && g++ < 500) addDot(T, used, ax + r.int(-1, 1), az + r.int(-1, 1));
  g = 0; while (T.length < 2 * na && g++ < 500) addDot(T, used, bx + r.int(-1, 1), bz + r.int(-1, 1));
  anyDot(r, T, used, k); return T;
}
function mixture(r, k) { const u = r.next(); return u < 1 / 3 ? ['uniform', famUniform(r, k)] : u < 2 / 3 ? ['cluster', famCluster(r, k)] : ['two', famTwo(r, k)]; }

/* ------------------------------------------------------------------ weight schemes */
// Each returns the list of weight vectors to try on one layout (in a random order); the first that passes is kept,
// so the weight's place is never chosen to suit a shortcut (every assignment of the scheme is a fair candidate).
const SCHEMES = {
  S0: { name: 'all equal (version 1)', assign: (r, k) => [Array(k).fill(1)] },
  S1: { name: 'one target ×2', assign: (r, k) => r.shuffle([...Array(k).keys()]).map((j) => { const w = Array(k).fill(1); w[j] = 2; return w; }) },
  S2: { name: 'one target ×3', assign: (r, k) => r.shuffle([...Array(k).keys()]).map((j) => { const w = Array(k).fill(1); w[j] = 3; return w; }) },
  S3: { name: 'two targets ×2', assign: (r, k) => pairs(r, k).map(([i, j]) => { const w = Array(k).fill(1); w[i] = 2; w[j] = 2; return w; }) },
  S4: { name: 'one ×2 and one ×3', assign: (r, k) => pairs(r, k).map(([i, j]) => { const w = Array(k).fill(1); w[i] = 2; w[j] = 3; return w; }) },
};
function pairs(r, k) { const out = []; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if (i !== j) out.push([i, j]); return r.shuffle(out).slice(0, 8); }

/* ------------------------------------------------------------------ the weighted model */
function wmeanOf(T, W) { let x = 0, z = 0, s = 0; for (let j = 0; j < T.length; j++) { x += W[j] * T[j][0]; z += W[j] * T[j][1]; s += W[j]; } return [x / s, z / s]; }
function totalAt(T, W, x, z) { let s = 0; for (let j = 0; j < T.length; j++) { const dx = x - T[j][0], dz = z - T[j][1]; s += W[j] * Math.sqrt(dx * dx + dz * dz); } return s; }
function totals(T, W, S) { for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let s = 0; for (let j = 0; j < T.length; j++) s += W[j] * dtab(x - T[j][0], z - T[j][1]); S[z * N + x] = s; } }
function collinear(T) { for (let j = 2; j < T.length; j++) if ((T[1][0] - T[0][0]) * (T[j][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[j][0] - T[0][0]) !== 0) return false; return true; }
// the median sits on target j when the other targets' weighted pulls on j sum to at most w_j (C1 §3.1)
function vertexMedian(T, W) {
  for (let j = 0; j < T.length; j++) {
    let rx = 0, rz = 0;
    for (let i = 0; i < T.length; i++) { if (i === j) continue; const dx = T[i][0] - T[j][0], dz = T[i][1] - T[j][1], d = dtab(dx, dz); rx += W[i] * dx / d; rz += W[i] * dz / d; }
    if (rx * rx + rz * rz <= W[j] * W[j] + 1e-9) return true;
  }
  return false;
}
function resid(T, W, x, z) { let rx = 0, rz = 0; for (let j = 0; j < T.length; j++) { const dx = T[j][0] - x, dz = T[j][1] - z, d = Math.sqrt(dx * dx + dz * dz); if (d < 1e-12) return Infinity; rx += W[j] * dx / d; rz += W[j] * dz / d; } return Math.sqrt(rx * rx + rz * rz); }
// Newton with backtracking (the best spot lies between targets on every accepted item), else Weiszfeld (Vardi–Zhang)
function median(T, W, x0, z0) {
  let x = x0, z = z0, ok = true;
  for (let it = 0; it < 60; it++) {
    let gx = 0, gz = 0, hxx = 0, hxz = 0, hzz = 0, s0 = 0;
    for (let j = 0; j < T.length; j++) {
      const dx = T[j][0] - x, dz = T[j][1] - z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 1e-9) { ok = false; break; }
      const ux = dx / d, uz = dz / d, w = W[j];
      gx -= w * ux; gz -= w * uz; hxx += w * (1 - ux * ux) / d; hxz -= w * ux * uz / d; hzz += w * (1 - uz * uz) / d; s0 += w * d;
    }
    if (!ok) break;
    const det = hxx * hzz - hxz * hxz;
    if (!(det > 1e-18)) { ok = false; break; }
    const sx = -(hzz * gx - hxz * gz) / det, sz = -(hxx * gz - hxz * gx) / det; let t = 1;
    while (t > 1e-9 && totalAt(T, W, x + t * sx, z + t * sz) > s0) t /= 2;
    if (t <= 1e-9) break;
    x += t * sx; z += t * sz;
    if (Math.abs(t * sx) + Math.abs(t * sz) < 1e-13) break;
  }
  if (ok && resid(T, W, x, z) < 1e-8) return [x, z];
  return weiszfeld(T, W);
}
function weiszfeld(T, W) {
  let [x, z] = wmeanOf(T, W);
  for (let it = 0; it < 20000; it++) {
    let nx = 0, nz = 0, den = 0, rx = 0, rz = 0, eta = 0;
    for (let j = 0; j < T.length; j++) {
      const dx = T[j][0] - x, dz = T[j][1] - z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 1e-12) { eta += W[j]; continue; }
      nx += W[j] * T[j][0] / d; nz += W[j] * T[j][1] / d; den += W[j] / d; rx += W[j] * dx / d; rz += W[j] * dz / d;
    }
    let tx = nx / den, tz = nz / den;
    if (eta > 0) { const rr = Math.sqrt(rx * rx + rz * rz); if (rr <= eta) return [x, z]; const a = Math.max(0, 1 - eta / rr), b = Math.min(1, eta / rr); tx = a * tx + b * x; tz = a * tz + b * z; }
    const step = Math.abs(tx - x) + Math.abs(tz - z); x = tx; z = tz;
    if (step < 1e-13) break;
  }
  return [x, z];
}
function bandJoined(S, Sb, band, b) {
  const inB = new Uint8Array(NP); let n = 0, got = 0; const stack = [b];
  for (let q = 0; q < NP; q++) if (S[q] / Sb - 1 <= band) { inB[q] = 1; n++; }
  inB[b] = 2;
  while (stack.length) { const c = stack.pop(), cx = c % N, cz = (c - cx) / N; got++; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, nz = cz + dz, nq = nz * N + nx; if (nx < 0 || nz < 0 || nx >= N || nz >= N || inB[nq] !== 1) continue; inB[nq] = 2; stack.push(nq); } }
  return got === n;
}

/* ------------------------------------------------------------------ the picks */
function median1(a) { const s = a.slice().sort((p, q) => p - q), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
// a weighted median of numbers: each value counted w times (a ring marked 2 counts twice)
function wmedian1(v, W) { const a = []; v.forEach((x, j) => { for (let c = 0; c < W[j]; c++) a.push(x); }); return median1(a); }
function argminAll(T, vals, out) { let m = Infinity; for (const v of vals) if (v < m) m = v; vals.forEach((v, i) => { if (v <= m + TIE) out.push(idx(T[i][0], T[i][1])); }); }
function argmaxAll(T, vals, out) { let m = -Infinity; for (const v of vals) if (v > m) m = v; vals.forEach((v, i) => { if (v >= m - TIE) out.push(idx(T[i][0], T[i][1])); }); }
function circle(T) {
  const k = T.length; let best = null;
  const covers = (cx, cz, r) => T.every((t) => Math.hypot(t[0] - cx, t[1] - cz) <= r + 1e-9);
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) { const cx = (T[i][0] + T[j][0]) / 2, cz = (T[i][1] + T[j][1]) / 2, r = Math.hypot(T[i][0] - cx, T[i][1] - cz); if ((!best || r < best[2]) && covers(cx, cz, r)) best = [cx, cz, r]; }
  for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) for (let l = j + 1; l < k; l++) {
    const a = T[i], b = T[j], c = T[l], d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (d === 0) continue;
    const a2 = a[0] ** 2 + a[1] ** 2, b2 = b[0] ** 2 + b[1] ** 2, c2 = c[0] ** 2 + c[1] ** 2;
    const ux = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d, uz = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d, r = Math.hypot(a[0] - ux, a[1] - uz);
    if ((!best || r < best[2]) && covers(ux, uz, r)) best = [ux, uz, r];
  }
  return best;
}
function hullCentroid(T) {
  const P = T.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), lo = [], up = [];
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (const p of P) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop();
  const H = lo.concat(up); let A = 0, cx = 0, cz = 0;
  for (let i = 0; i < H.length; i++) { const p = H[i], q = H[(i + 1) % H.length], c = p[0] * q[1] - q[0] * p[1]; A += c; cx += (p[0] + q[0]) * c; cz += (p[1] + q[1]) * c; }
  return [cx / (3 * A), cz / (3 * A)];
}
// densest group: the target with the most weight within 1 dot (ties: the least weighted spread), its group's weighted mean
function dense(T, W, out) {
  const k = T.length; let bc = -1, bs = Infinity; const cnt = [], sum = [];
  for (let i = 0; i < k; i++) { let c = 0, s = 0; for (let j = 0; j < k; j++) { const d = dtab(T[i][0] - T[j][0], T[i][1] - T[j][1]); if (d <= DENSE_R + 1e-9) { c += W[j]; s += W[j] * d; } } cnt.push(c); sum.push(s); if (c > bc) { bc = c; bs = s; } else if (c === bc && s < bs) bs = s; }
  for (let i = 0; i < k; i++) { if (cnt[i] !== bc || sum[i] > bs + TIE) continue; let x = 0, z = 0, n = 0; for (let j = 0; j < k; j++) if (dtab(T[i][0] - T[j][0], T[i][1] - T[j][1]) <= DENSE_R + 1e-9) { x += W[j] * T[j][0]; z += W[j] * T[j][1]; n += W[j]; } snapAll(x / n, z / n, out); }
}
function trimmed(T, W, m, out) {
  const k = T.length, dm = T.map((t) => Math.hypot(t[0] - m[0], t[1] - m[1])), far = Math.max(...dm);
  for (let i = 0; i < k; i++) { if (dm[i] < far - TIE) continue; let x = 0, z = 0, s = 0; for (let j = 0; j < k; j++) if (j !== i) { x += W[j] * T[j][0]; z += W[j] * T[j][1]; s += W[j]; } snapAll(x / s, z / s, out); }
}
// The eleven picks of version 1 with weights W (all 1: version 1's picks exactly), each a list of answer points.
function picksOf(T, W) {
  const k = T.length, m = wmeanOf(T, W), out = { gridCentre: [idx(MID, MID)] };
  out.average = snapAll(m[0], m[1], []);
  const xs = T.map((t) => t[0]), zs = T.map((t) => t[1]);
  out.box = snapAll((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, []);
  out.colRow = snapAll(wmedian1(xs, W), wmedian1(zs, W), []);
  const c = circle(T); out.circle = snapAll(c[0], c[1], []);
  const hc = hullCentroid(T); out.hull = snapAll(hc[0], hc[1], []);
  out.medoid = []; argminAll(T, T.map((t) => T.reduce((s, o, j) => s + W[j] * Math.hypot(t[0] - o[0], t[1] - o[1]), 0)), out.medoid);
  out.nearCentre = []; argminAll(T, T.map((t) => dtab(t[0] - MID, t[1] - MID)), out.nearCentre);
  out.nearAverage = []; argminAll(T, T.map((t) => Math.hypot(t[0] - m[0], t[1] - m[1])), out.nearAverage);
  out.dense = []; dense(T, W, out.dense);
  out.trimmed = []; if (k < 4) snapAll(m[0], m[1], out.trimmed); else trimmed(T, W, m, out.trimmed);
  return out;
}
// The weighted item's extra first-order picks: the heaviest target(s), and the answer that ignores the numbers (the
// unweighted best spot, rounded both ways at a half step), with version 1's eleven picks without weights.
function extraPicks(T, W, gmU) {
  const out = { heaviest: [] };
  argmaxAll(T, W, out.heaviest);
  out.ignoreWeights = snapAll(gmU[0], gmU[1], []);
  return out;
}

/* ------------------------------------------------------------------ one candidate */
const SB = new Float64Array(NP);
function accept(T0, W, band, pol, st) {
  const k = T0.length, T = T0.map((t) => [t[0] * F, t[1] * F]);
  if (collinear(T)) return st.fail.collinear++, null;
  if (vertexMedian(T, W)) return st.fail.target++, null;
  const m = wmeanOf(T, W), gm = median(T, W, m[0], m[1]);
  const trap = Math.hypot(m[0] - gm[0], m[1] - gm[1]) / F;
  if (trap < pol.trap + 1e-6) return st.fail.trap++, null;
  const U = Array(k).fill(1), weighted = W.some((w) => w !== 1);
  const gmU = weighted ? median(T, U, ...wmeanOf(T, U)) : gm;
  const gap = Math.hypot(gm[0] - gmU[0], gm[1] - gmU[1]) / F;
  if (weighted && gap < pol.gap - 1e-9) return st.fail.gap++, null;
  totals(T, W, SB);
  let b = 0, Sb = SB[0];
  for (let q = 1; q < NP; q++) if (SB[q] < Sb) { Sb = SB[q]; b = q; }
  for (const t of T) if (SB[idx(t[0], t[1])] / Sb - 1 <= band) return st.fail.target++, null;
  const P = picksOf(T, W), Pu = weighted ? picksOf(T, U) : {}, X = weighted ? extraPicks(T, W, gmU) : {};
  const inBand = (q) => SB[q] / Sb - 1 <= band;
  for (const L of [P, Pu, X]) for (const name in L) if (L[name].some(inBand)) { st.fail.pick++; st.pickFail[name] = (st.pickFail[name] || 0) + 1; return null; }
  for (let q = 0; q < NP; q++) if (Math.abs(SB[q] / Sb - 1 - band) < MARGIN) return st.fail.margin++, null;
  const bx = b % N, bz = (b - bx) / N;
  if ((gm[0] - bx) ** 2 + (gm[1] - bz) ** 2 > F * F) return st.fail.far++, null;
  if (!bandJoined(SB, Sb, band, b)) return st.fail.split++, null;
  return { T, W, band, key: b, S: Float64Array.from(SB), Sb, gm, gmU, m, trap, gap };
}

/* ------------------------------------------------------------------ measuring a cell */
const credit = (e, band) => (e <= band ? 1 : Math.max(0, 1 - (e - band) / (3 * band)));
function ring(q, r) { const x = q % N, z = (q - x) / N, out = []; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < N && Z < N) out.push(idx(X, Z)); } return out; }
function cell(scheme, ti, bi, n, pol, cap) {
  const k = TARGETS[ti], band = BANDS[bi], st = { tried: 0, layouts: 0, fail: { collinear: 0, target: 0, trap: 0, gap: 0, pick: 0, margin: 0, far: 0, split: 0 }, pickFail: {} };
  const z = { chance: 0, pts: 0, keyFreq: new Float64Array(NP), nbW: 0, ring2W: 0, nbU: 0, nbM: 0, gap: [], trap: [], heavyFar: 0, heavyCloser: 0, toHeavy: [0, 0, 0], wstep: 0, toGroup: [0, 0],
    obs: {}, cred: {}, cpu: [], fam: {} };
  const obsNames = ['know0.3', 'know0.5', 'know0.7', 'ignore0.3', 'ignore0.5', 'half0.3', 'half0.5', 'wmean0.3'];
  obsNames.forEach((o) => { z.obs[o] = 0; z.cred[o] = 0; });
  const r = makeRng(`cpw|${scheme}|${k}|${band}|${pol.gap}`), ro = makeRng(`cpw-obs|${scheme}|${k}|${band}|${pol.gap}`);
  let got = 0;
  while (got < n && st.tried < cap) {
    const t0 = process.cpuUsage();
    let item = null;
    // one item: candidates from its stream until one passes (as gen.js: up to MAX_TRIES layouts)
    for (let tries = 0; tries < 4000 && !item && st.tried < cap; tries++) {
      const [fam, D] = mixture(r, k);
      D.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      st.layouts++;
      for (const W of SCHEMES[scheme].assign(r, k)) {
        st.tried++;
        item = accept(D, W, band, pol, st);
        if (item) { item.fam = fam; break; }
      }
    }
    const t1 = process.cpuUsage(t0);
    if (!item) break;
    got++;
    z.cpu.push((t1.user + t1.system) / 1000);
    z.fam[item.fam] = (z.fam[item.fam] || 0) + 1;
    const { T, W, S, Sb, gm, gmU, m } = item, E = (q) => S[q] / Sb - 1, inB = (q) => E(q) <= band;
    let nb = 0; for (let q = 0; q < NP; q++) if (inB(q)) { nb++; z.keyFreq[q]++; }
    z.pts += nb; z.chance += nb / NP;
    const mw = snap1(m[0], m[1]), mu = snap1(gmU[0], gmU[1]), U = Array(T.length).fill(1), m0 = wmeanOf(T, U), mm = snap1(m0[0], m0[1]);
    const r1 = ring(mw, 1), r2 = ring(mw, 2), ru = ring(mu, 1), rm = ring(mm, 1);
    z.nbW += r1.filter(inB).length / r1.length; z.ring2W += r2.filter(inB).length / r2.length;
    z.nbU += ru.filter(inB).length / ru.length; z.nbM += rm.filter(inB).length / rm.length;
    z.gap.push(item.gap); z.trap.push(item.trap);
    // structure: is the heaviest target the farthest from the unweighted best spot? (a cue a player could learn)
    if (W.some((w) => w !== 1)) {
      const hv = Math.max(...W), dU = T.map((t) => Math.hypot(t[0] - gmU[0], t[1] - gmU[1])), hi = W.indexOf(hv);
      if (dU[hi] >= Math.max(...dU) - 1e-9) z.heavyFar++;
      // partial skill: the unweighted best spot moved 1–3 half-steps towards the heaviest target
      const ux = (T[hi][0] - gmU[0]) / dU[hi], uz = (T[hi][1] - gmU[1]) / dU[hi];
      for (let s = 1; s <= 3; s++) if (inB(snap1(gmU[0] + s * ux, gmU[1] + s * uz))) z.toHeavy[s - 1]++;
    }
    // partial skill: one weighted Weiszfeld step from the weighted average
    { let x = 0, zz = 0, d = 0; T.forEach((t, j) => { const dd = Math.max(1e-9, Math.hypot(t[0] - m[0], t[1] - m[1])); x += W[j] * t[0] / dd; zz += W[j] * t[1] / dd; d += W[j] / dd; }); if (inB(snap1(x / d, zz / d))) z.wstep++; }
    // observers: the weighted best spot, the unweighted one, the best spot with weights √w (half-weighting), the weighted average
    const half = median(T, W.map(Math.sqrt), m[0], m[1]);
    const aim = { 'know0.3': [gm, 0.3], 'know0.5': [gm, 0.5], 'know0.7': [gm, 0.7], 'ignore0.3': [gmU, 0.3], 'ignore0.5': [gmU, 0.5], 'half0.3': [half, 0.3], 'half0.5': [half, 0.5], 'wmean0.3': [m, 0.3] };
    for (const o of obsNames) { const [p, s] = aim[o], q = snap1(p[0] + s * F * ro.normal(), p[1] + s * F * ro.normal()); if (inB(q)) z.obs[o]++; z.cred[o] += credit(Math.max(0, E(q)), band); }
  }
  z.cpu.sort((a, b) => a - b);
  const med = (a) => { const s = a.slice().sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
  return {
    scheme, k, band, n: got, tried: st.tried, layouts: st.layouts, accept: got / Math.max(1, st.tried), perLayout: got / Math.max(1, st.layouts), fail: st.fail, pickFail: st.pickFail,
    cpuMean: z.cpu.reduce((a, c) => a + c, 0) / Math.max(1, z.cpu.length), cpuP95: z.cpu[Math.floor(z.cpu.length * 0.95)] || NaN,
    chance: z.chance / got, pts: z.pts / got, fixed: Math.max(...z.keyFreq) / got, nbW: z.nbW / got, ring2W: z.ring2W / got, nbU: z.nbU / got, nbM: z.nbM / got,
    gapMed: med(z.gap), trapMed: med(z.trap), heavyFar: z.heavyFar / got, toHeavy: z.toHeavy.map((c) => c / got), wstep: z.wstep / got,
    obs: Object.fromEntries(obsNames.map((o) => [o, z.obs[o] / got])), cred: Object.fromEntries(obsNames.map((o) => [o, z.cred[o] / got])), fam: z.fam,
  };
}

/* ------------------------------------------------------------------ the run */
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const QUICK = args.includes('--quick'), NITEMS = Number(arg('--n', QUICK ? 300 : 1500)), OUT = arg('--out', path.dirname(fileURLToPath(import.meta.url)));
const SCH = arg('--schemes', 'S0,S1,S2,S3,S4').split(','), GAPS = arg('--gaps', '0,0.5').split(',').map(Number);
const CELLS = arg('--cells', 'all');
const rows = [];
const t0 = Date.now();
for (const s of SCH) for (const g of (s === 'S0' ? [0] : GAPS)) for (let bi = 0; bi < 3; bi++) for (let ti = 0; ti < 5; ti++) {
  if (CELLS !== 'all' && !CELLS.split(',').includes(`${TARGETS[ti]}/${BANDS[bi]}`)) continue;
  const row = cell(s, ti, bi, NITEMS, { trap: 1, gap: g }, NITEMS * 3000);
  row.gapMin = g;
  rows.push(row);
  const p = (x, d = 1) => (100 * x).toFixed(d);
  console.log(`${s} gap≥${g} ${row.k}t ${row.band * 100}%: n ${row.n} acc ${p(row.accept, 2)}% (per layout ${p(row.perLayout, 2)}%) cpu ${row.cpuMean.toFixed(2)}/${row.cpuP95.toFixed(2)} ms | pts ${row.pts.toFixed(2)} chance ${p(row.chance, 2)} fixed ${p(row.fixed)} nbW ${p(row.nbW)} r2W ${p(row.ring2W)} nbU ${p(row.nbU)} nbM ${p(row.nbM)} | gap ${row.gapMed.toFixed(2)} trap ${row.trapMed.toFixed(2)} heavyFar ${p(row.heavyFar, 0)} toHeavy ${row.toHeavy.map((x) => p(x, 0)).join('/')} wstep ${p(row.wstep)} | know ${p(row.obs['know0.3'], 0)}/${p(row.obs['know0.5'], 0)}/${p(row.obs['know0.7'], 0)} ignore ${p(row.obs['ignore0.3'], 0)}/${p(row.obs['ignore0.5'], 0)} half ${p(row.obs['half0.3'], 0)}/${p(row.obs['half0.5'], 0)} wmean ${p(row.obs['wmean0.3'], 0)} | credit know ${row.cred['know0.3'].toFixed(2)}/${row.cred['know0.5'].toFixed(2)}/${row.cred['know0.7'].toFixed(2)} ignore ${row.cred['ignore0.3'].toFixed(2)}/${row.cred['ignore0.5'].toFixed(2)} half ${row.cred['half0.3'].toFixed(2)} wmean ${row.cred['wmean0.3'].toFixed(2)}`);
}
mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, QUICK ? 'results-quick.json' : 'results.json'), JSON.stringify({ items: NITEMS, schemes: SCH, gaps: GAPS, ms: Date.now() - t0, rows }, null, 1));
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
