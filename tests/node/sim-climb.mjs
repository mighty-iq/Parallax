/* How fast the engine finds a player's level, and how light their items are on the way (v1.4.2; docs/dev/v1.4/HARD.md;
   by hand, not in the test run). Simulated players with a constant ability per exercise practise the real exercises: the
   training exercises outside the DAT-style focus, on a phone, Train sessions of 20 minutes, five a week. Per exercise their
   level lies around the given one (SD 8 between players, 12 within one), 3 answers in 100 are slips.

     node tests/node/sim-climb.mjs [--level 90] [--players 40] [--sessions 10] [--style balanced] [--first 40]
     PARALLAX=<folder of another version> node tests/node/sim-climb.mjs …   the same players on that version's engine

   Prints, for the first 40 rated answers of each exercise (in bins): the share right, the share of light items (the player
   would answer them right more than 85 % of the time above guessing), of hard ones (under 40 %) and of far too hard ones
   (under 25 %), and the mean distance of the shown level from the true one; the answer at which the rating first came within
   10 levels of the truth (exercises 4 and later: the first three have no others to start from); and the same shares for the
   first sessions as the player meets them, Train's timed items included (right means in time; Speed's deadline). */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOT = process.env.PARALLAX ? path.resolve(process.env.PARALLAX) : HERE;
const { createContext } = await import(pathToFileURL(path.join(ROOT, 'tests/node/run.mjs')).href);
const { newRecord, playSession } = await import(pathToFileURL(path.join(ROOT, 'tests/node/fixtures/learner.mjs')).href);

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const LEVEL = +arg('level', 90), PLAYERS = +arg('players', 40), SESSIONS = +arg('sessions', 10), STYLE = arg('style', 'balanced'), FIRST = +arg('first', 40);
const SLIP = 0.03, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 9, 0, 0);
const sig = (x) => 1 / (1 + Math.exp(-x)), mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), pc = (x) => (100 * x).toFixed(0).padStart(3) + ' %';
const SPREAD = 0.35, phi = (z) => { // the normal distribution (Abramowitz and Stegun 26.2.17)
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const q = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - q : q;
};
const RT = { choice: 6000, multi: 8000, yesno: 3500, angle: 7000, targets: 2500, sequence: 6000 };

const PX = createContext().PX, E = PX.engine, M = E.model;
const defs = PX.ex.list('train').filter((d) => d.pat !== true);
const levelOf = (def, th) => { const r = M.range(def), g = M.refChance(def); return 1 + 99 * ((M.bAt(th, M.target(g, E.config.levelRef), g) - r.min) / (r.max - r.min)); };
const thetaAt = (def, L) => { let lo = -12, hi = 16; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (levelOf(def, m) < L) lo = m; else hi = m; } return (lo + hi) / 2; };

class Player { // a constant ability per exercise
  constructor(i) {
    const r = PX.rng(PX.rng.hash('climb-levels', LEVEL, i)), own = r.normal(LEVEL, 8);
    this.r = PX.rng(PX.rng.hash('climb-answers', LEVEL, i));
    this.th = {};
    defs.forEach((d) => { this.th[d.id] = thetaAt(d, Math.max(3, Math.min(98, r.normal(own, 12)))); });
  }
  // success above guessing; for one of Train's timed items, in time (answer times spread log-normally around the format's).
  // Central Point's Quick deadline adapts by itself and is left out: its answers come in time.
  above(def, step) {
    const k = (1 - SLIP) * sig(this.th[def.id] - def.difficulty(step.params));
    return step.kind === 'fluency' ? k * phi(Math.log(step.deadlineMs / (RT[def.answer] || 6000)) / SPREAD) : k;
  }
  respond(def, step) {
    const g = def.chance(step.params), k = (1 - SLIP) * sig(this.th[def.id] - def.difficulty(step.params));
    const rt = (RT[def.answer] || 6000) * Math.exp(this.r.normal(0, SPREAD));
    if (step.paced) return { correct: this.r.chance(g + (1 - g) * k), rt: Math.min(rt, 0.8 * step.deadlineMs) };
    return { correct: this.r.chance(g + (1 - g) * k), rt, late: step.kind === 'fluency' && rt > step.deadlineMs };
  }
  trialMs(def, step, res) {
    let x = 2500;
    if (typeof def.estMs === 'function') { try { x += Math.max(0, def.estMs(step.params) - (RT[def.answer] || 6000)); } catch (e) { /* its own estimate is optional */ } }
    return res.rt + x;
  }
}

