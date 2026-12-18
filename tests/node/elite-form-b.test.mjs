/* Form's elite levels 4–6 (1.4; R-items §9.3 F+2 and F+3: more faces and non-convex prisms, compound solids, pictures
   from below): items, shortcut solvers, the sweep and the timing at the hardest elite level, split from
   elite-form.test.mjs (the ladder and levels 1–3) so that no test file holds up a CI shard.
   Run through tests/node/run.mjs (filter: elite-form). */
import { runLevels } from './elite-form.test.mjs';

const FILES_FORM = ['js/ex/form/gen.js', 'js/ex/form/learn.js'];

export async function run(t) {
  const { MANIFEST } = await import('./run.mjs');
  const PX = t.context({ files: [...MANIFEST, ...FILES_FORM] }).PX, def = PX.ex.get('form');
  t.ok(def && PX.engine.elite.available(def), 'form has elite levels');
  if (!def) return;
  await runLevels(t, PX, def, [4, 5, 6]);
}
