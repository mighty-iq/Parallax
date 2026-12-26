/* What the engine deals to a settled player, as one digest per case (tests/node/hard.test.mjs): every training exercise
   with 40 or more rated answers, the elite switches off, the style as given. tests/node/fixtures/hard-141.json holds the
   digests of Parallax 1.4.1's engine, so a later engine shows that Normal deals exactly what it dealt.
   Rewrite the fixture only with an engine whose Normal is meant to differ, and say so in DECISIONS:
     node tests/node/fixtures/hard-lib.mjs [--write] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext } from '../run.mjs';
import { newRecord } from './learner.mjs';

const DAY = 86400000;
const T0 = Date.UTC(2026, 11, 20, 9, 0, 0);
const sig = (x) => 1 / (1 + Math.exp(-x));
export const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'hard-141.json');

// A record whose exercises are all settled: levels spread over the range by a seeded draw, 60 to 400 answers each. o: { sd,
// away } a wider belief, and days since the last answers (both are ordinary for a settled player: weeks between two
// sessions of one exercise, and items that tell little).
export function settledRecord(PX, seed, style, o = {}) {
  const E = PX.engine, rec = newRecord(PX, T0 - 200 * DAY), r = PX.rng(PX.rng.hash('hard-settled', seed));
  for (const d of PX.ex.list('train')) {
    const g = E.model.range(d), n = r.int(60, 400);
    const st = () => ({ mu: Math.round((g.min + (0.15 + 0.8 * r.next()) * (g.max - g.min) + 1) * 1e4) / 1e4, sd: o.sd || 0.35, n, nRight: Math.round(0.78 * n), last: T0 - ((o.away || 0) + r.int(1, 9)) * DAY });
    rec.ex[d.id] = Object.assign(st(), { seen: {}, best: {}, hist: [], snap: [] });
    if (d.perDisplay) rec.ex[d.id].small = Object.assign(st(), { hist: [], snap: [] });
  }
  if (style) rec.train.style = style;
  return rec;
}
function answers(PX, seed, rec) { // right with the chance the model gives an ability 0.3 above the rating at the start
  const r = PX.rng(PX.rng.hash('hard-answers', seed)), th = {};
  for (const id of Object.keys(rec.ex)) th[id] = (rec.ex[id].small || rec.ex[id]).mu + 0.3;
  return (def, step) => {
    const g = def.chance(step.params);
    return { correct: r.chance(0.97 * (g + (1 - g) * sig(th[def.id] - def.difficulty(step.params))) + 0.03 * g), rt: 2500 + r.int(0, 3000) };
  };
}
export const CASES = [
  { id: 'train-a', mode: 'train', seed: 1, sessions: 6 }, { id: 'train-b', mode: 'train', seed: 2, sessions: 6, display: 'large' },
  { id: 'train-relaxed', mode: 'train', seed: 3, sessions: 4, style: 'comfortable' }, { id: 'train-pin', mode: 'train', seed: 4, sessions: 3, opts: { pin: 'rotate' } },
  { id: 'path', mode: 'path', seed: 5, sessions: 3, opts: { exId: 'fold' } }, { id: 'speed', mode: 'speed', seed: 6, sessions: 3, opts: { exId: 'spin' } },
  { id: 'free', mode: 'free', seed: 7, sessions: 3, opts: { exId: 'nets' } },
  // wide beliefs of settled players (the check of 1.4.2's fixes: their bests must count as they did)
  { id: 'train-away', mode: 'train', seed: 8, sessions: 6, rec: { away: 60 } }, { id: 'train-wide', mode: 'train', seed: 9, sessions: 6, rec: { sd: 0.65 } },
  { id: 'relaxed-wide', mode: 'train', seed: 10, sessions: 6, style: 'comfortable', rec: { sd: 0.65 } }, { id: 'path-wide', mode: 'path', seed: 11, sessions: 4, opts: { exId: 'rotate' }, rec: { sd: 0.6 } },
];
export function dealt(PX, c) {
  const E = PX.engine, rec = settledRecord(PX, c.seed, c.style, c.rec), respond = answers(PX, c.seed, rec), rows = [];
  for (let s = 0; s < c.sessions; s++) {
    let now = T0 + s * DAY;
    const plan = E.modes.start(rec, c.mode, Object.assign({ now, minutes: 8, display: c.display || 'small' }, c.opts || {}));
    for (let i = 0; i < 400; i++) {
      const step = E.modes.next(plan, rec, now);
      if (step.done) break;
      const res = respond(PX.ex.get(step.exId), step);
      now += res.rt + 2500;
      const out = E.modes.answer(plan, rec, step, res, now);
      rows.push([step.exId, step.key, step.seed, step.kind, step.deadlineMs, Math.round(step.pPred * 1e9), Math.round(step.target * 1e9), step.stage, res.correct ? 1 : 0,
        out.blockEnd ? [out.blockEnd.after.level, out.blockEnd.block.reached ? 1 : 0] : 0].join('|'));
    }
    const res = E.modes.finish(plan, rec, now);
    rows.push('end|' + plan.exs.join('+') + '|' + res.bests.map((b) => b.exId + b.level).join('+'));
  }
  return { n: rows.length, hash: PX.rng.hash(...rows) >>> 0, elite: rows.filter((x) => /elite/.test(x)).length };
}
export function digests(PX) { const out = {}; for (const c of CASES) out[c.id] = dealt(PX, c); return out; }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const d = digests(createContext().PX);
  if (process.argv.includes('--write')) fs.writeFileSync(FIXTURE, JSON.stringify(d, null, 1) + '\n');
  console.log(JSON.stringify(d));
}
