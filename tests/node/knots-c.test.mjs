/* EX-13 Knots, part C (v1.3, P3-K): the item checks of the variants added in 1.3 (10 000 items each), their
   shortcut solvers (overall and per level) and their show-me replays, in a file of their own like part B, so that
   no test file holds up a CI shard. Run through tests/node/run.mjs (filter: knots). */
import { runPart, PART_C } from './knots.test.mjs';

export async function run(t) {
  await runPart(t, PART_C);
}
