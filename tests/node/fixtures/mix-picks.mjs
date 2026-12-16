/* The Train picks of fixed simulated players (tests/node/mix.test.mjs): "Your Train mix" must leave a record
   without the setting dealing exactly as before. picks(PX, scenario) plays Train sessions day after day and
   returns the first n steps as [exId, key, seed, kind, layer]; mix-baseline.json holds the picks of the 1.3.0
   release candidate (written once, before the mix existed, by running this file with node: see the end).
   Scenarios: 'plain' (a new record), 'focus' (the DAT-style focus on, the bet trials left: every add-on runs),
   'orient' and 'knots' (Train with the exercise as focus, the bet trials left: Orient's 3D board, Knots' ring). */
import { newRecord, Learner, playSession } from './learner.mjs';

const DAY = 86400000;
export const T0 = Date.UTC(2026, 11, 1, 9, 0, 0); // Tuesday 1 Dec 2026, 09:00 UTC
export const SCENARIOS = {
  plain: { seed: 11, settings: {} },
  focus: { seed: 12, settings: { patFocus: true, betTrials: false } },
  orient: { seed: 13, settings: { betTrials: false }, opts: { pin: 'orient' } },
  knots: { seed: 14, settings: { betTrials: false }, opts: { pin: 'knots' } },
};

// mutate(rec) may change the record before the first session (the mix tests store an empty mix setting).
export function picks(PX, name, n = 200, mutate = null) {
  const sc = SCENARIOS[name];
  const rec = newRecord(PX, T0, sc.settings);
  if (mutate) mutate(rec);
  const learner = new Learner(PX, sc.seed);
  const out = [];
  for (let d = 0; d < 30 && out.length < n; d++) {
    const r = playSession(PX, rec, learner, 'train', Object.assign({ now: T0 + d * DAY, minutes: 20, display: 'large' }, sc.opts || {}), d);
    for (const x of r.steps) {
      if (out.length >= n) break;
      out.push([x.step.exId, x.step.key, x.step.seed, x.step.kind, x.step.layer || '']);
    }
  }
  return out;
}

// node tests/node/fixtures/mix-picks.mjs → writes mix-baseline.json next to this file (run on the release
// candidate only: the point is the picks from before the mix).
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()) && process.argv.includes('--write')) {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { createContext } = await import('../run.mjs');
  const out = {};
  for (const name of Object.keys(SCENARIOS)) {
    const c = createContext();
    out[name] = picks(c.PX, name);
  }
  const file = path.join(path.dirname(new URL(import.meta.url).pathname), 'mix-baseline.json');
  fs.writeFileSync(file, JSON.stringify(out) + '\n');
  console.log('wrote', file, Object.keys(out).map((k) => k + ' ' + out[k].length).join(', '));
}