let onAnswer = null; // every answer of a session, after the engine has rated it
const answer = E.modes.answer;
E.modes.answer = (plan, rec, step, res, now, t) => { const r = answer(plan, rec, step, res, now, t); if (onAnswer) onAnswer(PX.ex.get(step.exId), step, res, r); return r; };

const BINS = [[1, 5], [6, 10], [11, 20], [21, FIRST]].filter(([a, b]) => a <= b), first = BINS.map(() => []), placed = [], sess = [];
for (let i = 0; i < PLAYERS; i++) {
  const L = new Player(i), rec = newRecord(PX, T0), n = {}, at = {}, order = [];
  if (rec.train) rec.train.style = STYLE; else E.schedule.train(rec).style = STYLE;
  for (let s = 0; s < SESSIONS; s++) {
    const day = Math.floor(s * 7 / 5);
    onAnswer = (def, step, res, r) => {
      if (r && r.timed) (sess[s] || (sess[s] = [])).push({ right: +(res.correct && !res.late), k: L.above(def, step), off: NaN, timed: 1 }); // Train's timed items: in the sessions' lines only
      if (!r || !r.rated) return;
      if (!(def.id in n)) { n[def.id] = 0; order.push(def.id); }
      const k = ++n[def.id], off = Math.abs(levelOf(def, L.th[def.id]) - levelOf(def, E.est.get(rec, def, { display: 'small' }).mu));
      const row = { right: +res.correct, k: L.above(def, step), off };
      if (k <= FIRST) first[BINS.findIndex(([a, b]) => k >= a && k <= b)].push(row);
      if (!(def.id in at) && off < 10) at[def.id] = k;
      (sess[s] || (sess[s] = [])).push(row);
    };
    playSession(PX, rec, L, 'train', { now: T0 + day * DAY, minutes: 20, display: 'small', style: STYLE }, day);
  }
  order.slice(3).forEach((id) => { if (n[id] >= FIRST || id in at) placed.push(Math.min(at[id] || FIRST + 1, FIRST + 1)); });
}
const line = (rows) => `right ${pc(mean(rows.map((x) => x.right)))}  timed ${pc(mean(rows.map((x) => +!!x.timed)))}  light ${pc(mean(rows.map((x) => +(x.k > 0.85))))}  hard ${pc(mean(rows.map((x) => +(x.k < 0.4))))}  far too hard ${pc(mean(rows.map((x) => +(x.k < 0.25))))}  off by ${mean(rows.map((x) => x.off).filter((x) => !isNaN(x))).toFixed(0).padStart(2)} levels`;
console.log(`Parallax ${PX.version}, level ${LEVEL}, ${STYLE}: ${PLAYERS} players, ${SESSIONS} sessions`);
BINS.forEach(([a, b], i) => console.log(`  answers ${String(a).padStart(2)}–${String(b).padEnd(2)}  ${line(first[i])}`));
placed.sort((a, b) => a - b);
const say = (x) => (x > FIRST ? 'more than ' + FIRST : x);
console.log(`  first within 10 levels of the truth after ${say(placed[placed.length >> 1])} answers (median; for a quarter ${say(placed[Math.floor(placed.length * 0.75)])} or more)`);
for (const [a, b] of [[1, 3], [4, 6], [7, 10], [1, 10]].concat(SESSIONS > 10 ? [[11, SESSIONS]] : [])) { const rows = sess.slice(a - 1, b).flat(); if (rows.length) console.log(`  sessions ${String(a).padStart(2)}–${String(b).padEnd(2)} ${line(rows)}`); }
