/* EX-13 Knots, part D (v1.3, P3-K): the mirror variant (experimental; docs/research/v1.3/R3-knots-3d.md §3.5): its
   items (10 000 seeds), the proofs behind them, the pictures as drawn, show me's ends and the cheap cues. The
   definition, the learn data and the other variants are checked in tests/node/knots.test.mjs and its parts b and c. */
import { runPart, PART_D } from './knots.test.mjs';

export async function run(t) {
  await runPart(t, PART_D);
}
